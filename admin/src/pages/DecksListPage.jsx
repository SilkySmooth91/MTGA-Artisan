import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { DECK_FORMATS, PAGE_SIZE, deleteDeck, listDecks } from '../lib/decks.js';
import { formatDeckDay } from '../lib/datetime.js';
import { useToast } from '../context/ToastContext.jsx';
import { ColorBar } from '../components/DeckColors.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { Button, EmptyState, ErrorState, PageHeader, Spinner } from '../components/ui.jsx';

const FORMAT_FILTERS = [{ value: 'all', label: 'All' }, ...DECK_FORMATS];
const SEARCH_DEBOUNCE_MS = 300;
const SMALL_BUTTON = 'px-3 py-1.5 text-xs whitespace-nowrap';

function formatWinRate({ wins, losses, win_rate_pct }) {
  return wins + losses === 0 ? '—' : `${Number(win_rate_pct).toFixed(1)}%`;
}

export default function DecksListPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const format = FORMAT_FILTERS.some((item) => item.value === params.get('format')) ? params.get('format') : 'all';
  const search = params.get('q') ?? '';
  const page = Math.max(Number.parseInt(params.get('page') ?? '0', 10) || 0, 0);

  const [searchInput, setSearchInput] = useState(search);
  const [state, setState] = useState({ loading: true, error: '', decks: [], total: 0 });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const requestRef = useRef(0);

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
    const requestId = ++requestRef.current;
    setState((current) => ({ ...current, loading: true, error: '' }));
    const result = await listDecks({ format, search, page });
    if (requestId !== requestRef.current) return;

    // A page past the end (e.g. after deleting the last row) falls back to the last existing page.
    if (!result.error && result.decks.length === 0 && result.total > 0 && page > 0) {
      updateParams({ page: Math.max(Math.ceil(result.total / PAGE_SIZE) - 1, 0) });
      return;
    }

    setState({ loading: false, error: result.error, decks: result.decks, total: result.total });
  }, [format, search, page, updateParams]);

  useEffect(() => {
    load();
  }, [load]);

  async function confirmDelete() {
    setDeleting(true);
    const { error } = await deleteDeck(toDelete.id);
    setDeleting(false);

    if (error) {
      toast.error(error);
    } else {
      toast.success(`Deck "${toDelete.name}" deleted.`);
      load();
    }
    setToDelete(null);
  }

  const pageCount = Math.max(Math.ceil(state.total / PAGE_SIZE), 1);

  return (
    <>
      <PageHeader
        title="Decks"
        actions={
          <Link
            to="/decks/new"
            className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:text-white hover:brightness-110"
          >
            New deck
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Filter by format" className="flex overflow-hidden rounded-md border border-white/15">
          {FORMAT_FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={format === item.value}
              onClick={() => updateParams({ format: item.value, page: 0 })}
              className={`px-4 py-2 text-sm font-medium transition ${
                format === item.value ? 'bg-primary text-white' : 'text-muted hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label="Search decks by name or author"
          placeholder="Search by name or author…"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          className="w-full max-w-xs rounded-md border border-white/15 bg-white/5 px-3 py-2 text-sm placeholder:text-muted/60 focus:outline-2 focus:outline-primary"
        />
      </div>

      {state.loading && <Spinner />}
      {!state.loading && state.error && <ErrorState message={state.error} onRetry={load} />}

      {!state.loading && !state.error && state.decks.length === 0 && (
        <EmptyState title="No decks found">
          {search || format !== 'all' ? 'Try changing the filter or the search.' : 'Create your first deck to get started.'}
        </EmptyState>
      )}

      {!state.loading && !state.error && state.decks.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-white/10">
          <table className="w-full min-w-200 text-left text-sm">
            <thead className="bg-white/5 text-xs text-muted uppercase">
              <tr>
                <th scope="col" className="px-4 py-3">Deck</th>
                <th scope="col" className="px-4 py-3">Format</th>
                <th scope="col" className="px-4 py-3">W-L</th>
                <th scope="col" className="px-4 py-3">Win rate</th>
                <th scope="col" className="px-4 py-3">Last played</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {state.decks.map((deck) => (
                <tr key={deck.id} className="hover:bg-white/5">
                  <td className="max-w-xs px-4 py-3 wrap-break-word">
                    <div className="flex items-center gap-4">
                      <ColorBar colors={deck.colors} />
                      <div className="min-w-0">
                        <div className="font-medium">{deck.name}</div>
                        <div className="text-xs text-muted">by {deck.author}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted capitalize">{deck.format}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {deck.wins}-{deck.losses}
                  </td>
                  <td className="px-4 py-3 text-muted">{formatWinRate(deck)}</td>
                  <td className="px-4 py-3 text-muted">
                    <time dateTime={deck.last_played_at}>{formatDeckDay(deck.last_played_at)}</time>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Link
                        to={`/decks/${deck.id}`}
                        className="rounded-md border border-white/20 px-3 py-1.5 text-xs font-semibold text-text hover:bg-white/10"
                      >
                        Edit
                      </Link>
                      <Button variant="danger" className={SMALL_BUTTON} onClick={() => setToDelete(deck)}>
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!state.loading && !state.error && state.total > PAGE_SIZE && (
        <nav aria-label="Pagination" className="mt-4 flex items-center justify-between text-sm text-muted">
          <span>
            Page {page + 1} of {pageCount} · {state.total} decks
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page === 0} onClick={() => updateParams({ page: page - 1 })}>
              Previous
            </Button>
            <Button
              variant="secondary"
              disabled={page + 1 >= pageCount}
              onClick={() => updateParams({ page: page + 1 })}
            >
              Next
            </Button>
          </div>
        </nav>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this deck?"
        confirmLabel="Delete"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      >
        {toDelete && (
          <p>
            <strong className="text-text">{toDelete.name}</strong> by {toDelete.author} will be permanently deleted.
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
