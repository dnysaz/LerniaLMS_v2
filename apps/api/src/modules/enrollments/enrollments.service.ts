import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { CertificatesService } from "../certificates/certificates.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type {
  CreateEnrollmentDto,
  UpdateLessonProgressDto,
} from "./dto/enrollment.dto.js";

const ENROLLMENT_INCLUDE = {
  course: {
    select: {
      id: true,
      title: true,
      schoolId: true,
      teacherId: true,
      lessons: { select: { id: true } },
    },
  },
  student: { select: { id: true, name: true, email: true, classId: true } },
  progress: {
    select: {
      lessonId: true,
      completedAt: true,
      secondsSpent: true,
      lastViewedAt: true,
    },
  },
  certificate: { select: { id: true, serial: true, issuedAt: true } },
} satisfies Prisma.EnrollmentInclude;

type EnrollmentWithRelations = Prisma.EnrollmentGetPayload<{
  include: typeof ENROLLMENT_INCLUDE;
}>;

@Injectable()
export class EnrollmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly certificates: CertificatesService,
    private readonly audit: AuditService,
  ) {}

  async list(actor: AuthenticatedUser) {
    if (!actor.schoolId && actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Account not linked to a school");
    }

    const where: Prisma.EnrollmentWhereInput = {};
    if (actor.role === "SUPERADMIN") {
      // all schools
    } else if (actor.role === "STUDENT") {
      where.studentId = actor.id;
    } else {
      where.schoolId = actor.schoolId ?? undefined;
      if (actor.role === "TEACHER") {
        where.course = { teacherId: actor.id };
      }
    }

    const rows = await this.prisma.enrollment.findMany({
      where,
      include: ENROLLMENT_INCLUDE,
      orderBy: { enrolledAt: "desc" },
    });

    return rows.map((row) => this.toSummary(row));
  }

  async create(actor: AuthenticatedUser, dto: CreateEnrollmentDto) {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }

    const [student, course] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: dto.studentId },
        select: { id: true, role: true, schoolId: true, name: true },
      }),
      this.prisma.course.findUnique({
        where: { id: dto.courseId },
        select: { id: true, title: true, schoolId: true, teacherId: true },
      }),
    ]);

    if (!student || student.role !== "STUDENT") {
      throw new BadRequestException("Student not found");
    }
    if (!course) throw new BadRequestException("Course not found");
    if (student.schoolId !== actor.schoolId || course.schoolId !== actor.schoolId) {
      throw new ForbiddenException("You do not have access to that student or course");
    }
    if (actor.role === "TEACHER" && course.teacherId !== actor.id) {
      throw new ForbiddenException("You can only enroll students in your own courses");
    }

    const enrollment = await this.prisma.enrollment.upsert({
      where: {
        studentId_courseId: {
          studentId: student.id,
          courseId: course.id,
        },
      },
      update: { status: "ACTIVE", completedAt: null },
      create: {
        schoolId: actor.schoolId,
        studentId: student.id,
        courseId: course.id,
      },
      include: ENROLLMENT_INCLUDE,
    });

    await this.notifications.create({
      recipientId: student.id,
      actorId: actor.id,
      schoolId: actor.schoolId,
      type: "enrollment_created",
      title: "Course enrollment",
      body: `You are enrolled in "${course.title}".`,
      link: `/student/courses/${course.id}`,
    });

    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: course.schoolId ?? actor.schoolId ?? null, action: "CREATE", entity: "enrollment", entityId: enrollment.id, after: { studentId: enrollment.studentId, courseId: enrollment.courseId }, metadata: { source: "enrollments.create" } });
    }
    return this.toSummary(enrollment);
  }

  async findOne(actor: AuthenticatedUser, id: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id },
      include: ENROLLMENT_INCLUDE,
    });
    if (!enrollment) throw new NotFoundException("Enrollment not found");
    this.assertAccess(actor, enrollment);
    return this.toSummary(enrollment);
  }

  async updateProgress(
    actor: AuthenticatedUser,
    id: string,
    dto: UpdateLessonProgressDto,
  ) {
    if (actor.role !== "STUDENT") {
      throw new ForbiddenException("Only the enrolled student can record progress");
    }

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id },
      include: {
        course: { select: { id: true, title: true, lessons: { select: { id: true } } } },
      },
    });
    if (!enrollment) throw new NotFoundException("Enrollment not found");
    if (enrollment.studentId !== actor.id) {
      throw new ForbiddenException("This enrollment belongs to another student");
    }
    if (enrollment.status === "CANCELLED") {
      throw new BadRequestException("This enrollment is cancelled");
    }
    if (!enrollment.course.lessons.some((lesson) => lesson.id === dto.lessonId)) {
      throw new BadRequestException("The lesson does not belong to this course");
    }

    const progress = await this.prisma.lessonProgress.upsert({
      where: {
        enrollmentId_lessonId: {
          enrollmentId: enrollment.id,
          lessonId: dto.lessonId,
        },
      },
      update: {
        secondsSpent: { increment: dto.secondsSpent ?? 0 },
        lastViewedAt: new Date(),
        ...(dto.completed ? { completedAt: new Date() } : {}),
      },
      create: {
        enrollmentId: enrollment.id,
        lessonId: dto.lessonId,
        secondsSpent: dto.secondsSpent ?? 0,
        lastViewedAt: new Date(),
        completedAt: dto.completed ? new Date() : null,
      },
    });

    const totalLessons = enrollment.course.lessons.length;
    const completedLessons = await this.prisma.lessonProgress.count({
      where: { enrollmentId: enrollment.id, completedAt: { not: null } },
    });

    const finished = totalLessons > 0 && completedLessons >= totalLessons;

    if (finished && enrollment.status !== "COMPLETED") {
      await this.prisma.enrollment.update({
        where: { id: enrollment.id },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
      await this.certificates.issueForEnrollment(enrollment.id);
    }

    return {
      lessonId: progress.lessonId,
      completedAt: progress.completedAt,
      secondsSpent: progress.secondsSpent,
      courseProgress: {
        completedLessons,
        totalLessons,
        percent: totalLessons
          ? Math.round((completedLessons / totalLessons) * 100)
          : 0,
      },
      enrollmentCompleted: finished,
    };
  }

  async cancel(actor: AuthenticatedUser, id: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id },
      include: {
        course: { select: { teacherId: true, schoolId: true, title: true } },
      },
    });
    if (!enrollment) throw new NotFoundException("Enrollment not found");
    if (actor.role !== "SUPERADMIN") {
      if (enrollment.schoolId !== actor.schoolId) {
        throw new ForbiddenException("Access denied");
      }
      if (actor.role === "TEACHER" && enrollment.course.teacherId !== actor.id) {
        throw new ForbiddenException("Access denied");
      }
      if (actor.role === "STUDENT" && enrollment.studentId !== actor.id) {
        throw new ForbiddenException("Access denied");
      }
    }

    const updated = await this.prisma.enrollment.update({
      where: { id },
      data: { status: "CANCELLED" },
      include: ENROLLMENT_INCLUDE,
    });

    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: enrollment.schoolId,
        action: "UPDATE",
        entity: "enrollment",
        entityId: updated.id,
        before: { status: enrollment.status },
        after: { status: updated.status, studentId: updated.studentId, courseTitle: updated.course.title },
        metadata: { source: "enrollments.cancel" },
      });
    }

    return this.toSummary(updated);
  }

  private assertAccess(actor: AuthenticatedUser, enrollment: EnrollmentWithRelations): void {
    if (actor.role === "SUPERADMIN") return;
    if (enrollment.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "STUDENT" && enrollment.studentId !== actor.id) {
      throw new ForbiddenException("Access denied");
    }
    if (
      actor.role === "TEACHER" &&
      enrollment.course.teacherId !== actor.id
    ) {
      throw new ForbiddenException("Access denied");
    }
  }

  private toSummary(enrollment: EnrollmentWithRelations) {
    const totalLessons = enrollment.course.lessons.length;
    const completedLessons = enrollment.progress.filter((p) => p.completedAt).length;

    return {
      id: enrollment.id,
      schoolId: enrollment.schoolId,
      status: enrollment.status,
      enrolledAt: enrollment.enrolledAt,
      completedAt: enrollment.completedAt,
      student: enrollment.student,
      course: {
        id: enrollment.course.id,
        title: enrollment.course.title,
      },
      progress: {
        completedLessons,
        totalLessons,
        percent: totalLessons
          ? Math.round((completedLessons / totalLessons) * 100)
          : 0,
        secondsSpent: enrollment.progress.reduce(
          (total, item) => total + item.secondsSpent,
          0,
        ),
        lessons: enrollment.progress,
      },
      certificate: enrollment.certificate,
    };
  }
}

