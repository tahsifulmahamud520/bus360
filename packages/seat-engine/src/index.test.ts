import { describe, expect, it } from "vitest";
import {
  isValidSegmentRange,
  resolveSeatVisualStatus,
  segmentsOverlap,
  sortSeatIdsCanonical,
  toPostgresInt4Range,
  validateSeatLayoutTemplate,
} from "./index.js";

describe("segment overlap math", () => {
  it("detects overlapping multi-stop segments", () => {
    expect(segmentsOverlap({ fromSeq: 0, toSeq: 3 }, { fromSeq: 1, toSeq: 4 })).toBe(true);
    expect(segmentsOverlap({ fromSeq: 0, toSeq: 2 }, { fromSeq: 1, toSeq: 2 })).toBe(true);
  });

  it("allows adjacent non-overlapping segments on the same seat", () => {
    expect(segmentsOverlap({ fromSeq: 0, toSeq: 2 }, { fromSeq: 2, toSeq: 5 })).toBe(false);
    expect(segmentsOverlap({ fromSeq: 3, toSeq: 4 }, { fromSeq: 0, toSeq: 3 })).toBe(false);
  });

  it("validates ranges and formats PostgreSQL int4range", () => {
    expect(isValidSegmentRange({ fromSeq: 2, toSeq: 2 })).toBe(false);
    expect(isValidSegmentRange({ fromSeq: -1, toSeq: 2 })).toBe(false);
    expect(toPostgresInt4Range({ fromSeq: 1, toSeq: 4 })).toBe("[1,4)");
  });
});

describe("resolveSeatVisualStatus", () => {
  const base = {
    tripSeatId: "seat-a1",
    isBookable: true,
    quotaType: "PUBLIC" as const,
    channel: "ONLINE" as const,
    requestedSegment: { fromSeq: 0, toSeq: 2 },
    selectedSeatIds: new Set<string>(),
    nowMs: Date.parse("2026-12-22T12:00:00Z"),
  };

  it("ignores expired locks and marks seat available", () => {
    const status = resolveSeatVisualStatus({
      ...base,
      allocations: [
        {
          tripSeatId: "seat-a1",
          segment: { fromSeq: 0, toSeq: 3 },
          type: "LOCK",
          status: "ACTIVE",
          expiresAtIso: "2026-12-22T11:59:59Z",
        },
      ],
    });
    expect(status).toBe("AVAILABLE");
  });

  it("returns AVAILABLE for adjacent segment booking", () => {
    const status = resolveSeatVisualStatus({
      ...base,
      allocations: [
        {
          tripSeatId: "seat-a1",
          segment: { fromSeq: 2, toSeq: 5 },
          type: "BOOKING",
          status: "ACTIVE",
        },
      ],
    });
    expect(status).toBe("AVAILABLE");
  });

  it("blocks COUNTER_ONLY quota for online channel while allowing counter sales", () => {
    expect(
      resolveSeatVisualStatus({ ...base, quotaType: "COUNTER_ONLY", allocations: [] }),
    ).toBe("COUNTER_ONLY");
    expect(
      resolveSeatVisualStatus({
        ...base,
        quotaType: "COUNTER_ONLY",
        channel: "COUNTER",
        allocations: [],
      }),
    ).toBe("AVAILABLE");
  });
});

describe("validateSeatLayoutTemplate", () => {
  it("accepts a valid minimal layout and counts bookable seats", () => {
    const result = validateSeatLayoutTemplate({
      name: "Generic Test Layout",
      version: 1,
      deckCount: 1,
      gridRows: 2,
      gridCols: 3,
      cabinDimensions: { widthM: 2.5, lengthM: 12, heightM: 2.1, hasRoofCutaway: true },
      decks: [
        {
          deckNumber: 1,
          label: "Main Deck",
          elevationY: 0,
          widthM: 2.5,
          lengthM: 12,
          seats: [
            {
              seatCode: "S1",
              seatType: "SEATER",
              gridRow: 0,
              gridCol: 0,
              posX: -0.7,
              posY: 0,
              posZ: 0,
              yawDeg: 0,
              isBookable: true,
              isWindow: true,
              isAisle: false,
            },
            {
              seatCode: "DRV",
              seatType: "DRIVER",
              gridRow: 0,
              gridCol: 2,
              posX: 0.7,
              posY: 0,
              posZ: -1.5,
              yawDeg: 0,
              isBookable: false,
              isWindow: true,
              isAisle: false,
            },
          ],
        },
      ],
    });

    expect(result.valid).toBe(true);
    expect(result.bookableSeatCount).toBe(1);
  });

  it("rejects duplicate seat codes and bookable driver positions", () => {
    const result = validateSeatLayoutTemplate({
      name: "Invalid Layout",
      version: 1,
      deckCount: 1,
      gridRows: 2,
      gridCols: 2,
      cabinDimensions: { widthM: 2.5, lengthM: 10, heightM: 2, hasRoofCutaway: true },
      decks: [
        {
          deckNumber: 1,
          label: "Main",
          elevationY: 0,
          widthM: 2.5,
          lengthM: 10,
          seats: [
            {
              seatCode: "S1",
              seatType: "DRIVER",
              gridRow: 0,
              gridCol: 0,
              posX: 0,
              posY: 0,
              posZ: 0,
              yawDeg: 0,
              isBookable: true,
              isWindow: false,
              isAisle: false,
            },
            {
              seatCode: "S1",
              seatType: "SEATER",
              gridRow: 0,
              gridCol: 0,
              posX: 0,
              posY: 0,
              posZ: 1,
              yawDeg: 0,
              isBookable: true,
              isWindow: false,
              isAisle: false,
            },
          ],
        },
      ],
    });

    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(2);
  });
});

describe("sortSeatIdsCanonical", () => {
  it("deduplicates and sorts seat IDs deterministically", () => {
    expect(sortSeatIdsCanonical(["c", "a", "b", "a"])).toEqual(["a", "b", "c"]);
  });
});
