import { describe, expect, it } from 'vitest';
import { SESSION_MAX_MS, clearSignedIn, isSessionExpired, markSignedIn } from './sessionLimit.js';

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
}

describe('session limit', () => {
  const start = Date.parse('2026-12-17T10:00:00Z');

  it('is valid until exactly one hour after login', () => {
    const storage = memoryStorage();
    markSignedIn(start, storage);

    expect(isSessionExpired(start + 1000, storage)).toBe(false);
    expect(isSessionExpired(start + SESSION_MAX_MS - 1, storage)).toBe(false);
    expect(isSessionExpired(start + SESSION_MAX_MS, storage)).toBe(true);
  });

  it('treats a missing or invalid login time as expired', () => {
    const storage = memoryStorage();
    expect(isSessionExpired(start, storage)).toBe(true);

    storage.setItem('mtgaa-admin:signed-in-at', 'garbage');
    expect(isSessionExpired(start, storage)).toBe(true);
  });

  it('is expired again after the login time is cleared', () => {
    const storage = memoryStorage();
    markSignedIn(start, storage);
    clearSignedIn(storage);
    expect(isSessionExpired(start, storage)).toBe(true);
  });

  it('treats unavailable storage as expired instead of throwing', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    expect(() => markSignedIn(start, broken)).not.toThrow();
    expect(() => clearSignedIn(broken)).not.toThrow();
    expect(isSessionExpired(start, broken)).toBe(true);
  });
});
