-- ============================================================================
-- BUS360 PostgreSQL Hard Constraints & Partial Indexes
-- Run idempotently after initial Prisma schema migration/push.
-- Enforces double-booking impossibility and money/segment invariants at DB level.
-- ============================================================================

-- 1. Enable btree_gist so UUID/equality columns can combine with int4range overlap
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 2. Critical Exclusion Constraint: prevents overlapping ACTIVE locks/bookings
--    on the same (trip_id, trip_seat_id) and stop segment_range [from_seq, to_seq)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'seat_allocations_no_overlap_active'
      AND conrelid = 'public.seat_allocations'::regclass
  ) THEN
    ALTER TABLE public.seat_allocations
      ADD CONSTRAINT seat_allocations_no_overlap_active
      EXCLUDE USING gist (
        trip_id WITH =,
        trip_seat_id WITH =,
        segment_range WITH &&
      )
      WHERE (status = 'ACTIVE');
  END IF;
END $$;

-- 3. Range validity & financial integrity CHECK constraints (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'seat_allocations_segment_nonempty'
  ) THEN
    ALTER TABLE public.seat_allocations
      ADD CONSTRAINT seat_allocations_segment_nonempty
      CHECK (NOT isempty(segment_range) AND lower(segment_range) >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_seq_valid'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_seq_valid
      CHECK (from_seq >= 0 AND to_seq > from_seq);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_amounts_nonnegative'
  ) THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_amounts_nonnegative
      CHECK (
        subtotal_poisha >= 0
        AND discount_poisha >= 0
        AND fee_poisha >= 0
        AND vat_poisha >= 0
        AND total_poisha >= 0
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fare_matrices_positive_amount'
  ) THEN
    ALTER TABLE public.fare_matrices
      ADD CONSTRAINT fare_matrices_positive_amount
      CHECK (base_fare_poisha > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'payment_tx_positive_amount'
  ) THEN
    ALTER TABLE public.payment_transactions
      ADD CONSTRAINT payment_tx_positive_amount
      CHECK (amount_poisha > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ledger_positive_amount'
  ) THEN
    ALTER TABLE public.ledger_entries
      ADD CONSTRAINT ledger_positive_amount
      CHECK (amount_poisha > 0);
  END IF;
END $$;

-- 4. Partial hot-path indexes for high-concurrency lock expiry & payment reconciliation
CREATE INDEX IF NOT EXISTS seat_allocations_active_expiry_idx
  ON public.seat_allocations (expires_at_utc)
  WHERE status = 'ACTIVE' AND allocation_type = 'LOCK' AND expires_at_utc IS NOT NULL;

CREATE INDEX IF NOT EXISTS payment_tx_pending_reconcile_idx
  ON public.payment_transactions (initiated_at_utc)
  WHERE status IN ('INITIATED', 'PENDING');

CREATE INDEX IF NOT EXISTS bookings_pending_payment_idx
  ON public.bookings (created_at)
  WHERE status = 'PENDING_PAYMENT';
