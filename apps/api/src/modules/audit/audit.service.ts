import { Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";

import { PrismaService } from "../../prisma/prisma.service.js";

export type AuditActionValue =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "RESTORE";

export type AuditLogInput = {
  actorId?: string | null;
  schoolId?: string | null;
  action: AuditActionValue;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  metadata?: unknown;
};

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditLogInput): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        schoolId: input.schoolId ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        before: (input.before ?? undefined) as Prisma.InputJsonValue | undefined,
        after: (input.after ?? undefined) as Prisma.InputJsonValue | undefined,
        metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  }

  async list(schoolId?: string | null, take = 200) {
    const rows = await this.prisma.auditLog.findMany({
      where: schoolId ? { schoolId } : { schoolId: null },
      orderBy: { createdAt: "desc" },
      take,
    });

    return rows.map((row) => ({
      id: row.id,
      actorId: row.actorId,
      schoolId: row.schoolId,
      action: row.action,
      entity: row.entity,
      entityId: row.entityId,
      before: row.before,
      after: row.after,
      metadata: row.metadata,
      createdAt: row.createdAt,
    }));
  }
}
