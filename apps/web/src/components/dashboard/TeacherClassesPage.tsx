"use client";

import { CopyEmailButton } from "@/components/ui/CopyEmailButton";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useAuth } from "@/lib/auth";
import { classesApi, coursesApi, usersApi } from "@/lib/api";

import { RoleDashboardPage } from "./RoleDashboardPage";
import { TableShell } from "./PageKit";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  Badge,
  InitialsAvatar,
  Progress,
  SectionCard,
  StatCard,
  cx,
} from "./Primitives";

const TEACHER_ROLE = "TEACHER" as const;

type TeacherClass = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  maxStudents: number | null;
  isActive: boolean;
  homeroomTeacherId: string | null;
  homeroomTeacherName: string | null;
  studentCount: number;
};

type RosterStudent = {
  id: string;
  name: string;
  email: string;
  studentCode?: string | null;
  status?: string;
};

type ClassCourse = {
  id: string;
  title: string;
  classId: string | null;
  status?: string;
  lessonCount?: number;
};

export function TeacherClassesPage() {
  const t = useTranslations("teacher.page.teacherClassesPage");
  const { user, accessToken: token } = useAuth();
  const [classes, setClasses] = useState<TeacherClass[] | null>(null);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [roster, setRoster] = useState<RosterStudent[] | null>(null);
  const [courses, setCourses] = useState<ClassCourse[] | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    classesApi
      .list(token, { limit: 100 })
      .then((res) => {
        if (cancelled) return;
        const items = Array.isArray(res?.items)
          ? (res.items as TeacherClass[])
          : [];
        setClasses(items);
        setSelectedId((current) =>
          current && items.some((item) => item.id === current)
            ? current
            : (items[0]?.id ?? null),
        );
      })
      .catch(() => {
        if (!cancelled) {
          setClasses([]);
          setError(t("failedToLoadYourClasses"));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!token || !selectedId) {
      setRoster(null);
      setCourses(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    Promise.all([
      usersApi.list(token, { role: "STUDENT", classId: selectedId, limit: 100 }),
      coursesApi.list(token, { limit: 100 }),
    ])
      .then(([usersRes, coursesRes]) => {
        if (cancelled) return;
        setRoster(
          Array.isArray(usersRes?.items)
            ? (usersRes.items as RosterStudent[])
            : [],
        );
        const allCourses = Array.isArray(coursesRes?.items)
          ? (coursesRes.items as ClassCourse[])
          : [];
        setCourses(allCourses.filter((course) => course.classId === selectedId));
      })
      .catch(() => {
        if (!cancelled) setError(t("failedToLoadClassDetails"));
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, selectedId]);

  const list = classes ?? [];
  const term = search.trim().toLowerCase();
  const filtered = term
    ? list.filter(
        (classroom) =>
          classroom.name.toLowerCase().includes(term) ||
          classroom.code.toLowerCase().includes(term),
      )
    : list;
  const selected = list.find((classroom) => classroom.id === selectedId) ?? null;

  const totalStudents = list.reduce(
    (total, classroom) => total + classroom.studentCount,
    0,
  );
  const activeClasses = list.filter((classroom) => classroom.isActive).length;
  const homeroomClasses = list.filter(
    (classroom) => classroom.homeroomTeacherId === user?.id,
  ).length;

  const capacity =
    selected?.maxStudents != null && selected.maxStudents > 0
      ? Math.min(
          100,
          Math.round((selected.studentCount / selected.maxStudents) * 100),
        )
      : null;

  return (
    <RoleDashboardPage
      role={TEACHER_ROLE}
      title={t("classes")}
      subtitle={t("pickAClassToSeeIts")}
    >
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
        >
          <p>{error}</p>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("myClasses"),
            value: String(list.length),
            caption: "assigned to you",
            icon: "school",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("active"),
            value: String(activeClasses),
            caption: "currently running",
            icon: "ok",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: t("students"),
            value: String(totalStudents),
            caption: "across your classes",
            icon: "users",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: t("homeroom"),
            value: String(homeroomClasses),
            caption: "classes you lead",
            icon: "shield",
            tone: "sun",
          }}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <SectionCard
          title={t("myClasses")}
          description={t("homeroomClassesAndClassesWithYour")}
          bodyClassName="p-0"
        >
          <div className="border-b border-line p-4">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("searchByClassNameOrCode")}
              className="w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-brand"
            />
          </div>

          {classes === null ? (
            <div className="space-y-3 p-4">
              {[0, 1, 2].map((index) => (
                <div key={index} className="space-y-2">
                  <Skeleton className="h-3 w-40" />
                  <Skeleton className="h-3 w-24" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-bold">{t("noClassesFound")}</p>
              <p className="mt-1 text-xs text-mute">
                {list.length === 0
                  ? "Your school admin has not assigned you to a class yet."
                  : "Try a different search term."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {filtered.map((classroom) => {
                const isActive = classroom.id === selectedId;
                const isHomeroom = classroom.homeroomTeacherId === user?.id;
                return (
                  <li key={classroom.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(classroom.id)}
                      className={cx(
                        "w-full px-4 py-3 text-left transition-colors",
                        isActive ? "bg-brand/5" : "hover:bg-alt/50",
                      )}
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold">{classroom.name}</span>
                        <Badge tone={classroom.isActive ? "green" : "neutral"}>
                          {classroom.isActive ? t("active") : t("inactive")}
                        </Badge>
                        {isHomeroom ? <Badge tone="brand">{t("homeroom")}</Badge> : null}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-mute">
                        <span className="font-semibold uppercase tracking-wide">
                          {classroom.code}
                        </span>
                        <span>{classroom.studentCount} students</span>
                        {!isHomeroom && classroom.homeroomTeacherName ? (
                          <span>Homeroom: {classroom.homeroomTeacherName}</span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        {selected ? (
          <SectionCard
            title={selected.name}
            description={`Class ${selected.code}${selected.homeroomTeacherName ? ` · homeroom ${selected.homeroomTeacherName}` : ""}`}
          >
            <Link
              href={`/teacher/classes/${selected.id}`}
              className="mb-4 inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white hover:opacity-90"
            >{t("openClassWorkspace")}</Link>

            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={selected.isActive ? "green" : "neutral"}>
                {selected.isActive ? t("active") : t("inactive")}
              </Badge>
              {selected.homeroomTeacherId === user?.id ? (
                <Badge tone="brand">{t("youAreTheHomeroomTeacher")}</Badge>
              ) : null}
              <Badge tone="violet">
                {selected.studentCount} students
                {selected.maxStudents != null
                  ? ` / ${selected.maxStudents} seats`
                  : ""}
              </Badge>
            </div>

            {capacity != null ? (
              <Progress
                value={capacity}
                label={t("seatUsage")}
                className="mt-4"
              />
            ) : null}

            {selected.description ? (
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-mute">
                {selected.description}
              </p>
            ) : null}

            <div className="mt-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">{t("coursesInThisClass")}</h3>
                <span className="text-[11px] text-mute">
                  {courses?.length ?? 0} course
                  {(courses?.length ?? 0) === 1 ? "" : "s"}
                </span>
              </div>
              {loadingDetail ? (
                <div className="mt-2 space-y-2" aria-busy="true"><Skeleton className="h-3 w-32" /><Skeleton className="h-3 w-24" /></div>
              ) : courses && courses.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {courses.map((course) => (
                    <li
                      key={course.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2"
                    >
                      <span className="text-sm font-semibold">{course.title}</span>
                      <span className="flex items-center gap-2 text-[11px] text-mute">
                        {typeof course.lessonCount === "number" ? (
                          <span>{course.lessonCount} lessons</span>
                        ) : null}
                        {course.status ? (
                          <Badge
                            tone={
                              course.status === "PUBLISHED" ? "green" : "sun"
                            }
                          >
                            {course.status === "PUBLISHED"
                              ? "Published"
                              : "Draft"}
                          </Badge>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-mute">{t("noCoursesAssignedToThisClass")}</p>
              )}
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold">{t("students")}</h3>
                <span className="text-[11px] text-mute">
                  {roster?.length ?? 0} enrolled
                </span>
              </div>
              {loadingDetail ? (
                <div className="mt-2 space-y-2" aria-busy="true"><Skeleton className="h-3 w-32" /><Skeleton className="h-3 w-24" /></div>
              ) : roster && roster.length > 0 ? (
                <div className="mt-2">
                  <TableShell minWidth={480}>
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                        <th className="px-3 py-2 font-bold">{t("student")}</th>
                        <th className="px-3 py-2 font-bold">{t("studentCode")}</th>
                        <th className="px-3 py-2 font-bold">{t("status")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {roster.map((student) => (
                        <tr key={student.id}>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <InitialsAvatar
                                name={student.name}
                                tone="brand"
                                className="h-8 w-8 text-xs"
                              />
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold">
                                  {student.name}
                                </p>
                                <div className="flex items-center gap-1">
                                  <p className="truncate text-[11px] text-mute">
                                    {student.email}
                                  </p>
                                  <CopyEmailButton email={student.email} />
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-xs text-mute">
                            {student.studentCode ?? "—"}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge
                              tone={
                                student.status === "ACTIVE" ? "green" : "sun"
                              }
                            >
                              {student.status === "ACTIVE"
                                ? t("active")
                                : (student.status ?? "—")}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </TableShell>
                </div>
              ) : (
                <p className="mt-2 text-xs text-mute">{t("noStudentsHaveBeenEnrolledIn")}</p>
              )}
            </div>
          </SectionCard>
        ) : (
          <SectionCard
            title={t("classDetail")}
            description={t("selectAClassOnTheLeft")}
          >
            <div className="py-8 text-center">
              <p className="text-sm font-bold">{t("noClassSelected")}</p>
              <p className="mt-1 text-xs text-mute">
                {classes === null
                  ? "Loading your classes…"
                  : "You are not assigned to any class yet."}
              </p>
            </div>
          </SectionCard>
        )}
      </div>
    </RoleDashboardPage>
  );
}
