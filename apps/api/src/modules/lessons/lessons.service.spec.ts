import { describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { LessonsService } from "./lessons.service.js";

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

describe("LessonsService tenant/ownership scoping", () => {
  it("denies deleting lesson from another teacher course", async () => {
    const prisma = {
      lesson: {
        findUnique: vi.fn().mockResolvedValue({
          id: "l1",
          title: "L",
          courseId: "c1",
          course: { id: "c1", schoolId: "school-a", teacherId: "teacher-other" },
        }),
        delete: vi.fn(),
      },
    };
    const service = new LessonsService(prisma as never, { notifyStudents: vi.fn() } as never, { record: vi.fn() } as never);

    await expect(service.remove(actor(), "l1")).rejects.toThrow(
      "You can only remove materials from courses you teach",
    );
    expect(prisma.lesson.delete).not.toHaveBeenCalled();
  });

  it("denies deleting lesson from another school", async () => {
    const prisma = {
      lesson: {
        findUnique: vi.fn().mockResolvedValue({
          id: "l1",
          title: "L",
          courseId: "c1",
          course: { id: "c1", schoolId: "school-b", teacherId: "teacher-1" },
        }),
        delete: vi.fn(),
      },
    };
    const service = new LessonsService(prisma as never, { notifyStudents: vi.fn() } as never, { record: vi.fn() } as never);

    await expect(service.remove(actor({ role: "ADMIN" }), "l1")).rejects.toThrow("Access denied");
  });
});
