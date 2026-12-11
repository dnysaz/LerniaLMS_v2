import { describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { AnnouncementsService } from "./announcements.service.js";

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

describe("AnnouncementsService tenant scoping", () => {
  it("denies deleting announcement from another school", async () => {
    const prisma = {
      announcement: {
        findUnique: vi.fn().mockResolvedValue({ id: "a1", schoolId: "school-b", title: "x" }),
        delete: vi.fn(),
      },
    };
    const service = new AnnouncementsService(prisma as never, { notifySchool: vi.fn() } as never, { record: vi.fn() } as never);

    await expect(service.remove(actor(), "a1")).rejects.toThrow("Access denied");
    expect(prisma.announcement.delete).not.toHaveBeenCalled();
  });

  it("allows deleting announcement from same school", async () => {
    const prisma = {
      announcement: {
        findUnique: vi.fn().mockResolvedValue({ id: "a1", schoolId: "school-a", title: "x" }),
        delete: vi.fn().mockResolvedValue({}),
      },
    };
    const service = new AnnouncementsService(prisma as never, { notifySchool: vi.fn() } as never, { record: vi.fn() } as never);

    await expect(service.remove(actor(), "a1")).resolves.toEqual({ id: "a1" });
    expect(prisma.announcement.delete).toHaveBeenCalledWith({ where: { id: "a1" } });
  });
});
