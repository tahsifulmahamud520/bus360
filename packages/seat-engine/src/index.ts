import type {
  BookingChannel,
  SeatLayoutTemplateDto,
  SeatQuotaType,
  SeatVisualStatus,
} from "@bus360/contracts";

/**
 * Half-open segment interval [fromSeq, toSeq).
 * Matches PostgreSQL int4range(from_seq, to_seq, '[)') semantics.
 */
export interface SegmentRange {
  fromSeq: number;
  toSeq: number;
}

export function isValidSegmentRange(range: SegmentRange): boolean {
  return (
    Number.isInteger(range.fromSeq) &&
    Number.isInteger(range.toSeq) &&
    range.fromSeq >= 0 &&
    range.toSeq > range.fromSeq
  );
}

/**
 * Returns true iff [a.fromSeq, a.toSeq) and [b.fromSeq, b.toSeq) overlap.
 * Adjacent segments such as [0, 2) and [2, 4) do NOT overlap (same seat can be resold).
 */
export function segmentsOverlap(a: SegmentRange, b: SegmentRange): boolean {
  if (!isValidSegmentRange(a) || !isValidSegmentRange(b)) {
    throw new Error("Invalid segment range provided");
  }
  return a.fromSeq < b.toSeq && b.fromSeq < a.toSeq;
}

export function toPostgresInt4Range(range: SegmentRange): string {
  if (!isValidSegmentRange(range)) {
    throw new Error(`Invalid segment range: [${range.fromSeq}, ${range.toSeq})`);
  }
  return `[${range.fromSeq},${range.toSeq})`;
}

export interface AllocationSnapshot {
  tripSeatId: string;
  segment: SegmentRange;
  type: "LOCK" | "BOOKING";
  status: "ACTIVE" | "RELEASED" | "CANCELLED";
  expiresAtIso?: string | null;
}

/**
 * Resolves the UI status of a seat for a requested journey segment & booking channel.
 */
export function resolveSeatVisualStatus(params: {
  tripSeatId: string;
  isBookable: boolean;
  quotaType: SeatQuotaType;
  channel: BookingChannel;
  requestedSegment: SegmentRange;
  allocations: AllocationSnapshot[];
  selectedSeatIds: ReadonlySet<string>;
  nowMs?: number;
}): SeatVisualStatus {
  if (!params.isBookable || params.quotaType === "BLOCKED") {
    return "BLOCKED";
  }

  if (params.selectedSeatIds.has(params.tripSeatId)) {
    return "SELECTED";
  }

  const now = params.nowMs ?? Date.now();
  const overlapping = params.allocations.filter((alloc) => {
    if (alloc.tripSeatId !== params.tripSeatId || alloc.status !== "ACTIVE") {
      return false;
    }
    if (alloc.type === "LOCK" && alloc.expiresAtIso) {
      if (Date.parse(alloc.expiresAtIso) <= now) {
        return false;
      }
    }
    return segmentsOverlap(alloc.segment, params.requestedSegment);
  });

  if (overlapping.some((a) => a.type === "BOOKING")) {
    return "BOOKED";
  }
  if (overlapping.some((a) => a.type === "LOCK")) {
    return "LOCKED_BY_OTHER";
  }

  if (params.quotaType === "VIP_HOLD") {
    return "VIP_HOLD";
  }
  if (params.quotaType === "COUNTER_ONLY" && params.channel === "ONLINE") {
    return "COUNTER_ONLY";
  }

  return "AVAILABLE";
}

export interface LayoutValidationResult {
  valid: boolean;
  errors: string[];
  bookableSeatCount: number;
}

/**
 * Validates any operator-supplied SeatLayoutTemplate before saving or rendering.
 */
export function validateSeatLayoutTemplate(
  template: SeatLayoutTemplateDto,
): LayoutValidationResult {
  const errors: string[] = [];
  let bookableSeatCount = 0;

  if (template.decks.length !== template.deckCount) {
    errors.push(
      `deckCount (${template.deckCount}) must match decks array length (${template.decks.length})`,
    );
  }

  const deckNumbers = new Set<number>();
  for (const deck of template.decks) {
    if (deckNumbers.has(deck.deckNumber)) {
      errors.push(`Duplicate deckNumber: ${deck.deckNumber}`);
    }
    deckNumbers.add(deck.deckNumber);

    const seatCodes = new Set<string>();
    const occupiedCells = new Set<string>();

    for (const seat of deck.seats) {
      if (seatCodes.has(seat.seatCode)) {
        errors.push(`Deck ${deck.deckNumber}: duplicate seatCode "${seat.seatCode}"`);
      }
      seatCodes.add(seat.seatCode);

      if (seat.gridRow >= template.gridRows || seat.gridCol >= template.gridCols) {
        errors.push(
          `Deck ${deck.deckNumber}: seat "${seat.seatCode}" exceeds grid bounds (${template.gridRows}x${template.gridCols})`,
        );
      }

      const cellKey = `${seat.gridRow}:${seat.gridCol}`;
      if (occupiedCells.has(cellKey)) {
        errors.push(
          `Deck ${deck.deckNumber}: overlapping grid cell ${cellKey} at seat "${seat.seatCode}"`,
        );
      }
      occupiedCells.add(cellKey);

      if (seat.isBookable) {
        if (seat.seatType !== "SEATER" && seat.seatType !== "SLEEPER") {
          errors.push(
            `Deck ${deck.deckNumber}: non-passenger element "${seat.seatCode}" (${seat.seatType}) cannot be bookable`,
          );
        } else {
          bookableSeatCount += 1;
        }
      }
    }
  }

  if (bookableSeatCount === 0) {
    errors.push("Layout template must contain at least one bookable seat");
  }

  return {
    valid: errors.length === 0,
    errors,
    bookableSeatCount,
  };
}

/**
 * Canonical lock ordering helper to prevent PostgreSQL deadlocks.
 */
export function sortSeatIdsCanonical(tripSeatIds: string[]): string[] {
  return [...new Set(tripSeatIds)].sort((a, b) => a.localeCompare(b));
}
