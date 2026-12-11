import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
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

  async list(actor: AuthenticatedUser, schoolId?: string) {
    const where: Prisma.TodoWhereInput = { userId: actor.id };

    if (actor.role === "SUPERADMIN" && schoolId) {
      where.schoolId = schoolId;
    } else if (actor.schoolId) {
      where.schoolId = actor.schoolId;
    }

    return this.prisma.todo.findMany({ where, orderBy: { createdAt: "desc" } });
  }

  async create(actor: AuthenticatedUser, dto: CreateTodoDto) {
    const data: Prisma.TodoCreateInput = {
      title: dto.title,
      completed: dto.completed ?? false,
      user: { connect: { id: actor.id } },
      ...(actor.schoolId ? { school: { connect: { id: actor.schoolId } } } : {}),
    };

    const created = await this.prisma.todo.create({ data });

    if (actor.schoolId && actor.role === "STUDENT") {
      await this.notifications.notifyTeachers(actor.schoolId, {
        actorId: actor.id,
        type: "todo_created",
        title: "New task",
        body: `${actor.name || "A student"} added task "${dto.title}".`,
        link: "/teacher",
      });
    }

    return created;
  }

  async toggle(id: string, actor: AuthenticatedUser) {
    const existing = await this.findOwned(id, actor);
    if (!existing) {
      throw new NotFoundException("Todo not found");
    }

    return this.prisma.todo.update({
      where: { id: existing.id },
      data: { completed: !existing.completed },
    });
  }

  async remove(id: string, actor: AuthenticatedUser) {
    const existing = await this.findOwned(id, actor);
    if (!existing) {
      throw new NotFoundException("Todo not found");
    }

    return this.prisma.todo.delete({ where: { id: existing.id } });
  }

  private async findOwned(id: string, actor: AuthenticatedUser) {
    return this.prisma.todo.findFirst({
      where: this.ownerWhere(id, actor),
    });
  }

  private ownerWhere(
    id: string,
    actor: AuthenticatedUser,
  ): Prisma.TodoWhereInput {
    if (actor.role === "SUPERADMIN") return { id };
    return {
      id,
      userId: actor.id,
      ...(actor.schoolId ? { schoolId: actor.schoolId } : {}),
    };
  }

  private canAccess(
    todo: { userId: string | null; schoolId: string | null },
    actor: AuthenticatedUser,
  ): boolean {
    if (actor.role === "SUPERADMIN") return true;
    if (todo.userId && todo.userId !== actor.id) return false;
    if (todo.schoolId && todo.schoolId !== actor.schoolId) return false;
    return true;
  }
}
