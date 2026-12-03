import { ForbiddenException, Injectable } from "@nestjs/common";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async platform(actor: AuthenticatedUser) {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can view platform analytics");
    }

    const now = new Date();
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    const nextMonthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    );
    const lastMonthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
    );
    const sixMonthsStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1),
    );

    const [
      schoolCount,
      studentCount,
      teacherCount,
      activeSubscriptionCount,
      subscriptions,
      schools,
      userCounts,
      pendingRequests,
      recentSchools,
      recentUsers,
      recentInvoices,
      recentPricing,
      recentClasses,
      paidInvoices,
      thisMonthRevenue,
      lastMonthRevenue,
    ] = await Promise.all([
      this.prisma.school.count(),
      this.prisma.user.count({ where: { role: "STUDENT" } }),
      this.prisma.user.count({ where: { role: "TEACHER" } }),
      this.prisma.subscription.count({ where: { status: "ACTIVE" } }),
      this.prisma.subscription.findMany({
        where: { status: "ACTIVE" },
        include: { plan: true },
      }),
      this.prisma.school.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        include: { subscription: { include: { plan: true } } },
      }),
      this.prisma.user.groupBy({
        by: ["schoolId", "role"],
        where: { role: { in: ["STUDENT", "TEACHER"] } },
        _count: { _all: true },
      }),
      this.prisma.customPricingRequest.findMany({
        where: {
          status: { in: ["PENDING", "COUNTERED", "ACCEPTED", "APPROVED"] },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { school: true },
      }),
      this.prisma.school.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      this.prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { school: true },
      }),
      this.prisma.invoice.findMany({
        where: { status: "PAID" },
        orderBy: { paidAt: "desc" },
        take: 5,
        include: { school: true },
      }),
      this.prisma.customPricingRequest.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { school: true },
      }),
      this.prisma.class.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { school: true },
      }),
      this.prisma.invoice.findMany({
        where: {
          status: "PAID",
          OR: [
            { paidAt: { gte: sixMonthsStart } },
            { paidAt: null, issuedAt: { gte: sixMonthsStart } },
          ],
        },
        select: { amount: true, paidAt: true, issuedAt: true },
      }),
      this.prisma.invoice.aggregate({
        where: {
          status: "PAID",
          paidAt: { gte: monthStart, lt: nextMonthStart },
        },
        _sum: { amount: true },
      }),
      this.prisma.invoice.aggregate({
        where: {
          status: "PAID",
          paidAt: { gte: lastMonthStart, lt: monthStart },
        },
        _sum: { amount: true },
      }),
    ]);

    const countsBySchool = new Map<string, { students: number; teachers: number }>();
    for (const row of userCounts) {
      if (!row.schoolId) continue;
      const current = countsBySchool.get(row.schoolId) ?? {
        students: 0,
        teachers: 0,
      };
      if (row.role === "STUDENT") current.students += row._count._all;
      if (row.role === "TEACHER") current.teachers += row._count._all;
      countsBySchool.set(row.schoolId, current);
    }

    const planCounts = new Map<
      string,
      { name: string; pricePerStudent: number; maxStudents: number; count: number }
    >();
    for (const subscription of subscriptions) {
      const current = planCounts.get(subscription.planId) ?? {
        name: subscription.plan.name,
        pricePerStudent: subscription.plan.pricePerStudent,
        maxStudents: subscription.plan.maxStudents,
        count: 0,
      };
      current.count += 1;
      planCounts.set(subscription.planId, current);
    }

    const mrr = subscriptions.reduce(
      (sum, subscription) =>
        sum +
        subscription.plan.pricePerStudent * subscription.plan.maxStudents,
      0,
    );

    const revenueBuckets = new Map<string, number>();
    for (let offset = 0; offset < 6; offset += 1) {
      const date = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + offset, 1),
      );
      revenueBuckets.set(date.toISOString().slice(0, 7), 0);
    }
    for (const invoice of paidInvoices) {
      const date = invoice.paidAt ?? invoice.issuedAt;
      const key = date.toISOString().slice(0, 7);
      if (revenueBuckets.has(key)) {
        revenueBuckets.set(key, (revenueBuckets.get(key) ?? 0) + invoice.amount);
      }
    }

    const activity = [
      ...recentSchools.map((school) => ({
        type: "school" as const,
        title: "New school registered",
        detail: school.name,
        createdAt: school.createdAt,
      })),
      ...recentUsers.map((user) => ({
        type: "user" as const,
        title: `New ${user.role.toLowerCase()} added`,
        detail: `${user.name} · ${user.school?.name ?? "Platform"}`,
        createdAt: user.createdAt,
      })),
      ...recentInvoices.map((invoice) => ({
        type: "invoice" as const,
        title: "Payment received",
        detail: `${invoice.school.name} · Rp${invoice.amount.toLocaleString("en-US")}`,
        createdAt: invoice.paidAt ?? invoice.issuedAt,
      })),
      ...recentPricing.map((request) => ({
        type: "pricing" as const,
        title: "Custom pricing request",
        detail: `${request.institution} · code ${request.code}`,
        createdAt: request.createdAt,
      })),
      ...recentClasses.map((klass) => ({
        type: "class" as const,
        title: "Class created",
        detail: `${klass.name} · ${klass.school.name}`,
        createdAt: klass.createdAt,
      })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 8);

    const thisMonth = thisMonthRevenue._sum.amount ?? 0;
    const lastMonth = lastMonthRevenue._sum.amount ?? 0;

    return {
      totals: {
        schools: schoolCount,
        students: studentCount,
        teachers: teacherCount,
        activeSubscriptions: activeSubscriptionCount,
      },
      mrr,
      revenue: {
        thisMonth,
        lastMonth,
        bars: Array.from(revenueBuckets.entries()).map(([month, total]) => ({
          month,
          total,
        })),
      },
      plans: Array.from(planCounts.entries()).map(([id, plan]) => ({
        id,
        name: plan.name,
        pricePerStudent: plan.pricePerStudent,
        maxStudents: plan.maxStudents,
        schoolCount: plan.count,
      })),
      schools: schools.map((school) => {
        const counts = countsBySchool.get(school.id) ?? {
          students: 0,
          teachers: 0,
        };
        const subscription = school.subscription;
        return {
          id: school.id,
          name: school.name,
          slug: school.slug,
          planName: subscription?.plan.name ?? "No plan",
          planPrice: subscription?.plan.pricePerStudent ?? 0,
          planMaxStudents: subscription?.plan.maxStudents ?? 0,
          subscriptionStatus: subscription?.status ?? null,
          students: counts.students,
          teachers: counts.teachers,
          createdAt: school.createdAt,
        };
      }),
      pending: pendingRequests.map((request) => ({
        id: request.id,
        name: request.institution,
        code: request.code,
        status: request.status,
        students: request.students,
        createdAt: request.createdAt,
      })),
      activity,
    };
  }

  async overview(actor: AuthenticatedUser) {
    if (!actor.schoolId && actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Account not linked to a school");
    }
    const schoolId = actor.schoolId ?? undefined;
    const where = schoolId ? { schoolId } : {};

    const [students, teachers, courses, classes, attendanceCount, presentCount] =
      await Promise.all([
        this.prisma.user.count({ where: { ...where, role: "STUDENT" } }),
        this.prisma.user.count({ where: { ...where, role: "TEACHER" } }),
        this.prisma.course.count({ where }),
        this.prisma.class.count({ where }),
        this.prisma.attendance.count({ where }),
        this.prisma.attendance.count({ where: { ...where, status: "PRESENT" } }),
      ]);

    const attendanceRate =
      attendanceCount === 0 ? 0 : Math.round((presentCount / attendanceCount) * 100);

    return {
      students,
      teachers,
      courses,
      classes,
      attendanceCount,
      attendanceRate,
    };
  }
}
