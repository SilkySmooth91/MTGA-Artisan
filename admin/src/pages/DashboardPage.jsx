import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getEventStats, getNextEvents } from '../lib/events.js';
import { formatRome } from '../lib/datetime.js';
import { EmptyState, ErrorState, PageHeader, Panel, Spinner } from '../components/ui.jsx';

function StatCard({ label, value }) {
  return (
    <Panel>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-heading text-4xl text-primary">{value}</p>
    </Panel>
  );
}

export default function DashboardPage() {
  const [state, setState] = useState({ loading: true, error: '', stats: null, next: [] });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: '' }));
    const now = new Date().toISOString();
    const [statsResult, nextResult] = await Promise.all([getEventStats(now), getNextEvents(3, now)]);

    setState({
      loading: false,
      error: statsResult.error || nextResult.error,
      stats: statsResult.stats,
      next: nextResult.events,
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <PageHeader
        title="Dashboard"
        actions={
          <Link
            to="/events/new"
            className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:text-white hover:brightness-110"
          >
            Nuovo evento
          </Link>
        }
      />

      {state.loading && <Spinner />}
      {!state.loading && state.error && <ErrorState message={state.error} onRetry={load} />}

      {!state.loading && !state.error && state.stats && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Eventi in programma" value={state.stats.upcoming} />
            <StatCard label="Eventi passati" value={state.stats.past} />
            <StatCard label="Totale eventi" value={state.stats.total} />
          </div>

          <h2 className="mt-10 mb-3 font-heading text-2xl tracking-wide">Prossimi eventi</h2>
          {state.next.length === 0 ? (
            <EmptyState title="Nessun evento in programma">
              <Link to="/events/new" className="text-primary hover:underline">
                Crea il primo evento
              </Link>
            </EmptyState>
          ) : (
            <ul className="flex flex-col gap-2">
              {state.next.map((event) => (
                <li key={event.id}>
                  <Link
                    to={`/events/${event.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/10 bg-white/5 px-4 py-3 hover:bg-white/10"
                  >
                    <span className="font-medium text-text">{event.name}</span>
                    <time dateTime={event.starts_at} className="text-sm text-muted">
                      {formatRome(event.starts_at)}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}
