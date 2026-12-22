import { PrismaClient, RoleCode, OperatorStatus } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Minimal structural seed ONLY.
 * Strictly avoids fabricating bus seat layouts, routes, fares, or company legal details.
 * Those must be loaded via Admin portal or verified discovery seed files.
 */
const PERMISSIONS: Array<{ code: string; description: string }> = [
  { code: "trips:read", description: "Search trips and inspect seat maps" },
  { code: "trips:write", description: "Create, modify, swap bus, or cancel trips" },
  { code: "fleet:read", description: "View buses, bus classes, and layout templates" },
  { code: "fleet:write", description: "Create/edit bus classes, layout templates, and buses" },
  { code: "routes:read", description: "View stops, routes, counters, and fare matrices" },
  { code: "routes:write", description: "Manage stops, routes, counters, and fare matrices" },
  { code: "bookings:create_online", description: "Lock and book online seats as passenger" },
  { code: "bookings:create_counter", description: "Sell walk-in tickets at assigned counter" },
  { code: "bookings:read_own", description: "Read own bookings and tickets" },
  { code: "bookings:read_all", description: "Read all bookings for operator" },
  { code: "bookings:sell_quota", description: "Sell COUNTER_ONLY quota seats" },
  { code: "shifts:manage_own", description: "Open and close own counter shift" },
  { code: "shifts:review", description: "Review counter shift cash reconciliation" },
  { code: "refunds:request", description: "Request booking cancellation or refund" },
  { code: "refunds:approve", description: "Approve and settle refunds" },
  { code: "tickets:scan", description: "Verify QR codes and mark boarding on assigned trips" },
  { code: "manifests:read_assigned", description: "View passenger manifest for assigned trips" },
  { code: "manifests:read_all", description: "View full trip manifests" },
  { code: "reports:read_operator", description: "View operator financial & settlement reports" },
  { code: "staff:manage", description: "Manage operator staff roles and counters" },
  { code: "audit:read", description: "Read immutable audit logs" },
  { code: "operators:manage_platform", description: "Cross-operator SaaS administration" },
];

const ROLE_DEFINITIONS: Array<{
  code: RoleCode;
  name: string;
  description: string;
  permissions: string[];
}> = [
  {
    code: RoleCode.PASSENGER,
    name: "Passenger",
    description: "End-customer booking and viewing own tickets",
    permissions: ["trips:read", "bookings:create_online", "bookings:read_own", "refunds:request"],
  },
  {
    code: RoleCode.COUNTER_OPERATOR,
    name: "Counter Operator",
    description: "Physical counter staff selling walk-in tickets within a cash shift",
    permissions: [
      "trips:read",
      "routes:read",
      "bookings:create_counter",
      "bookings:sell_quota",
      "shifts:manage_own",
      "refunds:request",
    ],
  },
  {
    code: RoleCode.COUNTER_SUPERVISOR,
    name: "Counter Supervisor",
    description: "Reviews shift cash variance and handles counter refund requests",
    permissions: [
      "trips:read",
      "routes:read",
      "bookings:create_counter",
      "bookings:sell_quota",
      "shifts:manage_own",
      "shifts:review",
      "refunds:request",
      "manifests:read_assigned",
    ],
  },
  {
    code: RoleCode.TICKET_CHECKER,
    name: "Ticket Checker",
    description: "Boarding verifier scanning signed QR tickets online/offline",
    permissions: ["tickets:scan", "manifests:read_assigned"],
  },
  {
    code: RoleCode.OPERATOR_ADMIN,
    name: "Operator Admin",
    description: "Full operational, fleet, route, financial, and staff administrator",
    permissions: PERMISSIONS.map((p) => p.code).filter((c) => c !== "operators:manage_platform"),
  },
  {
    code: RoleCode.PLATFORM_SUPER_ADMIN,
    name: "Platform Super Admin",
    description: "Future multi-operator BUS360 platform administration",
    permissions: PERMISSIONS.map((p) => p.code),
  },
];

async function main() {
  console.log("Seeding BUS360 permissions...");
  const permissionMap = new Map<string, string>();
  for (const perm of PERMISSIONS) {
    const record = await prisma.permission.upsert({
      where: { code: perm.code },
      update: { description: perm.description },
      create: perm,
    });
    permissionMap.set(record.code, record.id);
  }

  console.log("Seeding BUS360 roles and role-permission mappings...");
  for (const roleDef of ROLE_DEFINITIONS) {
    const role = await prisma.role.upsert({
      where: { code: roleDef.code },
      update: { name: roleDef.name, description: roleDef.description },
      create: {
        code: roleDef.code,
        name: roleDef.name,
        description: roleDef.description,
      },
    });

    for (const permCode of roleDef.permissions) {
      const permId = permissionMap.get(permCode);
      if (!permId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permId } },
        update: {},
        create: { roleId: role.id, permissionId: permId },
      });
    }
  }

  const operatorCode = process.env.INITIAL_OPERATOR_CODE ?? "STARLINE_BD";
  const operatorName = process.env.INITIAL_OPERATOR_NAME ?? "Star Line Special Limited";
  const operatorTimezone = process.env.INITIAL_OPERATOR_TIMEZONE ?? "Asia/Dhaka";
  const operatorCurrency = process.env.INITIAL_OPERATOR_CURRENCY ?? "BDT";

  console.log(`Ensuring initial operator placeholder: ${operatorName} (${operatorCode})...`);
  const operator = await prisma.operator.upsert({
    where: { code: operatorCode },
    update: {},
    create: {
      code: operatorCode,
      name: operatorName,
      timezone: operatorTimezone,
      currency: operatorCurrency,
      status: OperatorStatus.ONBOARDING,
    },
  });

  await prisma.operatorSetting.upsert({
    where: { operatorId: operator.id },
    update: {},
    create: {
      operatorId: operator.id,
      activeQrKid: process.env.QR_SIGNING_KID ?? "k1-dev",
    },
  });

  console.log("Seed complete (no bus seat layouts, routes, or fares assumed).");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
