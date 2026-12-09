import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app.js';
import { CANCELLATION_WINDOW_HOURS } from '../src/domain/bookings.js';

describe('booking cancellation policy', () => {
  let app: ReturnType<typeof buildApp>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    app = buildApp();
  });

  afterEach(async () => {
    await app.close();
    vi.useRealTimers();
  });

  it('requires 48 hours of notice', () => {
    expect(CANCELLATION_WINDOW_HOURS).toBe(48);
  });

  it('refuses cancellation 47 hours and 59 minutes before a booking', async () => {
    const startTime = new Date(
      Date.now() + CANCELLATION_WINDOW_HOURS * 60 * 60 * 1000 - 60 * 1000,
    ).toISOString();
    const booking = await createBooking(startTime);

    const response = await app.inject({ method: 'DELETE', url: `/bookings/${booking.id}` });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: 'Booking is within the cancellation window' });
  });

  it('allows cancellation exactly 48 hours before a booking', async () => {
    const startTime = new Date(
      Date.now() + CANCELLATION_WINDOW_HOURS * 60 * 60 * 1000,
    ).toISOString();
    const booking = await createBooking(startTime);

    const response = await app.inject({ method: 'DELETE', url: `/bookings/${booking.id}` });

    expect(response.statusCode).toBe(204);
    expect(response.body).toBe('');
  });

  it('returns 404 for an unknown booking id', async () => {
    const response = await app.inject({ method: 'DELETE', url: '/bookings/missing' });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: 'Booking not found' });
  });

  it('removes a booking at its start time and refuses cancellation', async () => {
    const startTime = new Date(Date.now() + 1).toISOString();
    const booking = await createBooking(startTime);
    vi.advanceTimersByTime(1);

    const response = await app.inject({ method: 'DELETE', url: `/bookings/${booking.id}` });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: 'Booking has already started' });

    const repeatedResponse = await app.inject({
      method: 'DELETE',
      url: `/bookings/${booking.id}`,
    });

    expect(repeatedResponse.statusCode).toBe(404);
    expect(repeatedResponse.json()).toEqual({ error: 'Booking not found' });
  });

  it.each(['create', 'cancel'] as const)(
    'expires a started booking on an unrelated %s request',
    async (operation) => {
      const startTime = new Date(Date.now() + 1).toISOString();
      const booking = await createBooking(startTime);
      vi.advanceTimersByTime(1);

      if (operation === 'create') {
        await createBooking(new Date(Date.now() + 60_000).toISOString());
      } else {
        const unrelated = await app.inject({ method: 'DELETE', url: '/bookings/missing' });
        expect(unrelated.statusCode).toBe(404);
      }

      const response = await app.inject({ method: 'DELETE', url: `/bookings/${booking.id}` });
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ error: 'Booking not found' });
    },
  );

  async function createBooking(startTime: string): Promise<{ id: string }> {
    const response = await app.inject({
      method: 'POST',
      url: '/bookings',
      payload: { roomId: 'atlas', startTime },
    });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ roomId: 'atlas', startTime });
    return response.json();
  }
});
