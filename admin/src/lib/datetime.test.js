import { describe, expect, it } from 'vitest';
import {
  formatDateTime,
  formatUtcTime,
  localToUtc,
  utcToInputs,
} from './datetime.js';
import { validateEventForm } from './validation.js';

const ROME = 'Europe/Rome';
const romeLocalToUtc = (date, time) => localToUtc(date, time, ROME);

describe('localToUtc', () => {
  it('converts from the given time zone, so two admins can mean the same instant', () => {
    expect(localToUtc('2026-12-28', '16:00', 'America/Argentina/Buenos_Aires').iso).toBe(
      '2026-12-28T19:00:00.000Z',
    );
    expect(formatDateTime('2026-12-28T19:00:00.000Z', ROME)).toBe('28/12/2026 20:00 CET');
  });

  it('uses UTC+2 in summer and UTC+1 in winter', () => {
    expect(romeLocalToUtc('2026-10-18', '14:00')).toEqual({
      ok: true,
      iso: '2026-10-18T12:00:00.000Z',
      ambiguous: false,
    });
    expect(romeLocalToUtc('2026-12-18', '14:00')).toMatchObject({
      ok: true,
      iso: '2026-12-18T13:00:00.000Z',
    });
  });

  it('handles local midnight across the date change', () => {
    expect(romeLocalToUtc('2026-07-01', '00:30')).toMatchObject({
      iso: '2026-06-30T22:30:00.000Z',
    });
  });

  it('rejects the hour skipped by the spring clock change (29 Mar 2026)', () => {
    expect(romeLocalToUtc('2026-03-29', '02:30')).toEqual({
      ok: false,
      reason: 'nonexistent',
    });
    expect(romeLocalToUtc('2026-03-29', '03:00')).toMatchObject({
      ok: true,
      iso: '2026-03-29T01:00:00.000Z',
    });
  });

  it('flags the repeated hour of the autumn clock change (25 Oct 2026) and picks the first one', () => {
    expect(romeLocalToUtc('2026-10-25', '02:30')).toEqual({
      ok: true,
      iso: '2026-10-25T00:30:00.000Z',
      ambiguous: true,
    });
  });

  it('rejects malformed input and dates that do not exist', () => {
    expect(romeLocalToUtc('2026-02-31', '10:00')).toMatchObject({ ok: false, reason: 'invalid' });
    expect(romeLocalToUtc('2026-02-10', '24:00')).toMatchObject({ ok: false, reason: 'invalid' });
    expect(romeLocalToUtc('', '10:00')).toMatchObject({ ok: false, reason: 'invalid' });
  });
});

describe('formatting helpers', () => {
  it('round-trips between UTC and the form values', () => {
    const iso = '2026-10-18T12:00:00.000Z';
    expect(utcToInputs(iso, ROME)).toEqual({ date: '2026-10-18', time: '14:00' });
    expect(formatDateTime(iso, ROME)).toBe('18/10/2026 14:00 CEST');
    expect(formatUtcTime(iso)).toBe('12:00 UTC');
  });
});

describe('validateEventForm', () => {
  const valid = {
    name: '  Standard Artisan Cup ',
    date: '2026-12-18',
    time: '20:00',
    url: ' https://example.com/event ',
  };
  const now = new Date('2026-12-01T00:00:00Z');

  it('returns a trimmed payload for valid values', () => {
    const result = validateEventForm(valid, now, ROME);
    expect(result.valid).toBe(true);
    expect(result.value).toEqual({
      name: 'Standard Artisan Cup',
      starts_at: '2026-12-18T19:00:00.000Z',
      event_url: 'https://example.com/event',
    });
    expect(result.warnings).toEqual([]);
  });

  it('rejects non-http URLs, including javascript:', () => {
    expect(validateEventForm({ ...valid, url: 'javascript:alert(1)' }, now).errors.url).toBeTruthy();
    expect(validateEventForm({ ...valid, url: 'ftp://example.com' }, now).errors.url).toBeTruthy();
    expect(validateEventForm({ ...valid, url: 'https://' }, now).errors.url).toBeTruthy();
  });

  it('requires name, date and time', () => {
    const { errors } = validateEventForm({ name: ' ', date: '', time: '', url: valid.url }, now);
    expect(errors).toHaveProperty('name');
    expect(errors).toHaveProperty('date');
    expect(errors).toHaveProperty('time');
  });

  it('warns about past dates without blocking', () => {
    const result = validateEventForm({ ...valid, date: '2026-01-01' }, now);
    expect(result.valid).toBe(true);
    expect(result.warnings).toHaveLength(1);
  });
});
