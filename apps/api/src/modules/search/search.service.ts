import { Injectable } from "@nestjs/common";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";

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
    const query = q.trim().toLowerCase().replace(/\s+/g, "");
    if (query.length < 3) {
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

    const users = await this.prisma.user.findMany({
      where: userWhere,
      select: { id: true, name: true, email: true, role: true },
      orderBy: { name: "asc" },
      take: 6,
    });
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
      const schools = await this.prisma.school.findMany({
        where: {
          OR: [{ name: contains(query) }, { slug: contains(query) }],
        },
        select: { id: true, name: true, slug: true },
        orderBy: { name: "asc" },
        take: 6,
      });
      result.schools = schools.map((s) => ({
        id: s.id,
        title: s.name,
        subtitle: s.slug,
        link: "/sys-admin/schools",
      }));

      const plans = await this.prisma.plan.findMany({
        where: {
          OR: [{ name: contains(query) }],
        },
        select: { id: true, name: true, pricePerStudent: true },
        orderBy: { name: "asc" },
        take: 6,
      });
      result.plans = plans.map((p) => ({
      id: p.id,
        title: p.name,
        subtitle: `Rp${p.pricePerStudent} / student / month`,
        link: "/sys-admin/plans",
      }));
    }

    if (!isSuper && schoolId) {
      const classes = await this.prisma.class.findMany({
        where: {
          schoolId,
          name: contains(query),
        },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
        take: 6,
      });
      result.classes = classes.map((c) => ({
        id: c.id,
        title: c.name,
        subtitle: "Class",
        link: actor.role === "TEACHER" ? "/teacher/courses" : "/app/classes",
      }));

      const courses = await this.prisma.course.findMany({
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
        orderBy: { title: "asc" },
        take: 8,
      });
      result.courses = courses.map((c) => ({
        id: c.id,
        title: c.title,
        subtitle: [c.teacher?.name, c.class?.name].filter(Boolean).join(" · ") || "Course",
        link: base === "/app" ? "/app/curriculum" : base === "/teacher" ? "/teacher/courses" : "/student/courses",
      }));

      const lessons = await this.prisma.lesson.findMany({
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
        orderBy: { title: "asc" },
        take: 8,
      });
      result.lessons = lessons.map((l) => ({
        id: l.id,
        title: l.title,
        subtitle: `${l.course.title} · ${l.type}`,
        link: base === "/app" ? "/app/curriculum" : base === "/teacher" ? "/teacher/courses" : "/student/courses",
      }));

      const quizzes = await this.prisma.quiz.findMany({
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
        orderBy: { title: "asc" },
        take: 8,
      });
      result.quizzes = quizzes.map((qz) => ({
        id: qz.id,
        title: qz.title,
        subtitle: `${qz.course.title} · Quiz`,
        link: base === "/app" ? "/app/quizzes" : base === "/teacher" ? "/teacher/courses" : "/student/quizzes",
      }));

      const assignments = await this.prisma.assignment.findMany({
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
        orderBy: { title: "asc" },
        take: 8,
      });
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
