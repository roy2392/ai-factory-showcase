import type { FastifyInstance } from 'fastify';
import { cancelBooking, createBooking } from '../domain/bookings.js';
import { findRoom } from '../domain/rooms.js';

interface CreateBookingBody {
  roomId: string;
  startTime: string;
}

export async function bookingRoutes(app: FastifyInstance) {
  app.post<{ Body: CreateBookingBody }>(
    '/bookings',
    {
      schema: {
        body: {
          type: 'object',
          required: ['roomId', 'startTime'],
          additionalProperties: false,
          properties: {
            roomId: { type: 'string', minLength: 1 },
            startTime: { type: 'string', minLength: 1 },
          },
        },
      },
    },
    async (request, reply) => {
      const room = findRoom(request.body.roomId);
      if (!room) {
        return reply.code(404).send({ error: 'Room not found' });
      }

      const startTime = new Date(request.body.startTime);
      if (Number.isNaN(startTime.getTime())) {
        return reply.code(400).send({ error: 'Invalid startTime' });
      }

      return reply.code(201).send(createBooking(room.id, startTime));
    },
  );

  app.delete<{ Params: { id: string } }>('/bookings/:id', async (request, reply) => {
    const result = cancelBooking(request.params.id);
    if (result === 'not_found') {
      return reply.code(404).send({ error: 'Booking not found' });
    }
    if (result === 'already_started') {
      return reply.code(409).send({ error: 'Booking has already started' });
    }
    if (result === 'too_soon') {
      return reply.code(409).send({ error: 'Booking is within the cancellation window' });
    }
    return reply.code(204).send();
  });
}
