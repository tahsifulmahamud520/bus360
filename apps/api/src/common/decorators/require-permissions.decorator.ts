import { SetMetadata } from "@nestjs/common";

export const PERMISSIONS_KEY = "bus360_permissions";

/**
 * Declarative permission metadata for NestJS RBAC guards.
 */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
