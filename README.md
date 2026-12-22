# BUS360

> **See Your Seat. Feel Your Journey.**

Production-oriented intercity bus ticket booking, counter POS, fleet operations, offline QR verification, and 3D seat-selection platform built initially for **Star Line Special Limited** (Bangladesh) with a multi-operator-ready architecture.

## Monorepo Layout

```text
bus360/
├── apps/
│   ├── api/            # NestJS modular API, WebSocket gateway, BullMQ worker, Prisma schema
│   ├── web-passenger/  # React + TypeScript + Tailwind + R3F 3D cabin viewer (w/ 2D fallback)
│   └── web-ops/        # Role-aware operations shell (Admin, Counter POS, Ticket Checker PWA)
├── packages/
│   ├── contracts/      # Shared Zod schemas, enums, DTO types, RBAC permissions, QR specs
│   └── seat-engine/    # Pure segment-overlap math, layout validation, Ed25519 QR helpers + tests
├── docker-compose.yml  # Local PostgreSQL 16, Redis 7, MinIO (S3), Mailpit
└── .github/workflows/  # CI pipeline
```

## Important Notice on Operator Data

This foundation **does not hardcode or assume** Star Line Special Limited's actual bus seat layouts, cabin dimensions, fleet counts, routes, stops, fare matrices, brand colors, or legal/VAT details. All of those are strictly data-driven via `SeatLayoutTemplate`, `Route`, `FareMatrix`, and `OperatorSettings` once verified during Phase 0 discovery.

## Quick Start (Local)

```bash
cp .env.example .env
pnpm install
pnpm infra:up
pnpm db:generate
# Once Postgres is healthy, apply schema & structural migrations:
pnpm --filter @bus360/api exec prisma db push
pnpm db:seed
pnpm test
pnpm build
```

Run services in separate terminals:

```bash
pnpm dev:api        # http://localhost:4000/api/v1 (Swagger: /api/docs)
pnpm dev:worker     # BullMQ background job processor
pnpm dev:passenger  # http://localhost:5173
pnpm dev:ops        # http://localhost:5174
```
