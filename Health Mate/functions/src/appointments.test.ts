import { describe, expect, it } from 'vitest';
import { isNoShowEligible, isSlotClaimable } from './appointments';

describe('Appointment slot and no-show rules', () => {
  it('only allows claiming open slots (atomic double-booking guard)', () => {
    expect(isSlotClaimable('open')).toBe(true);
    expect(isSlotClaimable('booked')).toBe(false);
    expect(isSlotClaimable(undefined)).toBe(false);
  });

  it('marks no-show only 30+ minutes after confirmed slot start', () => {
    const start = '2026-12-11T10:00:00.000Z';
    const startMs = new Date(start).getTime();

    expect(isNoShowEligible(start, startMs + 29 * 60_000, 'confirmed')).toBe(false);
    expect(isNoShowEligible(start, startMs + 30 * 60_000, 'confirmed')).toBe(true);
    expect(isNoShowEligible(start, startMs + 45 * 60_000, 'cancelled')).toBe(false);
  });
});
