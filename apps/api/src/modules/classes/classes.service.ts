import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Paginated } from "@lernialms/shared";
import type { Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import {
  formatIdPattern,
  nextIdSequence,
} from "../../common/utils/id-pattern.js";
import { compareNaturally, sortNaturallyBy } from "../../common/utils/natural-sort.js";
import { AuditService } from "../audit/audit.service.js";
import { IdCodeService } from "../id-codes/id-codes.service.js";
import { signDocumentUrl } from "../../common/utils/file-url.js";
import type { CreateClassDto } from "./dto/create-class.dto.js";

import type { QueryClassesDto } from "./dto/query-classes.dto.js";
import type { UpdateClassDto } from "./dto/update-class.dto.js";

export type ClassSummary = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  maxStudents: number | null;
  isActive: boolean;
  schoolId: string;
  homeroomTeacherId: string | null;
  homeroomTeacherName: string | null;
  // Subject teachers assigned to this class. Separate from the homeroom
  // teacher above.
  teacherIds: string[];
  teacherNames: string[];
  studentCount: number;
  scheduleDays: number[];
  createdAt: Date;
  updatedAt: Date;
};

export type ClassDayCourse = {
  id: string;
  title: string;
  status: string;
  classId: string | null;
  className: string | null;
  lessonCount: number;
};

export type ClassDayLesson = {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  type: string;
  url: string | null;
  embedUrl: string | null;
  content: string | null;
  order: number;
};

export type ClassDayQuiz = {
  id: string;
  courseId: string;
  courseTitle: string;
  title: string;
  kind: string;
  status: string;
  dueDate: Date | null;
  questionCount: number;
};

export type ClassDayStudent = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  studentCode: string | null;
  status: string;
  lastLoginAt: Date | null;
  lastSeenAt: Date | null;
  isOnline: boolean;
  attendanceId: string | null;
  attendanceStatus: string | null;
};

export type ClassSessionDay = {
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
  lessons: ClassDayLesson[];
  createdAt: Date;
  updatedAt: Date;
};

export type ClassDay = {
  classroom: ClassSummary;
  date: string;
  session: ClassSessionDay | null;
  recentSessions: ClassSessionDay[];
  students: ClassDayStudent[];
  courses: ClassDayCourse[];
  lessons: ClassDayLesson[];
  quizzes: ClassDayQuiz[];
  attendanceSummary: {
    present: number;
    sick: number;
    excused: number;
    absent: number;
    unrecorded: number;
    total: number;
  };
  myAttendance: { id: string; status: string } | null;
};

const CLASS_INCLUDE = {
  homeroomTeacher: { select: { id: true, name: true } },
  teachers: {
    include: { teacher: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" as const },
  },
  _count: { select: { students: true } },
} satisfies Prisma.ClassInclude;

type ClassWithCounts = Prisma.ClassGetPayload<{
  include: typeof CLASS_INCLUDE;
}>;

@Injectable()
export class ClassesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly idCodes: IdCodeService,
  ) {}

  async list(
    actor: AuthenticatedUser,
    query: QueryClassesDto,
  ): Promise<Paginated<ClassSummary>> {
    if (!actor.schoolId && actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Account not linked to a school");
    }
    // A superadmin reads platform-wide data, so it may pick one school. Every
    // other role stays limited to its own school.
    const schoolId =
      actor.schoolId ??
      (actor.role === "SUPERADMIN" ? query.schoolId : undefined);

    const where: Prisma.ClassWhereInput = {};
    if (schoolId) where.schoolId = schoolId;

    const filters: Prisma.ClassWhereInput[] = [];
    if (query.search) {
      filters.push({
        OR: [
          { name: { contains: query.search.trim(), mode: "insensitive" } },
          { code: { contains: query.search.trim(), mode: "insensitive" } },
        ],
      });
    }

    if (actor.role === "TEACHER") {
      filters.push({
        OR: [
          { homeroomTeacherId: actor.id },
          { courses: { some: { teacherId: actor.id } } },
          { teachers: { some: { teacherId: actor.id } } },
        ],
      });
    }

    if (filters.length > 0) where.AND = filters;

    const [all, total] = await this.prisma.$transaction([
      this.prisma.class.findMany({
        where,
        include: CLASS_INCLUDE,
      }),
      this.prisma.class.count({ where }),
    ]);

    // Active classes first, then natural name order, so "7A" and "7B" come
    // before "10A" (a plain text order puts "10A" before "7A"). Sort every
    // matching row first, then take this page.
    const ordered = [...all].sort((a, b) => {
      if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
      return compareNaturally(a.name, b.name);
    });
    const page = ordered.slice(query.skip, query.skip + query.limit);

    return {
      items: page.map((c) => this.toSummary(c)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async create(
    actor: AuthenticatedUser,
    dto: CreateClassDto,
  ): Promise<ClassSummary> {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }

    await this.assertHomeroomTeacher(
      actor.schoolId,
      dto.homeroomTeacherId ?? null,
    );
    const subjectTeacherIds = await this.validSubjectTeacherIds(
      actor.schoolId,
      dto.teacherIds,
    );
    await this.assertPlanStudentLimit(actor.schoolId, dto.maxStudents);

    const name = dto.name.trim();
    const code = await this.uniqueClassCode(actor.schoolId, name);

    const created = await this.prisma.class.create({
      data: {
        name,
        code,
        description: dto.description?.trim() || null,
        imageUrl: dto.imageUrl || null,
        maxStudents: dto.maxStudents ?? null,
        isActive: dto.isActive ?? true,
        scheduleDays: dto.scheduleDays ?? [],
        schoolId: actor.schoolId,
        homeroomTeacherId: dto.homeroomTeacherId ?? null,
        teachers: subjectTeacherIds.length
          ? { create: subjectTeacherIds.map((teacherId) => ({ teacherId })) }
          : undefined,
      },
      include: CLASS_INCLUDE,
    });
    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: actor.schoolId,
        action: "CREATE",
        entity: "class",
        entityId: created.id,
        after: { name: created.name, code: created.code, homeroomTeacherId: created.homeroomTeacherId, teacherIds: created.teachers.map((row) => row.teacherId) },
        metadata: { source: "classes.create" },
      });
    }
    return this.toSummary(created);
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    dto: UpdateClassDto,
  ): Promise<ClassSummary> {
    const existing = await this.prisma.class.findUnique({
      where: { id },
      include: CLASS_INCLUDE,
    });
    if (!existing) throw new NotFoundException("Class not found");
    if (actor.role !== "SUPERADMIN" && existing.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }

    if (
      dto.maxStudents !== undefined &&
      dto.maxStudents !== null &&
      dto.maxStudents < existing._count.students
    ) {
      throw new BadRequestException(
        `Maximum students cannot be lower than the current roster (${existing._count.students}).`,
      );
    }

    if (
      dto.homeroomTeacherId !== undefined &&
      dto.homeroomTeacherId !== null
    ) {
      await this.assertHomeroomTeacher(
        existing.schoolId,
        dto.homeroomTeacherId,
      );
    }

    const subjectTeacherIds =
      dto.teacherIds !== undefined
        ? await this.validSubjectTeacherIds(
            existing.schoolId,
            dto.teacherIds,
          )
        : undefined;

    await this.assertPlanStudentLimit(existing.schoolId, dto.maxStudents);

    const name = dto.name?.trim();
    const nextCode =
      name && name !== existing.name
        ? await this.uniqueClassCode(existing.schoolId, name, id)
        : existing.code;

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.class.update({
        where: { id },
        data: {
          ...(name ? { name } : {}),
          ...(nextCode !== existing.code ? { code: nextCode } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() || null }
            : {}),
          ...(dto.imageUrl !== undefined
            ? { imageUrl: dto.imageUrl || null }
            : {}),
          ...(dto.maxStudents !== undefined
            ? { maxStudents: dto.maxStudents ?? null }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          ...(dto.scheduleDays !== undefined
            ? { scheduleDays: dto.scheduleDays }
            : {}),
          ...(dto.homeroomTeacherId !== undefined
            ? { homeroomTeacherId: dto.homeroomTeacherId || null }
            : {}),
        },
        include: CLASS_INCLUDE,
      });

      if (subjectTeacherIds !== undefined) {
        await tx.classTeacher.deleteMany({ where: { classId: id } });
        if (subjectTeacherIds.length) {
          await tx.classTeacher.createMany({
            data: subjectTeacherIds.map((teacherId) => ({
              classId: id,
              teacherId,
            })),
          });
        }
      }

      if (nextCode !== existing.code) {
        await this.regenerateStudentCodes(tx, id, nextCode, existing.schoolId);
      }

      return row;
    });

    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: existing.schoolId,
        action: "UPDATE",
        entity: "class",
        entityId: updated.id,
        before: { name: existing.name, isActive: existing.isActive, homeroomTeacherId: existing.homeroomTeacherId },
        after: { name: updated.name, isActive: updated.isActive, homeroomTeacherId: updated.homeroomTeacherId },
        metadata: { source: "classes.update" },
      });
    }

    return this.toSummary(updated);
  }

  async remove(actor: AuthenticatedUser, id: string): Promise<{ id: string }> {
    const existing = await this.prisma.class.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Class not found");
    if (actor.role !== "SUPERADMIN" && existing.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }

    const students = await this.prisma.user.findMany({
      where: { classId: id },
      select: { id: true },
    });

    await this.prisma.$transaction(async (tx) => {
      for (const student of students) {
        await tx.user.update({
          where: { id: student.id },
          data: {
            classId: null,
            studentCode: `std-pending-${randomBytes(4).toString("hex")}`,
          },
        });
      }
      await tx.class.delete({ where: { id } });
    });

    if (actor.role === "ADMIN") {
      await this.audit.record({ actorId: actor.id, schoolId: existing.schoolId, action: "DELETE", entity: "class", entityId: id, before: { name: existing.name, code: existing.code }, metadata: { source: "classes.remove" } });
    }

    return { id };
  }

  async day(
    actor: AuthenticatedUser,
    id: string,
    dateInput?: string,
  ): Promise<ClassDay> {
    const classroom = await this.prisma.class.findUnique({
      where: { id },
      include: CLASS_INCLUDE,
    });
    if (!classroom) throw new NotFoundException("Class not found");
    await this.assertClassView(actor, classroom);

    const date = this.utcDay(dateInput);
    const dateKey = date.toISOString().slice(0, 10);

    const courseWhere: Prisma.CourseWhereInput = {
      schoolId: classroom.schoolId,
    };
    if (actor.role === "TEACHER") {
      courseWhere.teacherId = actor.id;
    } else if (actor.role === "STUDENT") {
      courseWhere.status = "PUBLISHED";
      courseWhere.OR = [{ classId: classroom.id }, { classId: null }];
    } else {
      courseWhere.classId = classroom.id;
    }

    const courseRows = sortNaturallyBy(await this.prisma.course.findMany({
      where: courseWhere,
      include: {
        class: { select: { id: true, name: true } },
        _count: { select: { lessons: true } },
      },
    }), (course) => course.title);
    const courseIds = courseRows.map((course) => course.id);

    const lessonWhere: Prisma.LessonWhereInput =
      actor.role === "TEACHER"
        ? { course: { teacherId: actor.id } }
        : { courseId: { in: courseIds } };

    const quizWhere: Prisma.QuizWhereInput =
      actor.role === "TEACHER"
        ? {
            OR: [
              { teacherId: actor.id },
              { teacherId: null, course: { teacherId: actor.id } },
            ],
          }
        : {
            courseId: { in: courseIds },
            ...(actor.role === "STUDENT" ? { status: "PUBLISHED" as const } : {}),
          };

    const studentRows = sortNaturallyBy(await this.prisma.user.findMany({
      where: {
        classId: classroom.id,
        role: "STUDENT",
        // Graduated students stay in the school archive, not in the roster
        // that teachers and students see.
        ...(actor.role === "ADMIN" || actor.role === "SUPERADMIN"
          ? {}
          : { status: { not: "GRADUATED" as const } }),
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        studentCode: true,
        status: true,
        lastLoginAt: true,
        lastSeenAt: true,
      },
    }), (student) => student.name);

    const [attendance, session, recent, lessonRows, quizRows] =
      await Promise.all([
        this.prisma.attendance.findMany({
          where: { classId: classroom.id, date },
          select: { id: true, studentId: true, status: true },
        }),
        this.prisma.classSession.findUnique({
          where: { classId_date: { classId: classroom.id, date } },
          include: {
            course: { select: { id: true, title: true } },
            quiz: { select: { id: true, title: true, kind: true } },
          },
        }),
        this.prisma.classSession.findMany({
          where: { classId: classroom.id, date: { lte: date } },
          orderBy: { date: "desc" },
          take: 10,
          include: {
            course: { select: { id: true, title: true } },
            quiz: { select: { id: true, title: true, kind: true } },
          },
        }),
        this.prisma.lesson.findMany({
          where: lessonWhere,
          include: { course: { select: { title: true } } },
          orderBy: [{ courseId: "asc" }, { order: "asc" }],
          take: 500,
        }),
        this.prisma.quiz.findMany({
          where: quizWhere,
          include: {
            course: { select: { title: true } },
            _count: { select: { questions: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 200,
        }),
      ]);

    const lessons: ClassDayLesson[] = lessonRows.map((lesson) => ({
      id: lesson.id,
      courseId: lesson.courseId,
      courseTitle: lesson.course.title,
      title: lesson.title,
      type: lesson.type,
      url: signDocumentUrl(lesson.url),
      embedUrl: signDocumentUrl(lesson.embedUrl),
      content: lesson.content,
      order: lesson.order,
    }));

    const attendanceByStudent = new Map(
      attendance.map((record) => [record.studentId, record]),
    );
    const onlineWindowMs = 5 * 60 * 1000;
    const students: ClassDayStudent[] = studentRows.map((student) => {
      const lastSeenAt = student.lastSeenAt ?? student.lastLoginAt;
      const isOnline = !!lastSeenAt && Date.now() - lastSeenAt.getTime() <= onlineWindowMs;
      return {
        id: student.id,
        name: student.name,
        email: student.email,
        avatarUrl: student.avatarUrl,
        studentCode: student.studentCode,
        status: student.status,
        lastLoginAt: student.lastLoginAt,
        lastSeenAt,
        isOnline,
        attendanceId: attendanceByStudent.get(student.id)?.id ?? null,
        attendanceStatus: attendanceByStudent.get(student.id)?.status ?? null,
      };
    });

    const present = attendance.filter((a) => a.status === "PRESENT").length;
    const sick = attendance.filter((a) => a.status === "SICK").length;
    const excused = attendance.filter((a) => a.status === "EXCUSED").length;
    const absent = attendance.filter((a) => a.status === "ABSENT").length;
    const total = classroom._count.students;

    const sessionLessons: ClassDayLesson[] = [];
    if (session && session.lessonIds.length > 0) {
      const rows = await this.prisma.lesson.findMany({
        where: { id: { in: session.lessonIds } },
        include: { course: { select: { title: true } } },
      });
      const byId = new Map(
        rows.map((lesson) => [
          lesson.id,
          {
            id: lesson.id,
            courseId: lesson.courseId,
            courseTitle: lesson.course.title,
            title: lesson.title,
            type: lesson.type,
            url: signDocumentUrl(lesson.url),
            embedUrl: signDocumentUrl(lesson.embedUrl),
            content: lesson.content,
            order: lesson.order,
          } satisfies ClassDayLesson,
        ]),
      );
      for (const lessonId of session.lessonIds) {
        const lesson = byId.get(lessonId);
        if (lesson) sessionLessons.push(lesson);
      }
    }

    return {
      classroom: this.toSummary(classroom),
      date: dateKey,
      session: session
        ? this.toDaySession(session, sessionLessons)
        : null,
      recentSessions: recent.map((item) => this.toDaySession(item, [])),
      students,
      courses: courseRows.map((course) => ({
        id: course.id,
        title: course.title,
        status: course.status,
        classId: course.classId,
        className: course.class?.name ?? null,
        lessonCount: course._count.lessons,
      })),
      lessons,
      quizzes: quizRows.map((quiz) => ({
        id: quiz.id,
        courseId: quiz.courseId,
        courseTitle: quiz.course.title,
        title: quiz.title,
        kind: quiz.kind,
        status: quiz.status,
        dueDate: quiz.dueDate,
        questionCount: quiz._count.questions,
      })),
      attendanceSummary: {
        present,
        sick,
        excused,
        absent,
        unrecorded: Math.max(0, total - present - sick - excused - absent),
        total,
      },
      myAttendance:
        actor.role === "STUDENT"
          ? (() => {
              const mine = attendance.find((a) => a.studentId === actor.id);
              return mine ? { id: mine.id, status: mine.status } : null;
            })()
          : null,
    };
  }

  async setCourse(
    actor: AuthenticatedUser,
    classId: string,
    courseId: string,
    attach: boolean,
  ): Promise<{ courseId: string; classId: string | null }> {
    const [classroom, course] = await Promise.all([
      this.prisma.class.findUnique({
        where: { id: classId },
        select: { id: true, schoolId: true, homeroomTeacherId: true, name: true },
      }),
      this.prisma.course.findUnique({
        where: { id: courseId },
        select: { id: true, schoolId: true, teacherId: true, title: true, classId: true },
      }),
    ]);
    if (!classroom) throw new NotFoundException("Class not found");
    if (!course) throw new NotFoundException("Course not found");
    if (
      actor.role !== "SUPERADMIN" &&
      (!actor.schoolId ||
        classroom.schoolId !== actor.schoolId ||
        course.schoolId !== actor.schoolId)
    ) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "TEACHER") {
      if (course.teacherId !== actor.id) {
        throw new ForbiddenException(
          "You can only attach courses that you teach",
        );
      }
      if (
        classroom.homeroomTeacherId !== actor.id &&
        (await this.prisma.course.count({
          where: { classId: classroom.id, teacherId: actor.id },
        })) === 0 &&
        (await this.prisma.classTeacher.count({
          where: { classId: classroom.id, teacherId: actor.id },
        })) === 0
      ) {
        throw new ForbiddenException("You can only manage your own classes");
      }
    }

    await this.prisma.course.update({
      where: { id: courseId },
      data: { classId: attach ? classId : null },
    });

    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: classroom.schoolId,
        action: "UPDATE",
        entity: "course_class",
        entityId: courseId,
        before: { classId: course.classId ?? null },
        after: { classId: attach ? classId : null, className: classroom.name, courseTitle: course.title },
        metadata: { source: "classes.setCourse" },
      });
    }

    return { courseId, classId: attach ? classId : null };
  }

  private async assertClassView(
    actor: AuthenticatedUser,
    classroom: {
      id: string;
      schoolId: string;
      homeroomTeacherId: string | null;
    },
  ): Promise<void> {
    if (actor.role === "SUPERADMIN") return;
    if (!actor.schoolId || classroom.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "STUDENT" && actor.classId !== classroom.id) {
      throw new ForbiddenException("You can only view your own class");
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
        throw new ForbiddenException("You can only open your own classes");
      }
    }
  }

  private utcDay(value?: string): Date {
    const parsed = value ? new Date(value) : new Date();
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException("Invalid date");
    }
    return new Date(
      Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()),
    );
  }

  private toDaySession(
    session: {
      id: string;
      classId: string;
      date: Date;
      topic: string;
      notes: string | null;
      courseId: string | null;
      quizId: string | null;
      lessonIds: string[];
      createdAt: Date;
      updatedAt: Date;
      course: { id: string; title: string } | null;
      quiz: { id: string; title: string; kind: string } | null;
    },
    lessons: ClassDayLesson[],
  ): ClassSessionDay {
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
      lessons,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    };
  }

  private async regenerateStudentCodes(
    tx: Prisma.TransactionClient,
    classId: string,
    classCode: string,
    schoolId: string,
  ): Promise<void> {
    const pattern = (await this.idCodes.getPatterns(schoolId)).student;
    const students = await tx.user.findMany({
      where: { classId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, entryYear: true, createdAt: true },
    });

    const used: string[] = [];
    let sequence = 1;
    for (const student of students) {
      const year = student.entryYear ?? student.createdAt.getFullYear();
      const values = { classCode, year };
      const studentCode = pattern
        ? (formatIdPattern(pattern, {
            ...values,
            seq: nextIdSequence(pattern, used, values),
          }) ?? `std-${classCode}-${String(sequence).padStart(3, "0")}`)
        : `std-${classCode}-${String(sequence).padStart(3, "0")}`;

      used.push(studentCode);
      sequence += 1;
      await tx.user.update({
        where: { id: student.id },
        data: { studentCode },
      });
    }
  }

  /**
   * The active package sets how many students a school may hold, so a class
   * can never promise more seats than that package allows.
   */
  private async assertPlanStudentLimit(
    schoolId: string,
    maxStudents: number | null | undefined,
  ): Promise<void> {
    if (maxStudents === null || maxStudents === undefined) return;

    const subscription = await this.prisma.subscription.findUnique({
      where: { schoolId },
      include: { plan: true },
    });
    if (!subscription) return;
    if (maxStudents <= subscription.plan.maxStudents) return;

    throw new BadRequestException(
      `Your ${subscription.plan.name} plan allows up to ${subscription.plan.maxStudents} students in a class.`,
    );
  }

  private async assertHomeroomTeacher(
    schoolId: string,
    teacherId: string | null,
  ): Promise<void> {
    if (!teacherId) return;

    const teacher = await this.prisma.user.findFirst({
      where: { id: teacherId, schoolId, role: "TEACHER" },
      select: { id: true },
    });

    if (!teacher) {
      throw new BadRequestException(
        "Homeroom teacher must be a teacher account in this school",
      );
    }
  }

  /**
   * Subject teachers assigned to a class. Every id must be a teacher account
   * in the same school; duplicates are removed. This list never changes the
   * homeroom teacher.
   */
  private async validSubjectTeacherIds(
    schoolId: string,
    teacherIds: string[] | undefined,
  ): Promise<string[]> {
    const unique = [...new Set((teacherIds ?? []).filter(Boolean))];
    if (!unique.length) return [];

    const teachers = await this.prisma.user.findMany({
      where: { id: { in: unique }, schoolId, role: "TEACHER" },
      select: { id: true },
    });
    if (teachers.length !== unique.length) {
      throw new BadRequestException(
        "Subject teachers must be teacher accounts in this school",
      );
    }
    return unique;
  }

  private async uniqueClassCode(
    schoolId: string,
    name: string,
    excludeId?: string,
  ): Promise<string> {
    const base =
      name
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 32) || "class";

    let candidate = base;
    let suffix = 2;

    for (;;) {
      const existing = await this.prisma.class.findFirst({
        where: {
          schoolId,
          code: candidate,
          ...(excludeId ? { id: { not: excludeId } } : {}),
        },
        select: { id: true },
      });

      if (!existing) return candidate;
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
  }

  private toSummary(c: ClassWithCounts): ClassSummary {
    return {
      id: c.id,
      code: c.code,
      name: c.name,
      description: c.description,
      imageUrl: c.imageUrl,
      maxStudents: c.maxStudents,
      isActive: c.isActive,
      schoolId: c.schoolId,
      homeroomTeacherId: c.homeroomTeacherId,
      homeroomTeacherName: c.homeroomTeacher?.name ?? null,
      teacherIds: c.teachers.map((row) => row.teacherId),
      teacherNames: c.teachers.map((row) => row.teacher.name),
      studentCount: c._count.students,
      scheduleDays: c.scheduleDays,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    };
  }
}
