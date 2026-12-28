import { runQueryWithRetry } from "./articles.js";
import { hasSupabaseEnv, supabase } from "./supabaseClient.js";

export const DECKS_PAGE_SIZE = 10;

export const DECK_FORMATS = [
  { slug: "historic", label: "Historic" },
  { slug: "standard", label: "Standard" },
  { slug: "timeless", label: "Timeless" },
];

const COLOR_ORDER = ["W", "U", "B", "R", "G"];
// A deck date is a day stored at noon UTC: "today" can be up to 26 hours ahead
// of the cutoff (just after midnight in UTC+14).
const DECK_DAY_TOLERANCE_MS = 26 * 60 * 60 * 1000;
const LOAD_ERROR_MESSAGE = "Unable to load decks. Please try again.";

function emptyPage(cutoff, error = "") {
  return {
    decks: [],
    hasMore: false,
    cutoff,
    error,
  };
}

function normalizeColors(colors = []) {
  const selected = new Set(colors);
  return COLOR_ORDER.filter((color) => selected.has(color));
}

function logDeckError(context, error) {
  const message = error?.message || String(error);
  console.error(`${context}:`, message);
}

/**
 * Fetch a filtered, deterministic page of decks.
 * One extra row is requested to determine whether another page exists.
 */
export async function getDecksPage({
  format = null,
  name = "",
  author = "",
  card = "",
  colors = [],
  exactColors = false,
  offset = 0,
  limit = DECKS_PAGE_SIZE,
  before = new Date().toISOString(),
} = {}) {
  if (!hasSupabaseEnv || !supabase) {
    return emptyPage(before, "Deck data is not configured.");
  }

  const pageLimit = Math.min(Math.max(Number(limit) || DECKS_PAGE_SIZE, 1), 20);
  const pageOffset = Math.max(Number(offset) || 0, 0);

  try {
    const { data, error } = await runQueryWithRetry(
      (signal) =>
        supabase
          .rpc("get_decks_page", {
            p_format: format,
            p_name: String(name).trim(),
            p_author: String(author).trim(),
            p_card: String(card).trim(),
            p_colors: normalizeColors(colors),
            p_exact_colors: Boolean(exactColors),
            p_before: new Date(Date.parse(before) + DECK_DAY_TOLERANCE_MS).toISOString(),
            p_offset: pageOffset,
            p_limit: pageLimit + 1,
          })
          .abortSignal(signal),
      "decks fetch",
    );

    if (error) {
      logDeckError("Error fetching decks", error);
      return emptyPage(before, LOAD_ERROR_MESSAGE);
    }

    const rows = data ?? [];
    return {
      decks: rows.slice(0, pageLimit),
      hasMore: rows.length > pageLimit,
      cutoff: before,
      error: "",
    };
  } catch (error) {
    logDeckError("Error fetching decks", error);
    return emptyPage(before, LOAD_ERROR_MESSAGE);
  }
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Returns `{ deck: null, error: "" }` when the deck does not exist. */
export async function getDeck(id) {
  if (!hasSupabaseEnv || !supabase) {
    return { deck: null, error: "Deck data is not configured." };
  }

  if (!UUID_PATTERN.test(id)) {
    return { deck: null, error: "" };
  }

  try {
    const { data, error } = await runQueryWithRetry(
      (signal) =>
        supabase
          .from("decks")
          .select(
            "id, name, author, format, colors, wins, losses, win_rate_pct, last_played_at, cards, arena_export",
          )
          .eq("id", id)
          .abortSignal(signal)
          .maybeSingle(),
      "deck detail fetch",
    );

    if (error) {
      logDeckError("Error fetching deck", error);
      return { deck: null, error: LOAD_ERROR_MESSAGE };
    }

    return { deck: data, error: "" };
  } catch (error) {
    logDeckError("Error fetching deck", error);
    return { deck: null, error: LOAD_ERROR_MESSAGE };
  }
}

// Read in UTC so every visitor sees the day that was entered.
export function formatDeckDate(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDeckRecord(deck) {
  return `${deck.wins}-${deck.losses}`;
}

export function formatDeckWinRate(deck) {
  const storedWinRate = Number(deck.win_rate_pct);
  if (
    Number.isFinite(storedWinRate) &&
    deck.win_rate_pct !== null &&
    deck.win_rate_pct !== undefined
  ) {
    return `${storedWinRate.toFixed(1)}%`;
  }

  const wins = Number(deck.wins);
  const losses = Number(deck.losses);
  const games = wins + losses;

  if (!Number.isFinite(games) || games <= 0) {
    return "N/A";
  }

  return `${((wins / games) * 100).toFixed(1)}%`;
}
