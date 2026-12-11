import { describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { AssignmentsService } from "./assignments.service.js";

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

const assignment = {
  id: "as1",
  courseId: "c1",
  title: "A",
  description: null,
  dueDate: null,
  status: "DRAFT",
  createdAt: new Date(),
  course: { id: "c1", schoolId: "school-a", teacherId: "teacher-1" },
};

describe("AssignmentsService tenant/ownership scoping", () => {
  it("denies teacher updating assignment from another teacher course", async () => {
    const prisma = {
      assignment: {
        findUnique: vi.fn().mockResolvedValue({ ...assignment, course: { ...assignment.course, teacherId: "teacher-other" } }),
        update: vi.fn(),
      },
    };
    const service = new AssignmentsService(prisma as never, { notifyStudents: vi.fn() } as never, { record: vi.fn() } as never);

    await expect(service.update(actor(), "as1", { title: "x" } as never)).rejects.toThrow(
      "You can only manage assignments for your own courses",
    );
    expect(prisma.assignment.update).not.toHaveBeenCalled();
  });

  it("denies deleting assignment from another school (admin)", async () => {
    const prisma = {
      assignment: {
        findUnique: vi.fn().mockResolvedValue({ ...assignment, course: { ...assignment.course, schoolId: "school-b" } }),
        delete: vi.fn(),
      },
    };
    const service = new AssignmentsService(prisma as never, { notifyStudents: vi.fn() } as never, { record: vi.fn() } as never);

    await expect(service.remove(actor({ role: "ADMIN" }), "as1")).rejects.toThrow("Access denied");
    expect(prisma.assignment.delete).not.toHaveBeenCalled();
  });
});
