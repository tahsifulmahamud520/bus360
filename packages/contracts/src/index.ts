import { z } from "zod";

// ============================================================================
// Core Platform Enums
// ============================================================================

export const RoleCodeSchema = z.enum([
  "PASSENGER",
  "COUNTER_OPERATOR",
  "COUNTER_SUPERVISOR",
  "OPERATOR_ADMIN",
  "TICKET_CHECKER",
  "PLATFORM_SUPER_ADMIN",
]);
export type RoleCode = z.infer<typeof RoleCodeSchema>;

export const SeatElementTypeSchema = z.enum([
  "SEATER",
  "SLEEPER",
  "DRIVER",
  "DOOR",
  "STAIRS",
  "AISLE_VOID",
  "TOILET",
]);
export type SeatElementType = z.infer<typeof SeatElementTypeSchema>;

export const SeatQuotaTypeSchema = z.enum([
  "PUBLIC",
  "COUNTER_ONLY",
  "VIP_HOLD",
  "BLOCKED",
]);
export type SeatQuotaType = z.infer<typeof SeatQuotaTypeSchema>;

export const SeatVisualStatusSchema = z.enum([
  "AVAILABLE",
  "SELECTED",
  "LOCKED_BY_OTHER",
  "BOOKED",
  "COUNTER_ONLY",
  "VIP_HOLD",
  "BLOCKED",
]);
export type SeatVisualStatus = z.infer<typeof SeatVisualStatusSchema>;

export const BookingChannelSchema = z.enum(["ONLINE", "COUNTER"]);
export type BookingChannel = z.infer<typeof BookingChannelSchema>;

export const PaymentProviderSchema = z.enum([
  "SSLCOMMERZ",
  "BKASH_DIRECT",
  "NAGAD_DIRECT",
  "CASH",
  "MANUAL_BANK",
]);
export type PaymentProvider = z.infer<typeof PaymentProviderSchema>;

// ============================================================================
// Currency Helpers (Integer Poisha: 1 BDT = 100 poisha)
// ============================================================================

export function bdtToPoisha(bdt: number): number {
  return Math.round(bdt * 100);
}

export function formatBdtFromPoisha(poisha: number, locale: "en" | "bn-BD" = "en"): string {
  const bdt = poisha / 100;
  const formatted = new Intl.NumberFormat(locale === "bn-BD" ? "bn-BD" : "en-BD", {
    minimumFractionDigits: Number.isInteger(bdt) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(bdt);
  return `৳${formatted}`;
}

// ============================================================================
// Data-Driven Seat Layout Specification (Shared by DB, 2D Map, and 3D R3F)
// ============================================================================

export const CabinDimensionsSchema = z.object({
  widthM: z.number().positive(),
  lengthM: z.number().positive(),
  heightM: z.number().positive(),
  aisleWidthM: z.number().positive().optional(),
  hasRoofCutaway: z.boolean().default(true),
});
export type CabinDimensions = z.infer<typeof CabinDimensionsSchema>;

export const TemplateSeatSchema = z.object({
  seatCode: z.string().min(1).max(16),
  seatType: SeatElementTypeSchema,
  gridRow: z.number().int().min(0),
  gridCol: z.number().int().min(0),
  posX: z.number(),
  posY: z.number(),
  posZ: z.number(),
  yawDeg: z.number().default(0),
  isBookable: z.boolean().default(true),
  isWindow: z.boolean().default(false),
  isAisle: z.boolean().default(false),
  attributes: z.record(z.unknown()).optional(),
});
export type TemplateSeatDto = z.infer<typeof TemplateSeatSchema>;

export const TemplateDeckSchema = z.object({
  deckNumber: z.number().int().min(1).max(2),
  label: z.string().min(1).max(40),
  elevationY: z.number().default(0),
  widthM: z.number().positive(),
  lengthM: z.number().positive(),
  seats: z.array(TemplateSeatSchema).min(1),
});
export type TemplateDeckDto = z.infer<typeof TemplateDeckSchema>;

export const SeatLayoutTemplateSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2).max(100),
  busClassId: z.string().uuid().optional(),
  version: z.number().int().min(1).default(1),
  deckCount: z.number().int().min(1).max(2),
  gridRows: z.number().int().min(1).max(40),
  gridCols: z.number().int().min(1).max(10),
  cabinDimensions: CabinDimensionsSchema,
  decks: z.array(TemplateDeckSchema).min(1).max(2),
});
export type SeatLayoutTemplateDto = z.infer<typeof SeatLayoutTemplateSchema>;

// ============================================================================
// Booking & Seat Lock API Contracts
// ============================================================================

export const AcquireSeatLockRequestSchema = z.object({
  tripId: z.string().uuid(),
  tripSeatIds: z.array(z.string().uuid()).min(1).max(10),
  fromSeq: z.number().int().min(0),
  toSeq: z.number().int().min(1),
  sessionId: z.string().min(8).max(128),
  channel: BookingChannelSchema.default("ONLINE"),
});
export type AcquireSeatLockRequest = z.infer<typeof AcquireSeatLockRequestSchema>;

// ============================================================================
// Compact Ed25519 QR Ticket Payload (No Sensitive PII)
// ============================================================================

export const QrTicketPayloadSchema = z.object({
  v: z.literal(1),
  tid: z.string().min(1), // ticket short ID / UUID
  trp: z.string().min(1), // trip ID
  op: z.string().min(1),  // operator code/ID
  st: z.string().min(1),  // seat code
  sg: z.tuple([z.number().int().min(0), z.number().int().min(1)]), // [fromSeq, toSeq)
  jti: z.string().min(8), // unique revocation identifier
  iat: z.number().int(),  // issued epoch seconds
  exp: z.number().int(),  // expiry epoch seconds
  kid: z.string().min(1), // signing key ID
});
export type QrTicketPayload = z.infer<typeof QrTicketPayloadSchema>;

// ============================================================================
// Standardized API Error Codes
// ============================================================================

export const ApiErrorCode = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  TENANT_SCOPE_VIOLATION: "TENANT_SCOPE_VIOLATION",
  NOT_FOUND: "NOT_FOUND",
  SEAT_CONFLICT: "SEAT_CONFLICT",
  LOCK_EXPIRED: "LOCK_EXPIRED",
  PAYMENT_VERIFICATION_FAILED: "PAYMENT_VERIFICATION_FAILED",
  IDEMPOTENCY_CONFLICT: "IDEMPOTENCY_CONFLICT",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;
export type ApiErrorCodeType = (typeof ApiErrorCode)[keyof typeof ApiErrorCode];
