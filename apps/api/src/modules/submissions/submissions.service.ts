import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Paginated } from "@lernialms/shared";
import type { Prisma } from "@prisma/client";

import { normalizeHttpUrl } from "../../common/safe-url.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { sanitizeUserText } from "../../common/utils/sanitize.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type { CreateSubmissionDto } from "./dto/create-submission.dto.js";

export type SubmissionSummary = {
  id: string;
  studentId: string;
  studentName: string | null;
  className: string | null;
  quizId: string | null;
  assignmentId: string | null;
  taskTitle: string | null;
  taskType: "QUIZ" | "ASSIGNMENT" | null;
  dueDate: Date | null;
  content: string | null;
  fileUrl: string | null;
  score: number | null;
  feedback: string | null;
  status: string;
  createdAt: Date;
};

@Injectable()
export class SubmissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async list(
    actor: AuthenticatedUser,
    filters: { quizId?: string; assignmentId?: string; studentId?: string },
  ): Promise<Paginated<SubmissionSummary>> {
    if (!actor.schoolId && actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Account not linked to a school");
    }
    const where: Prisma.SubmissionWhereInput = {};
    if (filters.quizId) where.quizId = filters.quizId;
    if (filters.assignmentId) where.assignmentId = filters.assignmentId;
    if (filters.studentId) where.studentId = filters.studentId;
    if (actor.role === "STUDENT") {
      where.studentId = actor.id;
    } else if (actor.role === "TEACHER") {
      where.student = { schoolId: actor.schoolId ?? undefined };
      where.OR = [
        { quiz: { course: { teacherId: actor.id } } },
        { assignment: { course: { teacherId: actor.id } } },
      ];
    } else if (actor.role !== "SUPERADMIN") {
      where.student = { schoolId: actor.schoolId ?? undefined };
    }

    const items = await this.prisma.submission.findMany({
      where,
      include: {
        student: { select: { name: true, class: { select: { name: true } } } },
        quiz: { select: { title: true, dueDate: true } },
        assignment: { select: { title: true, dueDate: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return {
      items: items.map((s) => ({
        id: s.id,
        studentId: s.studentId,
        studentName: s.student?.name ?? null,
        className: s.student?.class?.name ?? null,
        quizId: s.quizId,
        assignmentId: s.assignmentId,
        taskTitle: s.quiz?.title ?? s.assignment?.title ?? null,
        taskType: s.quizId ? "QUIZ" : s.assignmentId ? "ASSIGNMENT" : null,
        dueDate: s.quiz?.dueDate ?? s.assignment?.dueDate ?? null,
        content: s.content,
        fileUrl: s.fileUrl,
        score: s.score,
        feedback: s.feedback,
        status: s.status,
        createdAt: s.createdAt,
      })),
      total: items.length,
      page: 1,
      limit: items.length || 20,
    };
  }

  async create(actor: AuthenticatedUser, dto: CreateSubmissionDto): Promise<SubmissionSummary> {
    if (actor.role !== "STUDENT") {
      throw new ForbiddenException("Only students can submit work");
    }
    return this.createStudentSubmission(actor, dto);
  }

  private async createStudentSubmission(
    actor: AuthenticatedUser,
    dto: CreateSubmissionDto,
  ): Promise<SubmissionSummary> {
    if (!dto.quizId && !dto.assignmentId) {
      throw new BadRequestException("Choose a quiz or assignment to submit");
    }
    if (dto.quizId && dto.assignmentId) {
      throw new BadRequestException("Submit either a quiz or an assignment");
    }

    const created = dto.quizId
      ? await this.createQuizSubmission(actor, dto)
      : await this.createAssignmentSubmission(actor, dto);

    await this.notifyNewSubmission(actor, actor.schoolId, Boolean(dto.quizId));
    return this.toSummary(created);
  }

  private async createQuizSubmission(
    actor: AuthenticatedUser,
    dto: CreateSubmissionDto,
  ) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: dto.quizId as string },
      include: {
        course: true,
        questions: {
          orderBy: { order: "asc" },
          include: { options: { orderBy: { order: "asc" } } },
        },
      },
    });
    if (!quiz) throw new NotFoundException("Quiz not found");
    this.assertStudentCanAccess(
      actor,
      quiz.status,
      quiz.course.schoolId,
      quiz.course.status,
      quiz.course.classId,
    );

    const existing = await this.prisma.submission.findFirst({
      where: { studentId: actor.id, quizId: quiz.id },
      select: { id: true },
    });
    if (existing) {
      throw new BadRequestException("You already submitted this quiz");
    }
    if (quiz.questions.length === 0) {
      throw new BadRequestException("This quiz has no questions yet");
    }

    const submitted = new Map(
      (dto.answers ?? []).map((answer) => [answer.questionId, answer]),
    );
    let earned = 0;
    let maxScore = 0;
    let autoGradable = true;

    const answers = quiz.questions.map((question) => {
      const answer = submitted.get(question.id);

      if (question.type === "MULTIPLE_CHOICE") {
        const points = question.points ?? 1;
        maxScore += points;
        const selected = question.options.find(
          (option) => option.id === answer?.selectedOptionId,
        );
        if (!selected) {
          throw new BadRequestException(
            `Answer every question before submitting (missing: ${question.prompt})`,
          );
        }
        const isCorrect = selected.isCorrect;
        if (isCorrect) earned += points;
        return {
          questionId: question.id,
          type: question.type,
          selectedOptionId: selected.id,
          isCorrect,
          score: isCorrect ? points : 0,
        };
      }

      autoGradable = false;
      const text = (answer?.answer ?? "").trim();
      if (!text) {
        throw new BadRequestException(
          `Answer every question before submitting (missing: ${question.prompt})`,
        );
      }
      return {
        questionId: question.id,
        type: question.type,
        answer: text,
        score: null,
      };
    });

    const score =
      autoGradable && maxScore > 0
        ? Number(((earned / maxScore) * 100).toFixed(2))
        : null;

    return this.prisma.submission.create({
      data: {
        studentId: actor.id,
        quizId: quiz.id,
        content: JSON.stringify({ answers, earned, maxScore }),
        score,
        feedback:
          score != null
            ? `Auto-graded: ${earned}/${maxScore} points.`
            : null,
        status: score != null ? "GRADED" : "SUBMITTED",
      },
      include: { student: { select: { name: true, schoolId: true } } },
    });
  }

  private async createAssignmentSubmission(
    actor: AuthenticatedUser,
    dto: CreateSubmissionDto,
  ) {
    const assignment = await this.prisma.assignment.findUnique({
      where: { id: dto.assignmentId as string },
      include: { course: true },
    });
    if (!assignment) throw new NotFoundException("Assignment not found");
    this.assertStudentCanAccess(
      actor,
      assignment.status,
      assignment.course.schoolId,
      assignment.course.status,
      assignment.course.classId,
    );

    const existing = await this.prisma.submission.findFirst({
      where: { studentId: actor.id, assignmentId: assignment.id },
      select: { id: true },
    });
    if (existing) {
      throw new BadRequestException("You already submitted this assignment");
    }

    const content = sanitizeUserText(dto.content);
    const fileUrl = normalizeHttpUrl(dto.fileUrl);
    if (!content && !fileUrl) {
      throw new BadRequestException(
        "Add your answer or a link to your work before submitting",
      );
    }

    return this.prisma.submission.create({
      data: {
        studentId: actor.id,
        assignmentId: assignment.id,
        content,
        fileUrl,
        status: "SUBMITTED",
      },
      include: { student: { select: { name: true, schoolId: true } } },
    });
  }

  private assertStudentCanAccess(
    actor: AuthenticatedUser,
    quizOrAssignmentStatus: string,
    courseSchoolId: string,
    courseStatus: string,
    courseClassId: string | null,
  ): void {
    if (quizOrAssignmentStatus !== "PUBLISHED") {
      throw new ForbiddenException("This item is not published yet");
    }
    if (courseStatus !== "PUBLISHED") {
      throw new ForbiddenException("This course is not published yet");
    }
    if (!actor.schoolId || courseSchoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (courseClassId && courseClassId !== actor.classId) {
      throw new ForbiddenException("Access denied");
    }
  }

  private async notifyNewSubmission(
    actor: AuthenticatedUser,
    schoolId: string | null | undefined,
    isQuiz: boolean,
  ): Promise<void> {
    if (!schoolId) return;
    await this.notifications.notifyTeachers(schoolId, {
      actorId: actor.id,
      type: "submission_created",
      title: "New submission",
      body: `${actor.name} submitted a ${isQuiz ? "quiz" : "assignment"}.`,
      link: "/teacher/grading",
    });
    await this.notifications.notifyAdmins(schoolId, {
      actorId: actor.id,
      type: "submission_created",
      title: "New submission",
      body: `${actor.name} submitted a ${isQuiz ? "quiz" : "assignment"}.`,
      link: "/app/quizzes",
    });
  }

  private toSummary(submission: {
    id: string;
    studentId: string;
    student?: {
      name: string;
      class?: { name: string } | null;
    } | null;
    quizId: string | null;
    assignmentId: string | null;
    quiz?: { title: string; dueDate: Date | null } | null;
    assignment?: { title: string; dueDate: Date | null } | null;
    content: string | null;
    fileUrl: string | null;
    score: number | null;
    feedback: string | null;
    status: string;
    createdAt: Date;
  }): SubmissionSummary {
    return {
      id: submission.id,
      studentId: submission.studentId,
      studentName: submission.student?.name ?? null,
      className: submission.student?.class?.name ?? null,
      quizId: submission.quizId,
      assignmentId: submission.assignmentId,
      taskTitle: submission.quiz?.title ?? submission.assignment?.title ?? null,
      taskType: submission.quizId
        ? "QUIZ"
        : submission.assignmentId
          ? "ASSIGNMENT"
          : null,
      dueDate: submission.quiz?.dueDate ?? submission.assignment?.dueDate ?? null,
      content: submission.content,
      fileUrl: submission.fileUrl,
      score: submission.score,
      feedback: submission.feedback,
      status: submission.status,
      createdAt: submission.createdAt,
    };
  }

  async grade(actor: AuthenticatedUser, id: string, score: number, feedback?: string): Promise<SubmissionSummary> {
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      throw new BadRequestException("Score must be between 0 and 100");
    }
    const existing = await this.prisma.submission.findUnique({
      where: { id },
      include: {
        student: { select: { name: true, schoolId: true } },
        quiz: { select: { course: { select: { teacherId: true } } } },
        assignment: { select: { course: { select: { teacherId: true } } } },
      },
    });
    if (!existing) throw new NotFoundException("Submission not found");
    this.assertCanManage(actor, existing);
    const updated = await this.prisma.submission.update({
      where: { id },
      data: { score, feedback: sanitizeUserText(feedback), status: "GRADED" },
      include: { student: { select: { name: true } } },
    });
    await this.notifications.create({
      recipientId: existing.studentId,
      actorId: actor.id,
      type: "submission_graded",
      title: "Your submission was graded",
      body: `${actor.name} gave your submission a score of ${score}.`,
      link: "/student/grades",
    });
    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: existing.student?.schoolId ?? actor.schoolId ?? null,
        action: "UPDATE",
        entity: "submission",
        entityId: updated.id,
        before: { score: existing.score },
        after: { score: updated.score, studentName: updated.student?.name ?? existing.student?.name ?? null },
        metadata: { source: "submissions.grade" },
      });
    }
    return {
      id: updated.id,
      studentId: updated.studentId,
      studentName: updated.student?.name ?? null,
      className: null,
      quizId: updated.quizId,
      assignmentId: updated.assignmentId,
      taskTitle: null,
      taskType: updated.quizId
        ? "QUIZ"
        : updated.assignmentId
          ? "ASSIGNMENT"
          : null,
      dueDate: null,
      content: updated.content,
      fileUrl: updated.fileUrl,
      score: updated.score,
      feedback: updated.feedback,
      status: updated.status,
      createdAt: updated.createdAt,
    };
  }

  async remove(actor: AuthenticatedUser, id: string): Promise<{ id: string }> {
    const existing = await this.prisma.submission.findUnique({
      where: { id },
      include: {
        student: { select: { name: true, schoolId: true } },
        quiz: { select: { course: { select: { teacherId: true } } } },
        assignment: { select: { course: { select: { teacherId: true } } } },
      },
    });
    if (!existing) throw new NotFoundException("Submission not found");
    this.assertCanManage(actor, existing);
    await this.prisma.submission.delete({ where: { id } });
    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: existing.student?.schoolId ?? actor.schoolId ?? null,
        action: "DELETE",
        entity: "submission",
        entityId: id,
        before: { studentId: existing.studentId, score: existing.score },
        metadata: { source: "submissions.remove" },
      });
    }
    return { id };
  }

  private assertCanManage(
    actor: AuthenticatedUser,
    submission: {
      student?: { schoolId: string | null } | null;
      quiz?: { course: { teacherId: string | null } } | null;
      assignment?: { course: { teacherId: string | null } } | null;
    },
  ): void {
    if (actor.role === "SUPERADMIN") return;
    if (!actor.schoolId || submission.student?.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER") {
      const teacherId =
        submission.quiz?.course.teacherId ??
        submission.assignment?.course.teacherId ??
        null;
      if (teacherId !== actor.id) {
        throw new ForbiddenException(
          "You can only manage submissions for your own courses",
        );
      }
    }
  }
}
