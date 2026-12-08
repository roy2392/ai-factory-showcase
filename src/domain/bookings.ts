import { randomUUID } from 'node:crypto';

export const CANCELLATION_WINDOW_HOURS = 48;

export interface Booking {
  readonly id: string;
  readonly roomId: string;
  readonly startTime: string;
}

const cancellationWindowMs = CANCELLATION_WINDOW_HOURS * 60 * 60 * 1000;
const bookings = new Map<string, { booking: Booking; startsAt: number }>();

export function createBooking(roomId: string, startTime: Date): Booking {
  removeStartedBookings(Date.now());
  const booking = {
    id: randomUUID(),
    roomId,
    startTime: startTime.toISOString(),
  };
  bookings.set(booking.id, { booking, startsAt: startTime.getTime() });
  return { ...booking };
}

export function cancelBooking(
  id: string,
  now = Date.now(),
): 'not_found' | 'already_started' | 'too_soon' | 'cancelled' {
  const stored = bookings.get(id);
  removeStartedBookings(now);
  if (!stored) {
    return 'not_found';
  }
  if (stored.startsAt <= now) {
    return 'already_started';
  }
  if (stored.startsAt - now < cancellationWindowMs) {
    return 'too_soon';
  }
  bookings.delete(id);
  return 'cancelled';
}

function removeStartedBookings(now: number): void {
  for (const [id, stored] of bookings) {
    if (stored.startsAt <= now) {
      bookings.delete(id);
    }
  }
}
