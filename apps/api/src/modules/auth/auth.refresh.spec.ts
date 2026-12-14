import { describe, expect, it, vi } from "vitest";

import { AuthService } from "./auth.service.js";

function serviceWithRefreshToken(stored: Record<string, unknown> | null) {
  const updateMany = vi.fn(async () => ({ count: 1 }));
  const prisma = {
    refreshToken: {
      findUnique: async () => stored,
      updateMany,
    },
  };

  return {
    service: new AuthService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
    ),
    updateMany,
  };
}

function storedToken(overrides: Record<string, unknown> = {}) {
  return {
    id: "token-1",
    userId: "user-1",
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    user: { status: "ACTIVE", school: null, class: null },
    ...overrides,
  };
}

describe("AuthService refresh rotation", () => {
  it("rejects an expired refresh token", async () => {
    const { service } = serviceWithRefreshToken(
      storedToken({ expiresAt: new Date(Date.now() - 1_000) }),
    );

    await expect(service.refresh("raw-token", {})).rejects.toThrow(
      "Session has expired",
    );
  });

  it("revokes every session when a rotated token is reused", async () => {
    const { service, updateMany } = serviceWithRefreshToken(
      storedToken({ revokedAt: new Date() }),
    );

    await expect(service.refresh("stolen-token", {})).rejects.toThrow(
      "no longer valid",
    );
    expect(updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it("rejects a token that does not exist", async () => {
    const { service } = serviceWithRefreshToken(null);

    await expect(service.refresh("unknown-token", {})).rejects.toThrow(
      "Session has expired",
    );
  });

  it("rejects a suspended user", async () => {
    const { service } = serviceWithRefreshToken(
      storedToken({ user: { status: "SUSPENDED", school: null, class: null } }),
    );

    await expect(service.refresh("raw-token", {})).rejects.toThrow(
      "Account deactivated",
    );
  });

  it("rejects a graduated student", async () => {
    const { service } = serviceWithRefreshToken(
      storedToken({ user: { status: "GRADUATED", school: null, class: null } }),
    );

    await expect(service.refresh("raw-token", {})).rejects.toThrow(
      "has graduated",
    );
  });
});
