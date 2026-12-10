import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Paginated } from "@lernialms/shared";
import type { Prisma } from "@prisma/client";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { sanitizeUserText } from "../../common/utils/sanitize.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type { CreateQuizDto } from "./dto/create-quiz.dto.js";
import type { QuizQuestionInputDto } from "./dto/quiz-question.dto.js";
import { QUIZ_VIDEO_PLATFORMS } from "./dto/quiz-question.dto.js";
import type { UpdateQuizDto } from "./dto/update-quiz.dto.js";

export type QuizSummary = {
  id: string;
  courseId: string;
  teacherId: string | null;
  teacherName: string | null;
  title: string;
  description: string | null;
  imageUrl: string | null;
  dueDate: Date | null;
  kind: string;
  status: string;
  submissionCount: number;
  questionCount: number;
  createdAt: Date;
};

export type QuizOptionSummary = {
  id: string;
  label: string;
  isCorrect: boolean;
  order: number;
};

export type QuizQuestionSummary = {
  id: string;
  quizId: string;
  prompt: string;
  type: string;
  points: number;
  answerKey: string | null;
  allowedPlatforms: string[];
  explanation: string | null;
  order: number;
  options: QuizOptionSummary[];
};

export type QuizDetail = QuizSummary & {
  questions: QuizQuestionSummary[];
};

const QUIZ_COUNT_INCLUDE = {
  teacher: { select: { id: true, name: true } },
  _count: { select: { submissions: true, questions: true } },
} satisfies Prisma.QuizInclude;

@Injectable()
export class QuizzesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async list(
    actor: AuthenticatedUser,
    courseId?: string,
  ): Promise<Paginated<QuizSummary>> {
    if (!actor.schoolId && actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Account not linked to a school");
    }
    const where: Prisma.QuizWhereInput = {};
    if (courseId) where.courseId = courseId;
    if (actor.role === "TEACHER") {
      where.OR = [
        { teacherId: actor.id },
        { teacherId: null, course: { teacherId: actor.id } },
      ];
    } else if (actor.role === "STUDENT") {
      where.status = "PUBLISHED";
      where.course = {
        schoolId: actor.schoolId ?? undefined,
        status: "PUBLISHED",
        ...(actor.classId
          ? { OR: [{ classId: actor.classId }, { classId: null }] }
          : { classId: null }),
      };
    } else if (actor.role !== "SUPERADMIN" && actor.schoolId) {
      where.course = { schoolId: actor.schoolId };
    }

    const items = await this.prisma.quiz.findMany({
      where,
      include: QUIZ_COUNT_INCLUDE,
      orderBy: { createdAt: "desc" },
    });

    return {
      items: items.map((quiz) => this.toSummary(quiz)),
      total: items.length,
      page: 1,
      limit: items.length || 20,
    };
  }

  async findOne(actor: AuthenticatedUser, id: string): Promise<QuizDetail> {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id },
      include: {
        course: true,
        teacher: { select: { id: true, name: true } },
        _count: { select: { submissions: true } },
        questions: {
          orderBy: { order: "asc" },
          include: { options: { orderBy: { order: "asc" } } },
        },
      },
    });
    if (!quiz) throw new NotFoundException("Quiz not found");
    this.assertQuizAccess(actor, quiz, quiz.course);

    return {
      id: quiz.id,
      courseId: quiz.courseId,
      teacherId: quiz.teacherId,
      teacherName: quiz.teacher?.name ?? null,
      title: quiz.title,
      description: quiz.description,
      imageUrl: quiz.imageUrl,
      dueDate: quiz.dueDate,
      kind: quiz.kind,
      status: quiz.status,
      submissionCount: quiz._count.submissions,
      questionCount: quiz.questions.length,
      createdAt: quiz.createdAt,
      questions: quiz.questions.map((question) => {
        // Never leak correct answers to students who are taking the quiz.
        const showAnswers = actor.role !== "STUDENT";
        return {
          id: question.id,
          quizId: question.quizId,
          prompt: question.prompt,
          type: question.type,
          points: question.points,
          answerKey: showAnswers ? question.answerKey : null,
          allowedPlatforms: question.allowedPlatforms,
          explanation: showAnswers ? question.explanation : null,
          order: question.order,
          options: question.options.map((option) => ({
            id: option.id,
            label: option.label,
            isCorrect: showAnswers ? option.isCorrect : false,
            order: option.order,
          })),
        };
      }),
    };
  }

  async create(actor: AuthenticatedUser, dto: CreateQuizDto): Promise<QuizSummary> {
    const course = await this.prisma.course.findUnique({
      where: { id: dto.courseId },
    });
    if (!course) throw new NotFoundException("Course not found");
    this.assertCourseAccess(actor, course);

    const teacherId = await this.resolveQuizTeacherId(actor, dto.teacherId);
    const questions = this.buildQuestions(dto.questions ?? []);

    const created = await this.prisma.quiz.create({
      data: {
        courseId: dto.courseId,
        teacherId,
        title: dto.title.trim(),
        description: sanitizeUserText(dto.description),
        imageUrl: dto.imageUrl ?? null,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        kind: dto.kind ?? "QUIZ",
        status: dto.status ?? "DRAFT",
        ...(questions.length > 0 ? { questions: { create: questions } } : {}),
      },
      include: QUIZ_COUNT_INCLUDE,
    });

    if (course.schoolId) {
      await this.notifications.notifyStudents(course.schoolId, {
        actorId: actor.id,
        type: "quiz_created",
        title: "New quiz",
        body: `${actor.name} created "${created.title}" in your course.`,
        link: "/student/quizzes",
      });
    }

    if (teacherId && teacherId !== actor.id) {
      await this.notifyTeacherAssignedQuiz(actor, teacherId, created.id, created.title);
    }

    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: course.schoolId ?? actor.schoolId ?? null, action: "CREATE", entity: "quiz", entityId: created.id, after: { title: created.title, courseId: created.courseId }, metadata: { source: "quizzes.create" } });
    }
    return this.toSummary(created);
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    dto: UpdateQuizDto,
  ): Promise<QuizSummary> {
    const existing = await this.prisma.quiz.findUnique({
      where: { id },
      include: { course: true },
    });
    if (!existing) throw new NotFoundException("Quiz not found");
    this.assertQuizAccess(actor, existing, existing.course);

    if (dto.courseId !== undefined && dto.courseId !== existing.courseId) {
      const nextCourse = await this.prisma.course.findUnique({
        where: { id: dto.courseId },
      });
      if (!nextCourse) throw new NotFoundException("Course not found");
      this.assertCourseAccess(actor, nextCourse);
    }

    const title = dto.title?.trim();
    if (dto.title !== undefined && !title) {
      throw new BadRequestException("Quiz title is required");
    }

    const canAssignTeacher = actor.role === "ADMIN" || actor.role === "SUPERADMIN";
    let teacherId = existing.teacherId;
    if (canAssignTeacher && dto.teacherId !== undefined) {
      teacherId = await this.resolveQuizTeacherId(actor, dto.teacherId);
    }

    const questions =
      dto.questions !== undefined ? this.buildQuestions(dto.questions) : null;

    const updated = await this.prisma.quiz.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(dto.courseId !== undefined ? { courseId: dto.courseId } : {}),
        ...(teacherId !== existing.teacherId ? { teacherId } : {}),
        ...(dto.description !== undefined
          ? { description: sanitizeUserText(dto.description) }
          : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
        ...(dto.dueDate !== undefined
          ? { dueDate: dto.dueDate ? new Date(dto.dueDate) : null }
          : {}),
        ...(dto.kind !== undefined ? { kind: dto.kind } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(questions !== null
          ? { questions: { deleteMany: {}, create: questions } }
          : {}),
      },
      include: QUIZ_COUNT_INCLUDE,
    });

    if (teacherId && teacherId !== existing.teacherId) {
      await this.notifyTeacherAssignedQuiz(actor, teacherId, updated.id, updated.title);
    }

    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: (updated as any).course?.schoolId ?? actor.schoolId ?? null, action: "UPDATE", entity: "quiz", entityId: updated.id, before: { title: (existing as any).title }, after: { title: (updated as any).title }, metadata: { source: "quizzes.update" } });
    }
    return this.toSummary(updated);
  }

  async remove(actor: AuthenticatedUser, id: string): Promise<{ id: string }> {
    const existing = await this.prisma.quiz.findUnique({
      where: { id },
      include: { course: true },
    });
    if (!existing) throw new NotFoundException("Quiz not found");
    this.assertQuizAccess(actor, existing, existing.course);

    await this.prisma.quiz.delete({ where: { id } });
    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: (existing as any).course?.schoolId ?? actor.schoolId ?? null, action: "DELETE", entity: "quiz", entityId: id, before: { title: (existing as any).title, courseId: (existing as any).courseId }, metadata: { source: "quizzes.remove" } });
    }
    return { id };
  }

  private toSummary(quiz: {
    id: string;
    courseId: string;
    teacherId?: string | null;
    teacher?: { name: string } | null;
    title: string;
    description: string | null;
    imageUrl: string | null;
    dueDate: Date | null;
    kind: string;
    status: string;
    createdAt: Date;
    _count: { submissions: number; questions: number };
  }): QuizSummary {
    return {
      id: quiz.id,
      courseId: quiz.courseId,
      teacherId: quiz.teacherId ?? null,
      teacherName: quiz.teacher?.name ?? null,
      title: quiz.title,
      description: quiz.description,
      imageUrl: quiz.imageUrl,
      dueDate: quiz.dueDate,
      kind: quiz.kind,
      status: quiz.status,
      submissionCount: quiz._count.submissions,
      questionCount: quiz._count.questions,
      createdAt: quiz.createdAt,
    };
  }

  private buildQuestions(
    questions: QuizQuestionInputDto[],
  ): Prisma.QuizQuestionCreateWithoutQuizInput[] {
    return questions.map((question, index) => {
      const prompt = sanitizeUserText(question.prompt) ?? "";
      if (!prompt) {
        throw new BadRequestException(`Question ${index + 1} needs a prompt`);
      }

      const options = (question.options ?? []).map((option) => ({
        label: sanitizeUserText(option.label) ?? "",
        isCorrect: option.isCorrect ?? false,
      }));

      if (question.type === "MULTIPLE_CHOICE") {
        if (options.length < 2) {
          throw new BadRequestException(
            `Question ${index + 1} needs at least two options`,
          );
        }
        if (options.some((option) => !option.label)) {
          throw new BadRequestException(
            `Question ${index + 1} has an empty option`,
          );
        }
        if (!options.some((option) => option.isCorrect)) {
          throw new BadRequestException(
            `Question ${index + 1} needs at least one correct option`,
          );
        }
      }

      const allowedPlatforms = Array.from(
        new Set(question.allowedPlatforms ?? []),
      ).filter((platform) =>
        (QUIZ_VIDEO_PLATFORMS as readonly string[]).includes(platform),
      );

      if (
        question.type === "VIDEO_ASSIGNMENT" &&
        allowedPlatforms.length === 0
      ) {
        throw new BadRequestException(
          `Question ${index + 1} needs at least one accepted video platform`,
        );
      }

      return {
        prompt,
        type: question.type,
        points: question.points ?? 1,
        answerKey:
          question.type === "MULTIPLE_CHOICE"
            ? null
            : sanitizeUserText(question.answerKey),
        allowedPlatforms:
          question.type === "VIDEO_ASSIGNMENT" ? allowedPlatforms : [],
        explanation: sanitizeUserText(question.explanation),
        order: index,
        options:
          question.type === "MULTIPLE_CHOICE"
            ? {
                create: options.map((option, optionIndex) => ({
                  label: option.label,
                  isCorrect: option.isCorrect,
                  order: optionIndex,
                })),
              }
            : undefined,
      };
    });
  }

  private async resolveQuizTeacherId(
    actor: AuthenticatedUser,
    teacherId: string | null | undefined,
  ): Promise<string | null> {
    if (actor.role === "TEACHER") return actor.id;
    if (!teacherId) return null;

    const teacher = await this.prisma.user.findUnique({
      where: { id: teacherId },
      select: { role: true, schoolId: true },
    });
    if (!teacher || teacher.role !== "TEACHER" || teacher.schoolId !== actor.schoolId) {
      throw new BadRequestException("Selected teacher was not found in your school");
    }
    return teacherId;
  }

  private async notifyTeacherAssignedQuiz(
    actor: AuthenticatedUser,
    teacherId: string,
    quizId: string,
    quizTitle: string,
  ): Promise<void> {
    await this.notifications.create({
      recipientId: teacherId,
      actorId: actor.id,
      schoolId: actor.schoolId ?? undefined,
      type: "quiz_assigned",
      title: "Quiz assigned",
      body: `${actor.name} assigned you the quiz "${quizTitle}".`,
      link: `/teacher/quizzes/${quizId}`,
    });
  }

  private assertQuizAccess(
    actor: AuthenticatedUser,
    quiz: { teacherId: string | null; status?: string },
    course: {
      schoolId: string;
      teacherId: string | null;
      classId?: string | null;
      status?: string;
    },
  ): void {
    if (actor.role === "SUPERADMIN") return;
    if (!actor.schoolId || course.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER") {
      const assignedToTeacher =
        quiz.teacherId === actor.id ||
        (quiz.teacherId === null && course.teacherId === actor.id);
      if (!assignedToTeacher) throw new ForbiddenException("Access denied");
    }
    if (actor.role === "STUDENT") {
      if (quiz.status !== "PUBLISHED" || course.status !== "PUBLISHED") {
        throw new ForbiddenException("Access denied");
      }
      if (course.classId && course.classId !== actor.classId) {
        throw new ForbiddenException("Access denied");
      }
    }
  }

  private assertCourseAccess(
    actor: AuthenticatedUser,
    course: { schoolId: string; teacherId: string | null },
  ): void {
    if (actor.role === "SUPERADMIN") return;
    if (!actor.schoolId || course.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER" && course.teacherId !== actor.id) {
      throw new ForbiddenException("Access denied");
    }
  }
}
