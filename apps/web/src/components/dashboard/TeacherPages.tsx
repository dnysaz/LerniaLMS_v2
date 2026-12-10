"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { RoleDashboardPage } from "./RoleDashboardPage";
import { FormModal } from "@/components/ui/FormModal";
import { ReportDownloadModal } from "./ReportDownloadModal";
import type { ReportData } from "@/lib/reportExport";
import { useFormDraft } from "@/hooks/useFormDraft";
import { useAuth } from "@/lib/auth";
import {
  announcementsApi,
  attendanceApi,
  classesApi,
  coursesApi,
  lessonsApi,
  quizzesApi,
  submissionsApi,
  usersApi,
  reportsApi,
} from "@/lib/api";
import { useEffect, useState } from "react";
import {
  ActionButton,
  EmptyHint,
  FormField,
  FormSelect,
  FormTextarea,
  Pager,
  RowActions,
  TableShell,
  Tabs,
  ToggleRow,
  Toolbar,
} from "./PageKit";
import { PageLoadingSkeleton, Skeleton } from "@/components/ui/Skeleton";
import {
  Badge,
  InitialsAvatar,
  Progress,
  BarChart,
  SectionCard,
  StatCard,
} from "./Primitives";

const TEACHER_ROLE = "TEACHER" as const;

/* ---------------- My courses ---------------- */
export function TeacherCoursesPage() {
  const t = useTranslations("teacher.page.courses");
  const { accessToken: token } = useAuth();
  const [apiCourses, setApiCourses] = useState<any[] | null>(null);
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [showLessonForm, setShowLessonForm] = useState(false);
  const [courseForm, setCourseForm] = useState({ title: "", description: "" });
  const { clearDraft: clearCourseDraft, draftSavedLabel: courseDraftSavedLabel } = useFormDraft(
    showCourseForm ? `draft:teacher-courses:add` : null,
    courseForm,
    setCourseForm,
  );
  const [lessonForm, setLessonForm] = useState({
    title: "",
    courseId: "",
    type: "MATERIAL",
    url: "",
  });
  const { clearDraft: clearLessonDraft, draftSavedLabel: lessonDraftSavedLabel } = useFormDraft(
    showLessonForm ? `draft:teacher-lessons:add` : null,
    lessonForm,
    setLessonForm,
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function refreshCourses() {
    if (!token) return;
    const res: any = await coursesApi.list(token, { limit: 50 });
    if (Array.isArray(res?.items)) setApiCourses(res.items);
  }

  useEffect(() => {
    if (!token) return;
    refreshCourses().catch(() => setApiCourses(null));
  }, [token]);

  const courses = (apiCourses ?? []).map((c: any) => ({
    id: c.id,
    title: c.title,
    lessons: c.lessonCount ?? 0,
    students: c.studentCount ?? 0,
    classId: c.classId ?? null,
    className: c.className ?? t("allClasses"),
    status: c.status ?? "DRAFT",
  }));
  const classCount = new Set(
    courses.map((course) => course.classId).filter(Boolean),
  ).size;

  return (
    <RoleDashboardPage
      role={TEACHER_ROLE}
      title={t("myCourses")}
      subtitle={t("manageMaterialsVideosAndProgressOf")}
      actions={
        <div className="flex flex-wrap gap-2">
          <ActionButton
            variant="outline"
            icon="plus"
            onClick={() => {
              setShowLessonForm((v) => !v);
              setShowCourseForm(false);
            }}
          >
            {showLessonForm ? t("close") : t("addMaterial")}
          </ActionButton>
          <ActionButton
            icon="plus"
            onClick={() => {
              setShowCourseForm((v) => !v);
              setShowLessonForm(false);
            }}
          >
            {showCourseForm ? t("close") : t("addCourse")}
          </ActionButton>
        </div>
      }
    >
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}

      <FormModal
        open={showCourseForm}
        title={t("addCourse")}
        description={t("createANewCourseForThe")}
        onClose={() => setShowCourseForm(false)}
        size="lg"
        submitLabel={t("createCourse")}
        submitting={submitting}
        draftSavedLabel={courseDraftSavedLabel}
        onSubmit={async () => {
          if (!token) return;
          setSubmitting(true);
          setError(null);
          setNotice(null);
          try {
            await coursesApi.create(token, {
              title: courseForm.title,
              description: courseForm.description,
              status: "DRAFT",
            });
            await refreshCourses();
            clearCourseDraft();
            setCourseForm({ title: "", description: "" });
            setShowCourseForm(false);
            setNotice(t("courseCreated"));
          } catch (e: any) {
            setError(e?.message ?? t("failedToCreateCourse"));
          } finally {
            setSubmitting(false);
          }
        }}
      >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={t("title")}
              value={courseForm.title}
              onChange={(e: any) =>
                setCourseForm({ ...courseForm, title: e.target.value })
              }
            />
            <FormField
              label={t("description")}
              value={courseForm.description}
              onChange={(e: any) =>
                setCourseForm({ ...courseForm, description: e.target.value })
              }
            />
          </div>
          {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
        </FormModal>

      <FormModal
        open={showLessonForm}
        title={t("addMaterial")}
        description={t("attachALessonOrMaterialTo")}
        onClose={() => setShowLessonForm(false)}
        size="lg"
        submitLabel={t("addMaterial")}
        submitting={submitting}
        draftSavedLabel={lessonDraftSavedLabel}
        onSubmit={async () => {
          if (!token) return;
          if (!lessonForm.title || !lessonForm.courseId) {
            setError(t("titleAndCourseIdAreRequired"));
            return;
          }
          setSubmitting(true);
          setError(null);
          setNotice(null);
          try {
            await lessonsApi.create(token, {
              title: lessonForm.title,
              courseId: lessonForm.courseId,
              type: lessonForm.type,
              url: lessonForm.url || undefined,
            });
            await refreshCourses();
            clearLessonDraft();
            setLessonForm({
              title: "",
              courseId: "",
              type: "MATERIAL",
              url: "",
            });
            setShowLessonForm(false);
            setNotice(t("materialAdded"));
          } catch (e: any) {
            setError(e?.message ?? t("failedToAddMaterial"));
          } finally {
            setSubmitting(false);
          }
        }}
      >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={t("title")}
              value={lessonForm.title}
              onChange={(e: any) =>
                setLessonForm({ ...lessonForm, title: e.target.value })
              }
            />
            <FormField
              label={t("courseId")}
              value={lessonForm.courseId}
              onChange={(e: any) =>
                setLessonForm({ ...lessonForm, courseId: e.target.value })
              }
              placeholder={t("pasteTheCourseId")}
            />
            <FormSelect
              label={t("type")}
              options={["MATERIAL", "VIDEO", "LINK", "PDF"].map((v) => ({ label: v, value: v }))}
              value={lessonForm.type}
              onChange={(e: any) =>
                setLessonForm({ ...lessonForm, type: e.target.value })
              }
            />
            <FormField
              label={t("urlOptional")}
              value={lessonForm.url}
              onChange={(e: any) =>
                setLessonForm({ ...lessonForm, url: e.target.value })
              }
            />
          </div>
          {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
        </FormModal>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: "Courses",
            value: String(courses.length),
            caption: "taught",
            icon: "book",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("materials"),
            value: String(courses.reduce((sum, c) => sum + c.lessons, 0)),
            caption: "published",
            icon: "file",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: t("students"),
            value: String(courses.reduce((sum, c) => sum + c.students, 0)),
            caption: "registered",
            icon: "users",
            tone: "sun",
          }}
        />
        <StatCard
          stat={{
            label: t("classes"),
            value: String(classCount),
            caption: "with your courses",
            icon: "school",
            tone: "green",
          }}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {courses.length === 0 ? (
          <p className="text-sm text-mute">{t("noCoursesYet")}</p>
        ) : null}
        {courses.map((c) => (
          <SectionCard
            key={c.id}
            title={c.title}
            description={`${c.className} · ${c.lessons} materials · ${c.status === "PUBLISHED" ? "Published" : "Draft"}`}
          >
            <div className="flex flex-wrap gap-2">
              <ActionButton
                variant="outline"
                icon="plus"
                onClick={() => {
                  setLessonForm((current) => ({
                    ...current,
                    courseId: c.id,
                  }));
                  setShowLessonForm(true);
                  setShowCourseForm(false);
                }}
              >{t("addMaterial")}</ActionButton>
              {c.classId ? (
                <Link
                  href={`/teacher/classes/${c.classId}`}
                  className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
                >{t("openClass")}</Link>
              ) : null}
            </div>
          </SectionCard>
        ))}
      </div>
    </RoleDashboardPage>
  );
}

/* ---------------- Grading ---------------- */
export function TeacherGradingPage() {
  const t = useTranslations("teacher.page.grading");
  const { accessToken: token } = useAuth();
  const [apiSubmissions, setApiSubmissions] = useState<any[] | null>(null);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"PENDING" | "GRADED" | "ALL">(
    "PENDING",
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    submissionsApi
      .list(token)
      .then((res: any) => {
        if (Array.isArray(res?.items)) setApiSubmissions(res.items);
      })
      .catch(() => setApiSubmissions(null));
  }, [token]);

  const rows = (apiSubmissions ?? []).map((s: any) => {
    const submittedAt = s.createdAt ? new Date(s.createdAt) : null;
    const dueAt = s.dueDate ? new Date(s.dueDate) : null;
    return {
      id: s.id,
      student: s.studentName ?? t("student"),
      class: s.className ?? "—",
      task: s.taskTitle ?? (s.quizId ? t("quiz") : t("assignment")),
      type: s.taskType ?? (s.quizId ? "QUIZ" : "ASSIGNMENT"),
      submitted: submittedAt ? submittedAt.toLocaleDateString() : "—",
      score: s.score == null ? "" : String(s.score),
      late: Boolean(
        submittedAt && dueAt && submittedAt.getTime() > dueAt.getTime(),
      ),
    };
  });
  const term = search.trim().toLowerCase();
  const filteredRows = rows.filter((row) => {
    const matchesFilter =
      filter === "ALL" ||
      (filter === "PENDING" ? row.score === "" : row.score !== "");
    const matchesSearch =
      !term ||
      row.student.toLowerCase().includes(term) ||
      row.task.toLowerCase().includes(term) ||
      row.class.toLowerCase().includes(term);
    return matchesFilter && matchesSearch;
  });
  const gradedScores = rows
    .map((row) => Number(scores[row.id] ?? row.score))
    .filter((score) => Number.isFinite(score) && score >= 0);
  const averageScore = gradedScores.length
    ? gradedScores.reduce((sum, score) => sum + score, 0) /
      gradedScores.length
    : null;

  return (
    <RoleDashboardPage
      role={TEACHER_ROLE}
      title={t("grading")}
      subtitle={t("gradingQueueForStudentAssignmentsAnd")}
      actions={
        <ActionButton
          icon="check"
          disabled={saving}
          onClick={async () => {
            if (!token) return;
            const entries = rows.filter(
              (r) => scores[r.id] !== undefined && scores[r.id] !== "",
            );
            if (!entries.length) {
              setError(t("enterAtLeastOneGradeBefore"));
              return;
            }
            const invalid = entries.find((r) => {
              const value = Number(scores[r.id]);
              return !Number.isFinite(value) || value < 0 || value > 100;
            });
            if (invalid) {
              setError(t("gradesMustBeBetween0And"));
              return;
            }
            setSaving(true);
            setError(null);
            setNotice(null);
            try {
              await Promise.all(
                entries.map((r) =>
                  submissionsApi.grade(token, r.id, {
                    score: Number(scores[r.id]),
                  }),
                ),
              );
              const res: any = await submissionsApi.list(token);
              if (Array.isArray(res?.items)) setApiSubmissions(res.items);
              setScores({});
              setNotice(t("gradesSaved"));
            } catch (e: any) {
              setError(e?.message ?? t("failedToSaveGrades"));
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving ? t("saving") : "Save grades"}
        </ActionButton>
      }
    >
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard stat={{ label: t("pendingGrading"), value: String(rows.filter((r) => r.score === "").length), caption: t("submissionsCaption"), icon: "quiz", tone: "red" }} />
        <StatCard stat={{ label: t("graded"), value: String(rows.filter((r) => r.score !== "").length), caption: "submissions", icon: "check", tone: "green" }} />
        <StatCard stat={{ label: t("averageScore"), value: averageScore == null ? "—" : averageScore.toFixed(1), caption: "graded work", icon: "chart", tone: "brand" }} />
        <StatCard stat={{ label: t("late"), value: String(rows.filter((r) => r.late).length), caption: "submitted late", icon: "clock", tone: "sun" }} />
      </div>
      <SectionCard title={t("gradingQueue")} bodyClassName="p-0">
        <Toolbar
          placeholder={t("searchStudentsClassesOrAssignments")}
          value={search}
          onChange={(e: any) => setSearch(e.target.value)}
        >
          {(["PENDING", "GRADED", "ALL"] as const).map((value) => (
            <button type="button"
              key={value}
              onClick={() => setFilter(value)}
              className={`btn px-2 py-1 text-xs ${
                filter === value ? "btn-p" : "btn-o"
              }`}
            >
              {value === "PENDING" ? t("pending") : value === "GRADED" ? t("graded") : t("all")}
            </button>
          ))}
        </Toolbar>
        <TableShell minWidth={720}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">{t("students")}</th>
              <th className="px-3 py-3 font-bold">{t("classes")}</th>
              <th className="px-3 py-3 font-bold">{t("assignments")}</th>
              <th className="px-3 py-3 font-bold">{t("submitted")}</th>
              <th className="px-3 py-3 font-bold">{t("grades")}</th>
              <th className="px-5 py-3 text-right font-bold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-mute">{t("nothingMatchesThisView")}</td>
              </tr>
            ) : null}
            {filteredRows.map((q) => (
              <tr key={q.id}>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2">
                    <InitialsAvatar name={q.student} tone="brand" className="h-8 w-8 text-xs" />
                    <span className="font-semibold">{q.student}</span>
                  </div>
                </td>
                <td className="px-3 py-3">{q.class}</td>
                <td className="px-3 py-3 text-mute">
                  {q.task}
                  <span className="ml-2 rounded-full bg-alt px-2 py-0.5 text-[10px] font-bold">
                    {q.type}
                  </span>
                  {q.late ? (
                    <span className="ml-1 rounded-full bg-sun/10 px-2 py-0.5 text-[10px] font-bold text-sun">{t("late")}</span>
                  ) : null}
                </td>
                <td className="px-3 py-3 text-mute">{q.submitted}</td>
                <td className="px-3 py-3">
                  <input
                    value={scores[q.id] ?? q.score}
                    onChange={(e) =>
                      setScores({ ...scores, [q.id]: e.target.value })
                    }
                    placeholder="—"
                    className="w-16 rounded-lg border border-line bg-bg px-2 py-1 text-sm"
                  />
                </td>
                <td className="px-5 py-3">
                  <RowActions onEdit={false} onDelete={false} />
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      </SectionCard>
    </RoleDashboardPage>
  );
}

/* ---------------- Students ---------------- */
export function TeacherStudentsPage() {
  const t = useTranslations("teacher.page.students");
  const { accessToken: token } = useAuth();
  const [apiStudents, setApiStudents] = useState<any[] | null>(null);
  const [apiSubmissions, setApiSubmissions] = useState<any[]>([]);
  const [apiAttendance, setApiAttendance] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([
      usersApi.list(token, { limit: 100 }),
      submissionsApi.list(token),
      attendanceApi.list(token, { limit: 200 }),
    ])
      .then(([usersRes, submissionsRes, attendanceRes]: any[]) => {
        if (cancelled) return;
        const items = Array.isArray(usersRes?.items) ? usersRes.items : [];
        setApiStudents(items.filter((u: any) => u.role === "STUDENT"));
        setApiSubmissions(
          Array.isArray(submissionsRes?.items) ? submissionsRes.items : [],
        );
        setApiAttendance(
          Array.isArray(attendanceRes?.items) ? attendanceRes.items : [],
        );
      })
      .catch(() => {
        if (!cancelled) {
          setApiStudents(null);
          setApiSubmissions([]);
          setApiAttendance([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const scoresByStudent = new Map<string, number[]>();
  for (const submission of apiSubmissions) {
    if (submission.score == null || !submission.studentId) continue;
    const scores = scoresByStudent.get(submission.studentId) ?? [];
    scores.push(Number(submission.score));
    scoresByStudent.set(submission.studentId, scores);
  }
  const attendanceByStudent = new Map<
    string,
    { total: number; present: number }
  >();
  for (const record of apiAttendance) {
    if (!record.studentId) continue;
    const current = attendanceByStudent.get(record.studentId) ?? {
      total: 0,
      present: 0,
    };
    current.total += 1;
    if (record.status === "PRESENT") current.present += 1;
    attendanceByStudent.set(record.studentId, current);
  }

  const students = (apiStudents ?? []).map((u: any) => {
    const scores = scoresByStudent.get(u.id) ?? [];
    const attendance = attendanceByStudent.get(u.id);
    return {
      id: u.id,
      name: u.name,
      classId: u.classId ?? "",
      class: u.className ?? "—",
      avg: scores.length
        ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
        : null,
      attendance: attendance?.total
        ? Math.round((attendance.present / attendance.total) * 100)
        : null,
      status: u.status === "ACTIVE" ? t("active") : "Needs attention",
    };
  });
  const classOptions = Array.from(
    new Map(
      students
        .filter((student) => student.classId)
        .map((student) => [student.classId, student.class]),
    ).entries(),
  );
  const term = search.trim().toLowerCase();
  const filteredStudents = students.filter((student) => {
    const matchesSearch =
      !term ||
      student.name.toLowerCase().includes(term) ||
      student.class.toLowerCase().includes(term);
    const matchesClass = !classFilter || student.classId === classFilter;
    return matchesSearch && matchesClass;
  });
  const [report, setReport] = useState<ReportData | null>(null);
  return (
    <RoleDashboardPage
      role={TEACHER_ROLE}
      title={t("students")}
      subtitle={t("listOfStudentsInTheClasses")}
      actions={
        <ActionButton
          variant="outline"
          icon="download"
          onClick={() =>
            setReport({
              title: "Student List",
              filename: "student-list",
              columns: [
                t("columnStudent"),
                t("columnClass"),
                t("columnAverage"),
                t("columnAttendance"),
                t("columnStatus"),
              ],
              rows: filteredStudents.map((st: any) => [
                st.name,
                st.class,
                st.avg == null ? "—" : String(st.avg),
                st.attendance == null ? "—" : `${st.attendance}%`,
                st.status,
              ]),
              summaryLines: [
                [t("totalStudents"), String(filteredStudents.length)],
              ],
            })
          }
        >{t("downloadList")}</ActionButton>
      }
    >
      <ReportDownloadModal open={!!report} onClose={() => setReport(null)} report={report} />
      <SectionCard title={t("studentList")} bodyClassName="p-0">
        <Toolbar
          placeholder={t("searchStudentsOrClasses")}
          value={search}
          onChange={(e: any) => setSearch(e.target.value)}
        >
          <select
            value={classFilter}
            onChange={(e: any) => setClassFilter(e.target.value)}
            className="h-9 rounded-lg border border-line bg-surface px-3 text-xs"
          >
            <option value="">{t("allClasses")}</option>
            {classOptions.map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
        </Toolbar>
        <TableShell minWidth={620}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">{t("students")}</th>
              <th className="px-3 py-3 font-bold">{t("classes")}</th>
              <th className="px-3 py-3 font-bold">{t("average")}</th>
              <th className="px-3 py-3 font-bold">{t("attendance")}</th>
              <th className="px-3 py-3 font-bold">{t("status")}</th>
              <th className="px-5 py-3 text-right font-bold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-mute">{t("noStudentsMatchThisView")}</td>
              </tr>
            ) : null}
            {filteredStudents.map((s) => (
              <tr key={s.name}>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-2">
                    <InitialsAvatar name={s.name} tone="brand" className="h-8 w-8 text-xs" />
                    <span className="font-semibold">{s.name}</span>
                  </div>
                </td>
                <td className="px-3 py-3">{s.class}</td>
                <td className="px-3 py-3 font-bold">{s.avg ?? "—"}</td>
                <td className="px-3 py-3">
                  {s.attendance == null ? (
                    <span className="text-xs text-mute">—</span>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Progress value={s.attendance} className="w-16" />
                      <span className="text-xs font-bold">{s.attendance}%</span>
                    </div>
                  )}
                </td>
                <td className="px-3 py-3">
                  <Badge tone={s.status === "Active" ? "green" : "sun"}>{s.status}</Badge>
                </td>
                <td className="px-5 py-3 text-right text-xs text-mute">{t("viewOnly")}</td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      </SectionCard>
    </RoleDashboardPage>
  );
}

/* ---------------- Analytics ---------------- */
export function TeacherAnalyticsPage() {
  const t = useTranslations("teacher.page.analytics");
  const { accessToken: token } = useAuth();
  const [bars, setBars] = useState<{ label: string; value: number }[]>([]);
  const [average, setAverage] = useState<number | null>(null);
  const [attendanceRate, setAttendanceRate] = useState<number | null>(null);
  const [submissionCount, setSubmissionCount] = useState(0);
  const [atRisk, setAtRisk] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ReportData | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([
      classesApi.list(token, { limit: 100 }),
      submissionsApi.list(token),
      attendanceApi.list(token, { limit: 200 }),
      usersApi.list(token, { limit: 100 }),
    ])
      .then(([classRes, submissionRes, attendanceRes, userRes]: any[]) => {
        if (cancelled) return;
        const submissions = Array.isArray(submissionRes?.items)
          ? submissionRes.items
          : [];
        const attendance = Array.isArray(attendanceRes?.items)
          ? attendanceRes.items
          : [];
        const students = (Array.isArray(userRes?.items) ? userRes.items : []).filter(
          (user: any) => user.role === "STUDENT",
        );
        const graded = submissions
          .filter((item: any) => item.score != null)
          .map((item: any) => Number(item.score));
        setAverage(
          graded.length
            ? graded.reduce((sum: number, score: number) => sum + score, 0) /
                graded.length
            : null,
        );
        const present = attendance.filter(
          (item: any) => item.status === "PRESENT",
        ).length;
        setAttendanceRate(
          attendance.length
            ? Math.round((present / attendance.length) * 100)
            : null,
        );
        setSubmissionCount(submissions.length);

        const byClass = new Map<string, number[]>();
        for (const item of submissions) {
          if (item.score == null) continue;
          const key = item.className ?? t("noClass");
          const values = byClass.get(key) ?? [];
          values.push(Number(item.score));
          byClass.set(key, values);
        }
        setBars(
          Array.from(byClass.entries()).map(([label, values]) => ({
            label,
            value: Math.round(
              values.reduce((sum, value) => sum + value, 0) / values.length,
            ),
          })),
        );

        const scoresByStudent = new Map<string, number[]>();
        for (const item of submissions) {
          if (item.score == null) continue;
          const values = scoresByStudent.get(item.studentId) ?? [];
          values.push(Number(item.score));
          scoresByStudent.set(item.studentId, values);
        }
        const attendanceByStudent = new Map<string, { total: number; present: number }>();
        for (const item of attendance) {
          const current = attendanceByStudent.get(item.studentId) ?? {
            total: 0,
            present: 0,
          };
          current.total += 1;
          if (item.status === "PRESENT") current.present += 1;
          attendanceByStudent.set(item.studentId, current);
        }
        setAtRisk(
          students.filter((student: any) => {
            const scores = scoresByStudent.get(student.id) ?? [];
            const avg = scores.length
              ? scores.reduce((sum, value) => sum + value, 0) / scores.length
              : null;
            const attendanceRecord = attendanceByStudent.get(student.id);
            const rate = attendanceRecord?.total
              ? (attendanceRecord.present / attendanceRecord.total) * 100
              : null;
            return (avg != null && avg < 70) || (rate != null && rate < 75);
          }).length,
        );
      })
      .catch(() => {
        if (!cancelled) setError(t("failedToLoadAnalytics"));
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <RoleDashboardPage
      role={TEACHER_ROLE}
      title={t("analytics")}
      subtitle={t("classPerformanceAndGradeTrends")}
      actions={
        <ActionButton
          variant="outline"
          icon="download"
          onClick={() =>
            setReport({
              title: t("analyticsReportTitle"),
              filename: "teacher-analytics",
              columns: [t("columnClass"), t("columnAverageScore")],
              rows: bars.map((bar) => [bar.label, String(bar.value)]),
              summaryLines: [
                [
                  t("averageGrade"),
                  average == null ? "—" : average.toFixed(1),
                ],
                [
                  t("attendance"),
                  attendanceRate == null ? "—" : `${attendanceRate}%`,
                ],
                [t("submissions"), String(submissionCount)],
                [t("atRiskStudents"), String(atRisk)],
              ],
            })
          }
        >{t("downloadReport")}</ActionButton>
      }
    >
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      <ReportDownloadModal open={!!report} onClose={() => setReport(null)} report={report} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard stat={{ label: t("averageGrade"), value: average == null ? "—" : average.toFixed(1), caption: t("gradedSubmissions"), icon: "chart", tone: "brand" }} />
        <StatCard stat={{ label: t("attendance"), value: attendanceRate == null ? "—" : `${attendanceRate}%`, caption: t("yourClasses"), icon: "ok", tone: "green" }} />
        <StatCard stat={{ label: t("submissions"), value: String(submissionCount), caption: t("received"), icon: "check", tone: "violet" }} />
        <StatCard stat={{ label: "At-risk students", value: String(atRisk), caption: "below 70 or 75% attendance", icon: "flag", tone: "red" }} />
      </div>
      <SectionCard title={t("averageGradePerClass")} description={t("gradedSubmissionsInYourCourses")}>
        <BarChart bars={bars} />
      </SectionCard>
      {bars.length === 0 ? (
        <EmptyHint>{t("gradesWillAppearHereAfterYou")}</EmptyHint>
      ) : null}
    </RoleDashboardPage>
  );
}


/* ---------------- Recap ---------------- */
export function TeacherRecapPage() {
  const t = useTranslations("teacher.page.recap");
  const { accessToken: token, user } = useAuth();
  const [recap, setRecap] = useState<any>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [courseId, setCourseId] = useState("");
  const [quizId, setQuizId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [tab, setTab] = useState<"assignments" | "weeks" | "final">("assignments");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [report, setReport] = useState<ReportData | null>(null);

  async function load() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await reportsApi.teacherRecap(token, {
        courseId: courseId || undefined,
        quizId: quizId || undefined,
        from: from ? new Date(from).toISOString() : undefined,
        to: to ? new Date(to).toISOString() : undefined,
      });
      setRecap(res);
    } catch (e: any) {
      setError(e?.message ?? t("failedToBuildRecap"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!token) return;
    coursesApi
      .list(token, { limit: 100 })
      .then((res: any) => {
        if (Array.isArray(res?.items)) setCourses(res.items);
      })
      .catch(() => undefined);
    quizzesApi
      .list(token)
      .then((res: any) => {
        if (Array.isArray(res?.items)) setQuizzes(res.items);
      })
      .catch(() => undefined);
  }, [token]);

  useEffect(() => {
    void load();
  }, [token]);

  async function handleSend() {
    if (!token) return;
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const res: any = await reportsApi.sendTeacherRecap(token, {
        courseId: courseId || undefined,
        quizId: quizId || undefined,
        from: from ? new Date(from).toISOString() : undefined,
        to: to ? new Date(to).toISOString() : undefined,
      });
      setNotice(
        res?.delivered
          ? t("recapSentTo", { count: res.recipients })
          : t("noAdminFoundForRecap"),
      );
    } catch (e: any) {
      setError(e?.message ?? t("failedToSendRecap"));
    } finally {
      setSending(false);
    }
  }

  function buildReportData(): ReportData | null {
    if (!recap) return null;
    if (tab === "assignments") {
      return {
        title: t("recapAssignmentsTitle"),
        filename: "teacher-recap-assignments",
        columns: [
          t("columnAssignment"),
          t("columnType"),
          t("columnCourse"),
          t("columnSubmissions"),
          t("columnGraded"),
          t("columnPending"),
          t("columnAverageScore"),
          t("columnStatus"),
        ],
        rows: recap.assignments.map((a: any) => [
          a.title,
          a.kind,
          a.courseTitle,
          a.submissions,
          a.graded,
          a.pending,
          a.averageScore ?? "—",
          a.status,
        ]),
        summaryLines: [
          [t("assignments"), String(recap.summary.assignments)],
          [t("submissions"), String(recap.summary.submissions)],
          [t("graded"), String(recap.summary.graded)],
          [t("pending"), String(recap.summary.pending)],
          [t("averageScore"), recap.summary.averageScore ?? "—"],
        ],
      };
    }
    if (tab === "weeks") {
      return {
        title: t("recapWeeksTitle"),
        filename: "teacher-recap-weeks",
        columns: [
          t("columnWeek"),
          t("columnSubmissions"),
          t("columnGraded"),
          t("columnAverageScore"),
        ],
        rows: recap.weeks.map((w: any) => [
          w.label,
          w.submissions,
          w.graded,
          w.averageScore ?? "—",
        ]),
        summaryLines: [
          [t("weeks"), String(recap.weeks.length)],
          [t("submissions"), String(recap.summary.submissions)],
          [t("graded"), String(recap.summary.graded)],
        ],
      };
    }
    return {
      title: t("recapFinalTitle"),
      filename: "teacher-recap-final",
      columns: [t("columnMetric"), t("columnValue")],
      rows: [
        [t("assignments"), recap.summary.assignments],
        [t("submissions"), recap.summary.submissions],
        [t("graded"), recap.summary.graded],
        [t("pending"), recap.summary.pending],
        [t("averageScore"), recap.summary.averageScore ?? "—"],
      ],
      summaryLines: [
        [t("teacher"), recap.teacher.name],
        [t("generated"), new Date(recap.generatedAt).toLocaleString()],
      ],
    };
  }

  return (
    <RoleDashboardPage
      role={TEACHER_ROLE}
      title={t("studentResultsRecap")}
      subtitle={t("summariseStudentAnswersPerAssignmentPer")}
      actions={
        <div className="flex flex-wrap gap-2">
          <ActionButton
            variant="outline"
            icon="download"
            onClick={() => setReport(buildReportData())}
          >{t("download")}</ActionButton>
          <ActionButton
            icon="check"
            onClick={() => void handleSend()}
          >
            {sending ? t("sending") : t("sendToAdmin")}
          </ActionButton>
        </div>
      }
    >
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      <ReportDownloadModal open={!!report} onClose={() => setReport(null)} report={report} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <FormField label={t("course")}>
          <select
            value={courseId}
            onChange={(e: any) => setCourseId(e.target.value)}
            className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm outline-none focus:ring-2 focus:ring-brand/30"
          >
            <option value="">{t("allCourses")}</option>
            {courses.map((c: any) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label={t("quiz")}>
          <select
            value={quizId}
            onChange={(e: any) => setQuizId(e.target.value)}
            className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm outline-none focus:ring-2 focus:ring-brand/30"
          >
            <option value="">{t("allQuizzes")}</option>
            {quizzes.map((q: any) => (
              <option key={q.id} value={q.id}>
                {q.title}
              </option>
            ))}
          </select>
        </FormField>
        <FormField
          label={t("from")}
          type="date"
          value={from}
          onChange={(e: any) => setFrom(e.target.value)}
        />
        <FormField
          label={t("toLabel")}
          type="date"
          value={to}
          onChange={(e: any) => setTo(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <ActionButton variant="outline" icon="search" onClick={() => void load()}>
          {loading ? t("loading") : "Apply filters"}
        </ActionButton>
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-line bg-alt/40 p-1">
        {(["assignments", "weeks", "final"] as const).map((tabKey) => (
          <button type="button"
            key={tabKey}
            onClick={() => setTab(tabKey)}
            className={
              "rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition-colors " +
              (tab === tabKey
                ? "bg-brand text-onb"
                : "text-mute hover:text-ink")
            }
          >
            {tabKey === "assignments"
              ? t("perAssignment")
              : tabKey === "weeks"
                ? t("perWeek")
                : t("finalLabel")}
          </button>
        ))}
      </div>

      {loading ? <PageLoadingSkeleton cards={1} /> : null}

      {recap && tab === "assignments" ? (
        <SectionCard title={t("perAssignment")} bodyClassName="p-0">
          <TableShell minWidth={720}>
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                <th className="px-5 py-3 font-bold">{t("assignment")}</th>
                <th className="px-3 py-3 font-bold">{t("type")}</th>
                <th className="px-3 py-3 font-bold">{t("course")}</th>
                <th className="px-3 py-3 font-bold">{t("submissions")}</th>
                <th className="px-3 py-3 font-bold">{t("graded")}</th>
                <th className="px-3 py-3 font-bold">{t("pending")}</th>
                <th className="px-3 py-3 font-bold">{t("average")}</th>
                <th className="px-5 py-3 font-bold">{t("status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {recap.assignments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-mute">{t("noAssignmentsFound")}</td>
                </tr>
              ) : null}
              {recap.assignments.map((a: any) => (
                <tr key={`${a.kind}-${a.id}`}>
                  <td className="px-5 py-3 font-semibold">{a.title}</td>
                  <td className="px-3 py-3 text-mute">{a.kind}</td>
                  <td className="px-3 py-3 text-mute">{a.courseTitle}</td>
                  <td className="px-3 py-3">{a.submissions}</td>
                  <td className="px-3 py-3">{a.graded}</td>
                  <td className="px-3 py-3">{a.pending}</td>
                  <td className="px-3 py-3">{a.averageScore ?? "—"}</td>
                  <td className="px-5 py-3">
                    <Badge tone={a.status === "PUBLISHED" ? "green" : "sun"}>
                      {a.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        </SectionCard>
      ) : null}

      {recap && tab === "weeks" ? (
        <SectionCard title={t("perWeek")} bodyClassName="p-0">
          <TableShell minWidth={520}>
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                <th className="px-5 py-3 font-bold">{t("week")}</th>
                <th className="px-3 py-3 font-bold">{t("submissions")}</th>
                <th className="px-3 py-3 font-bold">{t("graded")}</th>
                <th className="px-5 py-3 font-bold">{t("averageScore")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {recap.weeks.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-mute">{t("noSubmissionsInThisPeriod")}</td>
                </tr>
              ) : null}
              {recap.weeks.map((w: any) => (
                <tr key={w.weekStart}>
                  <td className="px-5 py-3 font-semibold">{w.label}</td>
                  <td className="px-3 py-3">{w.submissions}</td>
                  <td className="px-3 py-3">{w.graded}</td>
                  <td className="px-5 py-3">{w.averageScore ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        </SectionCard>
      ) : null}

      {recap && tab === "final" ? (
        <SectionCard title={t("finalSummary")}>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              stat={{
                label: t("assignments"),
                value: String(recap.summary.assignments),
                caption: "in scope",
                icon: "quiz",
                tone: "brand",
              }}
            />
            <StatCard
              stat={{
                label: t("submissions"),
                value: String(recap.summary.submissions),
                caption: "received",
                icon: "inbox",
                tone: "violet",
              }}
            />
            <StatCard
              stat={{
                label: t("graded"),
                value: String(recap.summary.graded),
                caption: `${recap.summary.pending} pending`,
                icon: "check",
                tone: "green",
              }}
            />
            <StatCard
              stat={{
                label: t("averageScore"),
                value:
                  recap.summary.averageScore === null
                    ? "—"
                    : String(recap.summary.averageScore),
                caption: "graded submissions",
                icon: "chart",
                tone: "sun",
              }}
            />
          </div>
          <p className="mt-4 text-xs text-mute">
            Generated {new Date(recap.generatedAt).toLocaleString()} by{" "}
            {recap.teacher.name}. Use “Send to admin” to deliver this recap to the
            school admin.
          </p>
        </SectionCard>
      ) : null}
    </RoleDashboardPage>
  );
}

export function TeacherAnnouncementsPage() {
  const t = useTranslations("teacher.page.announcements");
  const { accessToken: token, user } = useAuth();
  const [items, setItems] = useState<any[] | null>(null);
  const [classes, setClasses] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    body: "",
    audience: "CLASS",
    classId: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function refresh() {
    if (!token) return;
    const res: any = await announcementsApi.list(token, { limit: 100 });
    setItems(Array.isArray(res?.items) ? res.items : []);
  }

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([
      announcementsApi.list(token, { limit: 100 }),
      classesApi.list(token, { limit: 100 }),
    ])
      .then(([announcements, classList]: any[]) => {
        if (cancelled) return;
        setItems(
          Array.isArray(announcements?.items) ? announcements.items : [],
        );
        const nextClasses = Array.isArray(classList?.items)
          ? classList.items
          : [];
        setClasses(nextClasses);
        setForm((current) => ({
          ...current,
          classId: current.classId || (nextClasses[0]?.id ?? ""),
        }));
      })
      .catch(() => {
        if (!cancelled) {
          setItems([]);
          setClasses([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleCreate() {
    if (!token || form.title.trim().length < 2 || form.body.trim().length < 2) {
      setError(t("titleAndBodyAreRequired"));
      return;
    }
    if (form.audience === "CLASS" && !form.classId) {
      setError(t("chooseAClassForThisAnnouncement"));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await announcementsApi.create(token, {
        title: form.title.trim(),
        body: form.body.trim(),
        audience: form.audience,
        ...(form.audience === "CLASS" ? { classId: form.classId } : {}),
      });
      setForm({
        title: "",
        body: "",
        audience: "CLASS",
        classId: classes[0]?.id ?? "",
      });
      await refresh();
      setModalOpen(false);
      setNotice(t("announcementPosted"));
    } catch (e: any) {
      setError(e?.message ?? t("failedToPostAnnouncement"));
    } finally {
      setSubmitting(false);
    }
  }

  const classNameById = new Map(classes.map((c: any) => [c.id, c.name]));

  return (
    <RoleDashboardPage
      role={TEACHER_ROLE}
      title={t("announcements")}
      subtitle={t("createAnnouncementsForTheClassesYou")}
      actions={
        <ActionButton icon="plus" onClick={() => setModalOpen(true)}>{t("postAnnouncement")}</ActionButton>
      }
    >
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      <EmptyHint>{t("classAnnouncementsHint")}</EmptyHint>
      <SectionCard
        title={t("announcements")}
        description={t("schoolWideTeacherAndClassAnnouncements")}
        bodyClassName="p-0"
      >
        <TableShell minWidth={720}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">{t("title")}</th>
              <th className="px-3 py-3 font-bold">{t("audience")}</th>
              <th className="px-3 py-3 font-bold">{t("body")}</th>
              <th className="px-3 py-3 font-bold">{t("posted")}</th>
              <th className="px-5 py-3 text-right font-bold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items === null ? (
              <tr>
                <td colSpan={5} className="px-5 py-8"><div className="space-y-2"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-4/5" /></div></td>
              </tr>
            ) : null}
            {items !== null && items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-mute">{t("noAnnouncementsYet")}</td>
              </tr>
            ) : null}
            {(items ?? []).map((a: any) => (
              <tr key={a.id}>
                <td className="px-5 py-3 font-semibold">{a.title}</td>
                <td className="px-3 py-3">
                  <Badge
                    tone={
                      a.audience === "CLASS"
                        ? "violet"
                        : a.audience === "ALL"
                          ? "brand"
                          : "neutral"
                    }
                  >
                    {a.audience === "CLASS"
                      ? (classNameById.get(a.classId) ?? t("class"))
                      : a.audience === "STUDENTS"
                        ? t("students")
                        : a.audience === "TEACHERS"
                          ? t("teachers")
                          : "Everyone"}
                  </Badge>
                </td>
                <td className="max-w-md px-3 py-3 text-mute">{a.body}</td>
                <td className="px-3 py-3 text-xs text-mute">
                  {new Date(a.createdAt).toLocaleDateString()}
                </td>
                <td className="px-5 py-3">
                  <RowActions
                    onDelete={a.authorId === user?.id}
                    deleteLabel={t("deleteNamed", { name: a.title })}
                    onDeleteClick={async () => {
                      if (!token) return;
                      try {
                        await announcementsApi.remove(token, a.id);
                        await refresh();
                        setNotice(t("announcementDeleted"));
                      } catch (e: any) {
                        setError(
                          e?.message ?? t("failedToDeleteAnnouncement"),
                        );
                      }
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      </SectionCard>

      <FormModal
        open={modalOpen}
        title={t("postAnnouncement")}
        description={t("shareAnUpdateWithYourClass")}
        onClose={() => {
          if (!submitting) setModalOpen(false);
        }}
        onSubmit={handleCreate}
        submitting={submitting}
        submitLabel={t("post")}
        cancelLabel={t("cancel")}
      >
        <div className="grid gap-3">
          <FormField
            label={t("title")}
            value={form.title}
            onChange={(e: any) =>
              setForm({ ...form, title: e.target.value })
            }
          />
          <FormSelect
            label={t("audience")}
            options={[
              { label: t("oneOfMyClasses"), value: "CLASS" },
              { label: t("allStudents"), value: "STUDENTS" },
            ]}
            value={form.audience}
            onChange={(e: any) =>
              setForm({ ...form, audience: e.target.value })
            }
          />
          {form.audience === "CLASS" ? (
            <FormSelect
              label={t("class")}
              options={[
                { label: t("selectClass"), value: "" },
                ...classes.map((c: any) => ({
                  label: `${c.name} · ${c.code}`,
                  value: c.id,
                })),
              ]}
              value={form.classId}
              onChange={(e: any) =>
                setForm({ ...form, classId: e.target.value })
              }
              required
            />
          ) : null}
          <FormTextarea
            label={t("body")}
            value={form.body}
            onChange={(e: any) => setForm({ ...form, body: e.target.value })}
          />
        </div>
      </FormModal>
    </RoleDashboardPage>
  );
}

const WEEKDAYS = [
  { day: 1, label: "Monday", short: "Mon" },
  { day: 2, label: "Tuesday", short: "Tue" },
  { day: 3, label: "Wednesday", short: "Wed" },
  { day: 4, label: "Thursday", short: "Thu" },
  { day: 5, label: "Friday", short: "Fri" },
  { day: 6, label: "Saturday", short: "Sat" },
  { day: 7, label: "Sunday", short: "Sun" },
];

export function TeacherSchedulePage() {
  const t = useTranslations("teacher.page.schedule");
  const { accessToken: token, user } = useAuth();
  const [classes, setClasses] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    classesApi
      .list(token, { limit: 100 })
      .then((res: any) => {
        if (!cancelled) {
          setClasses(Array.isArray(res?.items) ? res.items : []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setClasses([]);
          setError(t("failedToLoadYourSchedule"));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const list = classes ?? [];
  const jsDay = new Date().getDay();
  const today = jsDay === 0 ? 7 : jsDay;
  const scheduledDays = new Set<number>();
  for (const classroom of list) {
    for (const day of classroom.scheduleDays ?? []) {
      scheduledDays.add(day);
    }
  }
  const classesForDay = (day: number) =>
    list.filter((classroom) => (classroom.scheduleDays ?? []).includes(day));
  const todayClasses = classesForDay(today);
  const homeroomCount = list.filter(
    (classroom) => classroom.homeroomTeacherId === user?.id,
  ).length;
  const unscheduled = list.filter(
    (classroom) => (classroom.scheduleDays ?? []).length === 0,
  );

  return (
    <RoleDashboardPage
      role={TEACHER_ROLE}
      title={t("schedule")}
      subtitle={t("weeklyTeachingSchedule")}
    >
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      {classes === null ? (
        <div className="space-y-3" aria-busy="true"><Skeleton className="h-4 w-48" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /></div>
      ) : null}
      {classes !== null && list.length === 0 ? (
        <EmptyHint>{t("youAreNotAssignedToA")}</EmptyHint>
      ) : null}

      {classes !== null && list.length > 0 ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              stat={{
                label: t("myClasses"),
                value: String(list.length),
                caption: "on your schedule",
                icon: "school",
                tone: "brand",
              }}
            />
            <StatCard
              stat={{
                label: t("today"),
                value: String(todayClasses.length),
                caption: WEEKDAYS.find((day) => day.day === today)?.label ?? t("today"),
                icon: "calendar",
                tone: "violet",
              }}
            />
            <StatCard
              stat={{
                label: t("scheduledDays"),
                value: String(scheduledDays.size),
                caption: t("perWeek"),
                icon: "chart",
                tone: "sun",
              }}
            />
            <StatCard
              stat={{
                label: t("homeroom"),
                value: String(homeroomCount),
                caption: "classes you lead",
                icon: "shield",
                tone: "green",
              }}
            />
          </div>

          <SectionCard
            title={t("weeklySchedule")}
            description={t("classDaysAreSetByYour")}
          >
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {WEEKDAYS.map((weekday) => {
                const dayClasses = classesForDay(weekday.day);
                const isToday = weekday.day === today;
                return (
                  <div
                    key={weekday.day}
                    className={`rounded-2xl border p-4 ${
                      isToday
                        ? "border-brand/40 bg-brand/5"
                        : "border-line bg-surface"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold">{weekday.label}</p>
                      {isToday ? <Badge tone="brand">{t("today")}</Badge> : null}
                    </div>
                    {dayClasses.length === 0 ? (
                      <p className="mt-3 text-xs text-mute">{t("noClasses")}</p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {dayClasses.map((classroom) => (
                          <li key={classroom.id}>
                            <Link
                              href={`/teacher/classes/${classroom.id}`}
                              className="block rounded-xl border border-line px-3 py-2 hover:bg-alt/60"
                            >
                              <span className="block text-xs font-bold">
                                {classroom.name}
                              </span>
                              <span className="mt-0.5 block text-[11px] text-mute">
                                {classroom.code} · {classroom.studentCount} students
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
            {unscheduled.length > 0 ? (
              <p className="mt-4 text-xs text-mute">
                Not scheduled yet:{" "}
                {unscheduled.map((classroom) => classroom.name).join(", ")}.
              </p>
            ) : null}
          </SectionCard>
        </>
      ) : null}
    </RoleDashboardPage>
  );
}
