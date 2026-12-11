import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@prisma/client";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import type { CreatePlanDto } from "./dto/create-plan.dto.js";

export type PlanSummary = {
  id: string;
  name: string;
  pricePerStudent: number;
  maxStudents: number;
  maxTeachers: number;
  maxAdmins: number;
  cycle: string;
  taxPercentage: number;
  discountPercentage: number;
  features: string | null;
  recommended: boolean;
  isPopular: boolean;
  showDiscount: boolean;
  isPublic: boolean;
  schoolCount: number;
};

@Injectable()
export class PlansService {
  constructor(private readonly prisma: PrismaService) {}

  async list(publicOnly = true): Promise<PlanSummary[]> {
    const plans = await this.prisma.plan.findMany({
      where: publicOnly ? { isPublic: true } : undefined,
      include: { _count: { select: { subscriptions: true } } },
    });
    // Sort: Free plan first (by name), then by price descending
    const sorted = plans.sort((a, b) => {
      const aIsFree = a.pricePerStudent === 0;
      const bIsFree = b.pricePerStudent === 0;
      if (aIsFree && !bIsFree) return -1;
      if (!aIsFree && bIsFree) return 1;
      return b.pricePerStudent - a.pricePerStudent;
    });
    return sorted.map((p) => ({
      id: p.id,
      name: p.name,
      pricePerStudent: p.pricePerStudent,
      maxStudents: p.maxStudents,
      maxTeachers: p.maxTeachers,
      maxAdmins: p.maxAdmins,
      cycle: p.cycle,
      taxPercentage: p.taxPercentage,
      discountPercentage: p.discountPercentage,
      features: p.features ?? null,
      recommended: p.recommended ?? false,
      isPopular: p.isPopular ?? false,
      showDiscount: p.showDiscount ?? false,
      isPublic: p.isPublic ?? true,
      schoolCount: publicOnly ? 0 : (p._count?.subscriptions ?? 0),
    }));
  }

  async create(actor: AuthenticatedUser, dto: CreatePlanDto): Promise<PlanSummary> {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can create plans");
    }
    const count = await this.prisma.plan.count();
    if (count >= 6) {
      throw new ForbiddenException(
        "Maximum of 6 plans reached. Delete or reuse an existing plan first.",
      );
    }
    const created = await this.prisma.plan.create({ data: dto, include: { _count: { select: { subscriptions: true } } } });
    return {
      id: created.id,
      name: created.name,
      pricePerStudent: created.pricePerStudent,
      maxStudents: created.maxStudents,
      maxTeachers: created.maxTeachers,
      maxAdmins: created.maxAdmins,
      cycle: created.cycle,
      taxPercentage: created.taxPercentage,
      discountPercentage: created.discountPercentage,
      features: created.features ?? null,
      recommended: created.recommended ?? false,
      isPopular: created.isPopular ?? false,
      showDiscount: created.showDiscount ?? false,
      isPublic: created.isPublic ?? true,
      schoolCount: created._count?.subscriptions ?? 0,
    };
  }

  async update(actor: AuthenticatedUser, id: string, dto: Partial<CreatePlanDto>): Promise<PlanSummary> {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can update plans");
    }
    const existing = await this.prisma.plan.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException("Plan not found");
    const updated = await this.prisma.plan.update({
      where: { id },
      data: dto,
      include: { _count: { select: { subscriptions: true } } },
    });
    return {
      id: updated.id,
      name: updated.name,
      pricePerStudent: updated.pricePerStudent,
      maxStudents: updated.maxStudents,
      maxTeachers: updated.maxTeachers,
      maxAdmins: updated.maxAdmins,
      cycle: updated.cycle,
      taxPercentage: updated.taxPercentage,
      discountPercentage: updated.discountPercentage,
      features: updated.features ?? null,
      recommended: updated.recommended ?? false,
      isPopular: updated.isPopular ?? false,
      showDiscount: updated.showDiscount ?? false,
      isPublic: updated.isPublic ?? true,
      schoolCount: updated._count?.subscriptions ?? 0,
    };
  }

  async remove(actor: AuthenticatedUser, id: string): Promise<{ id: string }> {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can delete plans");
    }
    const existing = await this.prisma.plan.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Plan not found");
    await this.prisma.plan.delete({ where: { id } });
    return { id };
  }
}