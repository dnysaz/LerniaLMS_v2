"use client";

import Link from "next/link";
import { resolveMaterialLink, type MaterialType } from "@lernialms/shared";
import { useEffect, useRef, useState } from "react";

import { FormModal } from "@/components/ui/FormModal";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/lib/auth";
import {
  announcementsApi,
  assignmentsApi,
  attendanceApi,
  authApi,
  coursesApi,
  quizzesApi,
  submissionsApi,
  uploadsApi,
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
  if (status === "LATE") return "sun" as const;
  return "red" as const;
}

function attendanceLabel(status: string) {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

/* ---------------- My courses ---------------- */
export function StudentCoursesPage() {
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
      title="My courses"
      subtitle="Open your class materials and continue learning."
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: "Courses active",
            value: String(courses?.length ?? 0),
            caption: "published by your school",
            icon: "book",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: "Materials",
            value: String(totalLessons),
            caption: "lessons available",
            icon: "file",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: "Work submitted",
            value: String(submissions.length),
            caption: "quizzes & assignments",
            icon: "check",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: "Average score",
            value: percentLabel(average(graded)),
            caption: `${graded.length} graded item${graded.length === 1 ? "" : "s"}`,
            icon: "chart",
            tone: "sun",
          }}
        />
      </div>

      {courses === null ? (
        <p className="text-sm text-mute">Loading courses…</p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {(courses ?? []).map((course) => (
          <SectionCard
            key={course.id}
            title={course.title}
            description={course.teacherName ?? "Teacher not assigned"}
          >
            <p className="text-sm text-mute">
              {course.description || "No description added yet."}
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
                <Icon name="play" className="h-3.5 w-3.5" />
                Open course
              </Link>
            </div>
          </SectionCard>
        ))}
      </div>

      {courses !== null && courses.length === 0 ? (
        <EmptyHint>
          No published courses for your class yet. Your school will add them
          here once they are published.
        </EmptyHint>
      ) : null}
    </RoleDashboardPage>
  );
}

/* ---------------- Course detail ---------------- */

/** Browsers block `data:` URLs in iframes, so uploaded files use a blob URL. */
function useDataUrlObjectUrl(dataUrl: string | null): string | null {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!dataUrl) {
      setBlobUrl(null);
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;

    void fetch(dataUrl)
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
  }, [dataUrl]);

  return blobUrl;
}

function MaterialPreview({ material }: { material: ApiMaterial }) {
  const raw = material.url ?? material.embedUrl ?? "";
  const resolved = raw
    ? resolveMaterialLink({
        url: raw,
        type: material.type as MaterialType,
      })
    : null;
  const embed = material.embedUrl ?? resolved?.embedUrl ?? null;
  const isDataPdf = Boolean(embed?.startsWith("data:application/pdf"));
  const blobUrl = useDataUrlObjectUrl(isDataPdf ? embed : null);
  const src = isDataPdf ? blobUrl : safeEmbedUrl(embed);
  const canEmbed =
    Boolean(src) &&
    (isDataPdf ||
      resolved?.provider === "pdf" ||
      resolved?.provider === "youtube" ||
      material.type === "VIDEO" ||
      Boolean(material.embedUrl));

  if (!canEmbed || !src) return null;

  return (
    <iframe
      src={src}
      title={`${material.title} preview`}
      className="mt-3 h-[420px] w-full rounded-xl border border-line bg-white"
    />
  );
}

function MaterialActions({ material }: { material: ApiMaterial }) {
  const raw = material.url ?? material.embedUrl ?? "";
  const isUpload = raw.startsWith("data:");
  const blobUrl = useDataUrlObjectUrl(isUpload ? raw : null);
  const href = isUpload ? blobUrl : safeExternalUrl(raw);

  if (!href) return null;

  const isPdf = raw.startsWith("data:application/pdf");
  const fileName = isPdf
    ? `${material.title.replace(/\.pdf$/i, "")}.pdf`
    : material.title;

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="btn btn-o inline-flex items-center gap-2 px-3 py-2 text-xs"
      >
        {isPdf ? "Open PDF" : "Open"}
        <Icon name="arrow" className="h-3.5 w-3.5" />
      </a>
      {isUpload ? (
        <a
          href={href}
          download={fileName}
          className="inline-flex items-center gap-1 text-xs font-bold text-brand hover:underline"
        >
          Download
        </a>
      ) : null}
    </div>
  );
}

export function StudentCourseDetailPage({ courseId }: { courseId: string }) {
  const { accessToken: token } = useAuth();
  const [course, setCourse] = useState<ApiCourse | null>(null);
  const [quizzes, setQuizzes] = useState<ApiQuiz[]>([]);
  const [assignments, setAssignments] = useState<ApiAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
        if (!cancelled) setError(caught?.message ?? "Failed to load course.");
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
      title={course?.title ?? "Course"}
      subtitle={course?.teacherName ?? "Course materials"}
      actions={
        <Link
          href="/student/classes"
          className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
        >
          <Icon name="chev" className="h-4 w-4 rotate-90" />
          Back to my classes
        </Link>
      }
    >
      {loading ? <p className="text-sm text-mute">Loading course…</p> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}

      {course ? (
        <>
          <SectionCard title="About this course">
            <p className="text-sm text-mute">
              {course.description || "No description added yet."}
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

          <SectionCard title="Course materials" bodyClassName="p-0">
            <ul className="divide-y divide-line">
              {(course.materials ?? []).length === 0 ? (
                <li className="px-5 py-8 text-center text-sm text-mute">
                  No materials have been added to this course yet.
                </li>
              ) : null}
              {(course.materials ?? []).map((material, index) => (
                <li key={material.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start gap-3">
                    <IconBubble
                      icon={material.type === "VIDEO" ? "video" : "file"}
                      tone="brand"
                      className="h-9 w-9"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">
                        {index + 1}. {material.title}
                      </p>
                      <p className="mt-0.5 text-xs text-mute">
                        {material.type.replace(/_/g, " ").toLowerCase()}
                      </p>
                      {material.description ? (
                        <p className="mt-2 text-sm text-mute">
                          {material.description}
                        </p>
                      ) : null}
                      <MaterialPreview material={material} />
                    </div>
                    <MaterialActions material={material} />
                  </div>
                </li>
              ))}
            </ul>
          </SectionCard>

          <div className="grid gap-4 md:grid-cols-2">
            <SectionCard title="Quizzes">
              <ul className="space-y-2">
                {quizzes.length === 0 ? (
                  <li className="text-sm text-mute">No quizzes in this course.</li>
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
                    >
                      Open
                    </Link>
                  </li>
                ))}
              </ul>
            </SectionCard>

            <SectionCard title="Assignments">
              <ul className="space-y-2">
                {assignments.length === 0 ? (
                  <li className="text-sm text-mute">
                    No assignments in this course.
                  </li>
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
                    >
                      Submit
                    </Link>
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
    courses.find((course) => course.id === courseId)?.title ?? "Course";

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
        ? "Submitted"
        : "Graded"
      : overdue
        ? "Overdue"
        : "Not submitted";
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
      setError("Choose an assignment first.");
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
      toast.success("Assignment submitted.");
    } catch (caught: any) {
      setError(caught?.message ?? "Failed to submit assignment.");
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
      title="Assignments"
      subtitle="Submit your work and check teacher feedback."
      actions={
        unsubmitted.length ? (
          <ActionButton icon="upload" onClick={() => openSubmit()}>
            Submit assignment
          </ActionButton>
        ) : undefined
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: "To do",
            value: String(
              rows.filter(
                (row) =>
                  row.status === "Not submitted" || row.status === "Overdue",
              ).length,
            ),
            caption: "not submitted",
            icon: "file",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: "Submitted",
            value: String(
              rows.filter(
                (row) =>
                  row.status === "Submitted" || row.status === "Graded",
              ).length,
            ),
            caption: "of " + rows.length,
            icon: "check",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: "Overdue",
            value: String(rows.filter((row) => row.status === "Overdue").length),
            caption: "past the deadline",
            icon: "clock",
            tone: "red",
          }}
        />
        <StatCard
          stat={{
            label: "Average grade",
            value: percentLabel(average(graded)),
            caption: `${graded.length} graded`,
            icon: "chart",
            tone: "violet",
          }}
        />
      </div>

      <FormModal
        open={showForm}
        title="Submit assignment"
        description="Add your answer and an optional link to your work."
        onClose={() => setShowForm(false)}
        size="lg"
        submitLabel="Submit assignment"
        submitting={submitting}
        onSubmit={handleSubmit}
      >
        <div className="grid gap-4">
          <FormSelect
            label="Assignment"
            options={[
              { label: "Choose an assignment", value: "" },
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
            label="Answer / notes"
            rows={5}
            value={form.content}
            onChange={(event: any) =>
              setForm({ ...form, content: event.target.value })
            }
            placeholder="Write your answer or notes for the teacher"
          />
          <FormField
            label="Link to your work (optional)"
            value={form.fileUrl}
            onChange={(event: any) =>
              setForm({ ...form, fileUrl: event.target.value })
            }
            placeholder="https://drive.google.com/..."
            hint="Paste a link if you uploaded a document, video, or image elsewhere."
          />
          {error ? <p className="text-sm text-red-500">{error}</p> : null}
        </div>
      </FormModal>

      <FormModal
        open={Boolean(detail)}
        title={detail?.title ?? "Assignment"}
        description={detail ? courseTitle(detail.courseId) : undefined}
        onClose={() => setDetail(null)}
        size="md"
        cancelLabel="Close"
      >
        {detail ? (
          <div className="grid gap-4 text-sm">
            <p className="whitespace-pre-line text-mute">
              {detail.description || "No instructions provided."}
            </p>
            <p className="text-xs text-mute">
              Deadline: <span className="font-semibold text-ink">{formatDate(detail.dueDate)}</span>
            </p>
            {(() => {
              const submission = submissionFor(detail.id);
              if (!submission) return null;
              return (
                <div className="rounded-xl border border-line bg-alt p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-mute">
                    Your submission
                  </p>
                  <p className="mt-2 whitespace-pre-line">
                    {submission.content || "No written answer."}
                  </p>
                  {(() => {
                    const href = safeExternalUrl(submission.fileUrl);
                    return href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex text-xs font-bold text-brand hover:underline"
                      >
                        Open submitted link
                      </a>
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

      <SectionCard title="Assignment list" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                <th className="px-5 py-3 font-bold">Assignment</th>
                <th className="px-3 py-3 font-bold">Course</th>
                <th className="px-3 py-3 font-bold">Deadline</th>
                <th className="px-3 py-3 font-bold">Status</th>
                <th className="px-3 py-3 font-bold">Score</th>
                <th className="px-5 py-3 text-right font-bold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {assignments === null ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-mute">
                    Loading assignments…
                  </td>
                </tr>
              ) : null}
              {assignments !== null && rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-mute">
                    No assignments for your class yet.
                  </td>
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
                      >
                        View
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openSubmit(row.assignment.id)}
                        className="btn btn-p px-3 py-1.5 text-xs"
                      >
                        Submit
                      </button>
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
    courses.find((course) => course.id === courseId)?.title ?? "Course";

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
        ? "Submitted"
        : "Completed"
      : missed
        ? "Missed"
        : "Not started";
    return {
      quiz,
      submission,
      course: courseTitle(quiz.courseId),
      status,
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
      title="Quizzes"
      subtitle="Take quizzes and review your results."
      actions={
        nextQuiz ? (
          <Link
            href={`/student/quizzes/${nextQuiz.quiz.id}`}
            className="btn btn-p inline-flex items-center gap-2 px-4 py-2.5 text-sm"
          >
            <Icon name="play" className="h-4 w-4" />
            Start next quiz
          </Link>
        ) : undefined
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: "Quizzes",
            value: String(rows.length),
            caption: "available for your class",
            icon: "quiz",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: "Completed",
            value: String(rows.filter((row) => row.submission).length),
            caption: "submitted",
            icon: "check",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: "Average score",
            value: percentLabel(average(graded)),
            caption: `${graded.length} graded`,
            icon: "chart",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: "Not started",
            value: String(rows.filter((row) => !row.submission).length),
            caption: "waiting for you",
            icon: "clock",
            tone: "sun",
          }}
        />
      </div>

      <SectionCard title="Quiz list" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                <th className="px-5 py-3 font-bold">Quiz</th>
                <th className="px-3 py-3 font-bold">Course</th>
                <th className="px-3 py-3 font-bold">Due</th>
                <th className="px-3 py-3 font-bold">Score</th>
                <th className="px-3 py-3 font-bold">Status</th>
                <th className="px-5 py-3 text-right font-bold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {quizzes === null ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-mute">
                    Loading quizzes…
                  </td>
                </tr>
              ) : null}
              {quizzes !== null && rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-mute">
                    No quizzes for your class yet.
                  </td>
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
                        row.status === "Completed"
                          ? "green"
                          : row.status === "Submitted"
                            ? "sun"
                            : row.status === "Missed"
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
                      {row.submission ? "Review" : "Start quiz"}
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
  const late = (attendance ?? []).filter((entry) => entry.status === "LATE").length;
  const absent = (attendance ?? []).filter(
    (entry) => entry.status === "ABSENT",
  ).length;
  const rate = attendance?.length ? (present / attendance.length) * 100 : null;

  return (
    <RoleDashboardPage
      role={STUDENT_ROLE}
      title="Schedule"
      subtitle="Your class, courses, and attendance record."
      actions={
        <ActionButton
          variant="outline"
          icon="download"
          onClick={() =>
            setReport({
              title: "Attendance Record",
              filename: "attendance-record",
              columns: ["Date", "Status"],
              rows: (attendance ?? []).map((entry) => [
                formatDate(entry.date),
                attendanceLabel(entry.status),
              ]),
              summaryLines: [
                ["Student", user?.name ?? "—"],
                ["Class", user?.className ?? "Not assigned"],
                ["Attendance rate", percentLabel(rate)],
              ],
            })
          }
        >
          Download attendance
        </ActionButton>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: "Attendance rate",
            value: percentLabel(rate),
            caption: `${attendance?.length ?? 0} recorded days`,
            icon: "ok",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: "Present",
            value: String(present),
            caption: "days",
            icon: "check",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: "Late",
            value: String(late),
            caption: "days",
            icon: "clock",
            tone: "sun",
          }}
        />
        <StatCard
          stat={{
            label: "Absent",
            value: String(absent),
            caption: "days",
            icon: "flag",
            tone: "red",
          }}
        />
      </div>

      <SectionCard title="My class">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-mute">
              Class
            </p>
            <p className="mt-1 font-semibold">
              {user?.className ?? "Not assigned to a class yet"}
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-mute">
              Student ID
            </p>
            <p className="mt-1 font-semibold">{user?.studentCode ?? user?.id}</p>
          </div>
        </div>
        <div className="mt-4 grid gap-2">
          {courses.length === 0 ? (
            <p className="text-sm text-mute">No published courses yet.</p>
          ) : null}
          {courses.map((course) => (
            <div
              key={course.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{course.title}</p>
                <p className="text-xs text-mute">
                  {course.teacherName ?? "Teacher not assigned"} ·{" "}
                  {course.lessonCount} material
                  {course.lessonCount === 1 ? "" : "s"}
                </p>
              </div>
              <Link
                href={`/student/courses/${course.id}`}
                className="text-xs font-bold text-brand hover:underline"
              >
                Open
              </Link>
            </div>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Attendance history" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                <th className="px-5 py-3 font-bold">Date</th>
                <th className="px-5 py-3 font-bold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {attendance === null ? (
                <tr>
                  <td colSpan={2} className="px-5 py-8 text-center text-mute">
                    Loading attendance…
                  </td>
                </tr>
              ) : null}
              {attendance !== null && attendance.length === 0 ? (
                <tr>
                  <td colSpan={2} className="px-5 py-8 text-center text-mute">
                    Your school has not recorded attendance yet.
                  </td>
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

      <EmptyHint>
        A weekly timetable is not published by your school yet. Your class,
        courses, and attendance are always shown here.
      </EmptyHint>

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
    courses.find((course) => course.id === courseId)?.title ?? "Course";

  const itemFor = (submission: ApiSubmission) => {
    if (submission.quizId) {
      const quiz = quizzes.find((entry) => entry.id === submission.quizId);
      return {
        title: quiz?.title ?? "Quiz",
        course: quiz ? courseTitle(quiz.courseId) : "Course",
        type: "Quiz",
      };
    }
    const assignment = assignments.find(
      (entry) => entry.id === submission.assignmentId,
    );
    return {
      title: assignment?.title ?? "Assignment",
      course: assignment ? courseTitle(assignment.courseId) : "Course",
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
      title="Grades"
      subtitle="Your graded quizzes and assignments."
      actions={
        <ActionButton
          variant="outline"
          icon="download"
          onClick={() =>
            setReport({
              title: "Grade Report",
              filename: "grade-report",
              columns: [
                "Item",
                "Type",
                "Course",
                "Graded",
                "Score",
                "Feedback",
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
                ["Average", percentLabel(averageScore)],
                ["Highest", highest == null ? "—" : String(Math.round(highest))],
                ["Lowest", lowest == null ? "—" : String(Math.round(lowest))],
                ["Graded items", String(gradedRows.length)],
              ],
            })
          }
        >
          Download report card
        </ActionButton>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: "Average",
            value: percentLabel(averageScore),
            caption: "all graded items",
            icon: "chart",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: "Highest",
            value: highest == null ? "—" : String(Math.round(highest)),
            caption: "best score",
            icon: "award",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: "Lowest",
            value: lowest == null ? "—" : String(Math.round(lowest)),
            caption: "needs attention",
            icon: "flag",
            tone: "red",
          }}
        />
        <StatCard
          stat={{
            label: "Graded",
            value: String(gradedRows.length),
            caption: `of ${submissions?.length ?? 0} submitted`,
            icon: "check",
            tone: "violet",
          }}
        />
      </div>

      <SectionCard title="Graded work" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                <th className="px-5 py-3 font-bold">Item</th>
                <th className="px-3 py-3 font-bold">Type</th>
                <th className="px-3 py-3 font-bold">Course</th>
                <th className="px-3 py-3 font-bold">Graded</th>
                <th className="px-3 py-3 font-bold">Score</th>
                <th className="px-5 py-3 font-bold">Feedback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {submissions === null ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-mute">
                    Loading grades…
                  </td>
                </tr>
              ) : null}
              {submissions !== null && gradedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-mute">
                    No graded work yet. Scores appear here after your teacher
                    grades your submissions.
                  </td>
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
  const { accessToken: token } = useAuth();
  const [courses, setCourses] = useState<ApiCourse[] | null>(null);
  const [quizzes, setQuizzes] = useState<ApiQuiz[]>([]);
  const [assignments, setAssignments] = useState<ApiAssignment[]>([]);
  const [submissions, setSubmissions] = useState<ApiSubmission[]>([]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([
      coursesApi.list(token, { limit: 100 }),
      quizzesApi.list(token),
      assignmentsApi.list(token),
      submissionsApi.list(token),
    ])
      .then(([courseRes, quizRes, assignmentRes, submissionRes]: any[]) => {
        if (cancelled) return;
        setCourses(courseRes?.items ?? []);
        setQuizzes(quizRes?.items ?? []);
        setAssignments(assignmentRes?.items ?? []);
        setSubmissions(submissionRes?.items ?? []);
      })
      .catch(() => {
        if (!cancelled) {
          setCourses([]);
          setQuizzes([]);
          setAssignments([]);
          setSubmissions([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const submittedQuizIds = new Set(
    submissions.map((submission) => submission.quizId).filter(Boolean),
  );
  const submittedAssignmentIds = new Set(
    submissions.map((submission) => submission.assignmentId).filter(Boolean),
  );

  const completed = (courses ?? []).flatMap((course) => {
    const courseQuizzes = quizzes.filter((quiz) => quiz.courseId === course.id);
    const courseAssignments = assignments.filter(
      (assignment) => assignment.courseId === course.id,
    );
    const items = courseQuizzes.length + courseAssignments.length;
    if (items === 0) return [];
    const done =
      courseQuizzes.every((quiz) => submittedQuizIds.has(quiz.id)) &&
      courseAssignments.every((assignment) =>
        submittedAssignmentIds.has(assignment.id),
      );
    if (!done) return [];
    const courseSubmissionDates = submissions
      .filter(
        (submission) =>
          (submission.quizId &&
            courseQuizzes.some((quiz) => quiz.id === submission.quizId)) ||
          (submission.assignmentId &&
            courseAssignments.some(
              (assignment) => assignment.id === submission.assignmentId,
            )),
      )
      .map((submission) => new Date(submission.createdAt).getTime());
    const finishedAt = courseSubmissionDates.length
      ? new Date(Math.max(...courseSubmissionDates))
      : null;
    return [{ course, finishedAt }];
  });

  return (
    <RoleDashboardPage
      role={STUDENT_ROLE}
      title="Certificates"
      subtitle="Courses you have completed."
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {courses === null ? (
          <p className="text-sm text-mute">Loading certificates…</p>
        ) : null}
        {courses !== null && completed.length === 0 ? (
          <p className="text-sm text-mute">No completed courses yet.</p>
        ) : null}
        {completed.map(({ course, finishedAt }) => (
          <SectionCard
            key={course.id}
            title={course.title}
            description={course.teacherName ?? "LerniaLMS"}
          >
            <div className="flex items-center gap-3">
              <IconBubble icon="award" tone="sun" />
              <div>
                <p className="text-xs text-mute">Completed</p>
                <p className="text-sm font-bold">{formatDate(finishedAt)}</p>
              </div>
            </div>
            <div className="mt-4">
              <Link
                href={`/student/courses/${course.id}`}
                className="btn btn-o inline-flex px-3 py-2 text-xs"
              >
                View course
              </Link>
            </div>
          </SectionCard>
        ))}
      </div>
      <EmptyHint>
        A course is marked complete when every published quiz and assignment in
        it has been submitted. Your school issues the official certificate.
      </EmptyHint>
    </RoleDashboardPage>
  );
}

/* ---------------- Announcements ---------------- */
export function StudentAnnouncementsPage() {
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
      title="Announcements"
      subtitle="School and class announcements."
    >
      <SectionCard title="Latest announcements">
        <ul className="divide-y divide-line">
          {items === null ? (
            <li className="py-6 text-center text-sm text-mute">
              Loading announcements…
            </li>
          ) : null}
          {items !== null && items.length === 0 ? (
            <li className="py-6 text-center text-sm text-mute">
              No announcements yet.
            </li>
          ) : null}
          {(items ?? []).map((announcement) => (
            <li key={announcement.id} className="py-4 first:pt-0">
              <p className="font-bold">{announcement.title}</p>
              <p className="mt-1 whitespace-pre-line text-sm text-mute">
                {announcement.body}
              </p>
              <p className="mt-2 text-[11px] text-mute">
                {announcement.audience === "CLASS"
                  ? "Your class"
                  : announcement.audience === "STUDENTS"
                    ? "Students"
                    : "Everyone"}{" "}
                · {announcement.authorName ?? "School"} ·{" "}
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
      toast.success("Photo uploaded. Save to apply it.");
    } catch (caught) {
      toast.error(
        caught instanceof ImageCompressionError
          ? caught.message
          : "This image could not be uploaded.",
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function saveProfile() {
    if (!token) return;
    if (form.name.trim().length < 2) {
      toast.error("Full name is required.");
      return;
    }
    const entryYear = form.entryYear.trim() ? Number(form.entryYear.trim()) : null;
    if (
      form.entryYear.trim() &&
      (!Number.isInteger(entryYear) ||
        (entryYear as number) < 1900 ||
        (entryYear as number) > 2100)
    ) {
      toast.error("Entry year must be a valid year.");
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
      toast.success("Profile saved.");
    } catch (caught: any) {
      toast.error(caught?.message ?? "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  }

  async function changePassword() {
    if (!token) return;
    if (passwords.newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error("Password confirmation does not match.");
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
      toast.success("Password changed.");
    } catch (caught: any) {
      toast.error(caught?.message ?? "Failed to change password.");
    } finally {
      setChanging(false);
    }
  }

  return (
    <RoleDashboardPage
      role={STUDENT_ROLE}
      title="Profile"
      subtitle="Manage your personal information and account security."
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
            >
              Cancel
            </ActionButton>
          ) : null}
          <ActionButton
            icon="check"
            disabled={saving || !dirty}
            onClick={() => void saveProfile()}
          >
            {saving ? "Saving…" : "Save changes"}
          </ActionButton>
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Profile photo" className="lg:col-span-1">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-full border border-line bg-alt text-2xl font-bold text-mute">
              {form.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.avatarUrl}
                  alt={form.name || "Profile photo"}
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
                {uploading ? "Uploading…" : "Upload photo"}
              </button>
              {form.avatarUrl ? (
                <button
                  type="button"
                  onClick={() => set("avatarUrl", "")}
                  className="btn btn-o px-3 py-2 text-xs"
                >
                  Remove
                </button>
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
              {imageInfo ?? "PNG, JPG or WebP up to 512 KB — saved as WebP."}
            </p>
          </div>
        </SectionCard>

        <SectionCard title="Personal data" className="lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Full name"
              value={form.name}
              onChange={(event: any) => set("name", event.target.value)}
            />
            <FormField label="Student ID" value={user?.studentCode ?? user?.id ?? "—"} readOnly />
            <FormField label="Email" value={user?.email ?? "—"} readOnly />
            <FormField label="School" value={user?.schoolName ?? "—"} readOnly />
            <FormField label="Class" value={user?.className ?? "Not assigned"} readOnly />
            <FormField
              label="Phone number"
              value={form.phone}
              onChange={(event: any) => set("phone", event.target.value)}
              placeholder="+62 812-3456-7890"
            />
            <FormField
              label="Parent / guardian"
              value={form.parentName}
              onChange={(event: any) => set("parentName", event.target.value)}
            />
            <FormField
              label="Entry year"
              type="number"
              value={form.entryYear}
              onChange={(event: any) => set("entryYear", event.target.value)}
              placeholder="2024"
            />
          </div>
          <div className="mt-4 grid gap-4">
            <FormField
              label="Address"
              value={form.address}
              onChange={(event: any) => set("address", event.target.value)}
            />
            <FormField
              label="Previous school"
              value={form.previousSchool}
              onChange={(event: any) => set("previousSchool", event.target.value)}
            />
            <FormTextarea
              label="Bio"
              rows={3}
              value={form.bio}
              onChange={(event: any) => set("bio", event.target.value)}
              placeholder="A short introduction about yourself"
            />
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Security">
        <div className="grid gap-4 sm:grid-cols-3">
          <PasswordField
            label="Current password"
            value={passwords.currentPassword}
            onChange={(event: any) =>
              setPasswords({ ...passwords, currentPassword: event.target.value })
            }
            autoComplete="current-password"
          />
          <PasswordField
            label="New password"
            value={passwords.newPassword}
            onChange={(event: any) =>
              setPasswords({ ...passwords, newPassword: event.target.value })
            }
            hint="At least 8 characters."
            autoComplete="new-password"
          />
          <PasswordField
            label="Confirm new password"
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
            {changing ? "Saving…" : "Change password"}
          </ActionButton>
        </div>
      </SectionCard>
    </RoleDashboardPage>
  );
}

/* ---------------- Quiz take ---------------- */
export function StudentQuizTakePage({ quizId }: { quizId: string }) {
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
      setError(caught?.message ?? "Failed to load quiz.");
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
      setError(caught?.message ?? "Failed to submit quiz.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <RoleDashboardPage role={STUDENT_ROLE} title="Quiz" subtitle="Loading…">
        <p className="text-sm text-mute">Loading quiz…</p>
      </RoleDashboardPage>
    );
  }

  if (!quiz) {
    return (
      <RoleDashboardPage role={STUDENT_ROLE} title="Quiz" subtitle="Not found">
        <p className="text-sm text-red-500">{error ?? "Quiz not found."}</p>
        <Link
          href="/student/quizzes"
          className="btn btn-o mt-4 inline-flex px-3 py-2 text-xs"
        >
          Back to quizzes
        </Link>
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
      subtitle={quiz.description || "Answer all questions, then submit."}
      actions={
        <Link
          href="/student/quizzes"
          className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
        >
          <Icon name="chev" className="h-4 w-4 rotate-90" />
          Back to quizzes
        </Link>
      }
    >
      {submitted ? (
        <SectionCard title="Your result">
          <p className="text-sm">
            You submitted this quiz on{" "}
            <span className="font-semibold">
              {formatDateTime(submission?.createdAt)}
            </span>
            .
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Badge tone={submission?.score == null ? "sun" : "green"}>
              {submission?.score == null ? "Awaiting grade" : "Graded"}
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
        <EmptyHint>
          This quiz is past its due date, but you can still submit it. Your
          teacher will see the submission time.
        </EmptyHint>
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
                label="Your answer"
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
                  label="Video link"
                  placeholder="https://..."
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
            {submitting ? "Submitting…" : "Submit quiz"}
          </ActionButton>
        </div>
      ) : null}
    </RoleDashboardPage>
  );
}
