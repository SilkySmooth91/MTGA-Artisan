import { describe, expect, it } from 'vitest';
import { validateDeckForm } from './validation.js';

const NOW = new Date('2026-12-01T12:00:00Z');
const FORM = {
  name: ' Deck ',
  author: 'Alice',
  format: 'standard',
  wins: '3',
  losses: '0',
  date: '2026-11-30',
};

describe('validateDeckForm', () => {
  it('stores a past day at noon UTC', () => {
    expect(validateDeckForm(FORM, NOW, 'UTC').value).toEqual({
      name: 'Deck',
      author: 'Alice',
      format: 'standard',
      wins: 3,
      losses: 0,
      last_played_at: '2026-11-30T12:00:00.000Z',
    });
  });

  it('takes "today" from the admin time zone and keeps the entered day', () => {
    const now = new Date('2026-11-30T23:00:00Z');
    const form = { ...FORM, date: '2026-12-01' };

    expect(validateDeckForm(form, now, 'Asia/Tokyo').value.last_played_at).toBe('2026-12-01T12:00:00.000Z');
    expect(validateDeckForm(form, now, 'America/Argentina/Buenos_Aires').errors.date).toBeTruthy();
  });

  it('rejects future dates and non-integer results', () => {
    const { valid, errors } = validateDeckForm({ ...FORM, date: '2026-12-02', wins: '-1', losses: '1.5' }, NOW, 'UTC');

    expect(valid).toBe(false);
    expect(Object.keys(errors).sort()).toEqual(['date', 'losses', 'wins']);
  });
});
