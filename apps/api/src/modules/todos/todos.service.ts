import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../prisma/prisma.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { CreateTodoDto } from "./dto/create-todo.dto.js";
import { UpdateTodoDto } from "./dto/update-todo.dto.js";

@Injectable()
export class TodosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(userId?: string, schoolId?: string) {
    const where: Prisma.TodoWhereInput = {};

    if (userId) where.userId = userId;
    if (schoolId) where.schoolId = schoolId;

    return this.prisma.todo.findMany({ where, orderBy: { createdAt: "desc" } });
  }

  async create(actor: any, dto: CreateTodoDto) {
    const data: Prisma.TodoCreateInput = {
      title: dto.title,
      completed: dto.completed ?? false,
    };

    if (actor?.schoolId) data.schoolId = actor.schoolId;
    if (actor?.userId) data.userId = actor.userId;

    const created = await this.prisma.todo.create({ data });
    const schoolId = (actor as any)?.schoolId;
    if (schoolId && (actor as any)?.role === "STUDENT") {
      await this.notifications.notifyTeachers(schoolId, {
        actorId: (actor as any)?.id,
        type: "todo_created",
        title: "New task",
        body: `${(actor as any)?.name ?? "A student"} added task "${dto.title}".`,
        link: "/teacher",
      });
    }
    return created;
  }

  async toggle(id: string, actor: any) {
    const existing = await this.prisma.todo.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Todo not found");

    // Only allow own todo or superadmin
    if (existing.userId && existing.userId !== actor?.id && actor?.role !== "SUPERADMIN") {
      throw new NotFoundException("Todo not found");
    }

    if (existing.schoolId && existing.schoolId !== actor?.schoolId && actor?.role !== "SUPERADMIN") {
      throw new NotFoundException("Todo not found");
    }

    return this.prisma.todo.update({
      where: { id },
      data: { completed: !existing.completed },
    });
  }

  async remove(id: string, actor: any) {
    const existing = await this.prisma.todo.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Todo not found");

    // Only allow own todo or superadmin
    if (existing.userId && existing.userId !== actor?.id && actor?.role !== "SUPERADMIN") {
      throw new NotFoundException("Todo not found");
    }

    if (existing.schoolId && existing.schoolId !== actor?.schoolId && actor?.role !== "SUPERADMIN") {
      throw new NotFoundException("Todo not found");
    }

    return this.prisma.todo.delete({ where: { id } });
  }
}