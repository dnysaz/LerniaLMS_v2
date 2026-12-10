import { describe, expect, it, vi } from "vitest";

import { toUserProfile } from "./auth.mapper.js";
import { AuthService } from "./auth.service.js";

const baseUser = {
  id: "user-1",
  name: "Alex Morgan",
  email: "alex@example.com",
  role: "ADMIN",
  status: "ACTIVE",
  schoolId: null,
  school: null,
  avatarUrl: null,
  classId: null,
  class: null,
  studentCode: null,
  emailVerifiedAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("AuthService locale preference", () => {
  it("persists the preferred locale when updating a profile", async () => {
    const update = vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({
      ...baseUser,
      ...data,
    }));
    const prisma = { user: { update, findUnique: async () => baseUser } };

    const service = new AuthService(
      prisma as never,
      {} as never,
      {} as never,
      {} as never,
    );

    const result = await service.updateProfile("user-1", {
      preferredLocale: "en",
    });

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { preferredLocale: "en" } }),
    );
    expect(result.preferredLocale).toBe("en");
  });

  it("defaults to Indonesian when the column is missing or null", () => {
    expect(
      toUserProfile({ ...baseUser, preferredLocale: null } as never)
        .preferredLocale,
    ).toBe("id");
    expect(toUserProfile(baseUser as never).preferredLocale).toBe("id");
  });
});
