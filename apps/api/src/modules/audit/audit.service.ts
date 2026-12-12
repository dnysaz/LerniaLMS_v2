import { Injectable, Optional } from "@nestjs/common";
import type { Prisma } from "@prisma/client";

import { PrismaService } from "../../prisma/prisma.service.js";
import { PlatformConfigService } from "../settings/platform-config.service.js";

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
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly platform?: PlatformConfigService,
  ) {}

  async record(input: AuditLogInput): Promise<void> {
    // Auditing is on by default; the superadmin can switch it off from
    // platform settings when an audit trail is not wanted.
    if (
      this.platform &&
      !(await this.platform.getBoolean("auditLog", true))
    ) {
      return;
    }

    // Snapshot the actor's identity into metadata so the log stays readable
    // (and filterable by role) even after the actor account is deleted.
    // Explicit metadata values from the caller always win.
    let metadata: unknown = input.metadata;
    if (input.actorId) {
      const isPlainObject =
        metadata !== null &&
        typeof metadata === "object" &&
        !Array.isArray(metadata);
      const base = (isPlainObject ? metadata : {}) as Record<string, unknown>;
      const needsSnapshot =
        !base.actorRole || !base.actorName || !base.actorEmail;
      if (needsSnapshot) {
        const actor = await this.prisma.user.findUnique({
          where: { id: input.actorId },
          select: { name: true, email: true, role: true },
        });
        if (actor) {
          metadata = {
            ...base,
            actorRole: base.actorRole ?? actor.role,
            actorName: base.actorName ?? actor.name,
            actorEmail: base.actorEmail ?? actor.email,
          };
        }
      }
    }

    await this.prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        schoolId: input.schoolId ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        before: (input.before ?? undefined) as Prisma.InputJsonValue | undefined,
        after: (input.after ?? undefined) as Prisma.InputJsonValue | undefined,
        metadata: (metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  }

  async list(
    schoolId?: string | null,
    options?: {
      adminOnly?: boolean;
      all?: boolean;
      limit?: number;
      offset?: number;
    },
  ) {
    const take = options?.limit ?? 50;
    const offset = options?.offset ?? 0;
    const where = options?.all
      ? undefined
      : schoolId
        ? { schoolId }
        : { schoolId: null };

    // Admin-only filtering needs the actor role, so over-fetch, filter in
    // memory, then page the filtered rows.
    if (options?.adminOnly) {
      const rows = await this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 1000,
        include: { school: { select: { name: true } } },
      });
      const filtered = (await this.enrich(rows)).filter(
        (row) => row.actorRole === "ADMIN",
      );
      return {
        items: filtered.slice(offset, offset + take),
        total: filtered.length,
        limit: take,
        offset,
      };
    }

    const [total, rows] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: offset,
        take,
        include: { school: { select: { name: true } } },
      }),
    ]);

    return { items: await this.enrich(rows), total, limit: take, offset };
  }

  private async enrich(
    rows: Array<{
      id: string;
      actorId: string | null;
      schoolId: string | null;
      action: string;
      entity: string;
      entityId: string | null;
      before: unknown;
      after: unknown;
      metadata: unknown;
      createdAt: Date;
      school?: { name: string } | null;
    }>,
  ) {
    const actorIds = Array.from(
      new Set(rows.map((r) => r.actorId).filter(Boolean)),
    ) as string[];
    const actors = actorIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, name: true, email: true, role: true },
        })
      : [];
    const actorMap = new Map(actors.map((a) => [a.id, a]));

    return rows.map((row) => {
      const actor = row.actorId ? actorMap.get(row.actorId) ?? null : null;
      const metaRole = (row.metadata as { actorRole?: unknown } | null)
        ?.actorRole;
      const actorRole =
        actor?.role ?? (typeof metaRole === "string" ? metaRole : null);
      return {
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
        actor,
        actorRole,
        schoolName: row.school?.name ?? null,
      };
    });
  }
}
