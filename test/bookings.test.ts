import { describe, expect, it } from 'vitest';
import { CANCELLATION_WINDOW_HOURS } from '../src/domain/bookings.js';

describe('booking cancellation policy', () => {
  it('requires 48 hours of notice', () => {
    expect(CANCELLATION_WINDOW_HOURS).toBe(48);
  });
});
