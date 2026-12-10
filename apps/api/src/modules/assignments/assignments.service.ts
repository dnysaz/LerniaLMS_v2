import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Paginated } from "@lernialms/shared";
import type { Prisma } from "@prisma/client";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { sanitizeUserText } from "../../common/utils/sanitize.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type { CreateAssignmentDto } from "./dto/create-assignment.dto.js";
import type { UpdateAssignmentDto } from "./dto/update-assignment.dto.js";

export type AssignmentSummary = {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  dueDate: Date | null;
  status: string;
  submissionCount: number;
  createdAt: Date;
};

@Injectable()
export class AssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async list(
    actor: AuthenticatedUser,
    courseId?: string,
  ): Promise<Paginated<AssignmentSummary>> {
    if (!actor.schoolId && actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Account not linked to a school");
    }
    const where: Prisma.AssignmentWhereInput = {};
    if (courseId) where.courseId = courseId;
    if (actor.role === "TEACHER") {
      where.course = { teacherId: actor.id };
    } else if (actor.role === "STUDENT") {
      where.status = "PUBLISHED";
      where.course = {
        schoolId: actor.schoolId ?? undefined,
        status: "PUBLISHED",
        ...(actor.classId
          ? { OR: [{ classId: actor.classId }, { classId: null }] }
          : { classId: null }),
      };
    } else if (actor.role !== "SUPERADMIN" && actor.schoolId) {
      where.course = { schoolId: actor.schoolId };
    }

    const items = await this.prisma.assignment.findMany({
      where,
      include: { _count: { select: { submissions: true } } },
      orderBy: { createdAt: "desc" },
    });

    return {
      items: items.map((assignment) => this.toSummary(assignment)),
      total: items.length,
      page: 1,
      limit: items.length || 20,
    };
  }

  async create(
    actor: AuthenticatedUser,
    dto: CreateAssignmentDto,
  ): Promise<AssignmentSummary> {
    const course = await this.prisma.course.findUnique({
      where: { id: dto.courseId },
    });
    if (!course) throw new NotFoundException("Course not found");
    this.assertCourseAccess(actor, course);

    const created = await this.prisma.assignment.create({
      data: {
        courseId: dto.courseId,
        title: dto.title.trim(),
        description: sanitizeUserText(dto.description),
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        status: dto.status ?? "DRAFT",
      },
      include: { _count: { select: { submissions: true } } },
    });

    if (course.schoolId) {
      await this.notifications.notifyStudents(course.schoolId, {
        actorId: actor.id,
        type: "assignment_created",
        title: "New assignment",
        body: `${actor.name} created "${created.title}" in your course.`,
        link: "/student/assignments",
      });
    }

    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: course.schoolId ?? actor.schoolId ?? null, action: "CREATE", entity: "assignment", entityId: created.id, after: { title: created.title, courseId: created.courseId }, metadata: { source: "assignments.create" } });
    }

    return this.toSummary(created);
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    dto: UpdateAssignmentDto,
  ): Promise<AssignmentSummary> {
    const existing = await this.prisma.assignment.findUnique({
      where: { id },
      include: { course: true },
    });
    if (!existing) throw new NotFoundException("Assignment not found");
    this.assertCourseAccess(actor, existing.course);

    if (dto.courseId !== undefined && dto.courseId !== existing.courseId) {
      const nextCourse = await this.prisma.course.findUnique({
        where: { id: dto.courseId },
      });
      if (!nextCourse) throw new NotFoundException("Course not found");
      this.assertCourseAccess(actor, nextCourse);
    }

    const title = dto.title?.trim();
    if (dto.title !== undefined && !title) {
      throw new BadRequestException("Assignment title is required");
    }

    const updated = await this.prisma.assignment.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(dto.courseId !== undefined ? { courseId: dto.courseId } : {}),
        ...(dto.description !== undefined
          ? { description: sanitizeUserText(dto.description) }
          : {}),
        ...(dto.dueDate !== undefined
          ? { dueDate: dto.dueDate ? new Date(dto.dueDate) : null }
          : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      include: { _count: { select: { submissions: true } }, course: { select: { schoolId: true } } },
    });

    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: (updated as any).course?.schoolId ?? actor.schoolId ?? null, action: "UPDATE", entity: "assignment", entityId: updated.id, before: { title: existing.title, status: existing.status }, after: { title: updated.title, status: updated.status }, metadata: { source: "assignments.update" } });
    }

    return this.toSummary(updated);
  }

  async remove(actor: AuthenticatedUser, id: string): Promise<{ id: string }> {
    const existing = await this.prisma.assignment.findUnique({
      where: { id },
      include: { course: true },
    });
    if (!existing) throw new NotFoundException("Assignment not found");
    this.assertCourseAccess(actor, existing.course);

    await this.prisma.assignment.delete({ where: { id } });
    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: (existing as any).course?.schoolId ?? actor.schoolId ?? null, action: "DELETE", entity: "assignment", entityId: id, before: { title: (existing as any).title, courseId: (existing as any).courseId }, metadata: { source: "assignments.remove" } });
    }
    return { id };
  }

  private assertCourseAccess(
    actor: AuthenticatedUser,
    course: { schoolId: string; teacherId: string | null },
  ): void {
    if (actor.role === "SUPERADMIN") return;
    if (course.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER" && course.teacherId !== actor.id) {
      throw new ForbiddenException(
        "You can only manage assignments for your own courses",
      );
    }
  }

  private toSummary(assignment: {
    id: string;
    courseId: string;
    title: string;
    description: string | null;
    dueDate: Date | null;
    status: string;
    createdAt: Date;
    _count: { submissions: number };
  }): AssignmentSummary {
    return {
      id: assignment.id,
      courseId: assignment.courseId,
      title: assignment.title,
      description: assignment.description,
      dueDate: assignment.dueDate,
      status: assignment.status,
      submissionCount: assignment._count.submissions,
      createdAt: assignment.createdAt,
    };
  }
}
