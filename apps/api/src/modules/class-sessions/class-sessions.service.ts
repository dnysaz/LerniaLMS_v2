import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Prisma } from "@prisma/client";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import type { UpsertClassSessionDto } from "./dto/upsert-class-session.dto.js";

const SESSION_INCLUDE = {
  course: { select: { id: true, title: true } },
  quiz: { select: { id: true, title: true, kind: true } },
} satisfies Prisma.ClassSessionInclude;

type SessionWithRelations = Prisma.ClassSessionGetPayload<{
  include: typeof SESSION_INCLUDE;
}>;

export type ClassSessionSummary = {
  id: string;
  classId: string;
  date: Date;
  topic: string;
  notes: string | null;
  courseId: string | null;
  courseTitle: string | null;
  quizId: string | null;
  quizTitle: string | null;
  quizKind: string | null;
  lessonIds: string[];
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class ClassSessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async upsert(
    actor: AuthenticatedUser,
    dto: UpsertClassSessionDto,
  ): Promise<ClassSessionSummary> {
    const classroom = await this.prisma.class.findUnique({
      where: { id: dto.classId },
      select: { id: true, schoolId: true, homeroomTeacherId: true },
    });
    if (!classroom) throw new NotFoundException("Class not found");
    await this.assertCanManageClass(actor, classroom);

    const date = this.startOfDay(dto.date);

    if (dto.courseId) {
      const course = await this.prisma.course.findUnique({
        where: { id: dto.courseId },
        select: { id: true, schoolId: true, teacherId: true },
      });
      if (!course) throw new BadRequestException("Course not found");
      if (course.schoolId !== classroom.schoolId) {
        throw new BadRequestException("The course belongs to another school");
      }
      if (actor.role === "TEACHER" && course.teacherId !== actor.id) {
        throw new ForbiddenException("You can only attach your own courses");
      }
    }

    if (dto.quizId) {
      const quiz = await this.prisma.quiz.findUnique({
        where: { id: dto.quizId },
        select: {
          id: true,
          teacherId: true,
          course: { select: { schoolId: true, teacherId: true } },
        },
      });
      if (!quiz) throw new BadRequestException("Quiz not found");
      if (quiz.course.schoolId !== classroom.schoolId) {
        throw new BadRequestException("The quiz belongs to another school");
      }
      if (
        actor.role === "TEACHER" &&
        quiz.teacherId !== actor.id &&
        !(quiz.teacherId === null && quiz.course.teacherId === actor.id)
      ) {
        throw new ForbiddenException("You can only attach your own quizzes");
      }
    }

    const lessonIds = Array.from(new Set(dto.lessonIds ?? []));
    if (lessonIds.length > 0) {
      const lessons = await this.prisma.lesson.findMany({
        where: { id: { in: lessonIds } },
        select: {
          id: true,
          courseId: true,
          course: { select: { schoolId: true, teacherId: true } },
        },
      });
      if (lessons.length !== lessonIds.length) {
        throw new BadRequestException("Some materials could not be found");
      }
      for (const lesson of lessons) {
        if (lesson.course.schoolId !== classroom.schoolId) {
          throw new BadRequestException("A material belongs to another school");
        }
        if (dto.courseId && lesson.courseId !== dto.courseId) {
          throw new BadRequestException(
            "Every material must belong to the selected course",
          );
        }
        if (
          actor.role === "TEACHER" &&
          lesson.course.teacherId !== actor.id
        ) {
          throw new ForbiddenException(
            "You can only attach materials from your own courses",
          );
        }
      }
    }

    const saved = await this.prisma.classSession.upsert({
      where: { classId_date: { classId: classroom.id, date } },
      update: {
        topic: dto.topic.trim(),
        notes: dto.notes?.trim() || null,
        courseId: dto.courseId || null,
        quizId: dto.quizId || null,
        lessonIds,
        createdById: actor.id,
      },
      create: {
        classId: classroom.id,
        date,
        topic: dto.topic.trim(),
        notes: dto.notes?.trim() || null,
        courseId: dto.courseId || null,
        quizId: dto.quizId || null,
        lessonIds,
        createdById: actor.id,
      },
      include: SESSION_INCLUDE,
    });

    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: classroom.schoolId,
        action: "UPDATE",
        entity: "class_session",
        entityId: saved.id,
        after: { classId: saved.classId, topic: saved.topic, date: saved.date.toISOString() },
        metadata: { source: "classSessions.upsert" },
      });
    }

    return this.toSummary(saved);
  }

  async remove(
    actor: AuthenticatedUser,
    id: string,
  ): Promise<{ id: string }> {
    const session = await this.prisma.classSession.findUnique({
      where: { id },
      include: { class: { select: { id: true, schoolId: true, homeroomTeacherId: true } } },
    });
    if (!session) throw new NotFoundException("Class session not found");
    await this.assertCanManageClass(actor, session.class);
    await this.prisma.classSession.delete({ where: { id } });
    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: session.class.schoolId,
        action: "DELETE",
        entity: "class_session",
        entityId: id,
        before: { topic: session.topic, classId: session.classId },
        metadata: { source: "classSessions.remove" },
      });
    }
    return { id };
  }

  private async assertCanManageClass(
    actor: AuthenticatedUser,
    classroom: { id: string; schoolId: string; homeroomTeacherId: string | null },
  ): Promise<void> {
    if (actor.role === "SUPERADMIN") return;
    if (!actor.schoolId || classroom.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER") {
      if (classroom.homeroomTeacherId === actor.id) return;
      const [teaches, assigned] = await Promise.all([
        this.prisma.course.count({
          where: { classId: classroom.id, teacherId: actor.id },
        }),
        this.prisma.classTeacher.count({
          where: { classId: classroom.id, teacherId: actor.id },
        }),
      ]);
      if (teaches === 0 && assigned === 0) {
        throw new ForbiddenException(
          "You can only manage your own classes",
        );
      }
    }
  }

  private startOfDay(value: string): Date {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException("Invalid date");
    }
    return new Date(
      Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()),
    );
  }

  private toSummary(session: SessionWithRelations): ClassSessionSummary {
    return {
      id: session.id,
      classId: session.classId,
      date: session.date,
      topic: session.topic,
      notes: session.notes,
      courseId: session.courseId,
      courseTitle: session.course?.title ?? null,
      quizId: session.quizId,
      quizTitle: session.quiz?.title ?? null,
      quizKind: session.quiz?.kind ?? null,
      lessonIds: session.lessonIds,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
  }
}
