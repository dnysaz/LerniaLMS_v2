import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Paginated } from "@lernialms/shared";
import type { Prisma } from "@prisma/client";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import {
  addDaysToKey,
  dateKeyInTimeZone as attendanceDateKey,
  keysBetween,
  normalizeAttendanceDate,
  todayKey,
} from "../../common/utils/attendance-date.js";
import { sortNaturallyBy } from "../../common/utils/natural-sort.js";
import { AuditService } from "../audit/audit.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type { AttendanceRecapQueryDto } from "./dto/attendance-recap-query.dto.js";
import type { BulkAttendanceDto } from "./dto/bulk-attendance.dto.js";
import type { CreateAttendanceDto } from "./dto/create-attendance.dto.js";
import type { QueryAttendanceDto } from "./dto/query-attendance.dto.js";
import type { UpdateAttendanceDto } from "./dto/update-attendance.dto.js";

export type AttendanceSummary = {
  id: string;
  schoolId: string;
  classId: string;
  studentId: string;
  studentName: string | null;
  date: Date;
  status: string;
};

export type AttendanceRecapTeacher = {
  id: string;
  name: string;
  status: string;
  source: string;
  markedAt: string;
};

export type AttendanceRecapDay = {
  date: string;
  present: number;
  sick: number;
  excused: number;
  absent: number;
  unrecorded: number;
  total: number;
  teachers: AttendanceRecapTeacher[];
  notes: string | null;
};

export type AttendanceRecapStudent = {
  id: string;
  name: string;
  studentCode: string | null;
  statuses: Record<string, string | null>;
  present: number;
  sick: number;
  excused: number;
  absent: number;
  unrecorded: number;
  total: number;
  rate: number | null;
};

export type AttendanceRecapTotals = {
  present: number;
  sick: number;
  excused: number;
  absent: number;
  unrecorded: number;
  recorded: number;
  expected: number;
  rate: number | null;
};

export type AttendanceRecapClass = {
  id: string;
  name: string;
  code: string;
  students: AttendanceRecapStudent[];
  days: AttendanceRecapDay[];
  summary: AttendanceRecapTotals;
};

export type AttendanceRecap = {
  from: string;
  to: string;
  days: string[];
  classes: AttendanceRecapClass[];
  summary: AttendanceRecapTotals;
};

const TEACHER_ONLY_TODAY_MESSAGE =
  "Teachers can only take attendance for today. Please contact your school admin to record attendance for another day.";

// Any teacher who teaches the class can record attendance. The homeroom teacher
// is only information; it gives no extra right.
const TEACHER_CLASS_ONLY_MESSAGE =
  "You can only record attendance for classes you teach. Ask your school admin to assign you to this class.";

const DEFAULT_RECAP_DAYS = 30;
// A generous safety ceiling; the UI opens at 30 days but schools may review
// older periods. Ten years is well beyond a normal school audit window.
const MAX_RECAP_DAYS = 3650;

type StatusCounts = Record<"present" | "sick" | "excused" | "absent", number>;

function emptyCounts(): StatusCounts {
  return { present: 0, sick: 0, excused: 0, absent: 0 };
}

function totalsFrom(counts: StatusCounts, expected: number): AttendanceRecapTotals {
  const recorded =
    counts.present + counts.sick + counts.excused + counts.absent;
  return {
    ...counts,
    unrecorded: Math.max(0, expected - recorded),
    recorded,
    expected,
    rate: expected === 0 ? null : Math.round((counts.present / expected) * 100),
  };
}

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async list(
    actor: AuthenticatedUser,
    query: QueryAttendanceDto,
  ): Promise<Paginated<AttendanceSummary>> {
    if (!actor.schoolId && actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Account not linked to a school");
    }
    const schoolId = actor.schoolId ?? undefined;
    const where: Prisma.AttendanceWhereInput = { deletedAt: null };
    if (schoolId) where.schoolId = schoolId;
    if (actor.role === "STUDENT") {
      where.studentId = actor.id;
    } else if (actor.role === "TEACHER") {
      const classIds = await this.teacherClassIds(actor.id);
      if (query.classId) {
        where.classId = classIds.includes(query.classId)
          ? query.classId
          : { in: [] };
      } else {
        where.classId = { in: classIds };
      }
    } else if (query.classId) {
      where.classId = query.classId;
    }
    if (query.date) where.date = normalizeAttendanceDate(query.date);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.attendance.findMany({
        where,
        include: { student: { select: { name: true } } },
        orderBy: { date: "desc" },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.attendance.count({ where }),
    ]);

    return {
      items: items.map((a) => ({
        id: a.id,
        schoolId: a.schoolId,
        classId: a.classId,
        studentId: a.studentId,
        studentName: a.student?.name ?? null,
        date: a.date,
        status: a.status,
      })),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async recap(
    actor: AuthenticatedUser,
    query: AttendanceRecapQueryDto,
  ): Promise<AttendanceRecap> {
    if (actor.role !== "ADMIN" && actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only school admins can view attendance recaps");
    }
    if (actor.role !== "SUPERADMIN" && !actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }

    const classWhere: Prisma.ClassWhereInput = {};
    if (actor.schoolId) classWhere.schoolId = actor.schoolId;
    if (query.classId) classWhere.id = query.classId;
    if (!actor.schoolId && !query.classId) {
      throw new BadRequestException("Choose a class to build the recap");
    }

    const classes = sortNaturallyBy(
      await this.prisma.class.findMany({
        where: classWhere,
        select: { id: true, name: true, code: true, schoolId: true },
      }),
      (item) => item.name,
    );
    const classIds = classes.map((item) => item.id);
    const schoolIds = Array.from(new Set(classes.map((item) => item.schoolId)));

    const toKey = query.to ? attendanceDateKey(query.to) : todayKey();
    const fromKey = query.from
      ? attendanceDateKey(query.from)
      : addDaysToKey(toKey, -(DEFAULT_RECAP_DAYS - 1));
    if (fromKey > toKey) {
      throw new BadRequestException("The start date must be before the end date");
    }
    if (toKey > todayKey()) {
      throw new BadRequestException("The recap cannot include future dates");
    }
    const days = keysBetween(fromKey, toKey);
    if (days.length > MAX_RECAP_DAYS) {
      throw new BadRequestException(
        `The recap cannot cover more than ${MAX_RECAP_DAYS} days`,
      );
    }
    const from = new Date(`${fromKey}T00:00:00.000Z`);
    const to = new Date(`${toKey}T00:00:00.000Z`);

    const attendanceWhere: Prisma.AttendanceWhereInput = {
      classId: { in: classIds },
      date: { gte: from, lte: to },
      deletedAt: null,
      ...(schoolIds.length === 1 ? { schoolId: schoolIds[0] } : {}),
    };

    const [students, attendanceRows, teacherRows, sessionRows] = await Promise.all([
      this.prisma.user.findMany({
        where: { classId: { in: classIds }, role: "STUDENT" },
        select: { id: true, name: true, studentCode: true, classId: true },
      }),
      this.prisma.attendance.findMany({
        where: attendanceWhere,
        select: { classId: true, studentId: true, date: true, status: true },
      }),
      this.prisma.teacherAttendance.findMany({
        where: {
          classId: { in: classIds },
          date: { gte: from, lte: to },
          ...(schoolIds.length === 1 ? { schoolId: schoolIds[0] } : {}),
        },
        select: {
          classId: true,
          teacherId: true,
          date: true,
          status: true,
          source: true,
          markedAt: true,
          teacher: { select: { name: true } },
        },
      }),
      this.prisma.classSession.findMany({
        where: {
          classId: { in: classIds },
          date: { gte: from, lte: to },
          deletedAt: null,
        },
        select: { classId: true, date: true, notes: true },
      }),
    ]);

    const notesMap = new Map<string, string>();
    for (const row of sessionRows) {
      if (row.notes?.trim()) {
        notesMap.set(`${row.classId}|${attendanceDateKey(row.date)}`, row.notes.trim());
      }
    }

    const statusMap = new Map<string, string>();
    for (const row of attendanceRows) {
      statusMap.set(
        `${row.classId}|${attendanceDateKey(row.date)}|${row.studentId}`,
        row.status,
      );
    }
    const teacherMap = new Map<string, AttendanceRecapTeacher[]>();
    for (const row of teacherRows) {
      const key = `${row.classId}|${attendanceDateKey(row.date)}`;
      const list = teacherMap.get(key) ?? [];
      list.push({
        id: row.teacherId,
        name: row.teacher.name,
        status: row.status,
        source: row.source,
        markedAt: row.markedAt.toISOString(),
      });
      teacherMap.set(key, list);
    }

    const increment = (counts: StatusCounts, status?: string | null) => {
      const key = status?.toLowerCase();
      if (key === "present" || key === "sick" || key === "excused" || key === "absent") {
        counts[key] += 1;
      }
    };
    const recordedFrom = (counts: StatusCounts) =>
      counts.present + counts.sick + counts.excused + counts.absent;

    const overallCounts = emptyCounts();
    let overallExpected = 0;
    const resultClasses: AttendanceRecapClass[] = classes.map((classroom) => {
      const classStudents = sortNaturallyBy(
        students.filter((student) => student.classId === classroom.id),
        (student) => student.name,
      );
      const classCounts = emptyCounts();

      const dayRows: AttendanceRecapDay[] = days.map((day) => {
        const counts = emptyCounts();
        for (const student of classStudents) {
          increment(counts, statusMap.get(`${classroom.id}|${day}|${student.id}`));
        }
        (Object.keys(counts) as Array<keyof typeof counts>).forEach((key) => {
          classCounts[key] += counts[key];
        });
        return {
          date: day,
          ...counts,
          unrecorded: Math.max(0, classStudents.length - recordedFrom(counts)),
          total: classStudents.length,
          teachers: teacherMap.get(`${classroom.id}|${day}`) ?? [],
          notes: notesMap.get(`${classroom.id}|${day}`) ?? null,
        };
      });

      const studentRows: AttendanceRecapStudent[] = classStudents.map((student) => {
        const statuses: Record<string, string | null> = {};
        const counts = emptyCounts();
        for (const day of days) {
          const status =
            statusMap.get(`${classroom.id}|${day}|${student.id}`) ?? null;
          statuses[day] = status;
          increment(counts, status);
        }
        const recorded = recordedFrom(counts);
        return {
          id: student.id,
          name: student.name,
          studentCode: student.studentCode,
          statuses,
          ...counts,
          unrecorded: Math.max(0, days.length - recorded),
          total: days.length,
          rate:
            days.length === 0
              ? null
              : Math.round((counts.present / days.length) * 100),
        };
      });

      const expected = classStudents.length * days.length;
      overallExpected += expected;
      (Object.keys(classCounts) as Array<keyof typeof classCounts>).forEach(
        (key) => {
          overallCounts[key] += classCounts[key];
        },
      );

      return {
        id: classroom.id,
        name: classroom.name,
        code: classroom.code,
        students: studentRows,
        days: dayRows,
        summary: totalsFrom(classCounts, expected),
      };
    });

    return {
      from: fromKey,
      to: toKey,
      days,
      classes: resultClasses,
      summary: totalsFrom(overallCounts, overallExpected),
    };
  }

  async create(
    actor: AuthenticatedUser,
    dto: CreateAttendanceDto,
  ): Promise<AttendanceSummary> {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }

    const [classroom, student] = await Promise.all([
      this.prisma.class.findUnique({ where: { id: dto.classId } }),
      this.prisma.user.findUnique({ where: { id: dto.studentId } }),
    ]);

    if (!classroom) throw new NotFoundException("Class not found");
    if (!student || student.role !== "STUDENT") {
      throw new BadRequestException("Choose a valid student account");
    }
    if (
      classroom.schoolId !== actor.schoolId ||
      student.schoolId !== actor.schoolId
    ) {
      throw new ForbiddenException("Access denied");
    }
    if (student.classId !== classroom.id) {
      throw new BadRequestException(
        "The student is not assigned to the selected class",
      );
    }

    if (actor.role === "TEACHER") {
      const classIds = await this.teacherClassIds(actor.id);
      if (!classIds.includes(classroom.id)) {
        throw new ForbiddenException(TEACHER_CLASS_ONLY_MESSAGE);
      }
      if (attendanceDateKey(dto.date) !== todayKey()) {
        throw new ForbiddenException(TEACHER_ONLY_TODAY_MESSAGE);
      }
    }

    const date = normalizeAttendanceDate(dto.date);
    const created = await this.prisma.attendance.upsert({
      where: {
        classId_studentId_date: {
          classId: dto.classId,
          studentId: dto.studentId,
          date,
        },
      },
      update: { status: dto.status, classId: dto.classId, schoolId: actor.schoolId },
      create: {
        schoolId: actor.schoolId,
        classId: dto.classId,
        studentId: dto.studentId,
        date,
        status: dto.status,
      },
      include: { student: { select: { name: true } } },
    });
    if (actor.role === "TEACHER") {
      await this.markTeacherPresent(
        actor.id,
        classroom.id,
        date,
        actor.schoolId,
      );
    }
    await this.notifications.create({
      recipientId: dto.studentId,
      actorId: actor.id,
      schoolId: actor.schoolId,
      type: "attendance_recorded",
      title: "New attendance record",
      body: `${actor.name} recorded your attendance as ${dto.status}.`,
      link: "/student/schedule",
    });
    await this.notifications.notifyAdmins(actor.schoolId, {
      actorId: actor.id,
      type: "attendance_recorded",
      title: "Attendance recorded",
      body: `${actor.name} recorded attendance for ${created.student?.name ?? "a student"}.`,
      link: "/app/attendance",
    });
    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: actor.schoolId, action: "CREATE", entity: "attendance", entityId: created.id, after: { classId: created.classId, studentId: created.studentId, status: created.status }, metadata: { source: "attendance.create" } });
    }
    return {
      id: created.id,
      schoolId: created.schoolId,
      classId: created.classId,
      studentId: created.studentId,
      studentName: created.student?.name ?? null,
      date: created.date,
      status: created.status,
    };
  }

  async bulk(
    actor: AuthenticatedUser,
    dto: BulkAttendanceDto,
  ): Promise<{ items: AttendanceSummary[]; total: number }> {
    const classroom = await this.prisma.class.findUnique({
      where: { id: dto.classId },
      select: { id: true, name: true, schoolId: true },
    });
    if (!classroom) throw new NotFoundException("Class not found");

    const schoolId = actor.schoolId ?? classroom.schoolId;
    if (actor.role !== "SUPERADMIN" && classroom.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER") {
      const classIds = await this.teacherClassIds(actor.id);
      if (!classIds.includes(classroom.id)) {
        throw new ForbiddenException(TEACHER_CLASS_ONLY_MESSAGE);
      }
      if (attendanceDateKey(dto.date) !== todayKey()) {
        throw new ForbiddenException(TEACHER_ONLY_TODAY_MESSAGE);
      }
    }

    const studentIds = Array.from(
      new Set(dto.records.map((record) => record.studentId)),
    );
    const enrolled = await this.prisma.user.findMany({
      where: {
        id: { in: studentIds },
        classId: classroom.id,
        role: "STUDENT",
        status: { not: "GRADUATED" },
      },
      select: { id: true },
    });
    if (enrolled.length !== studentIds.length) {
      throw new BadRequestException(
        "Every attendance row must belong to a student in this class",
      );
    }

    const date = normalizeAttendanceDate(dto.date);
    const activityNote = dto.activityNote?.trim() || null;
    await this.prisma.$transaction(async (tx) => {
      await Promise.all(
        dto.records.map((record) =>
          tx.attendance.upsert({
            where: {
              classId_studentId_date: {
                classId: classroom.id,
                studentId: record.studentId,
                date,
              },
            },
            update: {
              status: record.status,
              classId: classroom.id,
              schoolId,
            },
            create: {
              schoolId,
              classId: classroom.id,
              studentId: record.studentId,
              date,
              status: record.status,
            },
          }),
        ),
      );
      if (actor.role === "TEACHER") {
        await this.markTeacherPresent(actor.id, classroom.id, date, schoolId, tx);
      }
      if (activityNote !== null) {
        const existingSession = await tx.classSession.findUnique({
          where: { classId_date: { classId: classroom.id, date } },
          select: { id: true },
        });
        if (existingSession) {
          await tx.classSession.update({
            where: { id: existingSession.id },
            data: { notes: activityNote, createdById: actor.id },
          });
        } else {
          await tx.classSession.create({
            data: {
              classId: classroom.id,
              date,
              topic: "Class activity",
              notes: activityNote,
              createdById: actor.id,
            },
          });
        }
      }
    });

    await this.notifications.notifyAdmins(schoolId, {
      actorId: actor.id,
      type: "attendance_recorded",
      title: "Attendance saved",
      body: `${actor.name} saved attendance for ${classroom.name} on ${dto.date}.`,
      link: "/app/attendance",
    });

    const savedRows = await this.prisma.attendance.findMany({
      where: { classId: classroom.id, date },
      include: { student: { select: { name: true } } },
    });
    const saved = sortNaturallyBy(savedRows, (record) => record.student?.name);

    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId, action: "UPDATE", entity: "attendance_bulk", entityId: classroom.id, after: { classId: classroom.id, className: classroom.name, date: dto.date, count: saved.length }, metadata: { source: "attendance.bulk" } });
    }
    return {
      items: saved.map((record) => ({
        id: record.id,
        schoolId: record.schoolId,
        classId: record.classId,
        studentId: record.studentId,
        studentName: record.student?.name ?? null,
        date: record.date,
        status: record.status,
      })),
      total: saved.length,
    };
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    dto: UpdateAttendanceDto,
  ): Promise<AttendanceSummary> {
    const existing = await this.prisma.attendance.findUnique({
      where: { id },
      include: { student: { select: { name: true } } },
    });
    if (!existing) throw new NotFoundException("Attendance not found");
    if (
      actor.role !== "SUPERADMIN" &&
      existing.schoolId !== actor.schoolId
    ) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER") {
      const classIds = await this.teacherClassIds(actor.id);
      if (!classIds.includes(existing.classId)) {
        throw new ForbiddenException(TEACHER_CLASS_ONLY_MESSAGE);
      }
      if (attendanceDateKey(existing.date) !== todayKey()) {
        throw new ForbiddenException(TEACHER_ONLY_TODAY_MESSAGE);
      }
    }

    const updated = await this.prisma.attendance.update({
      where: { id },
      data: { status: dto.status },
      include: { student: { select: { name: true } } },
    });

    if (actor.role === "TEACHER") {
      await this.markTeacherPresent(
        actor.id,
        updated.classId,
        normalizeAttendanceDate(updated.date),
        updated.schoolId,
      );
    }

    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: existing.schoolId, action: "UPDATE", entity: "attendance", entityId: updated.id, before: { status: existing.status }, after: { status: updated.status }, metadata: { source: "attendance.update" } });
    }

    return {
      id: updated.id,
      schoolId: updated.schoolId,
      classId: updated.classId,
      studentId: updated.studentId,
      studentName: updated.student?.name ?? null,
      date: updated.date,
      status: updated.status,
    };
  }

  private async markTeacherPresent(
    teacherId: string,
    classId: string,
    date: Date,
    schoolId: string,
    client: Pick<Prisma.TransactionClient, "teacherAttendance"> = this.prisma,
  ): Promise<void> {
    const markedAt = new Date();
    await client.teacherAttendance.upsert({
      where: { teacherId_classId_date: { teacherId, classId, date } },
      update: { status: "PRESENT", source: "STUDENT_ATTENDANCE", markedAt, schoolId },
      create: {
        schoolId,
        classId,
        teacherId,
        date,
        status: "PRESENT",
        source: "STUDENT_ATTENDANCE",
        markedAt,
      },
    });
  }

  // Classes this teacher teaches: homeroom, assigned subject classes, or a
  // course in the class.
  private async teacherClassIds(teacherId: string): Promise<string[]> {
    const classes = await this.prisma.class.findMany({
      where: {
        OR: [
          { homeroomTeacherId: teacherId },
          { teachers: { some: { teacherId } } },
          { courses: { some: { teacherId } } },
        ],
      },
      select: { id: true },
    });
    return classes.map((classroom) => classroom.id);
  }

  async remove(actor: AuthenticatedUser, id: string): Promise<{ id: string }> {
    const existing = await this.prisma.attendance.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Attendance not found");
    if (actor.role !== "SUPERADMIN" && existing.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER") {
      const classIds = await this.teacherClassIds(actor.id);
      if (!classIds.includes(existing.classId)) {
        throw new ForbiddenException(TEACHER_CLASS_ONLY_MESSAGE);
      }
      if (attendanceDateKey(existing.date) !== todayKey()) {
        throw new ForbiddenException(TEACHER_ONLY_TODAY_MESSAGE);
      }
    }
    await this.prisma.attendance.delete({ where: { id } });
    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: existing.schoolId, action: "DELETE", entity: "attendance", entityId: id, before: { classId: existing.classId, studentId: existing.studentId, status: existing.status }, metadata: { source: "attendance.remove" } });
    }
    return { id };
  }
}
