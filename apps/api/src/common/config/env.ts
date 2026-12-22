import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "staging", "production"]).default("development"),
  API_PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGINS: z.string().default("http://localhost:5173,http://localhost:5174"),
  DATABASE_URL: z.string().min(1).optional(),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  QR_SIGNING_KID: z.string().default("k1-dev"),
  QR_PRIVATE_KEY_PEM: z.string().optional(),
  QR_PUBLIC_KEY_PEM: z.string().optional(),
  SSLCOMMERZ_STORE_ID: z.string().optional(),
  SSLCOMMERZ_STORE_PASSWORD: z.string().optional(),
  SSLCOMMERZ_IS_SANDBOX: z.coerce.boolean().default(true),
  SSLCOMMERZ_SUCCESS_URL: z.string().optional(),
  SSLCOMMERZ_FAIL_URL: z.string().optional(),
  SSLCOMMERZ_CANCEL_URL: z.string().optional(),
  SSLCOMMERZ_IPN_URL: z.string().optional(),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(): AppEnv {
  return EnvSchema.parse(process.env);
}
