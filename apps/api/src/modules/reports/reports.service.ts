import { ForbiddenException, Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { compareNaturally } from "../../common/utils/natural-sort.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type { SendTeacherRecapDto } from "./dto/send-teacher-recap.dto.js";
import type { TeacherRecapQueryDto } from "./dto/teacher-recap-query.dto.js";

export type RecapAssignmentRow = {
  id: string;
  kind: "QUIZ" | "ASSIGNMENT";
  title: string;
  courseId: string;
  courseTitle: string;
  dueDate: Date | null;
  submissions: number;
  graded: number;
  pending: number;
  averageScore: number | null;
  status: string;
};

export type RecapWeekRow = {
  weekStart: string;
  label: string;
  submissions: number;
  graded: number;
  averageScore: number | null;
};

export type TeacherRecap = {
  generatedAt: Date;
  teacher: { id: string; name: string };
  period: { from: string | null; to: string | null };
  summary: {
    assignments: number;
    submissions: number;
    graded: number;
    pending: number;
    averageScore: number | null;
  };
  assignments: RecapAssignmentRow[];
  weeks: RecapWeekRow[];
};

type RawSubmission = {
  quizId: string | null;
  assignmentId: string | null;
  score: number | null;
  createdAt: Date;
};

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async teacherRecap(
    actor: AuthenticatedUser,
    query: TeacherRecapQueryDto,
  ): Promise<TeacherRecap> {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }

    const from = query.from ? new Date(query.from) : null;
    const to = query.to ? new Date(query.to) : null;

    const quizWhere: Prisma.QuizWhereInput = {};
    if (query.courseId) quizWhere.courseId = query.courseId;
    if (query.quizId) quizWhere.id = query.quizId;
    if (actor.role === "TEACHER") {
      quizWhere.OR = [
        { teacherId: actor.id },
        { teacherId: null, course: { teacherId: actor.id } },
      ];
    } else if (actor.role !== "SUPERADMIN") {
      quizWhere.course = { schoolId: actor.schoolId };
    }

    const quizzes = await this.prisma.quiz.findMany({
      where: quizWhere,
      select: {
        id: true,
        title: true,
        dueDate: true,
        status: true,
        courseId: true,
        course: { select: { title: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const includeAssignments = !query.quizId;
    const assignmentWhere: Prisma.AssignmentWhereInput = {};
    if (query.courseId) assignmentWhere.courseId = query.courseId;
    if (query.assignmentId) assignmentWhere.id = query.assignmentId;
    if (actor.role === "TEACHER") {
      assignmentWhere.course = { teacherId: actor.id };
    } else if (actor.role !== "SUPERADMIN") {
      assignmentWhere.course = { schoolId: actor.schoolId };
    }

    const assignments = includeAssignments
      ? await this.prisma.assignment.findMany({
          where: assignmentWhere,
          select: {
            id: true,
            title: true,
            dueDate: true,
            status: true,
            courseId: true,
            course: { select: { title: true } },
          },
          orderBy: { createdAt: "desc" },
        })
      : [];

    const quizIds = quizzes.map((quiz) => quiz.id);
    const assignmentIds = assignments.map((assignment) => assignment.id);

    let submissions: RawSubmission[] = [];
    if (quizIds.length > 0 || assignmentIds.length > 0) {
      submissions = await this.prisma.submission.findMany({
        where: {
          ...(from || to
            ? {
                createdAt: {
                  ...(from ? { gte: from } : {}),
                  ...(to ? { lte: to } : {}),
                },
              }
            : {}),
          OR: [
            ...(quizIds.length > 0 ? [{ quizId: { in: quizIds } }] : []),
            ...(assignmentIds.length > 0
              ? [{ assignmentId: { in: assignmentIds } }]
              : []),
          ],
        },
        select: {
          quizId: true,
          assignmentId: true,
          score: true,
          createdAt: true,
        },
      });
    }

    const byQuiz = new Map<string, RawSubmission[]>();
    const byAssignment = new Map<string, RawSubmission[]>();
    for (const submission of submissions) {
      if (submission.quizId) {
        const list = byQuiz.get(submission.quizId) ?? [];
        list.push(submission);
        byQuiz.set(submission.quizId, list);
      }
      if (submission.assignmentId) {
        const list = byAssignment.get(submission.assignmentId) ?? [];
        list.push(submission);
        byAssignment.set(submission.assignmentId, list);
      }
    }

    const rows: RecapAssignmentRow[] = [
      ...quizzes.map((quiz) =>
        this.toAssignmentRow(
          {
            id: quiz.id,
            kind: "QUIZ",
            title: quiz.title,
            courseId: quiz.courseId,
            courseTitle: quiz.course.title,
            dueDate: quiz.dueDate,
            status: quiz.status,
          },
          byQuiz.get(quiz.id) ?? [],
        ),
      ),
      ...assignments.map((assignment) =>
        this.toAssignmentRow(
          {
            id: assignment.id,
            kind: "ASSIGNMENT",
            title: assignment.title,
            courseId: assignment.courseId,
            courseTitle: assignment.course.title,
            dueDate: assignment.dueDate,
            status: assignment.status,
          },
          byAssignment.get(assignment.id) ?? [],
        ),
      ),
    ].sort((a, b) => compareNaturally(a.title, b.title));

    const weeks = this.buildWeeks(submissions);
    const graded = submissions.filter((submission) => submission.score !== null);
    const averageScore =
      graded.length > 0
        ? Number(
            (
              graded.reduce((sum, submission) => sum + (submission.score ?? 0), 0) /
              graded.length
            ).toFixed(2),
          )
        : null;

    return {
      generatedAt: new Date(),
      teacher: { id: actor.id, name: actor.name },
      period: { from: query.from ?? null, to: query.to ?? null },
      summary: {
        assignments: rows.length,
        submissions: submissions.length,
        graded: graded.length,
        pending: submissions.length - graded.length,
        averageScore,
      },
      assignments: rows,
      weeks,
    };
  }

  async sendTeacherRecap(
    actor: AuthenticatedUser,
    dto: SendTeacherRecapDto,
  ): Promise<{ delivered: boolean; recipients: number; recap: TeacherRecap }> {
    if (actor.role !== "TEACHER") {
      throw new ForbiddenException("Only teachers can send a recap");
    }
    const recap = await this.teacherRecap(actor, dto);

    if (actor.schoolId) {
      await this.notifications.notifyAdmins(actor.schoolId, {
        actorId: actor.id,
        type: "teacher_recap",
        title: `Recap from ${actor.name}`,
        body: this.summaryBody(recap, dto.note),
        link: "/app/analytics",
      });
    }

    const recipients = actor.schoolId
      ? await this.prisma.user.count({
          where: { schoolId: actor.schoolId, role: "ADMIN", status: "ACTIVE" },
        })
      : 0;

    return { delivered: recipients > 0, recipients, recap };
  }

  private toAssignmentRow(
    meta: Omit<
      RecapAssignmentRow,
      "submissions" | "graded" | "pending" | "averageScore"
    >,
    submissions: RawSubmission[],
  ): RecapAssignmentRow {
    const graded = submissions.filter((submission) => submission.score !== null);
    return {
      ...meta,
      submissions: submissions.length,
      graded: graded.length,
      pending: submissions.length - graded.length,
      averageScore:
        graded.length > 0
          ? Number(
              (
                graded.reduce(
                  (sum, submission) => sum + (submission.score ?? 0),
                  0,
                ) / graded.length
              ).toFixed(2),
            )
          : null,
    };
  }

  private buildWeeks(submissions: RawSubmission[]): RecapWeekRow[] {
    const groups = new Map<string, RawSubmission[]>();
    for (const submission of submissions) {
      const key = weekStartKey(submission.createdAt);
      const list = groups.get(key) ?? [];
      list.push(submission);
      groups.set(key, list);
    }

    return Array.from(groups.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([weekStart, items]) => {
        const graded = items.filter((submission) => submission.score !== null);
        return {
          weekStart,
          label: weekLabel(weekStart),
          submissions: items.length,
          graded: graded.length,
          averageScore:
            graded.length > 0
              ? Number(
                  (
                    graded.reduce(
                      (sum, submission) => sum + (submission.score ?? 0),
                      0,
                    ) / graded.length
                  ).toFixed(2),
                )
              : null,
        };
      });
  }

  private summaryBody(recap: TeacherRecap, note?: string): string {
    const average =
      recap.summary.averageScore === null
        ? "no graded submissions yet"
        : `average score ${recap.summary.averageScore}`;
    const base = `${recap.summary.assignments} assignment(s), ${recap.summary.submissions} submission(s), ${recap.summary.graded} graded, ${recap.summary.pending} pending, ${average}.`;
    return note ? `${base} Note: ${note}` : base;
  }
}

/** Monday 00:00 UTC of the week containing `date`, formatted as YYYY-MM-DD. */
function weekStartKey(date: Date): string {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

function weekLabel(weekStart: string): string {
  const start = new Date(`${weekStart}T00:00:00.000Z`);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  return `${fmt(start)} – ${fmt(end)}`;
}
