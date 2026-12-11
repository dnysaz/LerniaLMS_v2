import { describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { CustomPricingService } from "./custom-pricing.service.js";

function actor(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "admin-1",
    email: "admin@example.com",
    name: "Admin",
    role: "ADMIN",
    schoolId: "school-a",
    schoolName: "School A",
    avatarUrl: null,
    classId: null,
    ...overrides,
  };
}

describe("CustomPricingService tenant scoping", () => {
  it("denies non-superadmin from inspecting custom pricing request", async () => {
    const prisma = {
      customPricingRequest: {
        findUnique: vi.fn().mockResolvedValue({ id: "cp1", schoolId: "school-b" }),
      },
    };
    const service = new CustomPricingService(prisma as never, { notifyCustomPricingDecision: vi.fn() } as never, { record: vi.fn() } as never);

    await expect(service.findOne(actor(), "cp1")).rejects.toThrow(
      "Only superadmin can inspect custom pricing requests",
    );
  });

  it("allows superadmin to read any request", async () => {
    const prisma = {
      customPricingRequest: {
        findUnique: vi.fn().mockResolvedValue({ id: "cp1", schoolId: "school-b" }),
      },
    };
    const service = new CustomPricingService(prisma as never, { notifyCustomPricingDecision: vi.fn() } as never, { record: vi.fn() } as never);

    await expect(service.findOne(actor({ role: "SUPERADMIN", schoolId: null }), "cp1")).resolves.toMatchObject({ id: "cp1" });
  });
});
