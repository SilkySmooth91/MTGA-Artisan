import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PAGE_SIZE, deleteEvent, listEvents } from '../lib/events.js';
import { formatRome } from '../lib/datetime.js';
import { useToast } from '../context/ToastContext.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { Button, EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui.jsx';

const SCOPES = [
  { value: 'all', label: 'Tutti' },
  { value: 'upcoming', label: 'Prossimi' },
  { value: 'past', label: 'Passati' },
];
const SEARCH_DEBOUNCE_MS = 300;

export default function EventsListPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const scope = SCOPES.some((item) => item.value === params.get('scope')) ? params.get('scope') : 'all';
  const search = params.get('q') ?? '';
  const page = Math.max(Number.parseInt(params.get('page') ?? '0', 10) || 0, 0);

  const [searchInput, setSearchInput] = useState(search);
  const [state, setState] = useState({ loading: true, error: '', events: [], total: 0 });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const updateParams = useCallback(
    (changes) => {
      const next = new URLSearchParams(params);
      for (const [key, value] of Object.entries(changes)) {
        if (value === '' || value === 0 || value === 'all') next.delete(key);
        else next.set(key, String(value));
      }
      setParams(next, { replace: true });
    },
    [params, setParams],
  );

  useEffect(() => {
    if (searchInput === search) return undefined;
    const timeout = setTimeout(() => updateParams({ q: searchInput.trim(), page: 0 }), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [searchInput, search, updateParams]);

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: '' }));
    const result = await listEvents({ scope, search, page });

    // A page past the end (e.g. after deleting the last row) falls back to the last existing page.
    if (!result.error && result.events.length === 0 && result.total > 0 && page > 0) {
      updateParams({ page: Math.max(Math.ceil(result.total / PAGE_SIZE) - 1, 0) });
      return;
    }

    setState({ loading: false, error: result.error, events: result.events, total: result.total });
  }, [scope, search, page, updateParams]);

  useEffect(() => {
    load();
  }, [load]);

  async function confirmDelete() {
    setDeleting(true);
    const { error } = await deleteEvent(toDelete.id);
    setDeleting(false);

    if (error) {
      toast.error(error);
    } else {
      toast.success(`Evento "${toDelete.name}" eliminato.`);
      load();
    }
    setToDelete(null);
  }

  const now = Date.now();
  const pageCount = Math.max(Math.ceil(state.total / PAGE_SIZE), 1);

  return (
    <>
      <PageHeader
        title="Eventi"
        actions={
          <Link
            to="/events/new"
            className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:text-white hover:brightness-110"
          >
            Nuovo evento
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Filtro eventi" className="flex overflow-hidden rounded-md border border-white/15">
          {SCOPES.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={scope === item.value}
              onClick={() => updateParams({ scope: item.value, page: 0 })}
              className={`px-4 py-2 text-sm font-medium transition ${
                scope === item.value ? 'bg-primary text-white' : 'text-muted hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label="Cerca evento per nome"
          placeholder="Cerca per nome…"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          className="w-full max-w-xs rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm placeholder:text-muted/60 focus:outline-2 focus:outline-primary"
        />
      </div>

      {state.loading && <Spinner />}
      {!state.loading && state.error && <ErrorState message={state.error} onRetry={load} />}

      {!state.loading && !state.error && state.events.length === 0 && (
        <EmptyState title="Nessun evento trovato">
          {search || scope !== 'all' ? 'Prova a cambiare filtro o ricerca.' : 'Crea il primo evento per iniziare.'}
        </EmptyState>
      )}

      {!state.loading && !state.error && state.events.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-white/10">
          <table className="w-full min-w-170 text-left text-sm">
            <thead className="bg-white/5 text-xs text-muted uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">Nome</th>
                <th scope="col" className="px-4 py-3">Data e ora</th>
                <th scope="col" className="px-4 py-3">Stato</th>
                <th scope="col" className="px-4 py-3">Link</th>
                <th scope="col" className="px-4 py-3 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {state.events.map((event) => {
                const isUpcoming = Date.parse(event.starts_at) >= now;
                return (
                  <tr key={event.id} className="hover:bg-white/5">
                    <td className="max-w-xs px-4 py-3 font-medium wrap-break-word">{event.name}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted">
                      <time dateTime={event.starts_at}>{formatRome(event.starts_at)}</time>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          isUpcoming ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-muted'
                        }`}
                      >
                        {isUpcoming ? 'Prossimo' : 'Passato'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <a
                        href={event.event_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline"
                      >
                        Apri
                      </a>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link
                          to={`/events/${event.id}`}
                          className="rounded-md border border-white/20 px-3 py-1.5 text-xs font-semibold text-text hover:bg-white/10"
                        >
                          Modifica
                        </Link>
                        <Button variant="danger" className="px-3 py-1.5 text-xs" onClick={() => setToDelete(event)}>
                          Elimina
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!state.loading && !state.error && state.total > PAGE_SIZE && (
        <nav aria-label="Paginazione" className="mt-4 flex items-center justify-between text-sm text-muted">
          <span>
            Pagina {page + 1} di {pageCount} · {state.total} eventi
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page === 0} onClick={() => updateParams({ page: page - 1 })}>
              Precedente
            </Button>
            <Button
              variant="secondary"
              disabled={page + 1 >= pageCount}
              onClick={() => updateParams({ page: page + 1 })}
            >
              Successiva
            </Button>
          </div>
        </nav>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminare l'evento?"
        confirmLabel="Elimina"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        {toDelete && (
          <p>
            <strong className="text-text">{toDelete.name}</strong> ({formatRome(toDelete.starts_at)}) verrà
            eliminato in modo definitivo.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
