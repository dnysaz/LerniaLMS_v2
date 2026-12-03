"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/lib/auth";
import { assignmentsApi, coursesApi, quizzesApi, usersApi } from "@/lib/api";
import {
  compressImageToWebp,
  formatBytes,
  ImageCompressionError,
} from "@/lib/image";
import { Icon } from "@/components/ui/Icon";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { FormModal } from "@/components/ui/FormModal";
import { RoleDashboardPage } from "./RoleDashboardPage";
import {
  EmptyHint,
  FormField,
  FormSelect,
  FormTextarea,
  Pager,
  RowActions,
  TableShell,
  Toolbar,
} from "./PageKit";
import { Badge, SectionCard, StatCard } from "./Primitives";

type QuizPageRole = "ADMIN" | "TEACHER";

type AdminQuizzesPageProps = {
  role?: QuizPageRole;
  basePath?: string;
  title?: string;
  subtitle?: string;
};

type AdminQuiz = {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  dueDate: string | null;
  status: string;
  submissionCount: number;
  questionCount: number;
  createdAt: string;
};

type AdminCourse = {
  id: string;
  title: string;
  status?: string;
};

type AdminAssignment = {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: string;
  submissionCount: number;
  createdAt: string;
};

const EMPTY_ASSIGNMENT_FORM = {
  title: "",
  courseId: "",
  description: "",
  dueDate: "",
  status: "DRAFT",
};

const EMPTY_FORM = {
  title: "",
  courseId: "",
  description: "",
  dueDate: "",
  status: "DRAFT",
  teacherId: "",
};

export function AdminQuizzesPage({
  role = "ADMIN",
  basePath = "/app/quizzes",
  title = "Quizzes & assignments",
  subtitle = "Create a quiz shell, then open it to build the question set.",
}: AdminQuizzesPageProps = {}) {
  const { accessToken: token, user } = useAuth();
  const isAdmin = role === "ADMIN";
  const [quizzes, setQuizzes] = useState<AdminQuiz[] | null>(null);
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [coverInfo, setCoverInfo] = useState("");
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminQuiz | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [assignments, setAssignments] = useState<AdminAssignment[] | null>(null);
  const [assignmentFormOpen, setAssignmentFormOpen] = useState(false);
  const [editingAssignmentId, setEditingAssignmentId] = useState<string | null>(
    null,
  );
  const [assignmentForm, setAssignmentForm] = useState(EMPTY_ASSIGNMENT_FORM);
  const [assignmentError, setAssignmentError] = useState<string | null>(null);
  const [assignmentSubmitting, setAssignmentSubmitting] = useState(false);
  const [assignmentNotice, setAssignmentNotice] = useState<string | null>(null);
  const [deleteAssignmentTarget, setDeleteAssignmentTarget] =
    useState<AdminAssignment | null>(null);
  const [deletingAssignment, setDeletingAssignment] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);

  async function refreshQuizzes() {
    if (!token) return;
    const res: any = await quizzesApi.list(token);
    setQuizzes(Array.isArray(res?.items) ? (res.items as AdminQuiz[]) : []);
  }

  async function refreshCourses() {
    if (!token) return;
    const res: any = await coursesApi.list(token, { limit: 100 });
    setCourses(Array.isArray(res?.items) ? (res.items as AdminCourse[]) : []);
  }

  async function refreshAssignments() {
    if (!token) return;
    const res: any = await assignmentsApi.list(token);
    setAssignments(Array.isArray(res?.items) ? (res.items as AdminAssignment[]) : []);
  }

  async function refreshTeachers() {
    if (!token || !isAdmin) return;
    const res: any = await usersApi.list(token, { role: "TEACHER", limit: 100 });
    setTeachers(Array.isArray(res?.items) ? res.items : []);
  }

  useEffect(() => {
    if (!token) return;
    refreshQuizzes().catch(() => setQuizzes([]));
    refreshAssignments().catch(() => setAssignments([]));
    refreshCourses().catch(() => setCourses([]));
    refreshTeachers().catch(() => setTeachers([]));
  }, [token, isAdmin]);

  const list = quizzes ?? [];
  const courseName = new Map(courses.map((course) => [course.id, course.title]));

  const filtered = list.filter((quiz) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      quiz.title.toLowerCase().includes(term) ||
      (quiz.description ?? "").toLowerCase().includes(term) ||
      (courseName.get(quiz.courseId) ?? "").toLowerCase().includes(term)
    );
  });

  const publishedCount = list.filter((quiz) => quiz.status === "PUBLISHED").length;
  const questionCount = list.reduce((total, quiz) => total + quiz.questionCount, 0);
  const submissionCount = list.reduce(
    (total, quiz) => total + quiz.submissionCount,
    0,
  );

  function resetForm() {
    setForm(EMPTY_FORM);
    setCoverImage(null);
    setCoverInfo("");
    setError(null);
    if (coverInputRef.current) coverInputRef.current.value = "";
  }

  function openCreate() {
    resetForm();
    setNotice(null);
    setFormOpen(true);
  }

  async function handleCoverFile(file: File | undefined) {
    if (!file) return;
    setCompressing(true);
    setError(null);
    try {
      const result = await compressImageToWebp(file);
      setCoverImage(result.dataUrl);
      setCoverInfo(
        `${result.width}×${result.height} · ${formatBytes(result.size)} WebP`,
      );
    } catch (uploadError) {
      setError(
        uploadError instanceof ImageCompressionError
          ? uploadError.message
          : "Failed to process the quiz thumbnail.",
      );
    } finally {
      setCompressing(false);
      if (coverInputRef.current) coverInputRef.current.value = "";
    }
  }

  async function saveQuiz() {
    if (!token) return;
    if (form.title.trim().length < 2) {
      setError("Quiz title is required (at least 2 characters).");
      return;
    }
    if (!form.courseId) {
      setError("Choose the course this quiz belongs to.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await quizzesApi.create(token, {
        title: form.title.trim(),
        courseId: form.courseId,
        description: form.description.trim() || null,
        imageUrl: coverImage ?? null,
        dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
        status: form.status,
        teacherId: isAdmin ? (form.teacherId || null) : undefined,
      });
      await refreshQuizzes();
      setFormOpen(false);
      resetForm();
      setNotice("Quiz created. Open it to add questions and build the quiz.");
    } catch (saveError: any) {
      setError(saveError?.message ?? "Failed to create the quiz.");
    } finally {
      setSubmitting(false);
    }
  }

  function openCreateAssignment() {
    setEditingAssignmentId(null);
    setAssignmentForm(EMPTY_ASSIGNMENT_FORM);
    setAssignmentError(null);
    setAssignmentNotice(null);
    setAssignmentFormOpen(true);
  }

  function openEditAssignment(assignment: AdminAssignment) {
    setEditingAssignmentId(assignment.id);
    setAssignmentForm({
      title: assignment.title,
      courseId: assignment.courseId,
      description: assignment.description ?? "",
      dueDate: toDateTimeInput(assignment.dueDate),
      status: assignment.status,
    });
    setAssignmentError(null);
    setAssignmentNotice(null);
    setAssignmentFormOpen(true);
  }

  async function saveAssignment() {
    if (!token) return;
    if (assignmentForm.title.trim().length < 2) {
      setAssignmentError("Assignment title is required (at least 2 characters).");
      return;
    }
    if (!assignmentForm.courseId) {
      setAssignmentError("Choose the course this assignment belongs to.");
      return;
    }

    setAssignmentSubmitting(true);
    setAssignmentError(null);
    setAssignmentNotice(null);
    try {
      const payload = {
        title: assignmentForm.title.trim(),
        courseId: assignmentForm.courseId,
        description: assignmentForm.description.trim() || null,
        dueDate: assignmentForm.dueDate
          ? new Date(assignmentForm.dueDate).toISOString()
          : null,
        status: assignmentForm.status,
      };
      if (editingAssignmentId) {
        await assignmentsApi.update(token, editingAssignmentId, payload);
        setAssignmentNotice("Assignment updated.");
      } else {
        await assignmentsApi.create(token, payload);
        setAssignmentNotice("Assignment created.");
      }
      await refreshAssignments();
      setAssignmentFormOpen(false);
      setEditingAssignmentId(null);
      setAssignmentForm(EMPTY_ASSIGNMENT_FORM);
    } catch (saveError: any) {
      setAssignmentError(
        saveError?.message ?? "Failed to save the assignment.",
      );
    } finally {
      setAssignmentSubmitting(false);
    }
  }

  return (
    <RoleDashboardPage
      role={role}
      title={title}
      subtitle={subtitle}
      actions={
        isAdmin ? undefined : (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="inline-flex items-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 hover:bg-accent hover:text-accent-foreground disabled:opacity-50 disabled:pointer-events-none"
              onClick={openCreate}
            >
              <Icon name="plus" className="h-4 w-4 me-2" />
              Add quiz
            </button>
            <button
              type="button"
              className="btn btn-o px-4 py-2.5 text-sm"
              onClick={openCreateAssignment}
            >
              <Icon name="plus" className="h-4 w-4 me-2" />
              Add assignment
            </button>
          </div>
        )
      }
    >
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error && !formOpen ? <p className="text-sm text-red-500">{error}</p> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: "Quizzes",
            value: String(list.length),
            caption: "across your courses",
            icon: "quiz",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: "Published",
            value: String(publishedCount),
            caption: `${list.length - publishedCount} in draft`,
            icon: "ok",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: "Questions",
            value: String(questionCount),
            caption: "multiple choice, short answer, video, custom",
            icon: "file",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: "Submissions",
            value: String(submissionCount),
            caption: "student responses received",
            icon: "inbox",
            tone: "sun",
          }}
        />
      </div>

      <EmptyHint>
        {isAdmin
          ? "This is a monitoring view. Teachers create quizzes, assignments, and questions for their courses. You can open a quiz to review or update its details, and remove work that should not be published."
          : "Creating a quiz only sets up its title, description, thumbnail, due date, and status. Open a quiz to add multiple-choice, short-answer, video assignment, or custom questions, then save and publish it when the question set is ready."}
      </EmptyHint>

      <SectionCard
        title="All quizzes"
        description="Open a quiz to manage its details and questions."
        bodyClassName="p-0"
      >
        <Toolbar
          placeholder="Search quiz, description, or course…"
          value={search}
          onChange={(event: any) => setSearch(event.target.value)}
        />
        <TableShell minWidth={1000}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">Quiz</th>
              <th className="px-3 py-3 font-bold">Course</th>
              <th className="px-3 py-3 font-bold">Questions</th>
              <th className="px-3 py-3 font-bold">Due date</th>
              <th className="px-3 py-3 font-bold">Submissions</th>
              <th className="px-3 py-3 font-bold">Status</th>
              <th className="px-5 py-3 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-mute">
                  {list.length === 0
                    ? isAdmin
                      ? "No quizzes yet. Quizzes created by teachers appear here."
                      : "No quizzes yet. Create your first quiz for a course."
                    : "No quizzes match your search."}
                </td>
              </tr>
            ) : null}
            {filtered.map((quiz) => {
              const overdue =
                quiz.status === "PUBLISHED" &&
                quiz.dueDate !== null &&
                new Date(quiz.dueDate).getTime() < Date.now();
              return (
                <tr key={quiz.id}>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      {quiz.imageUrl ? (
                        <img
                          src={quiz.imageUrl}
                          alt=""
                          className="h-11 w-11 shrink-0 rounded-xl object-cover"
                        />
                      ) : (
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                          <Icon name="quiz" className="h-5 w-5" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <Link
                          href={`${basePath}/${quiz.id}`}
                          className="font-semibold hover:text-brand hover:underline"
                        >
                          {quiz.title}
                        </Link>
                        <p className="line-clamp-1 text-[11px] text-mute">
                          {quiz.description || "No description yet"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-mute">
                    {courseName.get(quiz.courseId) ?? "Unknown course"}
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={quiz.questionCount > 0 ? "brand" : "neutral"}>
                      {quiz.questionCount} question
                      {quiz.questionCount === 1 ? "" : "s"}
                    </Badge>
                  </td>
                  <td className="px-3 py-3">
                    {quiz.dueDate ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-mute">
                          {formatDueDate(quiz.dueDate)}
                        </span>
                        {overdue ? <Badge tone="red">Overdue</Badge> : null}
                      </div>
                    ) : (
                      <span className="text-mute">No due date</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <Badge
                      tone={quiz.submissionCount > 0 ? "brand" : "neutral"}
                    >
                      {quiz.submissionCount} submission
                      {quiz.submissionCount === 1 ? "" : "s"}
                    </Badge>
                  </td>
                  <td className="px-3 py-3">
                    <Badge
                      tone={quiz.status === "PUBLISHED" ? "green" : "sun"}
                    >
                      {quiz.status === "PUBLISHED" ? "Published" : "Draft"}
                    </Badge>
                  </td>
                  <td className="px-5 py-3">
                    <RowActions
                      onEdit={false}
                      deleteLabel={`Delete ${quiz.title}`}
                      onDeleteClick={() => setDeleteTarget(quiz)}
                      extraActions={
                        <Link
                          href={`${basePath}/${quiz.id}`}
                          title={`Open ${quiz.title}`}
                          className="btn btn-o px-2 py-1.5 text-xs"
                        >
                          <Icon name="arrow" className="h-3.5 w-3.5" />
                        </Link>
                      }
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableShell>
        <Pager range={`${filtered.length} of ${list.length} quizzes`} />
      </SectionCard>

      <SectionCard
        title="Assignments"
        description={
          isAdmin
            ? "Assignments created by teachers. Review, correct, or remove them without authoring new work."
            : "Create assignments for your courses and keep their deadlines and status up to date."
        }
        bodyClassName="p-0"
      >
        {assignmentNotice ? (
          <p className="px-5 pt-4 text-sm text-emerald-600">{assignmentNotice}</p>
        ) : null}
        {assignmentError && !assignmentFormOpen ? (
          <p className="px-5 pt-4 text-sm text-red-500">{assignmentError}</p>
        ) : null}
        <TableShell minWidth={900}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">Assignment</th>
              <th className="px-3 py-3 font-bold">Course</th>
              <th className="px-3 py-3 font-bold">Due date</th>
              <th className="px-3 py-3 font-bold">Submissions</th>
              <th className="px-3 py-3 font-bold">Status</th>
              <th className="px-5 py-3 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(assignments ?? []).length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-mute">
                  {isAdmin
                    ? "No assignments yet. Assignments created by teachers appear here."
                    : "No assignments yet. Create one for a course you teach."}
                </td>
              </tr>
            ) : null}
            {(assignments ?? []).map((assignment) => (
              <tr key={assignment.id}>
                <td className="px-5 py-3">
                  <p className="font-semibold">{assignment.title}</p>
                  <p className="line-clamp-1 text-[11px] text-mute">
                    {assignment.description || "No description yet"}
                  </p>
                </td>
                <td className="px-3 py-3 text-mute">
                  {courseName.get(assignment.courseId) ?? "Unknown course"}
                </td>
                <td className="px-3 py-3 text-mute">
                  {assignment.dueDate
                    ? formatDueDate(assignment.dueDate)
                    : "No due date"}
                </td>
                <td className="px-3 py-3">
                  <Badge
                    tone={assignment.submissionCount > 0 ? "brand" : "neutral"}
                  >
                    {assignment.submissionCount} submission
                    {assignment.submissionCount === 1 ? "" : "s"}
                  </Badge>
                </td>
                <td className="px-3 py-3">
                  <Badge
                    tone={assignment.status === "PUBLISHED" ? "green" : "sun"}
                  >
                    {assignment.status === "PUBLISHED" ? "Published" : "Draft"}
                  </Badge>
                </td>
                <td className="px-5 py-3">
                  <RowActions
                    onEditClick={() => openEditAssignment(assignment)}
                    deleteLabel={`Delete ${assignment.title}`}
                    onDeleteClick={() => setDeleteAssignmentTarget(assignment)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      </SectionCard>

      <FormModal
        open={assignmentFormOpen}
        title={
          editingAssignmentId ? "Edit assignment" : "Add assignment"
        }
        description="Assignments appear inside the selected course for its learners."
        onClose={() => {
          setAssignmentFormOpen(false);
          setEditingAssignmentId(null);
          setAssignmentForm(EMPTY_ASSIGNMENT_FORM);
          setAssignmentError(null);
        }}
        size="xl"
        submitLabel={
          editingAssignmentId ? "Save assignment" : "Create assignment"
        }
        submitting={assignmentSubmitting}
        onSubmit={saveAssignment}
      >
        <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <FormField
            label="Assignment title"
            placeholder="Week 4 — Data collection worksheet"
            value={assignmentForm.title}
            onChange={(event: any) =>
              setAssignmentForm({ ...assignmentForm, title: event.target.value })
            }
          />
          <FormSelect
            label="Status"
            hint="Drafts stay hidden from learners."
            options={[
              { label: "Draft", value: "DRAFT" },
              { label: "Published", value: "PUBLISHED" },
            ]}
            value={assignmentForm.status}
            onChange={(event: any) =>
              setAssignmentForm({ ...assignmentForm, status: event.target.value })
            }
          />
        </div>
        <FormSelect
          label="Course"
          options={[
            { label: "Select a course", value: "" },
            ...courses.map((course) => ({
              label: course.title,
              value: course.id,
            })),
          ]}
          value={assignmentForm.courseId}
          onChange={(event: any) =>
            setAssignmentForm({ ...assignmentForm, courseId: event.target.value })
          }
        />
        <FormTextarea
          label="Instructions"
          hint="Explain what learners need to submit."
          value={assignmentForm.description}
          rows={4}
          onChange={(event: any) =>
            setAssignmentForm({
              ...assignmentForm,
              description: event.target.value,
            })
          }
        />
        <FormField
          label="Due date"
          type="datetime-local"
          hint="Optional. Leave empty when there is no deadline."
          value={assignmentForm.dueDate}
          onChange={(event: any) =>
            setAssignmentForm({ ...assignmentForm, dueDate: event.target.value })
          }
        />
        {assignmentError ? (
          <p className="text-sm text-red-500">{assignmentError}</p>
        ) : null}
      </FormModal>

      <ConfirmModal
        open={deleteAssignmentTarget !== null}
        variant="danger"
        title={`Delete ${deleteAssignmentTarget?.title ?? "assignment"}?`}
        description={
          <>
            This removes <strong>{deleteAssignmentTarget?.title}</strong> from{" "}
            <strong>
              {deleteAssignmentTarget
                ? courseName.get(deleteAssignmentTarget.courseId)
                : ""}
            </strong>
            {deleteAssignmentTarget && deleteAssignmentTarget.submissionCount > 0
              ? ` together with ${deleteAssignmentTarget.submissionCount} student submission(s)`
              : ""}
            . This action cannot be undone.
          </>
        }
        confirmLabel="Delete assignment"
        loading={deletingAssignment}
        onClose={() => {
          if (!deletingAssignment) setDeleteAssignmentTarget(null);
        }}
        onConfirm={async () => {
          if (!token || !deleteAssignmentTarget) return;
          setDeletingAssignment(true);
          setAssignmentError(null);
          try {
            await assignmentsApi.remove(token, deleteAssignmentTarget.id);
            await refreshAssignments();
            setAssignmentNotice("Assignment deleted.");
            setDeleteAssignmentTarget(null);
          } catch (deleteError: any) {
            setAssignmentError(
              deleteError?.message ?? "Failed to delete the assignment.",
            );
          } finally {
            setDeletingAssignment(false);
          }
        }}
      />

      <FormModal
        open={formOpen}
        title="Add quiz"
        description="Set up the quiz details first. You can add questions on its own page after saving."
        onClose={() => {
          setFormOpen(false);
          resetForm();
        }}
        size="xl"
        submitLabel="Create quiz"
        submitting={submitting}
        onSubmit={saveQuiz}
      >
        <div className="grid gap-5">
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-alt/40 p-4">
            {coverImage ? (
              <img
                src={coverImage}
                alt="Quiz thumbnail preview"
                className="h-16 w-24 rounded-xl object-cover"
              />
            ) : (
              <span className="grid h-16 w-24 place-items-center rounded-xl bg-brand/10 text-brand">
                <Icon name="quiz" className="h-6 w-6" />
              </span>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                disabled={compressing}
                className="btn btn-o px-3 py-2 text-xs disabled:opacity-60"
              >
                <Icon name="upload" className="h-3.5 w-3.5" />
                {compressing ? "Compressing…" : "Upload thumbnail"}
              </button>
              {coverImage ? (
                <button
                  type="button"
                  onClick={() => {
                    setCoverImage(null);
                    setCoverInfo("");
                  }}
                  className="btn btn-o px-3 py-2 text-xs"
                >
                  Remove
                </button>
              ) : null}
            </div>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => void handleCoverFile(event.target.files?.[0])}
            />
            <p className="text-xs text-mute">
              {coverInfo ||
                "Optional. PNG, JPG or WebP up to 512 KB — compressed to a compact WebP before saving."}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <FormField
              label="Quiz title"
              placeholder="Week 3 — Fractions check-in"
              value={form.title}
              onChange={(event: any) =>
                setForm({ ...form, title: event.target.value })
              }
            />
            <FormSelect
              label="Status"
              hint="Drafts stay hidden from learners."
              options={[
                { label: "Draft", value: "DRAFT" },
                { label: "Published", value: "PUBLISHED" },
              ]}
              value={form.status}
              onChange={(event: any) =>
                setForm({ ...form, status: event.target.value })
              }
            />
          </div>

          <FormSelect
            label="Course"
            hint={
              courses.length === 0
                ? "No courses yet — create a course first so the quiz can be attached."
                : "The quiz will appear inside this course for its learners."
            }
            options={[
              { label: "Select a course", value: "" },
              ...courses.map((course) => ({
                label: course.title,
                value: course.id,
              })),
            ]}
            value={form.courseId}
            onChange={(event: any) =>
              setForm({ ...form, courseId: event.target.value })
            }
          />

          {isAdmin ? (
            <FormSelect
              label="Assigned teacher"
              hint="Leave empty to follow the course's own teacher."
              options={[
                { label: "Follow course teacher", value: "" },
                ...teachers.map((teacher: any) => ({
                  label: teacher.name,
                  value: teacher.id,
                })),
              ]}
              value={form.teacherId}
              onChange={(event: any) =>
                setForm({ ...form, teacherId: event.target.value })
              }
            />
          ) : null}
          <FormTextarea
            label="Description"
            hint="Explain what the quiz covers and any instructions for learners."
            placeholder="A short check-in covering fractions, decimals, and percentages."
            value={form.description}
            rows={3}
            onChange={(event: any) =>
              setForm({ ...form, description: event.target.value })
            }
          />

          <FormField
            label="Due date"
            type="datetime-local"
            hint="Optional. Leave empty when the quiz has no deadline."
            value={form.dueDate}
            onChange={(event: any) =>
              setForm({ ...form, dueDate: event.target.value })
            }
          />

          <p className="rounded-xl bg-alt/50 px-3 py-2 text-xs text-mute">
            Questions are added on the quiz page after it is created. Publish the
            quiz only when its question set is ready.
          </p>
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
      </FormModal>

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={`Delete ${deleteTarget?.title ?? "quiz"}?`}
        description={
          <>
            This removes <strong>{deleteTarget?.title ?? "the quiz"}</strong> from{" "}
            <strong>
              {deleteTarget ? courseName.get(deleteTarget.courseId) : ""}
            </strong>
            {deleteTarget && deleteTarget.questionCount > 0
              ? ` together with ${deleteTarget.questionCount} question(s)`
              : ""}
            {deleteTarget && deleteTarget.submissionCount > 0
              ? ` and ${deleteTarget.submissionCount} student submission(s)`
              : ""}
            . This action cannot be undone.
          </>
        }
        confirmLabel="Delete quiz"
        loading={deleting}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!token || !deleteTarget) return;
          setDeleting(true);
          setError(null);
          try {
            await quizzesApi.remove(token, deleteTarget.id);
            await refreshQuizzes();
            setNotice("Quiz deleted.");
            setDeleteTarget(null);
          } catch (deleteError: any) {
            setError(deleteError?.message ?? "Failed to delete the quiz.");
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}

function formatDueDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No due date";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function toDateTimeInput(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
