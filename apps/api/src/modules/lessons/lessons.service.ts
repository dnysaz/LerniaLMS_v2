import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Paginated } from "@lernialms/shared";
import type { Prisma } from "@prisma/client";

import { normalizeHttpUrl } from "../../common/safe-url.js";
import { signDocumentUrl, stripDocumentUrlSignature } from "../../common/utils/file-url.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { sanitizeUserText } from "../../common/utils/sanitize.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type { CreateLessonDto } from "./dto/create-lesson.dto.js";

export type LessonSummary = {
  id: string;
  courseId: string;
  title: string;
  type: string;
  url: string | null;
  embedUrl: string | null;
  content: string | null;
  order: number;
  createdAt: Date;
};

@Injectable()
export class LessonsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthenticatedUser, courseId?: string): Promise<Paginated<LessonSummary>> {
    if (!actor.schoolId && actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Account not linked to a school");
    }
    const where: Prisma.LessonWhereInput = {};
    if (courseId) where.courseId = courseId;
    if (actor.role === "STUDENT") {
      where.course = {
        schoolId: actor.schoolId ?? undefined,
        status: "PUBLISHED",
        ...(actor.classId
          ? { OR: [{ classId: actor.classId }, { classId: null }] }
          : { classId: null }),
      };
    } else if (actor.role === "TEACHER") {
      where.course = { schoolId: actor.schoolId ?? undefined, teacherId: actor.id };
    } else if (actor.role !== "SUPERADMIN" && actor.schoolId) {
      where.course = { schoolId: actor.schoolId };
    }

    const items = await this.prisma.lesson.findMany({
      where,
      orderBy: { order: "asc" },
    });

    return {
      items: items.map((l) => ({
        id: l.id,
        courseId: l.courseId,
        title: l.title,
        type: l.type,
        url: signDocumentUrl(l.url),
        embedUrl: signDocumentUrl(l.embedUrl),
        content: l.content,
        order: l.order,
        createdAt: l.createdAt,
      })),
      total: items.length,
      page: 1,
      limit: items.length || 20,
    };
  }

  async create(actor: AuthenticatedUser, dto: CreateLessonDto): Promise<LessonSummary> {
    const course = await this.prisma.course.findUnique({ where: { id: dto.courseId } });
    if (!course) throw new NotFoundException("Course not found");
    if (actor.role !== "SUPERADMIN" && course.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER" && course.teacherId !== actor.id) {
      throw new ForbiddenException(
        "You can only add materials to courses you teach",
      );
    }
    const created = await this.prisma.lesson.create({
      data: {
        courseId: dto.courseId,
        title: dto.title.trim(),
        type: dto.type ?? "VIDEO",
        url: stripDocumentUrlSignature(normalizeHttpUrl(dto.url)),
        content: sanitizeUserText(dto.content),
        order: dto.order ?? 0,
      },
    });
    if (course.schoolId) {
      await this.notifications.notifyStudents(course.schoolId, {
        actorId: actor.id,
        type: "lesson_created",
        title: "New material",
        body: `${actor.name} added material "${created.title}".`,
        link: "/student/courses",
      });
    }
    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: course.schoolId ?? actor.schoolId ?? null,
        action: "CREATE",
        entity: "lesson",
        entityId: created.id,
        after: { title: created.title, courseId: created.courseId, type: String(created.type) },
        metadata: { source: "lessons.create", courseTitle: course.title },
      });
    }
    return {
      id: created.id,
      courseId: created.courseId,
      title: created.title,
      type: created.type,
      url: signDocumentUrl(created.url),
      embedUrl: signDocumentUrl(created.embedUrl),
      content: created.content,
      order: created.order,
      createdAt: created.createdAt,
    };
  }

  async remove(actor: AuthenticatedUser, id: string): Promise<{ id: string }> {
    const existing = await this.prisma.lesson.findUnique({ where: { id }, include: { course: true } });
    if (!existing) throw new NotFoundException("Lesson not found");
    if (actor.role !== "SUPERADMIN" && existing.course.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER" && existing.course.teacherId !== actor.id) {
      throw new ForbiddenException(
        "You can only remove materials from courses you teach",
      );
    }
    await this.prisma.lesson.delete({ where: { id } });
    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: (existing as any).course?.schoolId ?? actor.schoolId ?? null,
        action: "DELETE",
        entity: "lesson",
        entityId: id,
        before: { title: (existing as any).title, courseId: (existing as any).courseId },
        metadata: { source: "lessons.remove" },
      });
    }
    return { id };
  }
}
