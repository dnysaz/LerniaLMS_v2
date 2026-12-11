import { describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { ClassSessionsService } from "./class-sessions.service.js";

function actor(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "teacher-1",
    email: "t@example.com",
    name: "Teacher",
    role: "TEACHER",
    schoolId: "school-a",
    schoolName: "School A",
    avatarUrl: null,
    classId: null,
    ...overrides,
  };
}

describe("ClassSessionsService tenant scoping", () => {
  it("denies deleting session from another school", async () => {
    const prisma = {
      classSession: {
        findUnique: vi.fn().mockResolvedValue({
          id: "s1",
          topic: "T",
          classId: "class-1",
          class: { id: "class-1", schoolId: "school-b", homeroomTeacherId: "teacher-1" },
        }),
        delete: vi.fn(),
      },
      course: { count: vi.fn().mockResolvedValue(0) },
    };
    const service = new ClassSessionsService(prisma as never, { record: vi.fn() } as never);

    await expect(service.remove(actor(), "s1")).rejects.toThrow("Access denied");
    expect(prisma.classSession.delete).not.toHaveBeenCalled();
  });
});
