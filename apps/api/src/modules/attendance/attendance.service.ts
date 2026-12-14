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
import { sortNaturallyBy } from "../../common/utils/natural-sort.js";
import { AuditService } from "../audit/audit.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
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

const TEACHER_ONLY_TODAY_MESSAGE =
  "Teachers can only take attendance for today. Please contact your school admin to record attendance for another day.";

// Any teacher who teaches the class can record attendance. The homeroom teacher
// is only information; it gives no extra right.
const TEACHER_CLASS_ONLY_MESSAGE =
  "You can only record attendance for classes you teach. Ask your school admin to assign you to this class.";

function attendanceDateKey(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString().slice(0, 10);
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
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
    const where: Prisma.AttendanceWhereInput = {};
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
    if (query.date) where.date = new Date(query.date);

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

    const created = await this.prisma.attendance.upsert({
      where: {
        classId_studentId_date: {
          classId: dto.classId,
          studentId: dto.studentId,
          date: new Date(dto.date),
        },
      },
      update: { status: dto.status, classId: dto.classId, schoolId: actor.schoolId },
      create: {
        schoolId: actor.schoolId,
        classId: dto.classId,
        studentId: dto.studentId,
        date: new Date(dto.date),
        status: dto.status,
      },
      include: { student: { select: { name: true } } },
    });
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

    const date = new Date(dto.date);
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
