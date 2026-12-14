import { Injectable } from "@nestjs/common";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { sortNaturallyBy } from "../../common/utils/natural-sort.js";

// Search shows only a few hits, so order every match naturally
// ("Demo 2" before "Demo 10"), then cut it down.
const SEARCH_LIMIT = 6;
const SEARCH_WIDE_LIMIT = 8;

export type SearchResultItem = {
  id: string;
  title: string;
  subtitle: string | null;
  link: string;
};

export type SearchResults = {
  users: SearchResultItem[];
  schools: SearchResultItem[];
  classes: SearchResultItem[];
  courses: SearchResultItem[];
  lessons: SearchResultItem[];
  quizzes: SearchResultItem[];
  assignments: SearchResultItem[];
  announcements: SearchResultItem[];
  plans: SearchResultItem[];
};

const EMPTY: SearchResults = {
  users: [],
  schools: [],
  classes: [],
  courses: [],
  lessons: [],
  quizzes: [],
  assignments: [],
  announcements: [],
  plans: [],
};

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(actor: AuthenticatedUser, q: string): Promise<SearchResults> {
    const query = q.trim();
    if (query.length < 3 || query.length > 80) {
      return EMPTY;
    }
    const contains = (value: string) => ({
      contains: value,
      mode: "insensitive" as const,
    });

    const roleLink: Record<string, string> = {
      SUPERADMIN: "/sys-admin",
      ADMIN: "/app",
      TEACHER: "/teacher",
      STUDENT: "/student",
    };
    const base = roleLink[actor.role] ?? "/";

    const result: SearchResults = {
      users: [],
      schools: [],
      classes: [],
      courses: [],
      lessons: [],
      quizzes: [],
      assignments: [],
      announcements: [],
      plans: [],
    };

    const isSuper = actor.role === "SUPERADMIN";
    const schoolId = actor.schoolId;

    // Role hierarchy (highest to lowest): SUPERADMIN > ADMIN > TEACHER > STUDENT.
    // A caller may search users at their own level and below, never above.
    // - SUPERADMIN: everyone
    // - ADMIN: ADMIN, TEACHER, STUDENT
    // - TEACHER: TEACHER, STUDENT
    // - STUDENT: STUDENT only
    const allowedRoles: Record<string, string[]> = {
      SUPERADMIN: ["SUPERADMIN", "ADMIN", "TEACHER", "STUDENT"],
      ADMIN: ["ADMIN", "TEACHER", "STUDENT"],
      TEACHER: ["TEACHER", "STUDENT"],
      STUDENT: ["STUDENT"],
    };

    const userWhere: any = {
      OR: [
        { name: contains(query) },
        { email: contains(query) },
      ],
      role: { in: allowedRoles[actor.role] ?? [] },
    };
    if (!isSuper) {
      if (!schoolId) return EMPTY;
      userWhere.schoolId = schoolId;
    }

    // Only school admins may find graduated students. Teachers and other
    // students must not see them in search results.
    if (!isSuper && actor.role !== "ADMIN") {
      userWhere.status = { not: "GRADUATED" };
    }

    const users = sortNaturallyBy(await this.prisma.user.findMany({
      where: userWhere,
      select: { id: true, name: true, email: true, role: true },
    }), (u) => u.name).slice(0, SEARCH_LIMIT);
    result.users = users.map((u) => ({
      id: u.id,
      title: u.name,
      subtitle: `${u.role} · ${u.email}`,
      link: isSuper
        ? "/sys-admin/users"
        : actor.role === "TEACHER"
          ? "/teacher/students"
          : "/app/users",
    }));

    if (isSuper) {
      const schools = sortNaturallyBy(await this.prisma.school.findMany({
        where: {
          OR: [{ name: contains(query) }, { slug: contains(query) }],
        },
        select: { id: true, name: true, slug: true },
      }), (s) => s.name).slice(0, SEARCH_LIMIT);
      result.schools = schools.map((s) => ({
        id: s.id,
        title: s.name,
        subtitle: s.slug,
        link: "/sys-admin/schools",
      }));

      const plans = sortNaturallyBy(await this.prisma.plan.findMany({
        where: {
          OR: [{ name: contains(query) }],
        },
        select: { id: true, name: true, pricePerStudent: true },
      }), (p) => p.name).slice(0, SEARCH_LIMIT);
      result.plans = plans.map((p) => ({
      id: p.id,
        title: p.name,
        subtitle: `Rp${p.pricePerStudent} / student / month`,
        link: "/sys-admin/plans",
      }));
    }

    if (!isSuper && schoolId) {
      const classes = sortNaturallyBy(await this.prisma.class.findMany({
        where: {
          schoolId,
          name: contains(query),
        },
        select: { id: true, name: true },
      }), (c) => c.name).slice(0, SEARCH_LIMIT);
      result.classes = classes.map((c) => ({
        id: c.id,
        title: c.name,
        subtitle: "Class",
        link: actor.role === "TEACHER" ? "/teacher/courses" : "/app/classes",
      }));

      const courses = sortNaturallyBy(await this.prisma.course.findMany({
        where: {
          schoolId,
          ...(actor.role === "STUDENT"
            ? {
                status: "PUBLISHED",
                AND: [
                  {
                    OR: [
                      ...(actor.classId ? [{ classId: actor.classId }, { classId: null }] : [{ classId: null }]),
                      {
                        enrollments: {
                          some: {
                            studentId: actor.id,
                            status: { in: ["ACTIVE", "COMPLETED"] },
                          },
                        },
                      },
                    ],
                  },
                  {
                    OR: [
                      { title: contains(query) },
                      { description: contains(query) },
                    ],
                  },
                ],
              }
            : {
                OR: [
                  { title: contains(query) },
                  { description: contains(query) },
                ],
                ...(actor.role === "TEACHER" ? { teacherId: actor.id } : {}),
              }),
        },
        select: { id: true, title: true, teacher: { select: { name: true } }, class: { select: { name: true } } },
      }), (c) => c.title).slice(0, SEARCH_WIDE_LIMIT);
      result.courses = courses.map((c) => ({
        id: c.id,
        title: c.title,
        subtitle: [c.teacher?.name, c.class?.name].filter(Boolean).join(" · ") || "Course",
        link: base === "/app" ? "/app/syllabus" : base === "/teacher" ? "/teacher/courses" : "/student/courses",
      }));

      const lessons = sortNaturallyBy(await this.prisma.lesson.findMany({
        where: {
          OR: [
            { title: contains(query) },
            { content: contains(query) },
          ],
          course:
            actor.role === "STUDENT"
              ? {
                  schoolId,
                  status: "PUBLISHED",
                  ...(actor.classId
                    ? { OR: [{ classId: actor.classId }, { classId: null }] }
                    : { classId: null }),
                }
              : {
                  schoolId,
                  ...(actor.role === "TEACHER" ? { teacherId: actor.id } : {}),
                },
        },
        select: { id: true, title: true, type: true, course: { select: { title: true } } },
      }), (l) => l.title).slice(0, SEARCH_WIDE_LIMIT);
      result.lessons = lessons.map((l) => ({
        id: l.id,
        title: l.title,
        subtitle: `${l.course.title} · ${l.type}`,
        link: base === "/app" ? "/app/syllabus" : base === "/teacher" ? "/teacher/courses" : "/student/courses",
      }));

      const quizzes = sortNaturallyBy(await this.prisma.quiz.findMany({
        where: {
          OR: [
            { title: contains(query) },
            { description: contains(query) },
          ],
          ...(actor.role === "STUDENT"
            ? {
                status: "PUBLISHED",
                course: {
                  schoolId,
                  status: "PUBLISHED",
                  ...(actor.classId
                    ? { OR: [{ classId: actor.classId }, { classId: null }] }
                    : { classId: null }),
                },
              }
            : {
                course: {
                  schoolId,
                  ...(actor.role === "TEACHER" ? { teacherId: actor.id } : {}),
                },
              }),
        },
        select: { id: true, title: true, course: { select: { title: true } } },
      }), (qz) => qz.title).slice(0, SEARCH_WIDE_LIMIT);
      result.quizzes = quizzes.map((qz) => ({
        id: qz.id,
        title: qz.title,
        subtitle: `${qz.course.title} · Quiz`,
        link: base === "/app" ? "/app/quizzes" : base === "/teacher" ? "/teacher/courses" : "/student/quizzes",
      }));

      const assignments = sortNaturallyBy(await this.prisma.assignment.findMany({
        where: {
          OR: [
            { title: contains(query) },
            { description: contains(query) },
          ],
          ...(actor.role === "STUDENT"
            ? {
                status: "PUBLISHED",
                course: {
                  schoolId,
                  status: "PUBLISHED",
                  ...(actor.classId
                    ? { OR: [{ classId: actor.classId }, { classId: null }] }
                    : { classId: null }),
                },
              }
            : {
                course: {
                  schoolId,
                  ...(actor.role === "TEACHER" ? { teacherId: actor.id } : {}),
                },
              }),
        },
        select: { id: true, title: true, course: { select: { title: true } } },
      }), (a) => a.title).slice(0, SEARCH_WIDE_LIMIT);
      result.assignments = assignments.map((a) => ({
        id: a.id,
        title: a.title,
        subtitle: `${a.course.title} · Assignment`,
        link: base === "/app" ? "/app/quizzes" : base === "/teacher" ? "/teacher/courses" : "/student/assignments",
      }));

      const announcements = await this.prisma.announcement.findMany({
        where: {
          schoolId,
          OR: [
            { title: contains(query) },
            { body: contains(query) },
          ],
        },
        select: { id: true, title: true, body: true },
        orderBy: { createdAt: "desc" },
        take: 6,
      });
      result.announcements = announcements.map((an) => ({
        id: an.id,
        title: an.title,
        subtitle: an.body.slice(0, 80),
        link:
          actor.role === "TEACHER"
            ? "/teacher/announcements"
            : actor.role === "STUDENT"
              ? "/student/announcements"
              : "/app/announcements",
      }));
    }

    return result;
  }
}
