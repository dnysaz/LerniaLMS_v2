"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/lib/auth";
import { classesApi } from "@/lib/api";

import { RoleDashboardPage } from "./RoleDashboardPage";
import { Skeleton } from "@/components/ui/Skeleton";
import { Badge, SectionCard } from "./Primitives";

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

export function TeacherClassesPage() {
  const t = useTranslations("teacher.page.teacherClassesPage");
  const { user, accessToken: token } = useAuth();
  const [classes, setClasses] = useState<TeacherClass[] | null>(null);
  const [search, setSearch] = useState("");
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

  const list = classes ?? [];
  const term = search.trim().toLowerCase();
  const filtered = term
    ? list.filter(
        (classroom) =>
          classroom.name.toLowerCase().includes(term) ||
          classroom.code.toLowerCase().includes(term),
      )
    : list;

  return (
    <RoleDashboardPage
      role={TEACHER_ROLE}
      title={t("myClasses")}
      subtitle={t("subtitlePickClass")}
    >
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
        >
          <p>{error}</p>
        </div>
      ) : null}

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

        <div className="p-4 sm:p-5">
          {classes === null ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <div
                  key={index}
                  className="space-y-3 rounded-2xl border border-line p-4"
                  aria-busy="true"
                >
                  <Skeleton className="h-12 w-12 rounded-xl" />
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-3 w-20" />
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-bold">{t("noClassesFound")}</p>
              <p className="mt-1 text-xs text-mute">
                {list.length === 0
                  ? "Your school admin has not assigned you to a class yet."
                  : "Try a different search term."}
              </p>
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((classroom) => {
                const isHomeroom = classroom.homeroomTeacherId === user?.id;
                return (
                  <li key={classroom.id}>
                    <Link
                      href={`/teacher/classes/${classroom.id}`}
                      className="group flex h-full flex-col rounded-2xl border border-line bg-bg p-4 transition-colors hover:border-brand/60 hover:bg-alt/40"
                    >
                      <span className="flex items-start justify-between gap-2">
                        {classroom.imageUrl ? (
                          <img
                            src={classroom.imageUrl}
                            alt=""
                            className="h-12 w-12 shrink-0 rounded-xl object-cover"
                          />
                        ) : (
                          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                            <Icon name="school" className="h-6 w-6" />
                          </span>
                        )}
                        <span className="flex flex-wrap justify-end gap-1.5">
                          <Badge tone={classroom.isActive ? "green" : "neutral"}>
                            {classroom.isActive ? t("active") : t("inactive")}
                          </Badge>
                          {isHomeroom ? (
                            <Badge tone="brand">{t("homeroom")}</Badge>
                          ) : null}
                        </span>
                      </span>

                      <span className="mt-3 block text-base font-bold leading-snug">
                        {classroom.name}
                      </span>
                      <span className="mt-0.5 block text-[11px] font-semibold uppercase tracking-wide text-mute">
                        {classroom.code}
                      </span>

                      {classroom.description ? (
                        <span className="mt-2 block line-clamp-2 text-sm leading-6 text-mute">
                          {classroom.description}
                        </span>
                      ) : null}

                      <span className="mt-auto flex items-center gap-1.5 pt-4 text-xs font-semibold text-mute">
                        <Icon name="users" className="h-4 w-4 shrink-0" />
                        {t("studentCount", { count: classroom.studentCount })}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </SectionCard>
    </RoleDashboardPage>
  );
}
