import { describe, expect, it } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { CoursesService } from "./courses.service.js";

function actor(overrides: Partial<AuthenticatedUser>): AuthenticatedUser {
  return {
    id: "user-1",
    email: "user@example.com",
    name: "User",
    role: "ADMIN",
    schoolId: "school-a",
    schoolName: "School A",
    avatarUrl: null,
    classId: null,
    ...overrides,
  };
}

function course(overrides: Record<string, unknown> = {}) {
  return {
    id: "course-1",
    title: "Math",
    description: null,
    imageUrl: null,
    syllabusUrl: null,
    syllabusName: null,
    schoolId: "school-a",
    teacherId: "teacher-1",
    classId: "class-1",
    status: "PUBLISHED",
    createdAt: new Date(),
    updatedAt: new Date(),
    teacher: { id: "teacher-1", name: "Teacher" },
    class: { id: "class-1", name: "Class 1" },
    lessons: [],
    _count: { lessons: 0 },
    ...overrides,
  };
}

function serviceWithCourse(value: unknown): CoursesService {
  const prisma = {
    course: { findUnique: async () => value },
    enrollment: { findUnique: async () => null },
  };

  return new CoursesService(prisma as never, {} as never, {} as never);
}

describe("CoursesService tenant isolation", () => {
  it("rejects a course that belongs to another school", async () => {
    const service = serviceWithCourse(course({ schoolId: "school-b" }));

    await expect(service.findOne(actor({}), "course-1")).rejects.toThrow(
      "Access denied",
    );
  });

  it("rejects a teacher who does not own the course", async () => {
    const service = serviceWithCourse(course());

    await expect(
      service.findOne(actor({ role: "TEACHER", id: "teacher-2" }), "course-1"),
    ).rejects.toThrow("Access denied");
  });

  it("rejects a student from another class", async () => {
    const service = serviceWithCourse(course());

    await expect(
      service.findOne(
        actor({ role: "STUDENT", classId: "class-2" }),
        "course-1",
      ),
    ).rejects.toThrow("Access denied");
  });

  it("allows the owning school admin", async () => {
    const service = serviceWithCourse(course());

    await expect(service.findOne(actor({}), "course-1")).resolves.toMatchObject(
      { id: "course-1", title: "Math" },
    );
  });

  it("rejects a teacher who tries to change the syllabus PDF", async () => {
    const service = serviceWithCourse(course());

    await expect(
      service.update(
        actor({ role: "TEACHER", id: "teacher-1" }),
        "course-1",
        { syllabusUrl: "https://cdn.example.com/documents/a/b/c.pdf" },
      ),
    ).rejects.toThrow("Only school admins can change the syllabus PDF");
  });

  it("rejects a teacher who sets a syllabus on a new course", async () => {
    const service = serviceWithCourse(course());

    await expect(
      service.create(actor({ role: "TEACHER", id: "teacher-1" }), {
        title: "Math",
        syllabusUrl: "https://cdn.example.com/documents/a/b/c.pdf",
      } as never),
    ).rejects.toThrow("Only school admins can set the syllabus PDF");
  });

  it("allows a superadmin to read any school's course", async () => {
    const service = serviceWithCourse(course({ schoolId: "school-b" }));

    await expect(
      service.findOne(
        actor({ role: "SUPERADMIN", schoolId: null }),
        "course-1",
      ),
    ).resolves.toMatchObject({ id: "course-1" });
  });
});
