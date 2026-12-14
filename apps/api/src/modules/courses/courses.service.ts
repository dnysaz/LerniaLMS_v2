import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Paginated } from "@lernialms/shared";
import { resolveMaterialLink } from "@lernialms/shared";
import type { Prisma } from "@prisma/client";

import { normalizeHttpUrl } from "../../common/safe-url.js";
import { signDocumentUrl, stripDocumentUrlSignature } from "../../common/utils/file-url.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type { CourseMaterialDto, CreateCourseDto } from "./dto/create-course.dto.js";
import type { QueryCoursesDto } from "./dto/query-courses.dto.js";
import type { UpdateCourseDto } from "./dto/update-course.dto.js";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CourseMaterialSummary = {
  id: string;
  title: string;
  type: string;
  url: string | null;
  embedUrl: string | null;
  description: string | null;
  order: number;
};

export type CourseSummary = {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  syllabusUrl: string | null;
  syllabusName: string | null;
  schoolId: string;
  teacherId: string | null;
  teacherName: string | null;
  classId: string | null;
  className: string | null;
  status: string;
  lessonCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type CourseDetail = CourseSummary & {
  materials: CourseMaterialSummary[];
};

@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async list(
    actor: AuthenticatedUser,
    query: QueryCoursesDto,
  ): Promise<Paginated<CourseSummary>> {
    if (!actor.schoolId && actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Account not linked to a school");
    }
    const schoolId = actor.schoolId ?? undefined;
    const where: Prisma.CourseWhereInput = {};
    if (schoolId) where.schoolId = schoolId;
    // The syllabus screen asks for this flag so teacher materials stay out of
    // its list. Other screens may still need every course.
    if (query.isSyllabus !== undefined) where.isSyllabus = query.isSyllabus;
    if (actor.role === "TEACHER") where.teacherId = actor.id;
    if (actor.role === "STUDENT") {
      where.status = "PUBLISHED";
      // Students see courses for their own class, school-wide courses without
      // a class, and courses they are explicitly enrolled in (which may cross
      // classes).
      where.OR = [
        ...(actor.classId ? [{ classId: actor.classId }] : []),
        { classId: null },
        {
          enrollments: {
            some: {
              studentId: actor.id,
              status: { in: ["ACTIVE", "COMPLETED"] },
            },
          },
        },
      ];
    }
    if (query.search) {
      where.title = { contains: query.search.trim(), mode: "insensitive" };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.course.findMany({
        where,
        include: {
          teacher: { select: { id: true, name: true } },
          class: { select: { id: true, name: true } },
          _count: { select: { lessons: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.course.count({ where }),
    ]);

    return {
      items: items.map((c) => this.toSummary(c)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async findOne(actor: AuthenticatedUser, id: string): Promise<CourseDetail> {
    const course = await this.prisma.course.findUnique({
      where: { id },
      include: {
        teacher: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
        lessons: { orderBy: { order: "asc" } },
        _count: { select: { lessons: true } },
      },
    });
    if (!course) throw new NotFoundException("Course not found");

    let enrolled = false;
    if (
      actor.role === "STUDENT" &&
      course.classId &&
      course.classId !== actor.classId
    ) {
      const enrollment = await this.prisma.enrollment.findUnique({
        where: {
          studentId_courseId: { studentId: actor.id, courseId: course.id },
        },
        select: { status: true },
      });
      enrolled =
        enrollment?.status === "ACTIVE" || enrollment?.status === "COMPLETED";
    }

    this.assertCourseAccess(actor, { ...course, enrolled });
    return {
      ...this.toSummary(course),
      materials: course.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        type: String(lesson.type),
        url: signDocumentUrl(lesson.url),
        embedUrl: signDocumentUrl(lesson.embedUrl),
        description: lesson.content,
        order: lesson.order,
      })),
    };
  }

  async create(
    actor: AuthenticatedUser,
    dto: CreateCourseDto,
  ): Promise<CourseSummary> {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }

    // The syllabus PDF is written by school admins only. The storage route
    // already blocks teachers, so block the course field as well; otherwise a
    // teacher could point the syllabus at any PDF they uploaded.
    if (
      actor.role === "TEACHER" &&
      (dto.syllabusUrl || dto.syllabusName)
    ) {
      throw new ForbiddenException(
        "Only school admins can set the syllabus PDF",
      );
    }

    await this.assertClassBelongsToSchool(dto.classId, actor.schoolId);
    const teacherId = await this.resolveTeacherId(actor, dto.teacherId, true);
    const materials = this.buildMaterials(dto.materials ?? []);
    const syllabusUrl = stripDocumentUrlSignature(
      normalizeHttpUrl(dto.syllabusUrl),
    );

    const created = await this.prisma.course.create({
      data: {
        title: dto.title.trim(),
        description: dto.description,
        imageUrl: dto.imageUrl ?? undefined,
        syllabusUrl: syllabusUrl ?? undefined,
        syllabusName: dto.syllabusName?.trim() || null,
        // Only admins create a syllabus; a teacher creates a material.
        isSyllabus: actor.role !== "TEACHER",
        schoolId: actor.schoolId,
        teacherId,
        classId: dto.classId,
        status: dto.status ?? "DRAFT",
        lessons: materials.length ? { create: materials } : undefined,
      },
      include: {
        teacher: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
        _count: { select: { lessons: true } },
      },
    });

    if (created.schoolId) {
      await this.notifications.notifyStudents(created.schoolId, {
        actorId: actor.id,
        type: "course_created",
        title: created.isSyllabus ? "New syllabus" : "New course",
        body: `${actor.name} created the ${
          created.isSyllabus ? "syllabus" : "course"
        } "${created.title}".`,
        link: "/student/courses",
      });
      // The admin has no screen for a teacher material, so only a syllabus is
      // reported to them. Otherwise the notice sends them to the syllabus page
      // where the material is not listed any more.
      if (created.isSyllabus) {
        await this.notifications.notifyAdmins(created.schoolId, {
          actorId: actor.id,
          type: "course_created",
          title: "New syllabus",
          body: `${actor.name} created the syllabus "${created.title}".`,
          link: "/app/syllabus",
        });
      }
    }

    if (teacherId && teacherId !== actor.id) {
      await this.notifyTeacherAssignedCourse(actor, teacherId, created.id, created.title);
    }

    if (actor.role === "ADMIN") await this.audit.record({
      actorId: actor.id,
      schoolId: actor.schoolId ?? undefined,
      action: "CREATE",
      entity: "course",
      entityId: created.id,
      after: {
        id: created.id,
        title: created.title,
        status: created.status,
        teacherId: created.teacherId,
        classId: created.classId,
        imageUrl: created.imageUrl,
        syllabusUrl: created.syllabusUrl,
        syllabusName: created.syllabusName,
        updatedAt: created.updatedAt,
      },
      metadata: { title: created.title },
    });

    return this.toSummary(created);
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    dto: UpdateCourseDto,
  ): Promise<CourseDetail> {
    const existing = await this.prisma.course.findUnique({
      where: { id },
      include: {
        teacher: { select: { id: true, name: true } },
        class: { select: { id: true, name: true } },
        _count: { select: { lessons: true } },
      },
    });
    if (!existing) throw new NotFoundException("Course not found");
    this.assertCourseAccess(actor, existing);

    const title = dto.title?.trim();
    if (dto.title !== undefined && !title) {
      throw new BadRequestException("Course title is required");
    }

    if (dto.classId !== undefined) {
      await this.assertClassBelongsToSchool(dto.classId ?? undefined, existing.schoolId);
    }

    const canAssignTeacher = actor.role === "ADMIN" || actor.role === "SUPERADMIN";
    let teacherId = existing.teacherId;
    if (canAssignTeacher && dto.teacherId !== undefined) {
      teacherId = await this.resolveTeacherId(actor, dto.teacherId ?? undefined, false);
    }

    const materials =
      dto.materials !== undefined ? this.buildMaterials(dto.materials) : null;
    const syllabusUrl =
      dto.syllabusUrl !== undefined
        ? stripDocumentUrlSignature(normalizeHttpUrl(dto.syllabusUrl))
        : undefined;

    if (actor.role === "TEACHER") {
      const nextSyllabusUrl =
        dto.syllabusUrl !== undefined ? syllabusUrl : existing.syllabusUrl;
      const nextSyllabusName =
        dto.syllabusName !== undefined
          ? dto.syllabusName?.trim() || null
          : existing.syllabusName;
      if (
        nextSyllabusUrl !== existing.syllabusUrl ||
        nextSyllabusName !== existing.syllabusName
      ) {
        throw new ForbiddenException(
          "Only school admins can change the syllabus PDF",
        );
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (materials !== null) {
        const current = await tx.lesson.findMany({
          where: { courseId: id },
          select: { id: true },
        });
        const currentIds = new Set(current.map((lesson) => lesson.id));
        const keepIds = new Set(
          materials
            .map((material) => material.id)
            .filter(
              (materialId): materialId is string =>
                Boolean(materialId && currentIds.has(materialId)),
            ),
        );

        // Delete only lessons that are no longer present, then update the
        // existing ones in place so their ids (and class-session references)
        // survive a course edit.
        await tx.lesson.deleteMany({
          where: { courseId: id, id: { notIn: [...keepIds] } },
        });

        for (const material of materials) {
          const { id: materialId, ...data } = material;
          if (materialId && keepIds.has(materialId)) {
            await tx.lesson.update({
              where: { id: materialId },
              data,
            });
          } else {
            await tx.lesson.create({
              data: { ...data, courseId: id },
            });
          }
        }
      }

      return tx.course.update({
        where: { id },
        data: {
          ...(title !== undefined ? { title } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.classId !== undefined ? { classId: dto.classId } : {}),
          ...(teacherId !== existing.teacherId ? { teacherId } : {}),
          ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
          ...(dto.syllabusUrl !== undefined ? { syllabusUrl } : {}),
          ...(dto.syllabusName !== undefined
            ? { syllabusName: dto.syllabusName?.trim() || null }
            : {}),
        },
        include: {
          teacher: { select: { id: true, name: true } },
          class: { select: { id: true, name: true } },
          lessons: { orderBy: { order: "asc" } },
          _count: { select: { lessons: true } },
        },
      });
    });

    if (teacherId && teacherId !== existing.teacherId) {
      await this.notifyTeacherAssignedCourse(actor, teacherId, updated.id, updated.title);
    }

    if (actor.role === "ADMIN") await this.audit.record({
      actorId: actor.id,
      schoolId: updated.schoolId,
      action: "UPDATE",
      entity: "course",
      entityId: updated.id,
      before: {
        id: existing.id,
        title: existing.title,
        status: existing.status,
        teacherId: existing.teacherId,
        classId: existing.classId,
        imageUrl: existing.imageUrl,
        syllabusUrl: existing.syllabusUrl,
        syllabusName: existing.syllabusName,
        updatedAt: existing.updatedAt,
      },
      after: {
        id: updated.id,
        title: updated.title,
        status: updated.status,
        teacherId: updated.teacherId,
        classId: updated.classId,
        imageUrl: updated.imageUrl,
        syllabusUrl: updated.syllabusUrl,
        syllabusName: updated.syllabusName,
        updatedAt: updated.updatedAt,
      },
      metadata: { materials: materials?.length },
    });

    return {
      ...this.toSummary(updated),
      materials: updated.lessons.map((lesson) => ({
        id: lesson.id,
        title: lesson.title,
        type: String(lesson.type),
        url: signDocumentUrl(lesson.url),
        embedUrl: signDocumentUrl(lesson.embedUrl),
        description: lesson.content,
        order: lesson.order,
      })),
    };
  }

  async remove(actor: AuthenticatedUser, id: string): Promise<{ id: string }> {
    const existing = await this.prisma.course.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Course not found");
    this.assertCourseAccess(actor, existing);
    await this.prisma.course.delete({ where: { id } });
    if (actor.role === "ADMIN") await this.audit.record({
      actorId: actor.id,
      schoolId: existing.schoolId,
      action: "DELETE",
      entity: "course",
      entityId: id,
      before: {
        id: existing.id,
        title: existing.title,
        status: existing.status,
        teacherId: existing.teacherId,
        classId: existing.classId,
        imageUrl: existing.imageUrl,
        syllabusUrl: existing.syllabusUrl,
        syllabusName: existing.syllabusName,
        updatedAt: existing.updatedAt,
      },
    });
    return { id };
  }

  private buildMaterials(materials: CourseMaterialDto[]) {
    return materials.map((material, index) => {
      const resolved = resolveMaterialLink({
        url: material.url ?? "",
        type: material.type,
      });
      if (resolved.error) {
        throw new BadRequestException(
          `${material.title.trim()}: ${resolved.error}`,
        );
      }
      return {
        id:
          material.id && UUID_PATTERN.test(material.id)
            ? material.id
            : undefined,
        title: material.title.trim(),
        type: material.type,
        url: stripDocumentUrlSignature(resolved.url),
        embedUrl: stripDocumentUrlSignature(resolved.embedUrl),
        content: material.description?.trim() || null,
        order: index,
      };
    });
  }

  private async notifyTeacherAssignedCourse(
    actor: AuthenticatedUser,
    teacherId: string,
    courseId: string,
    courseTitle: string,
  ): Promise<void> {
    await this.notifications.create({
      recipientId: teacherId,
      actorId: actor.id,
      schoolId: actor.schoolId ?? undefined,
      type: "course_assigned",
      title: "Course assigned",
      body: `${actor.name} assigned you the course "${courseTitle}".`,
      link: "/teacher/courses",
    });
  }

  private async assertClassBelongsToSchool(
    classId: string | null | undefined,
    schoolId: string,
  ): Promise<void> {
    if (!classId) return;
    const classroom = await this.prisma.class.findUnique({
      where: { id: classId },
      select: { schoolId: true },
    });
    if (!classroom || classroom.schoolId !== schoolId) {
      throw new BadRequestException("Selected class was not found in your school");
    }
  }

  private async resolveTeacherId(
    actor: AuthenticatedUser,
    teacherId: string | undefined,
    selfForTeacher: boolean,
  ): Promise<string | null> {
    if (actor.role === "TEACHER" && selfForTeacher) return actor.id;
    if (actor.role === "TEACHER") return teacherId ?? null;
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

  private assertCourseAccess(
    actor: AuthenticatedUser,
    course: {
      schoolId: string;
      teacherId: string | null;
      status?: string;
      classId?: string | null;
      enrolled?: boolean;
    },
  ): void {
    if (actor.role === "SUPERADMIN") return;
    if (!actor.schoolId || course.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER" && course.teacherId !== actor.id) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "STUDENT") {
      if (course.status !== "PUBLISHED") {
        throw new ForbiddenException("Access denied");
      }
      if (
        course.classId &&
        course.classId !== actor.classId &&
        !course.enrolled
      ) {
        throw new ForbiddenException("Access denied");
      }
    }
  }

  private toSummary(course: {
    id: string;
    title: string;
    description: string | null;
    imageUrl: string | null;
    syllabusUrl: string | null;
    syllabusName: string | null;
    schoolId: string;
    teacherId: string | null;
    teacher?: { name: string } | null;
    classId: string | null;
    class?: { name: string } | null;
    status: string;
    createdAt: Date;
    updatedAt: Date;
    _count: { lessons: number };
  }): CourseSummary {
    return {
      id: course.id,
      title: course.title,
      description: course.description,
      imageUrl: course.imageUrl,
      syllabusUrl: signDocumentUrl(course.syllabusUrl),
      syllabusName: course.syllabusName,
      schoolId: course.schoolId,
      teacherId: course.teacherId,
      teacherName: course.teacher?.name ?? null,
      classId: course.classId,
      className: course.class?.name ?? null,
      status: course.status,
      lessonCount: course._count.lessons,
      createdAt: course.createdAt,
      updatedAt: course.updatedAt,
    };
  }
}
