import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Paginated } from "@lernialms/shared";
import type { Prisma } from "@prisma/client";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import type { CreateInvoiceDto } from "./dto/create-invoice.dto.js";

export type InvoiceSummary = {
  id: string;
  schoolId: string;
  amount: number;
  status: string;
  issuedAt: Date;
  paidAt: Date | null;
};

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthenticatedUser, schoolId?: string): Promise<Paginated<InvoiceSummary>> {
    if (!actor.schoolId && actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Account not linked to a school");
    }
    const where: Prisma.InvoiceWhereInput = {};
    if (actor.role !== "SUPERADMIN") where.schoolId = actor.schoolId ?? undefined;
    else if (schoolId) where.schoolId = schoolId;

    const items = await this.prisma.invoice.findMany({
      where,
      orderBy: { issuedAt: "desc" },
    });
    return {
      items: items.map((i) => ({
        id: i.id,
        schoolId: i.schoolId,
        amount: i.amount,
        status: i.status,
        issuedAt: i.issuedAt,
        paidAt: i.paidAt,
      })),
      total: items.length,
      page: 1,
      limit: items.length || 20,
    };
  }

  async findOne(actor: AuthenticatedUser, id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: { school: { select: { id: true, name: true, slug: true } } },
    });

    if (!invoice) throw new NotFoundException("Invoice not found");
    if (actor.role !== "SUPERADMIN" && invoice.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }

    const [order, subscription] = await Promise.all([
      invoice.orderId
        ? this.prisma.paymentOrder.findUnique({
            where: { orderId: invoice.orderId },
            include: { plan: true },
          })
        : null,
      this.prisma.subscription.findUnique({
        where: { schoolId: invoice.schoolId },
        include: { plan: true },
      }),
    ]);

    const plan = order?.plan ?? subscription?.plan ?? null;
    let breakdown = null;

    if (plan) {
      const months = Number(plan.cycle) || 1;
      const students = Math.max(1, plan.maxStudents || 1);
      const unitPrice = Math.round(
        plan.pricePerStudent *
          (1 + (plan.taxPercentage || 0) / 100) *
          (1 - (plan.discountPercentage || 0) / 100),
      );
      const subtotal = plan.pricePerStudent * students * months;
      let discount = Math.round(
        (subtotal * (plan.discountPercentage || 0)) / 100,
      );
      let tax = Math.round(
        ((subtotal - discount) * (plan.taxPercentage || 0)) / 100,
      );

      // Midtrans charges a rounded unit price, so the paid total can differ by
      // a few rupiah from the theoretical breakdown. Fold that difference into
      // the tax line (or the discount when there is no tax) so
      // subtotal - discount + tax always equals the paid amount.
      const paidTotal = order?.amount ?? invoice.amount;
      const difference = paidTotal - (subtotal - discount + tax);
      if (difference !== 0) {
        if (tax > 0) {
          tax = Math.max(0, tax + difference);
        } else {
          discount = Math.max(0, discount - difference);
        }
      }

      breakdown = {
        unitPrice,
        students,
        months,
        subtotal,
        discount,
        tax,
        total: subtotal - discount + tax,
      };
    }

    return {
      ...invoice,
      plan,
      order,
      breakdown,
    };
  }

  async create(actor: AuthenticatedUser, dto: CreateInvoiceDto): Promise<InvoiceSummary> {
    if (actor.role !== "SUPERADMIN" && dto.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    const created = await this.prisma.invoice.create({
      data: {
        schoolId: dto.schoolId,
        amount: dto.amount,
        status: dto.status ?? "PENDING",
      },
    });
    await this.audit.record({
      actorId: actor.id,
      schoolId: created.schoolId,
      action: "CREATE",
      entity: "invoice",
      entityId: created.id,
      after: {
        amount: created.amount,
        status: created.status,
        schoolId: created.schoolId,
      },
      metadata: { source: "invoices.create" },
    });
    return {
      id: created.id,
      schoolId: created.schoolId,
      amount: created.amount,
      status: created.status,
      issuedAt: created.issuedAt,
      paidAt: created.paidAt,
    };
  }

  async remove(actor: AuthenticatedUser, id: string): Promise<{ id: string }> {
    const existing = await this.prisma.invoice.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Invoice not found");
    if (actor.role !== "SUPERADMIN" && existing.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    await this.prisma.invoice.delete({ where: { id } });
    await this.audit.record({
      actorId: actor.id,
      schoolId: existing.schoolId,
      action: "DELETE",
      entity: "invoice",
      entityId: id,
      before: { amount: existing.amount, status: existing.status },
      metadata: { source: "invoices.remove" },
    });
    return { id };
  }
}
