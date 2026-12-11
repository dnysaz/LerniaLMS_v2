import { Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@prisma/client";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";

export type NotificationSummary = {
  id: string;
  recipientId: string;
  actorId: string | null;
  actorName: string | null;
  schoolId: string | null;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: Date | null;
  createdAt: Date;
};

export type CreateNotificationInput = {
  recipientId: string;
  actorId?: string;
  schoolId?: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
};

export type NotifyRoleInput = {
  roles: string[];
  schoolId?: string | null;
  excludeUserId?: string;
  actorId?: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
};

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateNotificationInput): Promise<NotificationSummary> {
    const row = await this.prisma.notification.create({
      data: {
        recipientId: input.recipientId,
        actorId: input.actorId,
        schoolId: input.schoolId,
        type: input.type,
        title: input.title,
        body: input.body,
        link: input.link,
      },
      include: { actor: { select: { name: true } } },
    });
    return this.map(row);
  }

  async notifyRoles(input: NotifyRoleInput): Promise<void> {
    const where: Prisma.UserWhereInput = {
      role: { in: input.roles as any },
      status: "ACTIVE",
    };
    if (input.schoolId) where.schoolId = input.schoolId;
    if (input.excludeUserId) where.id = { not: input.excludeUserId };

    const users = await this.prisma.user.findMany({
      where,
      select: { id: true, schoolId: true },
    });
    if (users.length === 0) return;

    await this.prisma.notification.createMany({
      data: users.map((u) => ({
        recipientId: u.id,
        actorId: input.actorId,
        schoolId: u.schoolId ?? input.schoolId ?? null,
        type: input.type,
        title: input.title,
        body: input.body,
        link: input.link,
      })),
    });
  }

  async notifySchoolRole(
    schoolId: string,
    role: string,
    input: Omit<NotifyRoleInput, "roles" | "schoolId">,
  ): Promise<void> {
    return this.notifyRoles({ ...input, roles: [role], schoolId });
  }

  async notifySuperadmins(input: Omit<NotifyRoleInput, "roles" | "schoolId">): Promise<void> {
    return this.notifyRoles({ ...input, roles: ["SUPERADMIN"] });
  }

  async notifyAdmins(
    schoolId: string,
    input: Omit<NotifyRoleInput, "roles" | "schoolId">,
  ): Promise<void> {
    return this.notifySchoolRole(schoolId, "ADMIN", input);
  }

  async notifyTeachers(
    schoolId: string,
    input: Omit<NotifyRoleInput, "roles" | "schoolId">,
  ): Promise<void> {
    return this.notifySchoolRole(schoolId, "TEACHER", input);
  }

  async notifyStudents(
    schoolId: string,
    input: Omit<NotifyRoleInput, "roles" | "schoolId">,
  ): Promise<void> {
    return this.notifySchoolRole(schoolId, "STUDENT", input);
  }

  async notifyClass(
    schoolId: string,
    classId: string,
    input: Omit<NotifyRoleInput, "roles" | "schoolId">,
    links?: { STUDENT?: string; TEACHER?: string },
  ): Promise<void> {
    const users = await this.prisma.user.findMany({
      where: {
        schoolId,
        status: "ACTIVE",
        ...(input.excludeUserId ? { id: { not: input.excludeUserId } } : {}),
        OR: [
          { role: "STUDENT", classId },
          { role: "TEACHER", homeroomClasses: { some: { id: classId } } },
          { role: "TEACHER", taughtCourses: { some: { classId } } },
        ],
      },
      select: { id: true, schoolId: true, role: true },
    });
    if (users.length === 0) return;

    await this.prisma.notification.createMany({
      data: users.map((u) => ({
        recipientId: u.id,
        actorId: input.actorId,
        schoolId: u.schoolId ?? schoolId,
        type: input.type,
        title: input.title,
        body: input.body,
        link:
          links?.[u.role as "STUDENT" | "TEACHER"] ?? input.link,
      })),
    });
  }

  async list(
    actor: AuthenticatedUser,
    opts: { unreadOnly?: boolean; limit?: number; page?: number } = {},
  ): Promise<{ items: NotificationSummary[]; total: number; page: number; limit: number }> {
    const limit = Math.min(Math.max(opts.limit ?? 20, 1), 50);
    const page = Math.max(opts.page ?? 1, 1);
    const where: Prisma.NotificationWhereInput = { recipientId: actor.id };
    if (opts.unreadOnly) where.readAt = null;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        include: { actor: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
    ]);

    return {
      items: items.map((n) => this.map(n)),
      total,
      page,
      limit,
    };
  }

  async unreadCount(actor: AuthenticatedUser): Promise<{ count: number }> {
    const count = await this.prisma.notification.count({
      where: { recipientId: actor.id, readAt: null },
    });
    return { count };
  }

  async markRead(actor: AuthenticatedUser, id: string): Promise<NotificationSummary> {
    const updated = await this.prisma.notification.updateMany({
      where: { id, recipientId: actor.id },
      data: { readAt: new Date() },
    });
    if (updated.count === 0) throw new NotFoundException("Notification not found");
    const row = await this.prisma.notification.findFirst({
      where: { id, recipientId: actor.id },
      include: { actor: { select: { name: true } } },
    });
    if (!row) throw new NotFoundException("Notification not found");
    return this.map(row);
  }

  async markAllRead(actor: AuthenticatedUser): Promise<{ updated: number }> {
    const res = await this.prisma.notification.updateMany({
      where: { recipientId: actor.id, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated: res.count };
  }

  async remove(actor: AuthenticatedUser, id: string): Promise<{ id: string }> {
    const deleted = await this.prisma.notification.deleteMany({
      where: { id, recipientId: actor.id },
    });
    if (deleted.count === 0) throw new NotFoundException("Notification not found");
    return { id };
  }

  private map(row: {
    id: string;
    recipientId: string;
    actorId: string | null;
    schoolId: string | null;
    type: string;
    title: string;
    body: string | null;
    link: string | null;
    readAt: Date | null;
    createdAt: Date;
    actor?: { name: string } | null;
  }): NotificationSummary {
    return {
      id: row.id,
      recipientId: row.recipientId,
      actorId: row.actorId ?? null,
      actorName: row.actor?.name ?? null,
      schoolId: row.schoolId ?? null,
      type: row.type,
      title: row.title,
      body: row.body ?? null,
      link: row.link ?? null,
      readAt: row.readAt ?? null,
      createdAt: row.createdAt,
    };
  }
}
