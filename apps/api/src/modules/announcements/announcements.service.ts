import {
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
import type { CreateAnnouncementDto } from "./dto/create-announcement.dto.js";
import type { QueryAnnouncementsDto } from "./dto/query-announcements.dto.js";

export type AnnouncementSummary = {
  id: string;
  schoolId: string;
  title: string;
  body: string;
  audience: string;
  classId: string | null;
  authorId: string | null;
  authorName: string | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class AnnouncementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async list(
    actor: AuthenticatedUser,
    query: QueryAnnouncementsDto,
  ): Promise<Paginated<AnnouncementSummary>> {
    if (!actor.schoolId && actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Account not linked to a school");
    }
    const schoolId = actor.schoolId ?? undefined;
    const where: Prisma.AnnouncementWhereInput = {};
    if (schoolId) where.schoolId = schoolId;
    if (actor.role === "STUDENT") {
      where.OR = [
        { audience: "ALL" },
        { audience: "STUDENTS" },
        ...(actor.classId
          ? [{ audience: "CLASS" as const, classId: actor.classId }]
          : []),
      ];
    } else if (actor.role === "TEACHER") {
      const classes = schoolId
        ? await this.prisma.class.findMany({
            where: {
              schoolId,
            OR: [
              { homeroomTeacherId: actor.id },
              { courses: { some: { teacherId: actor.id } } },
              { teachers: { some: { teacherId: actor.id } } },
            ],
            },
            select: { id: true },
          })
        : [];
      const classIds = classes.map((classroom) => classroom.id);
      where.OR = [
        { audience: "ALL" },
        { audience: "TEACHERS" },
        ...(classIds.length
          ? [{ audience: "CLASS" as const, classId: { in: classIds } }]
          : []),
      ];
    }
    if (query.search) {
      where.title = { contains: query.search.trim(), mode: "insensitive" };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.announcement.findMany({
        where,
        include: { author: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.announcement.count({ where }),
    ]);

    return {
      items: items.map((a) => ({
        id: a.id,
        schoolId: a.schoolId,
        title: a.title,
        body: a.body,
        audience: a.audience,
        classId: a.classId,
        authorId: a.authorId,
        authorName: a.author?.name ?? null,
        createdAt: a.createdAt,
        updatedAt: a.updatedAt,
      })),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async create(
    actor: AuthenticatedUser,
    dto: CreateAnnouncementDto,
  ): Promise<AnnouncementSummary> {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }
    const audience = dto.audience ?? "ALL";
    const classId = dto.classId ?? null;

    if (audience === "CLASS" && !classId) {
      throw new ForbiddenException("Choose a class for this announcement");
    }
    if (classId) {
      const classroom = await this.prisma.class.findUnique({
        where: { id: classId },
        select: { id: true, schoolId: true },
      });
      if (!classroom || classroom.schoolId !== actor.schoolId) {
        throw new ForbiddenException(
          "Selected class was not found in your school",
        );
      }
      if (audience === "CLASS" && actor.role === "TEACHER") {
        const teachesClass = await this.prisma.class.findFirst({
          where: {
            id: classId,
            schoolId: actor.schoolId,
          OR: [
            { homeroomTeacherId: actor.id },
            { courses: { some: { teacherId: actor.id } } },
            { teachers: { some: { teacherId: actor.id } } },
          ],
          },
          select: { id: true },
        });
        if (!teachesClass) {
          throw new ForbiddenException(
            "You can only announce to the classes you teach",
          );
        }
      }
    }

    const created = await this.prisma.announcement.create({
      data: {
        schoolId: actor.schoolId,
        title: sanitizeUserText(dto.title) ?? dto.title.trim(),
        body: sanitizeUserText(dto.body) ?? dto.body.trim(),
        audience,
        classId,
        authorId: actor.id,
      },
      include: { author: { select: { name: true } } },
    });
    const notification = {
      excludeUserId: actor.id,
      actorId: actor.id,
      type: "announcement_created",
      title: "New announcement",
      body: `${actor.name}: ${created.title}`,
    };
    if (created.audience === "CLASS" && created.classId) {
      await this.notifications.notifyClass(
        actor.schoolId,
        created.classId,
        { ...notification, link: "/student/announcements" },
        {
          STUDENT: "/student/announcements",
          TEACHER: "/teacher/announcements",
        },
      );
    } else {
      const audiences =
        created.audience === "STUDENTS"
          ? [{ role: "STUDENT", link: "/student/announcements" }]
          : created.audience === "TEACHERS"
            ? [{ role: "TEACHER", link: "/teacher/announcements" }]
            : [
                { role: "STUDENT", link: "/student/announcements" },
                { role: "TEACHER", link: "/teacher/announcements" },
                { role: "ADMIN", link: "/app/announcements" },
              ];
      for (const target of audiences) {
        await this.notifications.notifyRoles({
          roles: [target.role],
          schoolId: actor.schoolId,
          link: target.link,
          ...notification,
        });
      }
    }
    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: created.schoolId,
        action: "CREATE",
        entity: "announcement",
        entityId: created.id,
        after: { title: created.title, audience: created.audience, classId: created.classId },
        metadata: { source: "announcements.create" },
      });
    }

    return {
      id: created.id,
      schoolId: created.schoolId,
      title: created.title,
      body: created.body,
      audience: created.audience,
      classId: created.classId,
      authorId: created.authorId,
      authorName: created.author?.name ?? null,
      createdAt: created.createdAt,
      updatedAt: created.updatedAt,
    };
  }

  async remove(actor: AuthenticatedUser, id: string): Promise<{ id: string }> {
    const existing = await this.prisma.announcement.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Announcement not found");
    if (actor.role !== "SUPERADMIN" && existing.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER" && existing.authorId !== actor.id) {
      throw new ForbiddenException(
        "You can only delete announcements you created",
      );
    }
    await this.prisma.announcement.delete({ where: { id } });
    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: existing.schoolId,
        action: "DELETE",
        entity: "announcement",
        entityId: existing.id,
        before: { title: existing.title, audience: existing.audience },
        metadata: { source: "announcements.remove" },
      });
    }
    return { id };
  }
}
