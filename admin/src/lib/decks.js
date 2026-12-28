import { supabase } from './supabaseClient.js';
import { friendlyError } from './errors.js';
import { escapeLike } from './events.js';

export const PAGE_SIZE = 10;

export const DECK_FORMATS = [
  { value: 'standard', label: 'Standard' },
  { value: 'historic', label: 'Historic' },
  { value: 'timeless', label: 'Timeless' },
];

const LIST_COLUMNS = 'id, name, author, format, colors, wins, losses, win_rate_pct, last_played_at';
const DETAIL_COLUMNS = `${LIST_COLUMNS}, cards, arena_export`;

// Value for a PostgREST or() filter: quoted, so commas and parentheses in the search term stay literal.
export function orFilterPattern(term) {
  return `"%${escapeLike(term).replace(/["\\]/g, '\\$&')}%"`;
}

/** Paginated list, most recently played first (same order as the public site). */
export async function listDecks({ format = 'all', search = '', page = 0 } = {}) {
  let query = supabase
    .from('decks')
    .select(LIST_COLUMNS, { count: 'exact' })
    .order('last_played_at', { ascending: false })
    .order('id', { ascending: false });

  if (format !== 'all') query = query.eq('format', format);

  const term = search.trim();
  if (term) {
    const pattern = orFilterPattern(term);
    query = query.or(`name.ilike.${pattern},author.ilike.${pattern}`);
  }

  const from = page * PAGE_SIZE;
  const { data, count, error } = await query.range(from, from + PAGE_SIZE - 1);

  if (error) return { decks: [], total: 0, error: friendlyError(error) };
  return { decks: data ?? [], total: count ?? 0, error: '' };
}

export async function getDeck(id) {
  const { data, error } = await supabase.from('decks').select(DETAIL_COLUMNS).eq('id', id).maybeSingle();

  if (error) return { deck: null, error: friendlyError(error) };
  return { deck: data, error: '' };
}

export async function createDeck(values) {
  const { data, error } = await supabase.from('decks').insert(values).select(LIST_COLUMNS).single();

  if (error) return { deck: null, error: friendlyError(error) };
  return { deck: data, error: '' };
}

export async function updateDeck(id, values) {
  const { data, error } = await supabase.from('decks').update(values).eq('id', id).select(LIST_COLUMNS).maybeSingle();

  if (error) return { deck: null, error: friendlyError(error) };
  if (!data) return { deck: null, error: 'Deck not found or update not allowed.' };
  return { deck: data, error: '' };
}

export async function deleteDeck(id) {
  const { data, error } = await supabase.from('decks').delete().eq('id', id).select('id');

  if (error) return { error: friendlyError(error) };
  if (!data || data.length === 0) return { error: 'Deck not found or deletion not allowed.' };
  return { error: '' };
}
