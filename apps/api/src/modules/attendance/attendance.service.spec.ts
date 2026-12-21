import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { AttendanceService } from "./attendance.service.js";

function actor(role: "ADMIN" | "TEACHER", id: string): AuthenticatedUser {
  return {
    id,
    email: `${id}@example.com`,
    name: role === "ADMIN" ? "Admin" : "Teacher",
    role,
    schoolId: "school-a",
    schoolName: "School A",
    avatarUrl: null,
    classId: null,
  };
}

function basePrisma() {
  return {
    class: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    user: { findMany: vi.fn() },
    attendance: {
      findMany: vi.fn(),
      count: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
    },
    teacherAttendance: { findMany: vi.fn(), upsert: vi.fn() },
    classSession: { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: vi.fn(),
  };
}

describe("AttendanceService", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-21T04:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("builds a 30-day per-class recap with students and teacher presence", async () => {
    const date = new Date("2026-12-21T00:00:00.000Z");
    const prisma = basePrisma();
    prisma.class.findMany.mockResolvedValue([
      { id: "class-1", name: "Class 1", code: "1A", schoolId: "school-a" },
    ]);
    prisma.user.findMany.mockResolvedValue([
      {
        id: "student-1",
        name: "Student One",
        studentCode: "S1",
        classId: "class-1",
      },
    ]);
    prisma.attendance.findMany.mockResolvedValue([
      {
        classId: "class-1",
        studentId: "student-1",
        date,
        status: "PRESENT",
      },
    ]);
    prisma.teacherAttendance.findMany.mockResolvedValue([
      {
        classId: "class-1",
        teacherId: "teacher-1",
        date,
        status: "PRESENT",
        source: "STUDENT_ATTENDANCE",
        markedAt: date,
        teacher: { name: "Teacher One" },
      },
    ]);
    const service = new AttendanceService(
      prisma as never,
      { create: vi.fn(), notifyAdmins: vi.fn() } as never,
      { record: vi.fn() } as never,
    );

    const recap = await service.recap(actor("ADMIN", "admin-1"), {
      classId: "class-1",
    });

    expect(recap.from).toBe("2026-11-22");
    expect(recap.to).toBe("2026-12-21");
    expect(recap.days).toHaveLength(30);
    expect(prisma.class.findMany).toHaveBeenCalledWith({
      where: { schoolId: "school-a", id: "class-1" },
      select: { id: true, name: true, code: true, schoolId: true },
    });
    expect(recap.classes).toHaveLength(1);
    expect(recap.classes[0].students[0].present).toBe(1);
    expect(recap.classes[0].students[0].unrecorded).toBe(29);
    expect(recap.classes[0].summary.present).toBe(1);
    expect(recap.classes[0].days[29].teachers[0].name).toBe("Teacher One");
  });

  it("denies a teacher recap and rejects future dates", async () => {
    const prisma = basePrisma();
    const service = new AttendanceService(
      prisma as never,
      { create: vi.fn(), notifyAdmins: vi.fn() } as never,
      { record: vi.fn() } as never,
    );

    await expect(
      service.recap(actor("TEACHER", "teacher-1"), {}),
    ).rejects.toThrow("Only school admins");

    prisma.class.findMany.mockResolvedValue([
      { id: "class-1", name: "Class 1", code: "1A", schoolId: "school-a" },
    ]);
    await expect(
      service.recap(actor("ADMIN", "admin-1"), { to: "2026-12-22" }),
    ).rejects.toThrow("future dates");
  });

  it("marks the teacher present when saving student attendance", async () => {
    const date = new Date("2026-12-21T00:00:00.000Z");
    const tx = {
      attendance: { upsert: vi.fn().mockResolvedValue({}) },
      teacherAttendance: { upsert: vi.fn().mockResolvedValue({}) },
      classSession: {
        findUnique: vi.fn(),
        update: vi.fn(),
        create: vi.fn(),
      },
    };
    const prisma = basePrisma();
    prisma.class.findUnique.mockResolvedValue({
      id: "class-1",
      name: "Class 1",
      schoolId: "school-a",
    });
    prisma.class.findMany.mockResolvedValue([{ id: "class-1" }]);
    prisma.user.findMany.mockResolvedValue([{ id: "student-1" }]);
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));
    prisma.attendance.findMany.mockResolvedValue([
      {
        id: "record-1",
        schoolId: "school-a",
        classId: "class-1",
        studentId: "student-1",
        date,
        status: "PRESENT",
        student: { name: "Student One" },
      },
    ]);
    const service = new AttendanceService(
      prisma as never,
      { create: vi.fn(), notifyAdmins: vi.fn() } as never,
      { record: vi.fn() } as never,
    );

    await service.bulk(actor("TEACHER", "teacher-1"), {
      classId: "class-1",
      date: "2026-12-21",
      records: [{ studentId: "student-1", status: "PRESENT" }],
    });

    expect(tx.teacherAttendance.upsert).toHaveBeenCalledTimes(1);
    expect(tx.teacherAttendance.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          teacherId_classId_date: {
            teacherId: "teacher-1",
            classId: "class-1",
            date,
          },
        },
        create: expect.objectContaining({
          schoolId: "school-a",
          classId: "class-1",
          teacherId: "teacher-1",
          status: "PRESENT",
          source: "STUDENT_ATTENDANCE",
        }),
      }),
    );
  });

  it("does not create teacher presence for an admin correction", async () => {
    const date = new Date("2026-12-21T00:00:00.000Z");
    const tx = {
      attendance: { upsert: vi.fn().mockResolvedValue({}) },
      teacherAttendance: { upsert: vi.fn().mockResolvedValue({}) },
      classSession: {
        findUnique: vi.fn(),
        update: vi.fn(),
        create: vi.fn(),
      },
    };
    const prisma = basePrisma();
    prisma.class.findUnique.mockResolvedValue({
      id: "class-1",
      name: "Class 1",
      schoolId: "school-a",
    });
    prisma.user.findMany.mockResolvedValue([{ id: "student-1" }]);
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));
    prisma.attendance.findMany.mockResolvedValue([
      {
        id: "record-1",
        schoolId: "school-a",
        classId: "class-1",
        studentId: "student-1",
        date,
        status: "PRESENT",
        student: { name: "Student One" },
      },
    ]);
    const audit = { record: vi.fn() };
    const service = new AttendanceService(
      prisma as never,
      { create: vi.fn(), notifyAdmins: vi.fn() } as never,
      audit as never,
    );

    await service.bulk(actor("ADMIN", "admin-1"), {
      classId: "class-1",
      date: "2026-12-21",
      records: [{ studentId: "student-1", status: "PRESENT" }],
    });

    expect(tx.teacherAttendance.upsert).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalled();
  });
});
