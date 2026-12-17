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
    errors.name = 'Il nome è obbligatorio.';
  } else if (cleanName.length > NAME_MAX_LENGTH) {
    errors.name = `Il nome non può superare ${NAME_MAX_LENGTH} caratteri.`;
  }

  const cleanUrl = String(url ?? '').trim();
  if (!cleanUrl) {
    errors.url = "L'URL è obbligatorio.";
  } else if (cleanUrl.length > URL_MAX_LENGTH) {
    errors.url = `L'URL non può superare ${URL_MAX_LENGTH} caratteri.`;
  } else if (!/^https?:\/\//i.test(cleanUrl) || !canParseUrl(cleanUrl)) {
    errors.url = "Inserisci un URL valido che inizi con http:// o https://.";
  }

  let startsAt = null;
  if (!date) {
    errors.date = 'La data è obbligatoria.';
  }
  if (!time) {
    errors.time = "L'ora è obbligatoria.";
  }
  if (date && time) {
    const converted = romeLocalToUtc(date, time);
    if (!converted.ok && converted.reason === 'nonexistent') {
      errors.time =
        "Questo orario non esiste: è saltato dal passaggio all'ora legale. Scegli un altro orario.";
    } else if (!converted.ok) {
      errors.date = 'Data o ora non valide.';
    } else {
      startsAt = converted.iso;
      if (converted.ambiguous) {
        warnings.push(
          "Questo orario si ripete nel passaggio all'ora solare: è stata usata la prima occorrenza (ora legale).",
        );
      }
      if (new Date(startsAt) < now) {
        warnings.push('La data è nel passato: l\'evento comparirà tra gli eventi passati.');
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
