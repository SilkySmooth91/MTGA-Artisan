export const SESSION_MAX_MS = 60 * 60 * 1000;

const STORAGE_KEY = 'mtgaa-admin:signed-in-at';

function defaultStorage() {
  return globalThis.localStorage;
}

/** Records the moment of a successful password login. Must be called before the login request. */
export function markSignedIn(now = Date.now(), storage = defaultStorage()) {
  try {
    storage.setItem(STORAGE_KEY, String(now));
  } catch {
    // Storage unavailable: the session will be treated as expired on the next check.
  }
}

export function clearSignedIn(storage = defaultStorage()) {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clean up if storage is unavailable.
  }
}

/** A session without a recorded login time (e.g. created before this limit existed) counts as expired. */
export function isSessionExpired(now = Date.now(), storage = defaultStorage()) {
  let signedInAt;
  try {
    signedInAt = Number(storage.getItem(STORAGE_KEY));
  } catch {
    return true;
  }
  if (!Number.isFinite(signedInAt) || signedInAt <= 0) return true;
  return now - signedInAt >= SESSION_MAX_MS;
}
