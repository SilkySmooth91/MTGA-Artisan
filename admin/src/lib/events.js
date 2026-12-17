import { supabase } from './supabaseClient.js';
import { friendlyError } from './errors.js';

export const PAGE_SIZE = 10;

const COLUMNS = 'id, name, starts_at, event_url, created_at';

// Escape LIKE wildcards so the search term is matched literally.
function escapeLike(term) {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/**
 * Paginated list. scope: "all" | "upcoming" | "past". Upcoming is chronological, the others newest first.
 * `now` pins the cutoff so consecutive pages stay consistent.
 */
export async function listEvents({ scope = 'all', search = '', page = 0, now = new Date().toISOString() } = {}) {
  let query = supabase.from('events').select(COLUMNS, { count: 'exact' });

  if (scope === 'upcoming') {
    query = query.gte('starts_at', now).order('starts_at', { ascending: true });
  } else if (scope === 'past') {
    query = query.lt('starts_at', now).order('starts_at', { ascending: false });
  } else {
    query = query.order('starts_at', { ascending: false });
  }

  const term = search.trim();
  if (term) {
    query = query.ilike('name', `%${escapeLike(term)}%`);
  }

  const from = page * PAGE_SIZE;
  const { data, count, error } = await query.range(from, from + PAGE_SIZE - 1);

  if (error) return { events: [], total: 0, error: friendlyError(error) };
  return { events: data ?? [], total: count ?? 0, error: '' };
}

export async function getEventStats(now = new Date().toISOString()) {
  const count = (build) =>
    build(supabase.from('events').select('id', { count: 'exact', head: true }));

  const [upcoming, past, total] = await Promise.all([
    count((q) => q.gte('starts_at', now)),
    count((q) => q.lt('starts_at', now)),
    count((q) => q),
  ]);

  const failed = [upcoming, past, total].find((result) => result.error);
  if (failed) return { stats: null, error: friendlyError(failed.error) };

  return {
    stats: { upcoming: upcoming.count ?? 0, past: past.count ?? 0, total: total.count ?? 0 },
    error: '',
  };
}

export async function getNextEvents(limit = 3, now = new Date().toISOString()) {
  const { data, error } = await supabase
    .from('events')
    .select(COLUMNS)
    .gte('starts_at', now)
    .order('starts_at', { ascending: true })
    .limit(limit);

  if (error) return { events: [], error: friendlyError(error) };
  return { events: data ?? [], error: '' };
}

export async function getEvent(id) {
  const { data, error } = await supabase.from('events').select(COLUMNS).eq('id', id).maybeSingle();

  if (error) return { event: null, error: friendlyError(error) };
  return { event: data, error: '' };
}

/** Another event with the same name and start time, if any (ignoring `excludeId`). */
export async function findDuplicate({ name, starts_at }, excludeId = null) {
  let query = supabase
    .from('events')
    .select('id')
    .eq('starts_at', starts_at)
    .ilike('name', escapeLike(name))
    .limit(1);

  if (excludeId) query = query.neq('id', excludeId);

  const { data, error } = await query;
  if (error) return { duplicate: false, error: friendlyError(error) };
  return { duplicate: (data ?? []).length > 0, error: '' };
}

export async function createEvent(values) {
  const { data, error } = await supabase.from('events').insert(values).select(COLUMNS).single();

  if (error) return { event: null, error: friendlyError(error) };
  return { event: data, error: '' };
}

// Row Level Security hides rows silently: an empty result means the row is gone or the write was not allowed.
export async function updateEvent(id, values) {
  const { data, error } = await supabase
    .from('events')
    .update(values)
    .eq('id', id)
    .select(COLUMNS)
    .maybeSingle();

  if (error) return { event: null, error: friendlyError(error) };
  if (!data) return { event: null, error: 'Evento non trovato o modifica non consentita.' };
  return { event: data, error: '' };
}

export async function deleteEvent(id) {
  const { data, error } = await supabase.from('events').delete().eq('id', id).select('id');

  if (error) return { error: friendlyError(error) };
  if (!data || data.length === 0) {
    return { error: 'Evento non trovato o eliminazione non consentita.' };
  }
  return { error: '' };
}
