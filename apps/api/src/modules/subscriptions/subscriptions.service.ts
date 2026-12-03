import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import type { UpdateSubscriptionDto } from "./dto/update-subscription.dto.js";

@Injectable()
export class SubscriptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async current(actor: AuthenticatedUser) {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }
    const subscription = await this.prisma.subscription.findFirst({
      where: { schoolId: actor.schoolId },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
    });
    return subscription;
  }

  async update(actor: AuthenticatedUser, dto: UpdateSubscriptionDto) {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }

    // Choosing a plan and activating a subscription are billing actions. They
    // must go through an approved custom code or a completed payment, never
    // through this endpoint, otherwise a school admin could grant themselves
    // any plan - including a private custom plan - for free.
    if (dto.planId) {
      throw new ForbiddenException(
        "Changing the plan is only possible through checkout. Apply an approved code or subscribe from Plans & billing.",
      );
    }
    if (dto.status === "ACTIVE") {
      throw new ForbiddenException(
        "A subscription is activated by a completed payment, not by editing it.",
      );
    }

    const existing = await this.prisma.subscription.findFirst({
      where: { schoolId: actor.schoolId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException("No subscription found for this school");
    }

    return this.prisma.subscription.update({
      where: { id: existing.id },
      data: dto.status
        ? { status: dto.status as "CANCELLED" | "EXPIRED" }
        : {},
      include: { plan: true },
    });
  }
}
