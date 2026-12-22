"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { resolveMaterialLink, type MaterialType } from "@lernialms/shared";
import { useEffect, useRef, useState } from "react";

import { FormModal } from "@/components/ui/FormModal";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/lib/auth";
import { PageLoadingSkeleton, Skeleton } from "@/components/ui/Skeleton";
import {
  announcementsApi,
  assignmentsApi,
  attendanceApi,
  authApi,
  certificatesApi,
  coursesApi,
  quizzesApi,
  submissionsApi,
  uploadsApi,
  type ApiCertificate,
} from "@/lib/api";
import { compressImageToWebp, formatBytes, ImageCompressionError } from "@/lib/image";
import type { ReportData } from "@/lib/reportExport";
import { safeEmbedUrl, safeExternalUrl } from "@/lib/safe-url";

import { ReportDownloadModal } from "./ReportDownloadModal";
import {
  ActionButton,
  EmptyHint,
  FormField,
  FormSelect,
  FormTextarea,
  PasswordField,
} from "./PageKit";
import {
  Badge,
  IconBubble,
  SectionCard,
  StatCard,
} from "./Primitives";
import { RoleDashboardPage } from "./RoleDashboardPage";

const STUDENT_ROLE = "STUDENT" as const;

type ApiCourse = {
  id: string;
  title: string;
  description: string | null;
  teacherName: string | null;
  className: string | null;
  lessonCount: number;
  status: string;
  materials?: ApiMaterial[];
};

type ApiMaterial = {
  id: string;
  title: string;
  type: string;
  url: string | null;
  embedUrl: string | null;
  description: string | null;
};

type ApiAssignment = {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: string;
};

type ApiQuiz = {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: string;
  questionCount: number;
};

type ApiSubmission = {
  id: string;
  quizId: string | null;
  assignmentId: string | null;
  content: string | null;
  fileUrl: string | null;
  score: number | null;
  feedback: string | null;
  status: string;
  createdAt: string;
};

type ApiAttendance = {
  id: string;
  date: string;
  status: string;
};

type ApiAnnouncement = {
  id: string;
  title: string;
  body: string;
  audience: string;
  classId: string | null;
  authorName: string | null;
  createdAt: string;
};

function formatDate(value: unknown): string {
  if (!value) return "—";
  const date = new Date(String(value));
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

function formatDateTime(value: unknown): string {
  if (!value) return "—";
  const date = new Date(String(value));
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

function scoreOf(submission: ApiSubmission | undefined): number | null {
  return submission?.score ?? null;
}

function average(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function percentLabel(value: number | null): string {
  return value == null ? "—" : `${Math.round(value)}%`;
}

function attendanceTone(status: string) {
  if (status === "PRESENT") return "green" as const;
  if (status === "SICK") return "sun" as const;
  if (status === "EXCUSED") return "violet" as const;
  return "red" as const;
}

function attendanceLabel(status: string) {
  if (status === "SICK") return "Sick";
  if (status === "EXCUSED") return "Excused";
  if (status === "ABSENT") return "Absent (unexcused)";
  return status.charAt(0) + status.slice(1).toLowerCase();
}

/* ---------------- My courses ---------------- */
export function StudentCoursesPage() {
  const t = useTranslations("student.courses");
  const { accessToken: token } = useAuth();
  const [courses, setCourses] = useState<ApiCourse[] | null>(null);
  const [submissions, setSubmissions] = useState<ApiSubmission[]>([]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([
      coursesApi.list(token, { limit: 100 }),
      submissionsApi.list(token),
    ])
      .then(([courseRes, submissionRes]) => {
        if (cancelled) return;
        setCourses((courseRes as any).items ?? []);
        setSubmissions((submissionRes as any).items ?? []);
      })
      .catch(() => {
        if (!cancelled) {
          setCourses([]);
          setSubmissions([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const totalLessons = (courses ?? []).reduce(
    (sum, course) => sum + (course.lessonCount ?? 0),
    0,
  );
  const graded = submissions
    .map((submission) => submission.score)
    .filter((score): score is number => score != null);

  return (
    <RoleDashboardPage
      role={STUDENT_ROLE}
      title={t("myCourses")}
      subtitle={t("openYourClassMaterialsAndContinue")}
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("coursesActive"),
            value: String(courses?.length ?? 0),
            caption: t("publishedByYourSchool"),
            icon: "book",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("materials"),
            value: String(totalLessons),
            caption: t("lessonsAvailable"),
            icon: "file",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: t("workSubmitted"),
            value: String(submissions.length),
            caption: t("quizzesAndAssignments"),
            icon: "check",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: t("averageScore"),
            value: percentLabel(average(graded)),
            caption: t("gradedItemsCount", { count: graded.length }),
            icon: "chart",
            tone: "sun",
          }}
        />
      </div>

      {courses === null ? (
        <div className="text-sm text-mute" aria-busy="true"><div className="space-y-2"><div className="h-4 w-48 animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /><div className="h-3 w-72 max-w-full animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /></div></div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {(courses ?? []).map((course) => (
          <SectionCard
            key={course.id}
            title={course.title}
            description={course.teacherName ?? t("teacherNotAssigned")}
          >
            <p className="text-sm text-mute">
              {course.description || t("noDescriptionAdded")}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-mute">
              <Badge tone="brand">
                {course.lessonCount} material{course.lessonCount === 1 ? "" : "s"}
              </Badge>
              {course.className ? (
                <span className="rounded-full bg-alt px-2 py-0.5 font-bold">
                  {course.className}
                </span>
              ) : null}
            </div>
            <div className="mt-4">
              <Link
                href={`/student/courses/${course.id}`}
                className="btn btn-o inline-flex items-center gap-2 px-3 py-2 text-xs"
              >
                <Icon name="play" className="h-3.5 w-3.5" />{t("openCourse")}</Link>
            </div>
          </SectionCard>
        ))}
      </div>

      {courses !== null && courses.length === 0 ? (
        <EmptyHint>{t("noPublishedCoursesForYourClass")}</EmptyHint>
      ) : null}
    </RoleDashboardPage>
  );
}

/* ---------------- Course detail ---------------- */

/**
 * Load a PDF (data URL or signed URL) into a same-origin blob URL so it opens
 * in the browser PDF viewer instead of downloading.
 */
function useMaterialBlobUrl(source: string | null): string | null {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!source) {
      setBlobUrl(null);
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;

    void fetch(source)
      .then((response) => response.blob())
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setBlobUrl(objectUrl);
      })
      .catch(() => setBlobUrl(null));

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [source]);

  return blobUrl;
}

function MaterialCard({
  material,
  index,
  onOpen,
}: {
  material: ApiMaterial;
  index: number;
  onOpen: (material: ApiMaterial) => void;
}) {
  const raw = material.url ?? material.embedUrl ?? "";
  const resolved = raw
    ? resolveMaterialLink({
        url: raw,
        type: material.type as MaterialType,
      })
    : null;
  const isPdf = raw.startsWith("data:") || resolved?.provider === "pdf";
  const typeLabel = material.type.replace(/_/g, " ").toLowerCase();

  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(material)}
        disabled={!raw}
        className="group flex w-full items-center gap-3 rounded-xl border border-line bg-surface p-4 text-left transition-colors hover:border-brand/40 hover:bg-brand/5 disabled:cursor-default disabled:opacity-70"
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
          <Icon
            name={isPdf ? "file" : material.type === "YOUTUBE" ? "play" : "eye"}
            className="h-4 w-4"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold transition-colors group-hover:text-brand">
              {index + 1}. {material.title}
            </span>
            <span className="shrink-0 rounded-full bg-alt px-2 py-0.5 text-[10px] font-bold uppercase text-mute">
              {typeLabel}
            </span>
          </span>
          {material.description ? (
            <span className="mt-1 line-clamp-2 block text-xs text-mute">
              {material.description}
            </span>
          ) : null}
        </span>
        {raw ? (
          <Icon
            name="arrow"
            className="h-4 w-4 shrink-0 text-mute transition-colors group-hover:text-brand"
          />
        ) : null}
      </button>
    </li>
  );
}

function MaterialViewerModal({
  material,
  onClose,
}: {
  material: ApiMaterial | null;
  onClose: () => void;
}) {
  const t = useTranslations("student.courseDetail");
  const tCommon = useTranslations("common");

  if (!material) return null;

  const raw = material.url ?? material.embedUrl ?? "";
  const resolved = raw
    ? resolveMaterialLink({
        url: raw,
        type: material.type as MaterialType,
      })
    : null;
  const isPdf = raw.startsWith("data:") || resolved?.provider === "pdf";

  return (
    <FormModal
      open={Boolean(material)}
      title={material.title}
      description={material.description || undefined}
      onClose={onClose}
      size="xl"
      cancelLabel={tCommon("close")}
    >
      <MaterialViewerBody
        raw={raw}
        resolved={resolved}
        isPdf={isPdf}
        title={material.title}
        isYouTube={
          material.type === "YOUTUBE" || resolved?.provider === "youtube"
        }
        fallbackLabel={t("open")}
      />
    </FormModal>
  );
}

function MaterialViewerBody({
  raw,
  resolved,
  isPdf,
  title,
  isYouTube,
  fallbackLabel,
}: {
  raw: string;
  resolved: ReturnType<typeof resolveMaterialLink> | null;
  isPdf: boolean;
  title: string;
  isYouTube: boolean;
  fallbackLabel: string;
}) {
  const blobUrl = useMaterialBlobUrl(isPdf && raw ? raw : null);
  const externalHref = safeExternalUrl(raw);
  const embedSrc = isPdf
    ? (blobUrl ?? safeExternalUrl(raw))
    : safeEmbedUrl(resolved?.embedUrl ?? raw);

  if (!raw) {
    return <p className="text-sm text-mute">—</p>;
  }

  if (isPdf) {
    if (!embedSrc) {
      return (
        <div className="grid h-48 place-items-center rounded-xl bg-alt text-sm text-mute" aria-busy="true">
          …
        </div>
      );
    }
    return (
      <iframe
        src={embedSrc}
        title={title}
        className="h-[60vh] w-full rounded-xl border border-line bg-alt sm:h-[65vh]"
      />
    );
  }

  if (embedSrc) {
    return (
      <iframe
        src={embedSrc}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className={
          isYouTube
            ? "aspect-video w-full rounded-xl border border-line bg-black"
            : "h-[60vh] w-full rounded-xl border border-line bg-alt sm:h-[65vh]"
        }
      />
    );
  }

  if (!externalHref) {
    return <p className="text-sm text-mute">—</p>;
  }

  return (
    <a
      href={externalHref}
      target="_blank"
      rel="noreferrer"
      className="btn btn-o inline-flex px-4 py-2.5 text-sm"
    >
      {fallbackLabel}
    </a>
  );
}

export function StudentCourseDetailPage({ courseId }: { courseId: string }) {
  const t = useTranslations("student.courseDetail");
  const { accessToken: token } = useAuth();
  const [course, setCourse] = useState<ApiCourse | null>(null);
  const [quizzes, setQuizzes] = useState<ApiQuiz[]>([]);
  const [assignments, setAssignments] = useState<ApiAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<ApiMaterial | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([
      coursesApi.get(token, courseId),
      quizzesApi.list(token, courseId),
      assignmentsApi.list(token, courseId),
    ])
      .then(([courseData, quizRes, assignmentRes]) => {
        if (cancelled) return;
        setCourse(courseData as unknown as ApiCourse);
        setQuizzes((quizRes as any).items ?? []);
        setAssignments((assignmentRes as any).items ?? []);
        setError(null);
      })
      .catch((caught: any) => {
        if (!cancelled) setError(caught?.message ?? t("failedToLoadCourse"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, courseId]);

  return (
    <RoleDashboardPage
      role={STUDENT_ROLE}
      title={course?.title ?? t("course")}
      subtitle={course?.teacherName ?? t("courseMaterials")}
      actions={
        <Link
          href="/student/classes"
          className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
        >
          <Icon name="chev" className="h-4 w-4 rotate-90" />{t("backToMyClasses")}</Link>
      }
    >
      {loading ? <div className="text-sm text-mute" aria-busy="true"><div className="space-y-2"><div className="h-4 w-48 animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /><div className="h-3 w-72 max-w-full animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /></div></div> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}

      {course ? (
        <>
          <SectionCard title={t("aboutThisCourse")}>
            <p className="text-sm text-mute">
              {course.description || t("noDescriptionAdded")}
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <Badge tone="brand">
                {course.materials?.length ?? 0} material
                {(course.materials?.length ?? 0) === 1 ? "" : "s"}
              </Badge>
              {course.className ? (
                <Badge tone="violet">{course.className}</Badge>
              ) : null}
            </div>
          </SectionCard>

          <SectionCard title={t("courseMaterials")} bodyClassName="p-4">
            <ul className="grid gap-3 sm:grid-cols-2">
              {(course.materials ?? []).length === 0 ? (
                <li className="col-span-full py-6 text-center text-sm text-mute">
                  {t("noMaterialsHaveBeenAddedTo")}
                </li>
              ) : null}
              {(course.materials ?? []).map((material, index) => (
                <MaterialCard
                  key={material.id}
                  material={material}
                  index={index}
                  onOpen={setViewing}
                />
              ))}
            </ul>
          </SectionCard>

          <MaterialViewerModal
            material={viewing}
            onClose={() => setViewing(null)}
          />

          <div className="grid gap-4 md:grid-cols-2">
            <SectionCard title={t("quizzes")}>
              <ul className="space-y-2">
                {quizzes.length === 0 ? (
                  <li className="text-sm text-mute">{t("noQuizzesInThisCourse")}</li>
                ) : null}
                {quizzes.map((quiz) => (
                  <li
                    key={quiz.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2"
                  >
                    <span className="min-w-0 truncate text-sm font-semibold">
                      {quiz.title}
                    </span>
                    <Link
                      href={`/student/quizzes/${quiz.id}`}
                      className="text-xs font-bold text-brand hover:underline"
                    >{t("open")}</Link>
                  </li>
                ))}
              </ul>
            </SectionCard>

            <SectionCard title={t("assignments")}>
              <ul className="space-y-2">
                {assignments.length === 0 ? (
                  <li className="text-sm text-mute">{t("noAssignmentsInThisCourse")}</li>
                ) : null}
                {assignments.map((assignment) => (
                  <li
                    key={assignment.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2"
                  >
                    <span className="min-w-0 truncate text-sm font-semibold">
                      {assignment.title}
                    </span>
                    <Link
                      href="/student/assignments"
                      className="text-xs font-bold text-brand hover:underline"
                    >{t("submit")}</Link>
                  </li>
                ))}
              </ul>
            </SectionCard>
          </div>
        </>
      ) : null}
    </RoleDashboardPage>
  );
}

/* ---------------- Assignments ---------------- */
export function StudentAssignmentsPage() {
  const t = useTranslations("student.assignments");
  const { accessToken: token } = useAuth();
  const toast = useToast();
  const [assignments, setAssignments] = useState<ApiAssignment[] | null>(null);
  const [submissions, setSubmissions] = useState<ApiSubmission[]>([]);
  const [courses, setCourses] = useState<ApiCourse[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    assignmentId: "",
    content: "",
    fileUrl: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<ApiAssignment | null>(null);

  async function refresh() {
    if (!token) return;
    const [assignmentRes, submissionRes, courseRes]: any[] = await Promise.all([
      assignmentsApi.list(token),
      submissionsApi.list(token),
      coursesApi.list(token, { limit: 100 }),
    ]);
    setAssignments(assignmentRes?.items ?? []);
    setSubmissions(submissionRes?.items ?? []);
    setCourses(courseRes?.items ?? []);
  }

  useEffect(() => {
    if (!token) return;
    void refresh().catch(() => {
      setAssignments([]);
      setSubmissions([]);
      setCourses([]);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const courseTitle = (courseId: string) =>
    courses.find((course) => course.id === courseId)?.title ?? t("course");

  const submissionFor = (assignmentId: string) =>
    submissions.find((submission) => submission.assignmentId === assignmentId);

  const rows = (assignments ?? []).map((assignment) => {
    const submission = submissionFor(assignment.id);
    const overdue =
      !submission &&
      assignment.dueDate &&
      new Date(assignment.dueDate).getTime() < Date.now();
    const status = submission
      ? submission.score == null
        ? t("statusSubmitted")
        : t("graded")
      : overdue
        ? t("overdue")
        : t("statusNotSubmitted");
    const tone =
      submission
        ? submission.score == null
          ? ("sun" as const)
          : ("green" as const)
        : overdue
          ? ("red" as const)
          : ("violet" as const);

    return {
      assignment,
      submission,
      course: courseTitle(assignment.courseId),
      deadline: formatDate(assignment.dueDate),
      status,
      tone,
      overdue: Boolean(overdue),
      hasSubmission: Boolean(submission),
    };
  });

  const unsubmitted = (assignments ?? []).filter(
    (assignment) => !submissionFor(assignment.id),
  );

  function openSubmit(assignmentId = "") {
    setForm({ assignmentId, content: "", fileUrl: "" });
    setError(null);
    setShowForm(true);
  }

  async function handleSubmit() {
    if (!token) return;
    if (!form.assignmentId) {
      setError(t("chooseAnAssignmentFirst"));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submissionsApi.create(token, {
        assignmentId: form.assignmentId,
        content: form.content.trim() || undefined,
        fileUrl: form.fileUrl.trim() || undefined,
      });
      await refresh();
      setShowForm(false);
      setForm({ assignmentId: "", content: "", fileUrl: "" });
      toast.success(t("assignmentSubmitted"));
    } catch (caught: any) {
      setError(caught?.message ?? t("failedToSubmitAssignment"));
    } finally {
      setSubmitting(false);
    }
  }

  const graded = submissions
    .map((submission) => submission.score)
    .filter((score): score is number => score != null);

  return (
    <RoleDashboardPage
      role={STUDENT_ROLE}
      title={t("assignments")}
      subtitle={t("submitYourWorkAndCheckTeacher")}
      actions={
        unsubmitted.length ? (
          <ActionButton icon="upload" onClick={() => openSubmit()}>{t("submitAssignment")}</ActionButton>
        ) : undefined
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("toDo"),
            value: String(
              rows.filter(
                (row) =>
                  !row.hasSubmission,
              ).length,
            ),
            caption: t("notSubmittedCaption"),
            icon: "file",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("statusSubmitted"),
            value: String(
              rows.filter(
                (row) =>
                  row.hasSubmission,
              ).length,
            ),
            caption: t("ofTotal", { total: rows.length }),
            icon: "check",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: t("overdue"),
            value: String(rows.filter((row) => row.overdue).length),
            caption: t("pastDeadline"),
            icon: "clock",
            tone: "red",
          }}
        />
        <StatCard
          stat={{
            label: t("averageGrade"),
            value: percentLabel(average(graded)),
            caption: t("gradedCount", { count: graded.length }),
            icon: "chart",
            tone: "violet",
          }}
        />
      </div>

      <FormModal
        open={showForm}
        title={t("submitAssignment")}
        description={t("addYourAnswerAndAnOptional")}
        onClose={() => setShowForm(false)}
        size="lg"
        submitLabel={t("submitAssignment")}
        submitting={submitting}
        onSubmit={handleSubmit}
      >
        <div className="grid gap-4">
          <FormSelect
            label={t("assignment")}
            options={[
              { label: t("chooseAnAssignment"), value: "" },
              ...unsubmitted.map((assignment) => ({
                label: `${assignment.title} · ${courseTitle(assignment.courseId)}`,
                value: assignment.id,
              })),
            ]}
            value={form.assignmentId}
            onChange={(event: any) =>
              setForm({ ...form, assignmentId: event.target.value })
            }
          />
          <FormTextarea
            label={t("answerNotes")}
            rows={5}
            value={form.content}
            onChange={(event: any) =>
              setForm({ ...form, content: event.target.value })
            }
            placeholder={t("writeYourAnswerOrNotesFor")}
          />
          <FormField
            label={t("linkToYourWorkOptional")}
            value={form.fileUrl}
            onChange={(event: any) =>
              setForm({ ...form, fileUrl: event.target.value })
            }
            placeholder={t("httpsDriveGoogleCom")}
            hint={t("pasteALinkIfYouUploaded")}
          />
          {error ? <p className="text-sm text-red-500">{error}</p> : null}
        </div>
      </FormModal>

      <FormModal
        open={Boolean(detail)}
        title={detail?.title ?? t("assignment")}
        description={detail ? courseTitle(detail.courseId) : undefined}
        onClose={() => setDetail(null)}
        size="md"
        cancelLabel={t("close")}
      >
        {detail ? (
          <div className="grid gap-4 text-sm">
            <p className="whitespace-pre-line text-mute">
              {detail.description || t("noInstructionsProvided")}
            </p>
            <p className="text-xs text-mute">{t("deadline")}<span className="font-semibold text-ink">{formatDate(detail.dueDate)}</span>
            </p>
            {(() => {
              const submission = submissionFor(detail.id);
              if (!submission) return null;
              return (
                <div className="rounded-xl border border-line bg-alt p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-mute">{t("yourSubmission")}</p>
                  <p className="mt-2 whitespace-pre-line">
                    {submission.content || t("noWrittenAnswer")}
                  </p>
                  {(() => {
                    const href = safeExternalUrl(submission.fileUrl);
                    return href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
                      >{t("openSubmittedLink")}</a>
                    ) : null;
                  })()}
                  <p className="mt-3 text-xs text-mute">
                    Submitted {formatDateTime(submission.createdAt)}
                  </p>
                  {submission.score != null ? (
                    <p className="mt-2 font-bold">
                      Score: {Math.round(submission.score)}
                    </p>
                  ) : null}
                  {submission.feedback ? (
                    <p className="mt-2 text-sm text-mute">
                      Feedback: {submission.feedback}
                    </p>
                  ) : null}
                </div>
              );
            })()}
          </div>
        ) : null}
      </FormModal>

      <SectionCard title={t("assignmentList")} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                <th className="px-5 py-3 font-bold">{t("assignment")}</th>
                <th className="px-3 py-3 font-bold">{t("course")}</th>
                <th className="px-3 py-3 font-bold">{t("deadline2")}</th>
                <th className="px-3 py-3 font-bold">{t("status")}</th>
                <th className="px-3 py-3 font-bold">{t("score")}</th>
                <th className="px-5 py-3 text-right font-bold">{t("action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {assignments === null ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8"><div className="space-y-2" aria-busy="true"><div className="h-4 w-full animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /><div className="h-4 w-4/5 animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /></div></td>
                </tr>
              ) : null}
              {assignments !== null && rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-mute">{t("noAssignmentsForYourClassYet")}</td>
                </tr>
              ) : null}
              {rows.map((row) => (
                <tr key={row.assignment.id}>
                  <td className="px-5 py-3">
                    <button
                      type="button"
                      onClick={() => setDetail(row.assignment)}
                      className="text-left font-semibold hover:text-brand hover:underline"
                    >
                      {row.assignment.title}
                    </button>
                  </td>
                  <td className="px-3 py-3 text-mute">{row.course}</td>
                  <td className="px-3 py-3 text-mute">{row.deadline}</td>
                  <td className="px-3 py-3">
                    <Badge tone={row.tone}>{row.status}</Badge>
                  </td>
                  <td className="px-3 py-3 font-bold">
                    {scoreOf(row.submission) == null
                      ? "—"
                      : Math.round(scoreOf(row.submission) as number)}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {row.submission ? (
                      <button
                        type="button"
                        onClick={() => setDetail(row.assignment)}
                        className="btn btn-o px-3 py-1.5 text-xs"
                      >{t("view")}</button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openSubmit(row.assignment.id)}
                        className="btn btn-p px-3 py-1.5 text-xs"
                      >{t("submit")}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </RoleDashboardPage>
  );
}

/* ---------------- Quizzes ---------------- */
export function StudentQuizzesPage() {
  const t = useTranslations("student.quizzes");
  const { accessToken: token } = useAuth();
  const [quizzes, setQuizzes] = useState<ApiQuiz[] | null>(null);
  const [submissions, setSubmissions] = useState<ApiSubmission[]>([]);
  const [courses, setCourses] = useState<ApiCourse[]>([]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([
      quizzesApi.list(token),
      submissionsApi.list(token),
      coursesApi.list(token, { limit: 100 }),
    ])
      .then(([quizRes, submissionRes, courseRes]: any[]) => {
        if (cancelled) return;
        setQuizzes(quizRes?.items ?? []);
        setSubmissions(submissionRes?.items ?? []);
        setCourses(courseRes?.items ?? []);
      })
      .catch(() => {
        if (!cancelled) {
          setQuizzes([]);
          setSubmissions([]);
          setCourses([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const courseTitle = (courseId: string) =>
    courses.find((course) => course.id === courseId)?.title ?? t("course");

  const submissionFor = (quizId: string) =>
    submissions.find((submission) => submission.quizId === quizId);

  const rows = (quizzes ?? []).map((quiz) => {
    const submission = submissionFor(quiz.id);
    const missed =
      !submission &&
      quiz.dueDate &&
      new Date(quiz.dueDate).getTime() < Date.now();
    const status = submission
      ? submission.score == null
        ? t("statusSubmitted")
        : t("statusCompleted")
      : missed
        ? t("statusMissed")
        : t("notStarted");
    return {
      quiz,
      submission,
      course: courseTitle(quiz.courseId),
      status,
      hasSubmission: Boolean(submission),
      hasScore: submission?.score != null,
      missed: Boolean(missed),
      date: formatDate(quiz.dueDate),
      score: submission?.score ?? null,
    };
  });

  const graded = rows
    .map((row) => row.score)
    .filter((score): score is number => score != null);
  const nextQuiz = rows.find((row) => !row.submission);

  return (
    <RoleDashboardPage
      role={STUDENT_ROLE}
      title={t("quizzes")}
      subtitle={t("takeQuizzesAndReviewYourResults")}
      actions={
        nextQuiz ? (
          <Link
            href={`/student/quizzes/${nextQuiz.quiz.id}`}
            className="btn btn-p inline-flex items-center gap-2 px-4 py-2.5 text-sm"
          >
            <Icon name="play" className="h-4 w-4" />{t("startNextQuiz")}</Link>
        ) : undefined
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("quizzes"),
            value: String(rows.length),
            caption: t("availableForYourClass"),
            icon: "quiz",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("completed"),
            value: String(rows.filter((row) => row.submission).length),
            caption: t("submittedCaption"),
            icon: "check",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: "Average score",
            value: percentLabel(average(graded)),
            caption: t("gradedCount", { count: graded.length }),
            icon: "chart",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: t("notStarted"),
            value: String(rows.filter((row) => !row.submission).length),
            caption: t("waitingForYou"),
            icon: "clock",
            tone: "sun",
          }}
        />
      </div>

      <SectionCard title={t("quizList")} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                <th className="px-5 py-3 font-bold">{t("quiz")}</th>
                <th className="px-3 py-3 font-bold">{t("course")}</th>
                <th className="px-3 py-3 font-bold">{t("due")}</th>
                <th className="px-3 py-3 font-bold">{t("score")}</th>
                <th className="px-3 py-3 font-bold">{t("status")}</th>
                <th className="px-5 py-3 text-right font-bold">{t("action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {quizzes === null ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8"><div className="space-y-2" aria-busy="true"><div className="h-4 w-full animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /><div className="h-4 w-4/5 animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /></div></td>
                </tr>
              ) : null}
              {quizzes !== null && rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-mute">{t("noQuizzesForYourClassYet")}</td>
                </tr>
              ) : null}
              {rows.map((row) => (
                <tr key={row.quiz.id}>
                  <td className="px-5 py-3">
                    <Link
                      href={`/student/quizzes/${row.quiz.id}`}
                      className="font-semibold text-brand hover:underline"
                    >
                      {row.quiz.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-mute">
                      {row.quiz.questionCount} question
                      {row.quiz.questionCount === 1 ? "" : "s"}
                    </p>
                  </td>
                  <td className="px-3 py-3 text-mute">{row.course}</td>
                  <td className="px-3 py-3 text-mute">{row.date}</td>
                  <td className="px-3 py-3 font-bold">
                    {row.score == null ? "—" : Math.round(row.score)}
                  </td>
                  <td className="px-3 py-3">
                    <Badge
                      tone={
                        row.hasScore
                          ? "green"
                          : row.hasSubmission
                            ? "sun"
                            : row.missed
                              ? "red"
                              : "violet"
                      }
                    >
                      {row.status}
                    </Badge>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Link
                      href={`/student/quizzes/${row.quiz.id}`}
                      className={
                        row.submission
                          ? "btn btn-o inline-flex px-3 py-1.5 text-xs"
                          : "btn btn-p inline-flex px-3 py-1.5 text-xs"
                      }
                    >
                      {row.submission ? t("review") : "Start quiz"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </RoleDashboardPage>
  );
}

/* ---------------- Schedule & attendance ---------------- */
export function StudentSchedulePage() {
  const t = useTranslations("student.schedule");
  const { accessToken: token, user } = useAuth();
  const [attendance, setAttendance] = useState<ApiAttendance[] | null>(null);
  const [courses, setCourses] = useState<ApiCourse[]>([]);
  const [report, setReport] = useState<ReportData | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([
      attendanceApi.list(token, { limit: 100 }),
      coursesApi.list(token, { limit: 100 }),
    ])
      .then(([attendanceRes, courseRes]: any[]) => {
        if (cancelled) return;
        setAttendance(attendanceRes?.items ?? []);
        setCourses(courseRes?.items ?? []);
      })
      .catch(() => {
        if (!cancelled) {
          setAttendance([]);
          setCourses([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const present = (attendance ?? []).filter(
    (entry) => entry.status === "PRESENT",
  ).length;
  const sick = (attendance ?? []).filter((entry) => entry.status === "SICK").length;
  const excused = (attendance ?? []).filter(
    (entry) => entry.status === "EXCUSED",
  ).length;
  const absent = (attendance ?? []).filter(
    (entry) => entry.status === "ABSENT",
  ).length;
  const rate = attendance?.length ? (present / attendance.length) * 100 : null;

  return (
    <RoleDashboardPage
      role={STUDENT_ROLE}
      title={t("schedule")}
      subtitle={t("yourClassCoursesAndAttendanceRecord")}
      actions={
        <ActionButton
          variant="outline"
          icon="download"
          onClick={() =>
            setReport({
              title: t("attendanceRecord"),
              filename: "attendance-record",
              columns: [t("dateColumn"), t("statusColumn")],
              rows: (attendance ?? []).map((entry) => [
                formatDate(entry.date),
                attendanceLabel(entry.status),
              ]),
              summaryLines: [
                [t("studentColumn"), user?.name ?? "—"],
                ["Class", user?.className ?? t("notAssigned")],
                [t("attendanceRate"), percentLabel(rate)],
              ],
            })
          }
        >{t("downloadAttendance")}</ActionButton>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          stat={{
            label: t("attendanceRate"),
            value: percentLabel(rate),
            caption: t("recordedDays", { count: attendance?.length ?? 0 }),
            icon: "ok",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: t("present"),
            value: String(present),
            caption: t("daysCaption"),
            icon: "check",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("sick"),
            value: String(sick),
            caption: t("daysCaption"),
            icon: "clock",
            tone: "sun",
          }}
        />
        <StatCard
          stat={{
            label: t("excused"),
            value: String(excused),
            caption: t("daysCaption"),
            icon: "file",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: t("absent"),
            value: String(absent),
            caption: t("daysCaption"),
            icon: "flag",
            tone: "red",
          }}
        />
      </div>

      <SectionCard title={t("myClass")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-mute">{t("class")}</p>
            <p className="mt-1 font-semibold">
              {user?.className ?? t("notAssignedToAClassYet")}
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-mute">{t("studentId")}</p>
            <p className="mt-1 font-semibold">{user?.studentCode ?? user?.id}</p>
          </div>
        </div>
        <div className="mt-4 grid gap-2">
          {courses.length === 0 ? (
            <p className="text-sm text-mute">{t("noPublishedCoursesYet")}</p>
          ) : null}
          {courses.map((course) => (
            <div
              key={course.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{course.title}</p>
                <p className="text-xs text-mute">
                  {course.teacherName ?? t("teacherNotAssigned")} ·{" "}
                  {course.lessonCount} material
                  {course.lessonCount === 1 ? "" : "s"}
                </p>
              </div>
              <Link
                href={`/student/courses/${course.id}`}
                className="text-xs font-bold text-brand hover:underline"
              >{t("open")}</Link>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard title={t("attendanceHistory")} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                <th className="px-5 py-3 font-bold">{t("date")}</th>
                <th className="px-5 py-3 font-bold">{t("status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {attendance === null ? (
                <tr>
                  <td colSpan={2} className="px-5 py-8"><div className="space-y-2" aria-busy="true"><div className="h-4 w-full animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /><div className="h-4 w-4/5 animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /></div></td>
                </tr>
              ) : null}
              {attendance !== null && attendance.length === 0 ? (
                <tr>
                  <td colSpan={2} className="px-5 py-8 text-center text-mute">{t("yourSchoolHasNotRecordedAttendance")}</td>
                </tr>
              ) : null}
              {(attendance ?? []).map((entry) => (
                <tr key={entry.id}>
                  <td className="px-5 py-3 font-semibold">
                    {formatDate(entry.date)}
                  </td>
                  <td className="px-5 py-3">
                    <Badge tone={attendanceTone(entry.status)}>
                      {attendanceLabel(entry.status)}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <EmptyHint>{t("aWeeklyTimetableIsNotPublished")}</EmptyHint>

      <ReportDownloadModal
        open={Boolean(report)}
        onClose={() => setReport(null)}
        report={report}
      />
    </RoleDashboardPage>
  );
}

/* ---------------- Grades ---------------- */
export function StudentGradesPage() {
  const t = useTranslations("student.grades");
  const { accessToken: token } = useAuth();
  const [submissions, setSubmissions] = useState<ApiSubmission[] | null>(null);
  const [quizzes, setQuizzes] = useState<ApiQuiz[]>([]);
  const [assignments, setAssignments] = useState<ApiAssignment[]>([]);
  const [courses, setCourses] = useState<ApiCourse[]>([]);
  const [report, setReport] = useState<ReportData | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([
      submissionsApi.list(token),
      quizzesApi.list(token),
      assignmentsApi.list(token),
      coursesApi.list(token, { limit: 100 }),
    ])
      .then(([submissionRes, quizRes, assignmentRes, courseRes]: any[]) => {
        if (cancelled) return;
        setSubmissions(submissionRes?.items ?? []);
        setQuizzes(quizRes?.items ?? []);
        setAssignments(assignmentRes?.items ?? []);
        setCourses(courseRes?.items ?? []);
      })
      .catch(() => {
        if (!cancelled) {
          setSubmissions([]);
          setQuizzes([]);
          setAssignments([]);
          setCourses([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const courseTitle = (courseId: string) =>
    courses.find((course) => course.id === courseId)?.title ?? t("course");

  const itemFor = (submission: ApiSubmission) => {
    if (submission.quizId) {
      const quiz = quizzes.find((entry) => entry.id === submission.quizId);
      return {
        title: quiz?.title ?? t("quiz"),
        course: quiz ? courseTitle(quiz.courseId) : t("course"),
        type: "Quiz",
      };
    }
    const assignment = assignments.find(
      (entry) => entry.id === submission.assignmentId,
    );
    return {
      title: assignment?.title ?? t("assignment"),
      course: assignment ? courseTitle(assignment.courseId) : t("course"),
      type: "Assignment",
    };
  };

  const gradedRows = (submissions ?? [])
    .filter((submission) => submission.score != null)
    .map((submission) => ({
      submission,
      ...itemFor(submission),
    }));
  const scores = gradedRows.map((row) => row.submission.score as number);
  const averageScore = average(scores);
  const highest = scores.length ? Math.max(...scores) : null;
  const lowest = scores.length ? Math.min(...scores) : null;

  return (
    <RoleDashboardPage
      role={STUDENT_ROLE}
      title={t("grades")}
      subtitle={t("yourGradedQuizzesAndAssignments")}
      actions={
        <ActionButton
          variant="outline"
          icon="download"
          onClick={() =>
            setReport({
              title: t("gradeReport"),
              filename: "grade-report",
              columns: [
                t("itemColumn"),
                t("typeColumn"),
                t("courseColumn"),
                t("gradedColumn"),
                t("scoreColumn"),
                t("feedbackColumn"),
              ],
              rows: gradedRows.map((row) => [
                row.title,
                row.type,
                row.course,
                formatDate(row.submission.createdAt),
                Math.round(row.submission.score as number),
                row.submission.feedback ?? "",
              ]),
              summaryLines: [
                [t("averageLabel"), percentLabel(averageScore)],
                [t("highestLabel"), highest == null ? "—" : String(Math.round(highest))],
                [t("lowestLabel"), lowest == null ? "—" : String(Math.round(lowest))],
                [t("gradedItemsLabel"), String(gradedRows.length)],
              ],
            })
          }
        >{t("downloadReportCard")}</ActionButton>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("averageLabel"),
            value: percentLabel(averageScore),
            caption: t("allGradedItems"),
            icon: "chart",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("highestLabel"),
            value: highest == null ? "—" : String(Math.round(highest)),
            caption: t("bestScore"),
            icon: "award",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: t("lowestLabel"),
            value: lowest == null ? "—" : String(Math.round(lowest)),
            caption: t("needsAttention"),
            icon: "flag",
            tone: "red",
          }}
        />
        <StatCard
          stat={{
            label: t("graded"),
            value: String(gradedRows.length),
            caption: `of ${submissions?.length ?? 0} submitted`,
            icon: "check",
            tone: "violet",
          }}
        />
      </div>

      <SectionCard title={t("gradedWork")} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                <th className="px-5 py-3 font-bold">{t("item")}</th>
                <th className="px-3 py-3 font-bold">{t("type")}</th>
                <th className="px-3 py-3 font-bold">{t("course")}</th>
                <th className="px-3 py-3 font-bold">{t("graded")}</th>
                <th className="px-3 py-3 font-bold">{t("score")}</th>
                <th className="px-5 py-3 font-bold">{t("feedback")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {submissions === null ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8"><div className="space-y-2" aria-busy="true"><div className="h-4 w-full animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /><div className="h-4 w-4/5 animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /></div></td>
                </tr>
              ) : null}
              {submissions !== null && gradedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-mute">{t("noGradedWorkYetScoresAppear")}</td>
                </tr>
              ) : null}
              {gradedRows.map((row) => (
                <tr key={row.submission.id}>
                  <td className="px-5 py-3 font-semibold">{row.title}</td>
                  <td className="px-3 py-3 text-mute">{row.type}</td>
                  <td className="px-3 py-3 text-mute">{row.course}</td>
                  <td className="px-3 py-3 text-mute">
                    {formatDate(row.submission.createdAt)}
                  </td>
                  <td className="px-3 py-3 font-bold">
                    {Math.round(row.submission.score as number)}
                  </td>
                  <td className="px-5 py-3 text-mute">
                    {row.submission.feedback || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <ReportDownloadModal
        open={Boolean(report)}
        onClose={() => setReport(null)}
        report={report}
      />
    </RoleDashboardPage>
  );
}

/* ---------------- Certificates ---------------- */
export function StudentCertificatesPage() {
  const t = useTranslations("student.certificates");
  const { accessToken: token } = useAuth();
  const toast = useToast();
  const [certificates, setCertificates] = useState<ApiCertificate[] | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    certificatesApi
      .list(token)
      .then((items) => {
        if (!cancelled) setCertificates(items);
      })
      .catch(() => {
        if (!cancelled) setCertificates([]);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function download(certificate: ApiCertificate) {
    if (!token) return;
    setDownloading(certificate.id);
    try {
      const blob = await certificatesApi.download(token, certificate.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `certificate-${certificate.serial}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error: any) {
      toast.error(error?.message ?? t("couldNotDownloadTheCertificate"));
    } finally {
      setDownloading(null);
    }
  }

  return (
    <RoleDashboardPage
      role={STUDENT_ROLE}
      title={t("certificates")}
      subtitle={t("officialCertificatesIssuedForCompletedCourses")}
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {certificates === null ? (
          <div className="text-sm text-mute" aria-busy="true"><div className="space-y-2"><div className="h-4 w-48 animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /><div className="h-3 w-72 max-w-full animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/10" /></div></div>
        ) : null}
        {certificates !== null && certificates.length === 0 ? (
          <p className="text-sm text-mute">{t("noCertificatesYet")}</p>
        ) : null}
        {(certificates ?? []).map((certificate) => (
          <SectionCard
            key={certificate.id}
            title={certificate.course.title}
            description={certificate.school.name}
          >
            <div className="flex items-center gap-3">
              <IconBubble icon="award" tone="sun" />
              <div>
                <p className="text-xs text-mute">{t("issued")}</p>
                <p className="text-sm font-bold">
                  {formatDate(certificate.issuedAt)}
                </p>
                <p className="mt-1 font-mono text-[11px] text-mute">
                  {certificate.serial}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-p inline-flex px-3 py-2 text-xs"
                disabled={downloading === certificate.id}
                onClick={() => download(certificate)}
              >
                {downloading === certificate.id
                  ? t("preparing")
                  : t("downloadPdf")}
              </button>
              <Link
                href={`/student/courses/${certificate.course.id}`}
                className="btn btn-o inline-flex px-3 py-2 text-xs"
              >{t("viewCourse")}</Link>
            </div>
          </SectionCard>
        ))}
      </div>
      <EmptyHint>{t("aCertificateIsIssuedAutomaticallyWhen")}</EmptyHint>
    </RoleDashboardPage>
  );
}

/* ---------------- Announcements ---------------- */
export function StudentAnnouncementsPage() {
  const t = useTranslations("student.announcements");
  const { accessToken: token } = useAuth();
  const [items, setItems] = useState<ApiAnnouncement[] | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    announcementsApi
      .list(token, { limit: 50 })
      .then((res: any) => {
        if (!cancelled) setItems(res?.items ?? []);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <RoleDashboardPage
      role={STUDENT_ROLE}
      title={t("announcements")}
      subtitle={t("schoolAndClassAnnouncements")}
    >
      <SectionCard title={t("latestAnnouncements")}>
        <ul className="divide-y divide-line">
          {items === null ? (
            <li className="py-6 space-y-2" aria-busy="true"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-4/5" /></li>
          ) : null}
          {items !== null && items.length === 0 ? (
            <li className="py-6 text-center text-sm text-mute">{t("noAnnouncementsYet")}</li>
          ) : null}
          {(items ?? []).map((announcement) => (
            <li key={announcement.id} className="py-4 first:pt-0">
              <p className="font-bold">{announcement.title}</p>
              <p className="mt-1 whitespace-pre-line text-sm text-mute">
                {announcement.body}
              </p>
              <p className="mt-2 text-[11px] text-mute">
                {announcement.audience === "CLASS"
                  ? t("yourClass")
                  : announcement.audience === "STUDENTS"
                    ? t("students")
                    : t("everyone")}{" "}
                · {announcement.authorName ?? t("schoolLabel")} ·{" "}
                {formatDateTime(announcement.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      </SectionCard>
    </RoleDashboardPage>
  );
}

/* ---------------- Profile ---------------- */
function profileFormFromUser(user: ReturnType<typeof useAuth>["user"]) {
  return {
    name: user?.name ?? "",
    phone: user?.phone ?? "",
    parentName: user?.parentName ?? "",
    address: user?.address ?? "",
    bio: user?.bio ?? "",
    previousSchool: user?.previousSchool ?? "",
    entryYear: user?.entryYear != null ? String(user.entryYear) : "",
    avatarUrl: user?.avatarUrl ?? "",
  };
}

export function StudentProfilePage() {
  const t = useTranslations("student.profile");
  const {
    user,
    accessToken: token,
    updateUser,
  } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(() => profileFormFromUser(user));
  const [saved, setSaved] = useState(() => profileFormFromUser(user));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageInfo, setImageInfo] = useState<string | null>(null);
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [changing, setChanging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const next = profileFormFromUser(user);
    setForm(next);
    setSaved(next);
  }, [user?.id, user?.avatarUrl, user?.name]);

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  function set<K extends keyof typeof form>(
    key: K,
    value: (typeof form)[K],
  ) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function handlePhoto(file: File | undefined) {
    if (!file || !token) return;
    setUploading(true);
    try {
      const compressed = await compressImageToWebp(file, { maxDimension: 512 });
      const uploaded = await uploadsApi.uploadImage(
        token,
        compressed.dataUrl,
        "avatar",
      );
      set("avatarUrl", uploaded.url);
      setImageInfo(
        `${compressed.width}×${compressed.height} · ${formatBytes(compressed.size)}`,
      );
      toast.success(t("photoUploadedSaveToApplyIt"));
    } catch (caught) {
      toast.error(
        caught instanceof ImageCompressionError
          ? caught.message
          : t("thisImageCouldNotBeUploaded"),
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function saveProfile() {
    if (!token) return;
    if (form.name.trim().length < 2) {
      toast.error(t("fullNameIsRequired"));
      return;
    }
    const entryYear = form.entryYear.trim() ? Number(form.entryYear.trim()) : null;
    if (
      form.entryYear.trim() &&
      (!Number.isInteger(entryYear) ||
        (entryYear as number) < 1900 ||
        (entryYear as number) > 2100)
    ) {
      toast.error(t("entryYearMustBeAValid"));
      return;
    }
    setSaving(true);
    try {
      const updated = await authApi.updateMe(token, {
        name: form.name.trim(),
        phone: form.phone.trim() || null,
        parentName: form.parentName.trim() || null,
        address: form.address.trim() || null,
        bio: form.bio.trim() || null,
        previousSchool: form.previousSchool.trim() || null,
        entryYear,
        avatarUrl: form.avatarUrl || null,
      });
      updateUser(updated);
      const next = profileFormFromUser(updated);
      setForm(next);
      setSaved(next);
      toast.success(t("profileSaved"));
    } catch (caught: any) {
      toast.error(caught?.message ?? t("failedToSaveProfile"));
    } finally {
      setSaving(false);
    }
  }

  async function changePassword() {
    if (!token) return;
    if (passwords.newPassword.length < 10) {
      toast.error(t("newPasswordMustBeAtLeast"));
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error(t("passwordConfirmationDoesNotMatch"));
      return;
    }
    setChanging(true);
    try {
      await authApi.changePassword(token, {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
        confirmPassword: passwords.confirmPassword,
      });
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      if (user) updateUser({ ...user, mustChangePassword: false });
      toast.success(t("passwordChanged"));
    } catch (caught: any) {
      toast.error(caught?.message ?? t("failedToChangePassword"));
    } finally {
      setChanging(false);
    }
  }

  return (
    <RoleDashboardPage
      role={STUDENT_ROLE}
      title={t("profile")}
      subtitle={t("manageYourPersonalInformationAndAccount")}
      actions={
        <>
          {dirty ? (
            <ActionButton
              variant="outline"
              icon="plus"
              disabled={saving}
              onClick={() => {
                setForm(saved);
                setImageInfo(null);
              }}
            >{t("cancel")}</ActionButton>
          ) : null}
          <ActionButton
            icon="check"
            disabled={saving || !dirty}
            onClick={() => void saveProfile()}
          >
            {saving ? t("saving") : t("saveChanges")}
          </ActionButton>
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title={t("profilePhoto")} className="lg:col-span-1">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-full border border-line bg-alt text-2xl font-bold text-mute">
              {form.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.avatarUrl}
                  alt={form.name || t("profilePhoto")}
                  className="h-full w-full object-cover"
                />
              ) : (
                (form.name || "S").trim().charAt(0).toUpperCase()
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="btn btn-o inline-flex px-3 py-2 text-xs disabled:opacity-60"
              >
                <Icon name="upload" className="h-3.5 w-3.5" />
                {uploading ? "Uploading…" : t("uploadPhoto")}
              </button>
              {form.avatarUrl ? (
                <button
                  type="button"
                  onClick={() => set("avatarUrl", "")}
                  className="btn btn-o px-3 py-2 text-xs"
                >{t("remove")}</button>
              ) : null}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => void handlePhoto(event.target.files?.[0])}
            />
            <p className="text-[11px] text-mute">
              {imageInfo ?? t("pngJpgOrWebpUpTo")}
            </p>
          </div>
        </SectionCard>

        <SectionCard title={t("personalData")} className="lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={t("fullName")}
              value={form.name}
              onChange={(event: any) => set("name", event.target.value)}
            />
            <FormField label={t("studentId")} value={user?.studentCode ?? user?.id ?? "—"} readOnly />
            <FormField label={t("email")} value={user?.email ?? "—"} readOnly />
            <FormField label={t("schoolLabel")} value={user?.schoolName ?? "—"} readOnly />
            <FormField label={t("class")} value={user?.className ?? t("notAssigned")} readOnly />
            <FormField
              label={t("phoneNumber")}
              value={form.phone}
              onChange={(event: any) => set("phone", event.target.value)}
              placeholder="+62 812-3456-7890"
            />
            <FormField
              label={t("parentGuardian")}
              value={form.parentName}
              onChange={(event: any) => set("parentName", event.target.value)}
            />
            <FormField
              label={t("entryYear")}
              type="number"
              value={form.entryYear}
              onChange={(event: any) => set("entryYear", event.target.value)}
              placeholder="2024"
            />
          </div>
          <div className="mt-4 grid gap-4">
            <FormTextarea
              label={t("address")}
              value={form.address}
              onChange={(event: any) => set("address", event.target.value)}
              rows={3}
            />
            <FormField
              label={t("previousSchool")}
              value={form.previousSchool}
              onChange={(event: any) => set("previousSchool", event.target.value)}
            />
            <FormTextarea
              label={t("bio")}
              rows={3}
              value={form.bio}
              onChange={(event: any) => set("bio", event.target.value)}
              placeholder={t("aShortIntroductionAboutYourself")}
            />
          </div>
        </SectionCard>
      </div>

      <SectionCard title={t("security")}>
        <div className="grid gap-4 sm:grid-cols-3">
          <PasswordField
            label={t("currentPassword")}
            value={passwords.currentPassword}
            onChange={(event: any) =>
              setPasswords({ ...passwords, currentPassword: event.target.value })
            }
            autoComplete="current-password"
          />
          <PasswordField
            label={t("newPassword")}
            value={passwords.newPassword}
            onChange={(event: any) =>
              setPasswords({ ...passwords, newPassword: event.target.value })
            }
            hint={t("atLeast8Characters")}
            autoComplete="new-password"
          />
          <PasswordField
            label={t("confirmNewPassword")}
            value={passwords.confirmPassword}
            onChange={(event: any) =>
              setPasswords({ ...passwords, confirmPassword: event.target.value })
            }
            autoComplete="new-password"
          />
        </div>
        <div className="mt-4 flex justify-end">
          <ActionButton
            icon="shield"
            disabled={
              changing ||
              !passwords.currentPassword ||
              !passwords.newPassword ||
              !passwords.confirmPassword
            }
            onClick={() => void changePassword()}
          >
            {changing ? "Saving…" : t("changePassword")}
          </ActionButton>
        </div>
      </SectionCard>
    </RoleDashboardPage>
  );
}

/* ---------------- Quiz take ---------------- */
export function StudentQuizTakePage({ quizId }: { quizId: string }) {
  const t = useTranslations("student.quizTake");
  const { accessToken: token } = useAuth();
  const [quiz, setQuiz] = useState<any>(null);
  const [submission, setSubmission] = useState<ApiSubmission | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [quizData, submissionsRes]: any[] = await Promise.all([
        quizzesApi.get(token, quizId),
        submissionsApi.list(token, { quizId }),
      ]);
      setQuiz(quizData);
      const mine = (submissionsRes?.items ?? []).find(
        (item: ApiSubmission) => item.quizId === quizId,
      );
      setSubmission(mine ?? null);
    } catch (caught: any) {
      setError(caught?.message ?? t("failedToLoadQuiz"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, quizId]);

  function setAnswer(questionId: string, value: string) {
    setAnswers((previous) => ({ ...previous, [questionId]: value }));
  }

  async function handleSubmit() {
    if (!token || !quiz) return;
    setSubmitting(true);
    setError(null);
    try {
      const questions = (quiz.questions ?? []) as any[];
      const answerList = questions.map((question) => ({
        questionId: question.id,
        ...(question.type === "MULTIPLE_CHOICE"
          ? { selectedOptionId: answers[question.id] ?? null }
          : { answer: answers[question.id] ?? "" }),
      }));
      await submissionsApi.create(token, { quizId, answers: answerList });
      await load();
    } catch (caught: any) {
      setError(caught?.message ?? t("failedToSubmitQuiz"));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <RoleDashboardPage role={STUDENT_ROLE} title={t("quiz")} subtitle={t("loading")}>
        <PageLoadingSkeleton cards={1} />
      </RoleDashboardPage>
    );
  }

  if (!quiz) {
    return (
      <RoleDashboardPage role={STUDENT_ROLE} title={t("quiz")} subtitle={t("notFound")}>
        <p className="text-sm text-red-500">{error ?? t("quizNotFound")}</p>
        <Link
          href="/student/quizzes"
          className="btn btn-o mt-4 inline-flex px-3 py-2 text-xs"
        >{t("backToQuizzes")}</Link>
      </RoleDashboardPage>
    );
  }

  const submitted = Boolean(submission);
  const pastDue =
    quiz.dueDate && new Date(quiz.dueDate).getTime() < Date.now();

  return (
    <RoleDashboardPage
      role={STUDENT_ROLE}
      title={quiz.title}
      subtitle={quiz.description || t("answerAllQuestions")}
      actions={
        <Link
          href="/student/quizzes"
          className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
        >
          <Icon name="chev" className="h-4 w-4 rotate-90" />{t("backToQuizzes")}</Link>
      }
    >
      {submitted ? (
        <SectionCard title={t("yourResult")}>
          <p className="text-sm">
            You submitted this quiz on{" "}
            <span className="font-semibold">
              {formatDateTime(submission?.createdAt)}
            </span>
            .
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Badge tone={submission?.score == null ? "sun" : "green"}>
              {submission?.score == null ? "Awaiting grade" : t("graded")}
            </Badge>
            {submission?.score != null ? (
              <p className="f text-2xl font-bold">
                {Math.round(submission.score)}
                <span className="text-sm font-semibold text-mute"> / 100</span>
              </p>
            ) : null}
          </div>
          {submission?.feedback ? (
            <p className="mt-3 text-sm text-mute">{submission.feedback}</p>
          ) : null}
        </SectionCard>
      ) : pastDue ? (
        <EmptyHint tone="warning">{t("thisQuizIsPastItsDue")}</EmptyHint>
      ) : null}

      {error ? <p className="text-sm text-red-500">{error}</p> : null}

      <div className="grid gap-4">
        {((quiz.questions ?? []) as any[]).map((question, index) => (
          <SectionCard
            key={question.id}
            title={`${index + 1}. ${question.prompt}`}
            description={`${String(question.type).replace(/_/g, " ")} · ${question.points} point${question.points === 1 ? "" : "s"}`}
          >
            {question.type === "MULTIPLE_CHOICE" ? (
              <div className="grid gap-2">
                {((question.options ?? []) as any[]).map((option) => (
                  <label
                    key={option.id}
                    className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2"
                  >
                    <input
                      type="radio"
                      name={`q-${question.id}`}
                      checked={answers[question.id] === option.id}
                      onChange={() => setAnswer(question.id, option.id)}
                      disabled={submitted}
                    />
                    <span className="text-sm">{option.label}</span>
                  </label>
                ))}
              </div>
            ) : null}

            {question.type === "SHORT_ANSWER" ||
            question.type === "CUSTOM" ? (
              <FormTextarea
                label={t("yourAnswer")}
                rows={question.type === "CUSTOM" ? 4 : 3}
                value={answers[question.id] ?? ""}
                onChange={(event: any) =>
                  setAnswer(question.id, event.target.value)
                }
                disabled={submitted}
              />
            ) : null}

            {question.type === "VIDEO_ASSIGNMENT" ? (
              <div className="grid gap-2">
                <p className="text-xs text-mute">
                  Accepted platforms:{" "}
                  {(question.allowedPlatforms ?? []).join(", ") || "any"}
                </p>
                <FormField
                  label={t("videoLink")}
                  placeholder={t("https")}
                  value={answers[question.id] ?? ""}
                  onChange={(event: any) =>
                    setAnswer(question.id, event.target.value)
                  }
                  disabled={submitted}
                />
              </div>
            ) : null}
          </SectionCard>
        ))}
      </div>

      {!submitted ? (
        <div className="flex flex-wrap justify-end gap-2">
          <ActionButton
            icon="check"
            onClick={() => void handleSubmit()}
            disabled={submitting}
          >
            {submitting ? t("submitting") : t("submitQuiz")}
          </ActionButton>
        </div>
      ) : null}
    </RoleDashboardPage>
  );
}
