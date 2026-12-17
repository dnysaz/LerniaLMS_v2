"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/lib/auth";
import { classesApi } from "@/lib/api";

import { RoleDashboardPage } from "./RoleDashboardPage";
import { Skeleton } from "@/components/ui/Skeleton";
import { Badge } from "./Primitives";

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

const BANNER_TONES = [
  { from: "var(--brand)", to: "var(--sun)" },
  { from: "var(--brand)", to: "var(--t1)" },
  { from: "var(--sun)", to: "var(--brand)" },
];

export function TeacherClassesPage() {
  const t = useTranslations("teacher.page.teacherClassesPage");
  const { user, accessToken: token } = useAuth();
  const [classes, setClasses] = useState<TeacherClass[] | null>(null);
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
  const totalStudents = list.reduce(
    (sum, classroom) => sum + Number(classroom.studentCount ?? 0),
    0,
  );
  const homeroomCount = list.filter(
    (classroom) =>
      classroom.homeroomTeacherId === user?.id ||
      classroom.homeroomTeacherId != null,
  ).length;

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

      {classes === null ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="overflow-hidden rounded-2xl border border-line bg-bg"
              aria-busy="true"
            >
              <Skeleton className="h-24 w-full rounded-none" />
              <div className="space-y-3 p-4 pt-8">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ))}
        </div>
      ) : list.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-alt/40 px-4 py-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand/10 text-brand">
            <Icon name="school" className="h-7 w-7" />
          </span>
          <p className="mt-4 text-sm font-bold">{t("noClassesFound")}</p>
          <p className="mt-1 max-w-sm text-xs text-mute">
            {t("noClassesHint")}
          </p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-bg px-4 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                <Icon name="school" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-lg font-bold leading-none">{list.length}</p>
                <p className="mt-1 truncate text-xs text-mute">
                  {t("summaryClasses")}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-bg px-4 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                <Icon name="users" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-lg font-bold leading-none">{totalStudents}</p>
                <p className="mt-1 truncate text-xs text-mute">
                  {t("summaryStudents")}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-bg px-4 py-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sun/10 text-sun">
                <Icon name="award" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-lg font-bold leading-none">{homeroomCount}</p>
                <p className="mt-1 truncate text-xs text-mute">
                  {t("summaryHomeroom")}
                </p>
              </div>
            </div>
          </div>

          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((classroom, index) => {
              const isHomeroom = classroom.homeroomTeacherId === user?.id;
              const tone = BANNER_TONES[index % BANNER_TONES.length] ?? BANNER_TONES[0]!;
              const teacherName =
                classroom.homeroomTeacherName ?? user?.name ?? null;
              return (
                <li key={classroom.id}>
                  <Link
                    href={`/teacher/classes/${classroom.id}`}
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-bg shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <div
                      className={`relative h-24 overflow-hidden sm:h-28 ${
                        classroom.isActive ? "" : "opacity-60 grayscale"
                      }`}
                      style={
                        classroom.imageUrl
                          ? undefined
                          : {
                              background: `linear-gradient(135deg, color-mix(in srgb, ${tone.from} 88%, white) 0%, color-mix(in srgb, ${tone.from} 62%, black) 55%, color-mix(in srgb, ${tone.to} 70%, black) 100%)`,
                            }
                      }
                    >
                      {classroom.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={classroom.imageUrl}
                          alt=""
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <>
                          <span
                            aria-hidden="true"
                            className="absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/10"
                          />
                          <span
                            aria-hidden="true"
                            className="absolute -bottom-10 right-12 h-24 w-24 rounded-full bg-white/10"
                          />
                          <span
                            aria-hidden="true"
                            className="absolute -left-4 bottom-2 h-14 w-14 rounded-full bg-black/10"
                          />
                        </>
                      )}
                      <span className="absolute right-3 top-3 flex flex-wrap justify-end gap-1.5">
                        {!classroom.isActive ? (
                          <Badge tone="neutral">{t("inactive")}</Badge>
                        ) : null}
                        {isHomeroom ? (
                          <Badge tone="brand">{t("homeroom")}</Badge>
                        ) : (
                          <Badge tone="neutral">{t("subjectTeacher")}</Badge>
                        )}
                      </span>
                    </div>

                    <div className="flex flex-1 items-stretch gap-3 px-4 pb-4 pt-4">
                      <div
                        aria-hidden="true"
                        className="relative w-[30%] shrink-0 self-stretch overflow-hidden text-brand"
                        style={{
                          WebkitMaskImage:
                            "linear-gradient(to bottom right, black 30%, transparent 90%)",
                          maskImage:
                            "linear-gradient(to bottom right, black 30%, transparent 90%)",
                        }}
                      >
                        {classroom.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={classroom.imageUrl}
                            alt=""
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <span className="grid h-full w-full place-items-center">
                            <Icon
                              name="school"
                              className="h-24 w-24 sm:h-28 sm:w-28"
                            />
                          </span>
                        )}
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col">
                        <h2 className="line-clamp-2 text-base font-bold leading-snug transition-colors group-hover:text-brand">
                          {classroom.name}
                        </h2>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-mute">
                          <Icon name="file" className="h-3.5 w-3.5 shrink-0" />
                          {classroom.code}
                        </p>

                        {teacherName ? (
                          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-mute">
                            <Icon name="user" className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{teacherName}</span>
                          </p>
                        ) : null}

                        {classroom.description ? (
                          <p className="mt-2 line-clamp-2 text-sm leading-6 text-mute">
                            {classroom.description}
                          </p>
                        ) : null}

                        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-mute">
                            <Icon name="users" className="h-4 w-4 shrink-0" />
                            {t("studentCount", {
                              count: classroom.studentCount,
                            })}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-brand">
                            {t("classDetail")}
                            <Icon
                              name="arrow"
                              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                            />
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </RoleDashboardPage>
  );
}
