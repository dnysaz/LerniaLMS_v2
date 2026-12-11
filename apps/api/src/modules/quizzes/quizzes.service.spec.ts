import { describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { QuizzesService } from "./quizzes.service.js";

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

function quiz(overrides: Record<string, unknown> = {}) {
  return {
    id: "q1",
    courseId: "c1",
    teacherId: "teacher-1",
    title: "Quiz",
    description: null,
    imageUrl: null,
    dueDate: null,
    kind: "QUIZ",
    status: "DRAFT",
    createdAt: new Date(),
    course: { id: "c1", schoolId: "school-a", teacherId: "teacher-1", status: "PUBLISHED", classId: null },
    teacher: { id: "teacher-1", name: "Teacher" },
    _count: { submissions: 0, questions: 0 },
    questions: [],
    ...overrides,
  };
}

describe("QuizzesService tenant/ownership scoping", () => {
  it("denies reading quiz from another school", async () => {
    const prisma = { quiz: { findUnique: vi.fn().mockResolvedValue(quiz({ course: { id: "c1", schoolId: "school-b", teacherId: "teacher-1", status: "PUBLISHED", classId: null } })) } };
    const service = new QuizzesService(prisma as never, { notifyStudents: vi.fn() } as never, { record: vi.fn() } as never);

    await expect(service.findOne(actor({ role: "ADMIN" }), "q1")).rejects.toThrow("Access denied");
  });

  it("denies teacher deleting quiz owned by another teacher", async () => {
    const prisma = {
      quiz: {
        findUnique: vi.fn().mockResolvedValue(quiz({ teacherId: "teacher-other", course: { id: "c1", schoolId: "school-a", teacherId: "teacher-other", status: "PUBLISHED", classId: null } })),
        delete: vi.fn(),
      },
    };
    const service = new QuizzesService(prisma as never, { notifyStudents: vi.fn() } as never, { record: vi.fn() } as never);

    await expect(service.remove(actor(), "q1")).rejects.toThrow("Access denied");
    expect(prisma.quiz.delete).not.toHaveBeenCalled();
  });
});
