import { romeLocalToUtc } from './datetime.js';

export const NAME_MAX_LENGTH = 200;
export const URL_MAX_LENGTH = 2048;

/**
 * Validates the event form values.
 * Returns `errors` (blocking), `warnings` (informational) and, when valid, the payload for the database.
 */
export function validateEventForm({ name, date, time, url }, now = new Date()) {
  const errors = {};
  const warnings = [];

  const cleanName = String(name ?? '').trim();
  if (!cleanName) {
    errors.name = 'Name is required.';
  } else if (cleanName.length > NAME_MAX_LENGTH) {
    errors.name = `Name cannot exceed ${NAME_MAX_LENGTH} characters.`;
  }

  const cleanUrl = String(url ?? '').trim();
  if (!cleanUrl) {
    errors.url = 'Link is required.';
  } else if (cleanUrl.length > URL_MAX_LENGTH) {
    errors.url = `Link cannot exceed ${URL_MAX_LENGTH} characters.`;
  } else if (!/^https?:\/\//i.test(cleanUrl) || !canParseUrl(cleanUrl)) {
    errors.url = 'Enter a valid link starting with http:// or https://.';
  }

  let startsAt = null;
  if (!date) {
    errors.date = 'Date is required.';
  }
  if (!time) {
    errors.time = 'Time is required.';
  }
  if (date && time) {
    const converted = romeLocalToUtc(date, time);
    if (!converted.ok && converted.reason === 'nonexistent') {
      errors.time =
        'This time does not exist: it is skipped by the switch to daylight saving time. Choose another time.';
    } else if (!converted.ok) {
      errors.date = 'Invalid date or time.';
    } else {
      startsAt = converted.iso;
      if (converted.ambiguous) {
        warnings.push(
          'This time occurs twice when clocks go back: the first occurrence (daylight saving time) was used.',
        );
      }
      if (new Date(startsAt) < now) {
        warnings.push('The date is in the past: the event will appear among the past events.');
      }
    }
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    errors,
    warnings,
    value: valid ? { name: cleanName, starts_at: startsAt, event_url: cleanUrl } : null,
  };
}

function canParseUrl(value) {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}
