import { ConflictException, Injectable } from "@nestjs/common";
import type { AcquireSeatLockRequest } from "@bus360/contracts";
import { sortSeatIdsCanonical, toPostgresInt4Range } from "@bus360/seat-engine";
import { PrismaService } from "../../common/prisma/prisma.service";

/**
 * Concurrency-safe segment-aware seat locking service.
 *
 * Defense-in-depth guarantees:
 * 1. Canonical ascending ordering of `tripSeatIds` before row locking (prevents deadlocks).
 * 2. PostgreSQL `btree_gist` exclusion constraint (`seat_allocations_no_overlap_active`)
 *    translates any concurrent race into SQLSTATE `23P01` -> HTTP 409 Conflict.
 */
@Injectable()
export class SeatLockService {
  constructor(private readonly prisma: PrismaService) {}

  async acquireLock(params: {
    operatorId: string;
    holderUserId: string | null;
    idempotencyKey: string;
    request: AcquireSeatLockRequest;
    ttlSeconds: number;
  }) {
    const orderedSeatIds = sortSeatIdsCanonical(params.request.tripSeatIds);
    const pgRange = toPostgresInt4Range({
      fromSeq: params.request.fromSeq,
      toSeq: params.request.toSeq,
    });
    const expiresAtUtc = new Date(Date.now() + params.ttlSeconds * 1000);

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Lock requested trip_seat rows in deterministic order to avoid deadlocks
        const seatRows = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id
          FROM trip_seats
          WHERE trip_id = ${params.request.tripId}::uuid
            AND id = ANY(${orderedSeatIds}::uuid[])
            AND is_bookable = true
          ORDER BY id ASC
          FOR UPDATE
        `;

        if (seatRows.length !== orderedSeatIds.length) {
          throw new ConflictException("One or more requested seats are invalid or non-bookable.");
        }

        const lock = await tx.seatLock.create({
          data: {
            operatorId: params.operatorId,
            tripId: params.request.tripId,
            holderUserId: params.holderUserId,
            holderSessionId: params.request.sessionId,
            source: params.request.channel,
            idempotencyKey: params.idempotencyKey,
            status: "ACTIVE",
            expiresAtUtc,
          },
        });

        for (const seatId of orderedSeatIds) {
          await tx.$executeRaw`
            INSERT INTO seat_allocations (
              id, trip_id, trip_seat_id, segment_range,
              allocation_type, seat_lock_id, status, expires_at_utc, updated_at
            )
            VALUES (
              gen_random_uuid(),
              ${params.request.tripId}::uuid,
              ${seatId}::uuid,
              ${pgRange}::int4range,
              'LOCK',
              ${lock.id}::uuid,
              'ACTIVE',
              ${expiresAtUtc},
              NOW()
            )
          `;
        }

        return {
          lockId: lock.id,
          tripId: lock.tripId,
          seatIds: orderedSeatIds,
          segment: pgRange,
          expiresAtUtc: expiresAtUtc.toISOString(),
        };
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("23P01") || message.includes("seat_allocations_no_overlap_active")) {
        throw new ConflictException(
          "Selected seat(s) are no longer available for this route segment.",
        );
      }
      throw error;
    }
  }
}
