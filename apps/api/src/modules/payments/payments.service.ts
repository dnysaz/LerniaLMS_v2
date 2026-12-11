import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from "@nestjs/common";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";

export type MidtransConfig = {
  clientKey: string | null;
  isProduction: boolean;
  snapUrl: string;
};

export type SnapPaymentResult = {
  token: string;
  redirectUrl: string;
  orderId: string;
  expiresAt: string;
};

function addMonths(date: Date, months: number): Date {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

type MidtransTransactionStatus = {
  transaction_status?: string;
  fraud_status?: string;
  status_code?: string;
  status_message?: string;
  gross_amount?: string;
};

export type MidtransNotification = MidtransTransactionStatus & {
  order_id?: string;
  signature_key?: string;
};

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly audit?: AuditService,
  ) {}

  getConfig(): MidtransConfig {
    const isProduction = process.env.MIDTRANS_IS_PRODUCTION === "true";
    const base = isProduction
      ? "https://app.midtrans.com"
      : "https://app.sandbox.midtrans.com";

    return {
      clientKey: process.env.MIDTRANS_CLIENT_KEY ?? null,
      isProduction,
      snapUrl: `${base}/snap/snap.js`,
    };
  }

  async history(actor: AuthenticatedUser) {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }

    const [orders, invoices] = await Promise.all([
      this.prisma.paymentOrder.findMany({
        where: { schoolId: actor.schoolId },
        include: { plan: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      }),
      this.prisma.invoice.findMany({
        where: { schoolId: actor.schoolId },
        orderBy: { issuedAt: "desc" },
      }),
    ]);

    const invoiceByOrder = new Map(
      invoices
        .filter((invoice) => invoice.orderId)
        .map((invoice) => [invoice.orderId as string, invoice]),
    );

    const rows: Array<{
      id: string;
      invoiceId: string | null;
      orderId: string | null;
      planId: string | null;
      planName: string;
      amount: number;
      months: number | null;
      status: string;
      issuedAt: Date;
      paidAt: Date | null;
      expiresAt: Date | null;
      snapToken: string | null;
      redirectUrl: string | null;
    }> = orders.map((order) => {
      const invoice = invoiceByOrder.get(order.orderId) ?? null;
      return {
        id: invoice?.id ?? order.orderId,
        invoiceId: invoice?.id ?? null,
        orderId: order.orderId,
        planId: order.planId,
        planName: order.plan?.name ?? "Subscription",
        amount: order.amount,
        months: order.months,
        status:
          order.status === "PENDING" &&
          order.expiresAt &&
          order.expiresAt.getTime() <= Date.now()
            ? "EXPIRED"
            : order.status,
        issuedAt: order.createdAt,
        paidAt: invoice?.paidAt ?? null,
        expiresAt: order.expiresAt,
        snapToken: order.snapToken,
        redirectUrl: order.redirectUrl,
      };
    });

    // Old invoices (for example free plan activations) have no payment order.
    for (const invoice of invoices) {
      if (invoice.orderId) continue;
      rows.push({
        id: invoice.id,
        invoiceId: invoice.id,
        orderId: null,
        planId: null,
        planName: "Subscription",
        amount: invoice.amount,
        months: null,
        status: invoice.status,
        issuedAt: invoice.issuedAt,
        paidAt: invoice.paidAt,
        expiresAt: null,
        snapToken: null,
        redirectUrl: null,
      });
    }

    return rows.sort(
      (a, b) => b.issuedAt.getTime() - a.issuedAt.getTime(),
    );
  }

  async removePendingOrder(actor: AuthenticatedUser, orderId: string) {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }

    const order = await this.prisma.paymentOrder.findUnique({
      where: { orderId },
    });

    if (!order || order.schoolId !== actor.schoolId) {
      throw new NotFoundException("Payment not found");
    }

    if (order.status === "PAID") {
      throw new ForbiddenException("Paid payments cannot be deleted");
    }

    const plan = await this.prisma.plan.findUnique({
      where: { id: order.planId },
      select: { name: true },
    });

    await this.prisma.paymentOrder.delete({ where: { id: order.id } });
    if (actor.role === "ADMIN") {
      await this.audit?.record({
        actorId: actor.id,
        schoolId: actor.schoolId,
        action: "DELETE",
        entity: "payment_order",
        entityId: order.id,
        before: {
          ...(plan?.name ? { planName: plan.name } : {}),
          orderId: order.orderId,
          status: order.status,
          amount: order.amount,
        },
        metadata: { source: "payments.removePendingOrder" },
      });
    }
    return { orderId };
  }

  private async findCustomPlanRequest(
    actor: AuthenticatedUser,
    planId: string,
    statuses: Array<"APPROVED" | "REDEEMED"> = ["APPROVED"],
  ) {
    if (!actor.schoolId) return null;
    return this.prisma.customPricingRequest.findFirst({
      where: {
        planId,
        schoolId: actor.schoolId,
        status: { in: statuses },
        contactEmail: actor.email.trim().toLowerCase(),
      },
    });
  }

  async createSnapToken(
    actor: AuthenticatedUser,
    planId: string,
    monthsOverride?: number,
  ): Promise<SnapPaymentResult> {
    if (actor.role !== "ADMIN" || !actor.schoolId) {
      throw new ForbiddenException("Only school admins can start a payment");
    }

    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) {
      throw new BadRequestException("Midtrans is not configured on the server");
    }

    const plan = await this.prisma.plan.findUnique({ where: { id: planId } });
    if (!plan) throw new NotFoundException("Plan not found");
    if (plan.isPublic === false) {
      const customRequest = await this.findCustomPlanRequest(actor, plan.id);
      if (!customRequest) {
        throw new ForbiddenException(
          "This custom plan is not available for this account. Apply your approved code first.",
        );
      }
    }

    const school = await this.prisma.school.findUnique({
      where: { id: actor.schoolId },
    });
    if (!school) throw new NotFoundException("School not found");

    const admin = await this.prisma.user.findUnique({ where: { id: actor.id } });
    if (!admin) throw new NotFoundException("Admin not found");

    const months = Number(monthsOverride ?? plan.cycle) || 1;
    const students = Math.max(1, plan.maxStudents || 1);
    const base = Math.round(plan.pricePerStudent * students * months);
    const discountAmt = Math.round((base * (plan.discountPercentage || 0)) / 100);
    const afterDiscount = base - discountAmt;
    const taxAmt = Math.round((afterDiscount * (plan.taxPercentage || 0)) / 100);
    const grossAmount = afterDiscount + taxAmt;

    if (grossAmount <= 0) {
      throw new BadRequestException(
        "This plan does not require a payment. Use Subscribe instead.",
      );
    }

    const isProduction = process.env.MIDTRANS_IS_PRODUCTION === "true";
    const apiUrl = isProduction
      ? "https://app.midtrans.com/snap/v1/transactions"
      : "https://app.sandbox.midtrans.com/snap/v1/transactions";

    const orderId = `LRN-${Date.now()}-${randomUUID().slice(0, 8)}`;
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const order = await this.prisma.paymentOrder.create({
      data: {
        orderId,
        schoolId: actor.schoolId,
        planId: plan.id,
        amount: grossAmount,
        months,
        expiresAt,
      },
    });

    const webUrl = (process.env.WEB_URL ?? "http://localhost:3000").replace(
      /\/$/,
      "",
    );

    const period = `${students} students x ${months} month${
      months === 1 ? "" : "s"
    }`;
    const payload = {
      transaction_details: {
        order_id: order.orderId,
        gross_amount: grossAmount,
      },
      item_details: [
        {
          // Midtrans requires the sum of item_details to equal gross_amount.
          // A single line item avoids rounding drift between the per-student
          // price and the final tax/discount total.
          id: plan.id.slice(0, 50),
          price: grossAmount,
          quantity: 1,
          name: `${plan.name} (${period})`.slice(0, 50),
        },
      ],
      customer_details: {
        first_name: admin.name,
        email: admin.email,
      },
      callbacks: {
        finish: `${webUrl}/app/plans`,
      },
      expiry: {
        unit: "hour",
        duration: 24,
      },
    };

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`,
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json()) as {
      token?: string;
      redirect_url?: string;
      error_messages?: string[];
    };

    if (!response.ok || !data.token) {
      await this.prisma.paymentOrder.update({
        where: { id: order.id },
        data: { status: "FAILED" },
      });
      throw new BadRequestException(
        data.error_messages?.join(", ") ?? "Failed to create Midtrans payment",
      );
    }

    await this.prisma.paymentOrder.update({
      where: { id: order.id },
      data: {
        snapToken: data.token,
        redirectUrl: data.redirect_url ?? "",
        expiresAt,
      },
    });

    return {
      token: data.token,
      redirectUrl: data.redirect_url ?? "",
      orderId: order.orderId,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async confirmPayment(
    actor: AuthenticatedUser,
    planId: string,
    orderId?: string,
    monthsOverride?: number,
  ) {
    if (actor.role !== "ADMIN" || !actor.schoolId) {
      throw new ForbiddenException("Only school admins can confirm a payment");
    }

    const plan = await this.prisma.plan.findUnique({ where: { id: planId } });
    if (!plan) throw new NotFoundException("Plan not found");
    const customRequest =
      plan.isPublic === false
        ? await this.findCustomPlanRequest(actor, plan.id, [
            "APPROVED",
            "REDEEMED",
          ])
        : null;
    if (plan.isPublic === false && !customRequest) {
      throw new ForbiddenException(
        "This custom plan is not available for this account. Apply your approved code first.",
      );
    }

    const months = Number(monthsOverride ?? plan.cycle) || 1;
    const students = Math.max(1, plan.maxStudents || 1);
    const base = Math.round(plan.pricePerStudent * students * months);
    const discountAmt = Math.round((base * (plan.discountPercentage || 0)) / 100);
    const afterDiscount = base - discountAmt;
    const taxAmt = Math.round((afterDiscount * (plan.taxPercentage || 0)) / 100);
    const amount = afterDiscount + taxAmt;

    // Free plans do not go through Midtrans, but a custom code still has to be
    // consumed so it cannot be redeemed repeatedly.
    if (amount <= 0) {
      const result = await this.activateSubscription(actor, plan, months);
      if (customRequest?.status === "APPROVED") {
        await this.prisma.customPricingRequest.updateMany({
          where: { id: customRequest.id, status: "APPROVED" },
          data: {
            status: "REDEEMED",
            redeemedAt: new Date(),
            schoolId: actor.schoolId,
          },
        });
      }
      await this.audit?.record({
        actorId: actor.id,
        schoolId: actor.schoolId,
        action: "UPDATE",
        entity: "subscription",
        entityId: (result as any).subscription?.id ?? null,
        after: { planId: plan.id, planName: plan.name, months },
        metadata: { source: "payments.confirmFree", amount: 0 },
      });
      return result;
    }

    if (!orderId) {
      throw new BadRequestException(
        "Payment reference is required to confirm this payment",
      );
    }

    const order = await this.prisma.paymentOrder.findUnique({
      where: { orderId },
    });
    if (
      !order ||
      order.schoolId !== actor.schoolId ||
      order.planId !== plan.id
    ) {
      throw new NotFoundException("Payment reference not found");
    }

    if (order.status === "PAID") {
      if (customRequest?.status === "APPROVED") {
        await this.prisma.customPricingRequest.updateMany({
          where: { id: customRequest.id, status: "APPROVED" },
          data: {
            status: "REDEEMED",
            redeemedAt: new Date(),
            schoolId: actor.schoolId,
          },
        });
      }
      return this.currentPaymentResult(actor.schoolId, order.orderId, plan);
    }

    if (customRequest?.status === "REDEEMED") {
      throw new ForbiddenException(
        "This custom pricing code has already been used.",
      );
    }

    const status = await this.verifyMidtransStatus(order.orderId);
    const transactionStatus = status.transaction_status;
    const settled =
      transactionStatus === "settlement" ||
      (transactionStatus === "capture" && status.fraud_status === "accept");

    if (!settled) {
      if (
        transactionStatus === "expire" ||
        transactionStatus === "cancel" ||
        transactionStatus === "deny" ||
        transactionStatus === "failure"
      ) {
        await this.prisma.paymentOrder.update({
          where: { id: order.id },
          data: { status: "FAILED" },
        });
      }
      throw new BadRequestException(
        `Payment is not completed yet (status: ${
          transactionStatus ?? "unknown"
        }). Please finish the payment and try again.`,
      );
    }

    const paidAmount = Number(status.gross_amount);
    if (Number.isFinite(paidAmount) && paidAmount !== order.amount) {
      throw new BadRequestException(
        "Paid amount does not match the selected plan",
      );
    }

    const settledResult = await this.settleOrder(order, plan, order.months ?? months);
    await this.audit?.record({
      actorId: actor.id,
      schoolId: actor.schoolId,
      action: "UPDATE",
      entity: "subscription",
      entityId: (settledResult as any).subscription?.id ?? null,
      after: { planId: plan.id, planName: plan.name, months: order.months ?? months, amount: order.amount },
      metadata: { source: "payments.confirm" },
    });
    return settledResult;
  }

  async handleMidtransNotification(body: MidtransNotification) {
    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) {
      throw new BadRequestException("Midtrans is not configured on the server");
    }

    const orderId = body.order_id;
    const statusCode = body.status_code;
    const grossAmount = body.gross_amount;
    const signature = body.signature_key?.toLowerCase();

    if (!orderId || !statusCode || !grossAmount || !signature) {
      throw new BadRequestException("Invalid Midtrans notification");
    }

    const expected = createHash("sha512")
      .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
      .digest("hex");

    if (
      !/^[a-f0-9]{128}$/.test(signature) ||
      !timingSafeEqual(
        Buffer.from(expected, "hex"),
        Buffer.from(signature, "hex"),
      )
    ) {
      throw new UnauthorizedException("Invalid Midtrans signature");
    }

    const order = await this.prisma.paymentOrder.findUnique({
      where: { orderId },
    });
    // Midtrans retries until it receives a 2xx response. Unknown orders are
    // acknowledged so notifications from another environment do not loop.
    if (!order) return { ok: true, ignored: true };

    const transactionStatus = body.transaction_status;
    const settled =
      transactionStatus === "settlement" ||
      (transactionStatus === "capture" && body.fraud_status === "accept");

    if (settled) {
      const paidAmount = Number(grossAmount);
      if (!Number.isFinite(paidAmount) || paidAmount !== order.amount) {
        this.logger.warn(`midtrans_webhook_amount_mismatch orderId=${orderId}`);
        throw new BadRequestException(
          "Paid amount does not match the selected plan",
        );
      }

      if (order.status !== "PAID") {
        const plan = await this.prisma.plan.findUnique({
          where: { id: order.planId },
        });
        if (!plan) throw new NotFoundException("Plan not found");
        // Use the billing period stored on the order so a 6/12-month
        // purchase is not silently settled as the plan's default cycle.
        await this.settleOrder(order, plan, order.months);
      }
      return { ok: true };
    }

    if (
      transactionStatus === "expire" ||
      transactionStatus === "cancel" ||
      transactionStatus === "deny" ||
      transactionStatus === "failure"
    ) {
      // Never regress a settled order (webhook retries / out-of-order delivery).
      await this.prisma.paymentOrder.updateMany({
        where: { id: order.id, status: { notIn: ["PAID", "EXPIRED", "FAILED"] } },
        data: {
          status: transactionStatus === "expire" ? "EXPIRED" : "FAILED",
        },
      });
    }

    return { ok: true };
  }

  private async settleOrder(
    order: {
      id: string;
      orderId: string;
      schoolId: string;
      planId: string;
      amount: number;
    },
    plan: { id: string; cycle: string; pricePerStudent?: number },
    monthsOverride?: number | null,
  ) {
    const isFree = Number(plan.pricePerStudent ?? 0) === 0;
    const months = Math.max(1, Number(monthsOverride ?? plan.cycle) || 1);
    const startedAt = new Date();
    const renewsAt = isFree ? null : addMonths(startedAt, months);

    const invoice = await this.prisma.$transaction(async (tx) => {
      // Claim the order first so a webhook and a client-side confirmation
      // arriving together cannot create two invoices or extend the plan twice.
      const claimed = await tx.paymentOrder.updateMany({
        where: { id: order.id, status: { not: "PAID" } },
        data: { status: "PAID" },
      });

      if (claimed.count === 0) {
        return tx.invoice.findUnique({ where: { orderId: order.orderId } });
      }

      const created = await tx.invoice.upsert({
        where: { orderId: order.orderId },
        update: {
          amount: order.amount,
          status: "PAID",
          paidAt: new Date(),
        },
        create: {
          schoolId: order.schoolId,
          orderId: order.orderId,
          amount: order.amount,
          status: "PAID",
          paidAt: new Date(),
        },
      });

      await tx.subscription.upsert({
        where: { schoolId: order.schoolId },
        update: {
          planId: plan.id,
          status: "ACTIVE",
          startedAt,
          renewsAt,
        },
        create: {
          schoolId: order.schoolId,
          planId: plan.id,
          status: "ACTIVE",
          startedAt,
          renewsAt,
        },
      });

      await tx.customPricingRequest.updateMany({
        where: {
          planId: order.planId,
          schoolId: order.schoolId,
          status: "APPROVED",
        },
        data: {
          status: "REDEEMED",
          redeemedAt: new Date(),
          schoolId: order.schoolId,
        },
      });

      return created;
    });

    const subscription = await this.prisma.subscription.findUnique({
      where: { schoolId: order.schoolId },
      include: { plan: true },
    });

    return { subscription, invoice, plan };
  }

  private async activateSubscription(
    actor: AuthenticatedUser,
    plan: { id: string; cycle?: string; pricePerStudent?: number },
    monthsOverride?: number,
  ) {
    if (!actor.schoolId) {
      throw new ForbiddenException("Only school admins can confirm a payment");
    }

    const isFree = Number(plan.pricePerStudent ?? 0) === 0;
    const months = Math.max(1, Number(monthsOverride ?? plan.cycle) || 1);
    const startedAt = new Date();
    const renewsAt = isFree ? null : addMonths(startedAt, months);

    // Confirming the same free/custom plan twice (for example a double click
    // or a client retry) must not create a second invoice or restart the term.
    const current = await this.prisma.subscription.findUnique({
      where: { schoolId: actor.schoolId },
      include: { plan: true },
    });
    const isSameActivePlan = current?.planId === plan.id && current.status === "ACTIVE";
    const stillValid =
      current?.renewsAt == null || current.renewsAt.getTime() > Date.now();
    if (isSameActivePlan && (isFree || stillValid)) {
      // Normalize legacy free subscriptions that still have an expiry date.
      if (isFree && current?.renewsAt != null) {
        const updated = await this.prisma.subscription.update({
          where: { schoolId: actor.schoolId },
          data: { renewsAt: null },
          include: { plan: true },
        });
        const invoice = await this.prisma.invoice.findFirst({
          where: { schoolId: actor.schoolId, subscriptionId: current.id },
          orderBy: { issuedAt: "desc" },
        });
        return { subscription: updated, invoice, plan };
      }
      const invoice = await this.prisma.invoice.findFirst({
        where: { schoolId: actor.schoolId, subscriptionId: current!.id },
        orderBy: { issuedAt: "desc" },
      });
      return { subscription: current, invoice, plan };
    }

    const subscription = await this.prisma.subscription.upsert({
      where: { schoolId: actor.schoolId },
      update: { planId: plan.id, status: "ACTIVE", startedAt, renewsAt },
      create: {
        schoolId: actor.schoolId,
        planId: plan.id,
        status: "ACTIVE",
        startedAt,
        renewsAt,
      },
      include: { plan: true },
    });

    const invoice = await this.prisma.invoice.create({
      data: {
        schoolId: actor.schoolId,
        subscriptionId: subscription.id,
        amount: 0,
        status: "PAID",
        paidAt: new Date(),
      },
    });

    return { subscription, invoice, plan };
  }

  private async currentPaymentResult(
    schoolId: string,
    orderId: string,
    plan: unknown,
  ) {
    const [subscription, invoice] = await Promise.all([
      this.prisma.subscription.findUnique({
        where: { schoolId },
        include: { plan: true },
      }),
      this.prisma.invoice.findUnique({ where: { orderId } }),
    ]);

    return { subscription, invoice, plan };
  }

  private async verifyMidtransStatus(
    orderId: string,
  ): Promise<MidtransTransactionStatus> {
    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) {
      throw new BadRequestException("Midtrans is not configured on the server");
    }

    const isProduction = process.env.MIDTRANS_IS_PRODUCTION === "true";
    const apiUrl = isProduction
      ? `https://api.midtrans.com/v2/${encodeURIComponent(orderId)}/status`
      : `https://api.sandbox.midtrans.com/v2/${encodeURIComponent(orderId)}/status`;

    const response = await fetch(apiUrl, {
      headers: {
        Accept: "application/json",
        Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString("base64")}`,
      },
      cache: "no-store",
    });

    const data = (await response.json().catch(() => ({}))) as
      MidtransTransactionStatus;

    if (!response.ok) {
      throw new BadRequestException(
        data.status_message || "Unable to verify the Midtrans payment",
      );
    }

    return data;
  }
}
