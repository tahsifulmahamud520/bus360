import { useState } from "react";
import { LayoutDashboard, QrCode, Store } from "lucide-react";
import type { RoleCode } from "@bus360/contracts";

type WorkspaceTab = Extract<RoleCode, "OPERATOR_ADMIN" | "COUNTER_OPERATOR" | "TICKET_CHECKER">;

const WORKSPACES: Array<{
  role: WorkspaceTab;
  title: string;
  subtitle: string;
  plannedPhase: string;
  icon: typeof LayoutDashboard;
  capabilities: string[];
}> = [
  {
    role: "OPERATOR_ADMIN",
    title: "Operator Admin Portal",
    subtitle: "Fleet, 3D seat templates, routes, fares, schedules, refunds & audit",
    plannedPhase: "Phase 1–2",
    icon: LayoutDashboard,
    capabilities: [
      "Bus classes & versioned SeatLayoutTemplate builder",
      "Routes, stops, fare matrices & Eid festival overrides",
      "Schedule generator, bus swap remap & trip cancellations",
      "Financial ledger reconciliation & RBAC management",
    ],
  },
  {
    role: "COUNTER_OPERATOR",
    title: "Counter Operator POS",
    subtitle: "Keyboard-first walk-in sales, shift cash float & thermal receipt printing",
    plannedPhase: "Phase 2",
    icon: Store,
    capabilities: [
      "Cash shift open/close with expected vs. counted reconciliation",
      "Fast 2D seat selection with COUNTER_ONLY quota access",
      "58mm/80mm ESC/POS thermal receipt layout",
      "Offline-resilient idempotency key booking requests",
    ],
  },
  {
    role: "TICKET_CHECKER",
    title: "Ticket Checker PWA",
    subtitle: "Mobile camera QR verification with full offline manifest & sync",
    plannedPhase: "Phase 3",
    icon: QrCode,
    capabilities: [
      "Offline Ed25519 signature verification against cached public key",
      "Encrypted IndexedDB trip manifest & revoked JTI blacklist",
      "Audio/haptic VALID / DUPLICATE / WRONG TRIP alerts",
      "FIRST_SCAN_WINS conflict resolution on reconnect",
    ],
  },
];

export function App() {
  const [activeRole, setActiveRole] = useState<WorkspaceTab>("OPERATOR_ADMIN");
  const current = WORKSPACES.find((w) => w.role === activeRole) ?? WORKSPACES[0]!;
  const Icon = current.icon;

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 px-6 py-4">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-white">
            BUS<span className="text-sky-400">360</span>{" "}
            <span className="font-normal text-slate-400">/ Operations</span>
          </h1>
          <p className="text-xs text-slate-500">Role-aware shell wired to @bus360/contracts</p>
        </div>

        <nav className="flex gap-2">
          {WORKSPACES.map((ws) => (
            <button
              key={ws.role}
              type="button"
              onClick={() => setActiveRole(ws.role)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                ws.role === activeRole
                  ? "bg-sky-600 text-white"
                  : "border border-slate-700 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {ws.title.replace(" Portal", "").replace(" Operator", "")}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 items-center p-6">
        <section className="w-full rounded-2xl border border-slate-800 bg-slate-900 p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-sky-500/15 p-3 text-sky-400">
                <Icon className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-white">{current.title}</h2>
                <p className="text-sm text-slate-400">{current.subtitle}</p>
              </div>
            </div>
            <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-300">
              Target: {current.plannedPhase}
            </span>
          </div>

          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {current.capabilities.map((cap) => (
              <li
                key={cap}
                className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-sm text-slate-300"
              >
                {cap}
              </li>
            ))}
          </ul>

          <p className="mt-6 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            Awaiting Phase 0 Operator Discovery data (fleet layouts, routes, fare matrices,
            counters, thermal printer models) before enabling live operational forms.
          </p>
        </section>
      </main>
    </div>
  );
}
