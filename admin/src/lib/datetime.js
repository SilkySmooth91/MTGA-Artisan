// Admins are spread around the world: date and time are entered and shown in each browser's own time zone.
export const USER_TIME_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

const DAY_MS = 24 * 60 * 60 * 1000;

const partsFormatters = new Map();

function getPartsFormatter(timeZone) {
  if (!partsFormatters.has(timeZone)) {
    partsFormatters.set(
      timeZone,
      new Intl.DateTimeFormat('en-US', {
        timeZone,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    );
  }
  return partsFormatters.get(timeZone);
}

function getZoneParts(ms, timeZone) {
  const parts = {};
  for (const { type, value } of getPartsFormatter(timeZone).formatToParts(new Date(ms))) {
    if (type !== 'literal') parts[type] = Number(value);
  }
  return parts;
}

// Offset (ms) of the time zone from UTC at the given instant.
function getOffsetMs(ms, timeZone) {
  const p = getZoneParts(ms, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

const pad = (n) => String(n).padStart(2, '0');

/**
 * Converts a wall-clock date ("YYYY-MM-DD") and time ("HH:mm") in a time zone to a UTC ISO string.
 * - reason "invalid": malformed input or a date that does not exist (e.g. 31 February)
 * - reason "nonexistent": the hour skipped by the spring clock change
 * - `ambiguous`: the hour repeated by the autumn clock change; the earlier (summer time) instant is used
 */
export function localToUtc(date, time, timeZone = USER_TIME_ZONE) {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? '');
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time ?? '');
  if (!dateMatch || !timeMatch) return { ok: false, reason: 'invalid' };

  const [year, month, day] = dateMatch.slice(1).map(Number);
  const [hour, minute] = timeMatch.slice(1).map(Number);
  if (hour > 23 || minute > 59) return { ok: false, reason: 'invalid' };

  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const wallDate = new Date(wall);
  if (
    wallDate.getUTCFullYear() !== year ||
    wallDate.getUTCMonth() !== month - 1 ||
    wallDate.getUTCDate() !== day
  ) {
    return { ok: false, reason: 'invalid' };
  }

  const candidates = [
    ...new Set([getOffsetMs(wall - DAY_MS, timeZone), getOffsetMs(wall + DAY_MS, timeZone)]),
  ]
    .map((offset) => wall - offset)
    .filter((utc) => {
      const p = getZoneParts(utc, timeZone);
      return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) === wall;
    })
    .sort((a, b) => a - b);

  if (candidates.length === 0) return { ok: false, reason: 'nonexistent' };

  return {
    ok: true,
    iso: new Date(candidates[0]).toISOString(),
    ambiguous: candidates.length > 1,
  };
}

/** Splits a UTC ISO string into the "YYYY-MM-DD" and "HH:mm" values shown in the form. */
export function utcToInputs(iso, timeZone = USER_TIME_ZONE) {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return { date: '', time: '' };
  const p = getZoneParts(ms, timeZone);
  return {
    date: `${p.year}-${pad(p.month)}-${pad(p.day)}`,
    time: `${pad(p.hour)}:${pad(p.minute)}`,
  };
}

// A deck date is a calendar day, not an instant: it is stored at noon UTC and read back in UTC,
// so everyone sees the day that was entered.
export function deckDay(iso) {
  return utcToInputs(iso, 'UTC').date;
}

/** "18/10/2026" */
export function formatDeckDay(iso) {
  return deckDay(iso).split('-').reverse().join('/');
}

/** "18/10/2026 14:00 CEST" */
export function formatDateTime(iso, timeZone = USER_TIME_ZONE) {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  const p = getZoneParts(ms, timeZone);
  const zone = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    timeZoneName: 'short',
  })
    .formatToParts(new Date(ms))
    .find((part) => part.type === 'timeZoneName')?.value;
  return `${pad(p.day)}/${pad(p.month)}/${p.year} ${pad(p.hour)}:${pad(p.minute)} ${zone ?? ''}`.trim();
}

/** "12:00 UTC" */
export function formatUtcTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`;
}
