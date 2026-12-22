import "reflect-metadata";
import { loadEnv } from "./common/config/env";

/**
 * Dedicated background worker entrypoint (BullMQ queues wired in Phases 2 & 3).
 * Queues: seat-lock-expiry, payment-reconciliation, notifications, trip-generation, documents, settlement-reports.
 */
async function bootstrapWorker() {
  const env = loadEnv();
  console.log(
    `[BUS360 Worker] Initialized in ${env.NODE_ENV} mode (Redis target: ${env.REDIS_URL}).`,
  );
  console.log("[BUS360 Worker] Queues registered as scaffolding for Phases 2-3.");
}

bootstrapWorker().catch((err) => {
  console.error("Failed to start BUS360 Worker:", err);
  process.exit(1);
});
