import { ForbiddenException } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../types/authenticated-user.js";
import { TenantGuard } from "./tenant.guard.js";

function actor(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "user-1",
    email: "user@example.com",
    name: "User",
    role: "TEACHER",
    schoolId: "school-a",
    schoolName: "School A",
    avatarUrl: null,
    classId: null,
    ...overrides,
  };
}

function context(
  user: AuthenticatedUser | undefined,
  headers: Record<string, unknown> = {},
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user, headers }) }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
}

function createGuard(isPublic = false) {
  const reflector = {
    getAllAndOverride: vi.fn().mockReturnValue(isPublic),
  };
  const findUnique = vi.fn(async ({ where }: { where: { slug: string } }) => {
    if (where.slug === "school-a-slug") return { id: "school-a" };
    if (where.slug === "school-b-slug") return { id: "school-b" };
    return null;
  });
  const prisma = { school: { findUnique } };
  const guard = new TenantGuard(reflector as never, prisma as never);
  return { guard, findUnique };
}

describe("TenantGuard", () => {
  it("allows public routes without a user", async () => {
    const { guard } = createGuard(true);
    await expect(guard.canActivate(context(undefined))).resolves.toBe(true);
  });

  it("allows unauthenticated requests through to the JWT guard", async () => {
    const { guard } = createGuard(false);
    await expect(guard.canActivate(context(undefined))).resolves.toBe(true);
  });

  it("rejects a teacher without a school slug", async () => {
    const { guard, findUnique } = createGuard(false);
    await expect(guard.canActivate(context(actor()))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("allows an admin without a school slug", async () => {
    const { guard, findUnique } = createGuard(false);
    await expect(
      guard.canActivate(context(actor({ role: "ADMIN" }))),
    ).resolves.toBe(true);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("allows a matching school slug", async () => {
    const { guard } = createGuard(false);
    await expect(
      guard.canActivate(context(actor(), { "x-school-slug": "  SCHOOL-A-SLUG " })),
    ).resolves.toBe(true);
  });

  it("rejects a slug that belongs to a different school", async () => {
    const { guard } = createGuard(false);
    await expect(
      guard.canActivate(context(actor(), { "x-school-slug": "school-b-slug" })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("rejects an unknown school slug", async () => {
    const { guard } = createGuard(false);
    await expect(
      guard.canActivate(context(actor(), { "x-school-slug": "unknown" })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("lets superadmins pass without querying the school", async () => {
    const { guard, findUnique } = createGuard(false);
    await expect(
      guard.canActivate(
        context(actor({ role: "SUPERADMIN" }), {
          "x-school-slug": "school-b-slug",
        }),
      ),
    ).resolves.toBe(true);
    expect(findUnique).not.toHaveBeenCalled();
  });
});
