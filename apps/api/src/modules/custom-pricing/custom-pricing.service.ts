import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import { randomInt } from "node:crypto";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type {
  CreateCustomPricingRequestDto,
  RedeemCustomPricingCodeDto,
} from "./dto/create-custom-pricing-request.dto.js";

export type CustomPricingSummary = {
  id: string;
  code: string;
  status: string;
  institution: string;
  contactName: string;
  contactEmail: string;
  phone: string | null;
  students: number;
  teachers: number;
  cycle: string;
  needs: string | null;
  proposedPrice: number | null;
  counterPrice: number | null;
  finalPrice: number | null;
  rejectedReason: string | null;
  planId: string | null;
  planName: string | null;
  planPrice: number | null;
  taxPercentage: number;
  discountPercentage: number;
  schoolId: string | null;
  schoolName: string | null;
  createdAt: Date;
  approvedAt: Date | null;
  redeemedAt: Date | null;
};

@Injectable()
export class CustomPricingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  private async uniqueCode(): Promise<string> {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      const existing = await this.prisma.customPricingRequest.findUnique({
        where: { code },
      });
      if (!existing) return code;
    }
    throw new Error("Unable to generate a unique code. Please try again.");
  }

  async create(actor: AuthenticatedUser, dto: CreateCustomPricingRequestDto) {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }
    if (actor.role !== "ADMIN") {
      throw new ForbiddenException("Only school admins can submit custom pricing requests");
    }

    const code = await this.uniqueCode();
    const row = await this.prisma.customPricingRequest.create({
      data: {
        code,
        institution: dto.institution.trim(),
        // Contact identity is authoritative from the signed-in account. Never
        // trust editable contact fields from the request body.
        contactName: actor.name.trim(),
        contactEmail: actor.email.trim().toLowerCase(),
        phone: dto.phone?.trim() || null,
        students: dto.students,
        teachers: dto.teachers,
        cycle: dto.cycle,
        needs: dto.needs?.trim() || null,
        proposedPrice: dto.proposedPrice ?? null,
        schoolId: actor.schoolId,
        status: "PENDING",
      },
      include: { plan: true, school: true },
    });
    await this.notifications.notifySuperadmins({
      actorId: actor.id,
      type: "custom_pricing_created",
      title: "New custom pricing request",
      body: `${actor.name} submitted a request for ${row.institution} (code ${row.code}).`,
      link: "/sys-admin/custom-pricing",
    });
    await this.audit.record({
      actorId: actor.id,
      schoolId: actor.schoolId,
      action: "CREATE",
      entity: "custom_pricing",
      entityId: row.id,
      after: { code: row.code, institution: row.institution, status: row.status, students: row.students, teachers: row.teachers },
      metadata: { source: "customPricing.create" },
    });
    return this.withRelations(row);
  }

  async list(actor: AuthenticatedUser) {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can view all custom pricing requests");
    }
    const rows = await this.prisma.customPricingRequest.findMany({
      orderBy: { createdAt: "desc" },
      include: { plan: true, school: true },
    });
    return rows.map((row) => this.withRelations(row));
  }

  async getMyRequests(actor: AuthenticatedUser) {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }
    const rows = await this.prisma.customPricingRequest.findMany({
      where: {
        schoolId: actor.schoolId,
        contactEmail: actor.email.trim().toLowerCase(),
      },
      orderBy: { createdAt: "desc" },
      include: { plan: true, school: true },
    });
    return rows.map((row) => this.withRelations(row));
  }

  async findOne(actor: AuthenticatedUser, id: string) {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can inspect custom pricing requests");
    }
    const row = await this.prisma.customPricingRequest.findUnique({
      where: { id },
      include: { plan: true, school: true },
    });
    if (!row) throw new NotFoundException("Custom pricing request not found");
    return this.withRelations(row);
  }

  async getByCode(actor: AuthenticatedUser, code: string) {
    if (actor.role !== "SUPERADMIN" && actor.role !== "ADMIN") {
      throw new ForbiddenException("Not allowed to view this request");
    }
    const row = await this.prisma.customPricingRequest.findUnique({
      where: { code },
      include: { plan: true, school: true },
    });
    if (!row) throw new NotFoundException("Code not found");
    if (actor.role === "ADMIN") {
      if (row.schoolId !== actor.schoolId) {
        throw new ForbiddenException("Not allowed to view this request");
      }
      this.assertRequester(actor, row.contactEmail);
    }
    return this.withRelations(row);
  }

  async counter(actor: AuthenticatedUser, id: string, counterPrice: number) {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can counter-offer");
    }
    if (!Number.isFinite(counterPrice) || counterPrice <= 0) {
      throw new BadRequestException("Counter-offer price must be greater than zero");
    }
    const existing = await this.prisma.customPricingRequest.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException("Custom pricing request not found");
    if (existing.status !== "PENDING" && existing.status !== "ACCEPTED") {
      throw new BadRequestException("This request cannot be countered in its current state");
    }

    const row = await this.prisma.customPricingRequest.update({
      where: { id },
      data: {
        status: "COUNTERED",
        counterPrice,
      },
      include: { plan: true, school: true },
    });
    if (existing.schoolId) {
      await this.notifications.notifyAdmins(existing.schoolId, {
        actorId: actor.id,
        type: "custom_pricing_countered",
        title: "Counter-offer from superadmin",
        body: `Superadmin offered Rp${counterPrice.toLocaleString("id-ID")} per student for code ${existing.code}. Review the offer on the custom pricing page.`,
        link: "/app/plans/custom-pricing",
      });
    }
    await this.audit.record({
      actorId: actor.id,
      schoolId: existing.schoolId ?? null,
      action: "UPDATE",
      entity: "custom_pricing",
      entityId: row.id,
      before: { status: existing.status, counterPrice: existing.counterPrice },
      after: { status: row.status, counterPrice: row.counterPrice, code: row.code },
      metadata: { source: "customPricing.counter" },
    });
    return this.withRelations(row);
  }

  async accept(actor: AuthenticatedUser, id: string) {
    if (actor.role !== "ADMIN") {
      throw new ForbiddenException("Only school admins can accept a counter-offer");
    }
    const existing = await this.prisma.customPricingRequest.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException("Custom pricing request not found");
    if (existing.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Not allowed to access this request");
    }
    this.assertRequester(actor, existing.contactEmail);
    if (existing.status !== "COUNTERED") {
      throw new BadRequestException("No counter-offer to accept");
    }

    const row = await this.prisma.customPricingRequest.update({
      where: { id },
      data: {
        status: "ACCEPTED",
        finalPrice: existing.counterPrice,
      },
      include: { plan: true, school: true },
    });
    await this.notifications.notifySuperadmins({
      actorId: actor.id,
      type: "custom_pricing_accepted",
      title: "Counter-offer accepted",
      body: `${actor.name} accepted the counter-offer for code ${existing.code}.`,
      link: "/sys-admin/custom-pricing",
    });
    await this.audit.record({
      actorId: actor.id,
      schoolId: actor.schoolId,
      action: "UPDATE",
      entity: "custom_pricing",
      entityId: row.id,
      before: { status: existing.status, finalPrice: existing.finalPrice },
      after: { status: row.status, finalPrice: row.finalPrice, code: row.code },
      metadata: { source: "customPricing.accept" },
    });
    return this.withRelations(row);
  }

  async counterOffer(actor: AuthenticatedUser, id: string, proposedPrice: number) {
    if (actor.role !== "ADMIN") {
      throw new ForbiddenException("Only school admins can counter-offer");
    }
    if (!Number.isFinite(proposedPrice) || proposedPrice <= 0) {
      throw new BadRequestException(
        "Counter-offer price must be greater than zero",
      );
    }
    const existing = await this.prisma.customPricingRequest.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException("Custom pricing request not found");
    if (existing.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Not allowed to access this request");
    }
    this.assertRequester(actor, existing.contactEmail);
    if (existing.status !== "COUNTERED") {
      throw new BadRequestException("No counter-offer to respond to");
    }

    const row = await this.prisma.customPricingRequest.update({
      where: { id },
      data: {
        status: "PENDING",
        proposedPrice,
      },
      include: { plan: true, school: true },
    });
    await this.notifications.notifySuperadmins({
      actorId: actor.id,
      type: "custom_pricing_counter_offer",
      title: "New counter-offer",
      body: `${actor.name} counter-offered ${proposedPrice} for code ${existing.code}.`,
      link: "/sys-admin/custom-pricing",
    });
    await this.audit.record({
      actorId: actor.id,
      schoolId: actor.schoolId,
      action: "UPDATE",
      entity: "custom_pricing",
      entityId: row.id,
      before: { status: existing.status, proposedPrice: existing.proposedPrice },
      after: { status: row.status, proposedPrice: row.proposedPrice, code: row.code },
      metadata: { source: "customPricing.counterOffer" },
    });
    return this.withRelations(row);
  }

  async approve(
    actor: AuthenticatedUser,
    id: string,
    price?: number,
    taxPercentage?: number,
    discountPercentage?: number,
  ) {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can approve custom pricing requests");
    }
    const existing = await this.prisma.customPricingRequest.findUnique({
      where: { id },
      include: { plan: true },
    });
    if (!existing) throw new NotFoundException("Custom pricing request not found");
    if (existing.status === "REDEEMED") {
      throw new ForbiddenException("This request has already been redeemed.");
    }
    // An approved request can still be corrected by a superadmin: the final
    // price, tax and discount are written back to the linked plan.
    const isExistingApproval = existing.status === "APPROVED";
    if (
      !isExistingApproval &&
      existing.status !== "ACCEPTED" &&
      existing.status !== "PENDING"
    ) {
      throw new BadRequestException("This request is not ready for approval");
    }
    if (
      taxPercentage != null &&
      (!Number.isFinite(taxPercentage) || taxPercentage < 0 || taxPercentage > 100)
    ) {
      throw new BadRequestException("Tax percentage must be between 0 and 100");
    }
    if (
      discountPercentage != null &&
      (!Number.isFinite(discountPercentage) ||
        discountPercentage < 0 ||
        discountPercentage > 100)
    ) {
      throw new BadRequestException("Discount percentage must be between 0 and 100");
    }

    const requestedPrice =
      price ?? existing.finalPrice ?? existing.proposedPrice ?? existing.counterPrice;
    if (!requestedPrice || !Number.isFinite(requestedPrice) || requestedPrice <= 0) {
      throw new BadRequestException("Set a final price per student before approving");
    }
    const finalPrice = Math.round(requestedPrice);
    const nextTax = Math.round(
      taxPercentage ?? existing.plan?.taxPercentage ?? 0,
    );
    const nextDiscount = Math.round(
      discountPercentage ?? existing.plan?.discountPercentage ?? 0,
    );

    let resolvedPlanId = existing.planId ?? null;
    if (!resolvedPlanId) {
      const created = await this.prisma.plan.create({
        data: {
          name: `Custom ${existing.code}`,
          pricePerStudent: finalPrice,
          maxStudents: existing.students,
          maxTeachers: existing.teachers,
          cycle: existing.cycle,
          taxPercentage: Math.max(0, Math.min(100, nextTax)),
          discountPercentage: Math.max(0, Math.min(100, nextDiscount)),
          isPublic: false,
        },
      });
      resolvedPlanId = created.id;
    } else {
      await this.prisma.plan.update({
        where: { id: resolvedPlanId },
        data: {
          pricePerStudent: finalPrice,
          maxStudents: existing.students,
          maxTeachers: existing.teachers,
          cycle: existing.cycle,
          taxPercentage: Math.max(0, Math.min(100, nextTax)),
          discountPercentage: Math.max(0, Math.min(100, nextDiscount)),
        },
      });
    }

    const row = await this.prisma.customPricingRequest.update({
      where: { id },
      data: {
        status: "APPROVED",
        planId: resolvedPlanId,
        finalPrice,
        approvedAt: existing.approvedAt ?? new Date(),
      },
      include: { plan: true, school: true },
    });
    if (!isExistingApproval && existing.schoolId) {
      await this.notifications.notifyAdmins(existing.schoolId, {
        actorId: actor.id,
        type: "custom_pricing_approved",
        title: "Custom pricing approved",
        body: `Your request (code ${existing.code}) was approved at Rp${finalPrice.toLocaleString("id-ID")} per student. See the package status on the custom pricing page.`,
        link: "/app/plans/custom-pricing",
      });
    }
    await this.audit.record({
      actorId: actor.id,
      schoolId: existing.schoolId ?? null,
      action: "UPDATE",
      entity: "custom_pricing",
      entityId: row.id,
      before: { status: existing.status, finalPrice: existing.finalPrice },
      after: { status: row.status, finalPrice: row.finalPrice, code: row.code, planId: row.planId },
      metadata: { source: "customPricing.approve" },
    });
    return this.withRelations(row);
  }

  async reject(actor: AuthenticatedUser, id: string, reason?: string) {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can reject custom pricing requests");
    }
    const existing = await this.prisma.customPricingRequest.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Custom pricing request not found");
    if (existing.status === "REDEEMED") {
      throw new ForbiddenException("This request has already been redeemed.");
    }
    const normalizedReason = reason?.trim() ? reason.trim() : null;
    const row = await this.prisma.customPricingRequest.update({
      where: { id },
      data: { status: "REJECTED", rejectedReason: normalizedReason },
      include: { plan: true, school: true },
    });
    if (existing.schoolId) {
      await this.notifications.notifyAdmins(existing.schoolId, {
        actorId: actor.id,
        type: "custom_pricing_rejected",
        title: "Custom pricing request declined",
        body: [
          `Your request for ${existing.institution} (code ${existing.code}) was not approved.`,
          normalizedReason ? `Reason: ${normalizedReason}` : null,
        ]
          .filter(Boolean)
          .join(" "),
        link: "/app/plans/custom-pricing",
      });
    }
    await this.audit.record({
      actorId: actor.id,
      schoolId: existing.schoolId ?? null,
      action: "UPDATE",
      entity: "custom_pricing",
      entityId: row.id,
      before: { status: existing.status },
      after: { status: row.status, code: row.code },
      metadata: { source: "customPricing.reject" },
    });
    return this.withRelations(row);
  }

  async remove(actor: AuthenticatedUser, id: string) {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can delete custom pricing requests");
    }
    const existing = await this.prisma.customPricingRequest.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Custom pricing request not found");
    await this.prisma.customPricingRequest.delete({ where: { id } });
    await this.audit.record({
      actorId: actor.id,
      schoolId: existing.schoolId ?? null,
      action: "DELETE",
      entity: "custom_pricing",
      entityId: id,
      before: { code: existing.code, institution: existing.institution, status: existing.status },
      metadata: { source: "customPricing.remove" },
    });
    return { id };
  }

  async redeem(actor: AuthenticatedUser, dto: RedeemCustomPricingCodeDto) {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }

    if (actor.role !== "ADMIN") {
      throw new ForbiddenException("Only school admins can redeem a custom pricing code");
    }

    const row = await this.prisma.customPricingRequest.findUnique({
      where: { code: dto.code },
      include: { plan: true },
    });

    if (!row) throw new NotFoundException("Code not found.");
    if (row.schoolId !== actor.schoolId) {
      throw new ForbiddenException("This code does not belong to your school");
    }
    this.assertRequester(actor, row.contactEmail);
    if (row.status === "REDEEMED") {
      throw new ForbiddenException("This code has already been used.");
    }
    if (row.status === "REJECTED") {
      throw new ForbiddenException("This code was rejected. Please request a new one.");
    }
    if (row.status !== "APPROVED" || !row.planId) {
      throw new ForbiddenException("This request is still waiting for superadmin approval.");
    }

    // Applying a code only starts checkout. The subscription is activated by
    // the payment confirmation flow after Midtrans reports a successful
    // payment, so an approved code is never activated for free here.
    return {
      request: this.withRelations(row),
      paymentRequired: true,
      plan: row.plan
        ? {
            id: row.plan.id,
            name: row.plan.name,
            pricePerStudent: row.plan.pricePerStudent,
            maxStudents: row.plan.maxStudents,
            maxTeachers: row.plan.maxTeachers,
            cycle: row.plan.cycle,
            taxPercentage: row.plan.taxPercentage,
            discountPercentage: row.plan.discountPercentage,
          }
        : null,
    };
  }

  private assertRequester(actor: AuthenticatedUser, contactEmail: string) {
    if (actor.email.trim().toLowerCase() !== contactEmail.trim().toLowerCase()) {
      throw new ForbiddenException(
        "This request was submitted by a different account.",
      );
    }
  }

  private withRelations(
    row: Awaited<ReturnType<PrismaService["customPricingRequest"]["findMany"]>>[number] & {
      plan?: {
        name: string;
        pricePerStudent: number;
        taxPercentage: number;
        discountPercentage: number;
      } | null;
      school?: { name: string } | null;
    },
  ): CustomPricingSummary {
    return {
      id: row.id,
      code: row.code,
      status: row.status,
      institution: row.institution,
      contactName: row.contactName,
      contactEmail: row.contactEmail,
      phone: row.phone,
      students: row.students,
      teachers: row.teachers,
      cycle: row.cycle,
      needs: row.needs,
      proposedPrice: row.proposedPrice,
      counterPrice: row.counterPrice,
      finalPrice: row.finalPrice,
      rejectedReason: row.rejectedReason ?? null,
      planId: row.planId,
      planName: row.plan?.name ?? null,
      planPrice: row.plan?.pricePerStudent ?? null,
      taxPercentage: row.plan?.taxPercentage ?? 0,
      discountPercentage: row.plan?.discountPercentage ?? 0,
      schoolId: row.schoolId,
      schoolName: row.school?.name ?? null,
      createdAt: row.createdAt,
      approvedAt: row.approvedAt,
      redeemedAt: row.redeemedAt,
    };
  }
}