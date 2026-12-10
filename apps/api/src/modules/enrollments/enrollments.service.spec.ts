import { describe, expect, it } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { EnrollmentsService } from "./enrollments.service.js";

function actor(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "student-1",
    email: "student@example.com",
    name: "Student",
    role: "STUDENT",
    schoolId: "school-a",
    schoolName: "School A",
    avatarUrl: null,
    classId: "class-1",
    ...overrides,
  };
}

function serviceWithEnrollment(enrollment: Record<string, unknown> | null) {
  const prisma = {
    enrollment: { findUnique: async () => enrollment },
  };

  return new EnrollmentsService(
    prisma as never,
    {} as never,
    {} as never,
    { record: async () => undefined } as never,
  );
}

describe("EnrollmentsService progress access", () => {
  it("rejects progress recorded by another student", async () => {
    const service = serviceWithEnrollment({
      id: "enrollment-1",
      studentId: "student-2",
      status: "ACTIVE",
      course: { id: "course-1", title: "Math", lessons: [{ id: "lesson-1" }] },
    });

    await expect(
      service.updateProgress(actor(), "enrollment-1", { lessonId: "lesson-1" }),
    ).rejects.toThrow("another student");
  });

  it("rejects a lesson from another course", async () => {
    const service = serviceWithEnrollment({
      id: "enrollment-1",
      studentId: "student-1",
      status: "ACTIVE",
      course: { id: "course-1", title: "Math", lessons: [{ id: "lesson-1" }] },
    });

    await expect(
      service.updateProgress(actor(), "enrollment-1", { lessonId: "lesson-9" }),
    ).rejects.toThrow("does not belong");
  });
});
