"use client";

import { useTranslations } from "next-intl";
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
  const t = useTranslations("dashboard.adminQuizzesPage");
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
          : t("failedToProcessTheQuizThumbnail"),
      );
    } finally {
      setCompressing(false);
      if (coverInputRef.current) coverInputRef.current.value = "";
    }
  }

  async function saveQuiz() {
    if (!token) return;
    if (form.title.trim().length < 2) {
      setError(t("quizTitleIsRequiredAtLeast"));
      return;
    }
    if (!form.courseId) {
      setError(t("chooseTheCourseThisQuizBelongs"));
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
      setNotice(t("quizCreatedOpenItToAdd"));
    } catch (saveError: any) {
      setError(saveError?.message ?? t("failedToCreateTheQuiz"));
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
      setAssignmentError(t("assignmentTitleRequired"));
      return;
    }
    if (!assignmentForm.courseId) {
      setAssignmentError(t("chooseAssignmentCourse"));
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
        setAssignmentNotice(t("assignmentUpdated"));
      } else {
        await assignmentsApi.create(token, payload);
        setAssignmentNotice(t("assignmentCreated"));
      }
      await refreshAssignments();
      setAssignmentFormOpen(false);
      setEditingAssignmentId(null);
      setAssignmentForm(EMPTY_ASSIGNMENT_FORM);
    } catch (saveError: any) {
      setAssignmentError(
        saveError?.message ?? t("failedToSaveTheAssignment"),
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
              <Icon name="plus" className="h-4 w-4 me-2" />{t("addQuiz")}</button>
            <button
              type="button"
              className="btn btn-o px-4 py-2.5 text-sm"
              onClick={openCreateAssignment}
            >
              <Icon name="plus" className="h-4 w-4 me-2" />{t("addAssignment")}</button>
          </div>
        )
      }
    >
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error && !formOpen ? <p className="text-sm text-red-500">{error}</p> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("quizzes"),
            value: String(list.length),
            caption: "across your courses",
            icon: "quiz",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("published"),
            value: String(publishedCount),
            caption: `${list.length - publishedCount} in draft`,
            icon: "ok",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: t("questions"),
            value: String(questionCount),
            caption: t("multipleChoiceShortAnswerVideoCustom"),
            icon: "file",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: t("submissions"),
            value: String(submissionCount),
            caption: "student responses received",
            icon: "inbox",
            tone: "sun",
          }}
        />
      </div>

      <EmptyHint>
        {isAdmin
          ? t("thisIsAMonitoringViewTeachers")
          : t("creatingAQuizOnlySetsUp")}
      </EmptyHint>

      <SectionCard
        title={t("allQuizzes")}
        description={t("openAQuizToManageIts")}
        bodyClassName="p-0"
      >
        <Toolbar
          placeholder={t("searchQuizDescriptionOrCourse")}
          value={search}
          onChange={(event: any) => setSearch(event.target.value)}
        />
        <TableShell minWidth={1000}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">{t("quiz")}</th>
              <th className="px-3 py-3 font-bold">{t("course")}</th>
              <th className="px-3 py-3 font-bold">{t("questions")}</th>
              <th className="px-3 py-3 font-bold">{t("dueDate")}</th>
              <th className="px-3 py-3 font-bold">{t("submissions")}</th>
              <th className="px-3 py-3 font-bold">{t("status")}</th>
              <th className="px-5 py-3 text-right font-bold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-8 text-center text-mute">
                  {list.length === 0
                    ? isAdmin
                      ? t("noQuizzesYetQuizzesCreatedBy")
                      : t("noQuizzesYetCreateYourFirst")
                    : t("noQuizzesMatchYourSearch")}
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
                          {quiz.description || t("noDescriptionYet")}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-mute">
                    {courseName.get(quiz.courseId) ?? t("unknownCourse")}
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
                          {formatDueDate(quiz.dueDate) ?? t("noDueDate")}
                        </span>
                        {overdue ? <Badge tone="red">{t("overdue")}</Badge> : null}
                      </div>
                    ) : (
                      <span className="text-mute">{t("noDueDate")}</span>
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
                      {quiz.status === "PUBLISHED"
                        ? t("published")
                        : t("draft")}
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
        title={t("assignments")}
        description={
          isAdmin
            ? t("assignmentsCreatedByTeachersReviewCorrect")
            : t("createAssignmentsForYourCoursesAnd")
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
              <th className="px-5 py-3 font-bold">{t("assignment")}</th>
              <th className="px-3 py-3 font-bold">{t("course")}</th>
              <th className="px-3 py-3 font-bold">{t("dueDate")}</th>
              <th className="px-3 py-3 font-bold">{t("submissions")}</th>
              <th className="px-3 py-3 font-bold">{t("status")}</th>
              <th className="px-5 py-3 text-right font-bold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(assignments ?? []).length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-mute">
                  {isAdmin
                    ? t("noAssignmentsYetAssignmentsCreatedBy")
                    : t("noAssignmentsYetCreateOneFor")}
                </td>
              </tr>
            ) : null}
            {(assignments ?? []).map((assignment) => (
              <tr key={assignment.id}>
                <td className="px-5 py-3">
                  <p className="font-semibold">{assignment.title}</p>
                  <p className="line-clamp-1 text-[11px] text-mute">
                    {assignment.description || t("noDescriptionYet")}
                  </p>
                </td>
                <td className="px-3 py-3 text-mute">
                  {courseName.get(assignment.courseId) ?? t("unknownCourse")}
                </td>
                <td className="px-3 py-3 text-mute">
                  {assignment.dueDate
                    ? (formatDueDate(assignment.dueDate) ?? t("noDueDate"))
                    : t("noDueDate")}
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
                    {assignment.status === "PUBLISHED"
                      ? t("published")
                      : t("draft")}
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
          editingAssignmentId ? "Edit assignment" : t("addAssignment")
        }
        description={t("assignmentsAppearInsideTheSelectedCourse")}
        onClose={() => {
          setAssignmentFormOpen(false);
          setEditingAssignmentId(null);
          setAssignmentForm(EMPTY_ASSIGNMENT_FORM);
          setAssignmentError(null);
        }}
        size="xl"
        submitLabel={
          editingAssignmentId ? t("saveAssignment") : t("createAssignment")
        }
        submitting={assignmentSubmitting}
        onSubmit={saveAssignment}
      >
        <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <FormField
            label={t("assignmentTitle")}
            placeholder={t("week4DataCollectionWorksheet")}
            value={assignmentForm.title}
            onChange={(event: any) =>
              setAssignmentForm({ ...assignmentForm, title: event.target.value })
            }
          />
          <FormSelect
            label={t("status")}
            hint={t("draftsStayHiddenFromLearners")}
            options={[
              { label: t("draft"), value: "DRAFT" },
              { label: t("published"), value: "PUBLISHED" },
            ]}
            value={assignmentForm.status}
            onChange={(event: any) =>
              setAssignmentForm({ ...assignmentForm, status: event.target.value })
            }
          />
        </div>
        <FormSelect
          label={t("course")}
          options={[
            { label: t("selectACourse"), value: "" },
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
          label={t("instructions")}
          hint={t("explainWhatLearnersNeedToSubmit")}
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
          label={t("dueDate")}
          type="datetime-local"
          hint={t("optionalLeaveEmptyWhenThereIs")}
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
        title={t("deleteAssignmentTitle", {
          name: deleteAssignmentTarget?.title ?? t("assignment"),
        })}
        description={
          <>{t("thisRemoves")}<strong>{deleteAssignmentTarget?.title}</strong> from{" "}
            <strong>
              {deleteAssignmentTarget
                ? courseName.get(deleteAssignmentTarget.courseId)
                : ""}
            </strong>
            {deleteAssignmentTarget && deleteAssignmentTarget.submissionCount > 0
              ? t("togetherWithSubmissions", {
                  count: deleteAssignmentTarget.submissionCount,
                })
              : ""}
            . {t("thisActionCannotBeUndone")}
          </>
        }
        confirmLabel={t("deleteAssignment")}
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
            setAssignmentNotice(t("assignmentDeleted"));
            setDeleteAssignmentTarget(null);
          } catch (deleteError: any) {
            setAssignmentError(
              deleteError?.message ?? t("failedToDeleteTheAssignment"),
            );
          } finally {
            setDeletingAssignment(false);
          }
        }}
      />

      <FormModal
        open={formOpen}
        title={t("addQuiz")}
        description={t("setUpTheQuizDetailsFirst")}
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
                alt={t("quizThumbnailPreview")}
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
                {compressing ? t("compressing") : t("uploadThumbnail")}
              </button>
              {coverImage ? (
                <button
                  type="button"
                  onClick={() => {
                    setCoverImage(null);
                    setCoverInfo("");
                  }}
                  className="btn btn-o px-3 py-2 text-xs"
                >{t("remove")}</button>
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
                t("thumbnailHint")}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <FormField
              label={t("quizTitle")}
              placeholder={t("week3FractionsCheckIn")}
              value={form.title}
              onChange={(event: any) =>
                setForm({ ...form, title: event.target.value })
              }
            />
            <FormSelect
              label={t("status")}
              hint={t("draftsStayHiddenFromLearners")}
              options={[
                { label: t("draft"), value: "DRAFT" },
                { label: t("published"), value: "PUBLISHED" },
              ]}
              value={form.status}
              onChange={(event: any) =>
                setForm({ ...form, status: event.target.value })
              }
            />
          </div>

          <FormSelect
            label={t("course")}
            hint={
              courses.length === 0
                ? t("noCoursesYetCreateACourse")
                : t("theQuizWillAppearInsideThis")
            }
            options={[
              { label: t("selectACourse"), value: "" },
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
              label={t("assignedTeacher")}
              hint={t("leaveEmptyToFollowTheCourse")}
              options={[
                { label: t("followCourseTeacher"), value: "" },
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
            label={t("description")}
            hint={t("explainWhatTheQuizCoversAnd")}
            placeholder={t("aShortCheckInCoveringFractions")}
            value={form.description}
            rows={3}
            onChange={(event: any) =>
              setForm({ ...form, description: event.target.value })
            }
          />

          <FormField
            label={t("dueDate")}
            type="datetime-local"
            hint={t("optionalLeaveEmptyWhenTheQuiz")}
            value={form.dueDate}
            onChange={(event: any) =>
              setForm({ ...form, dueDate: event.target.value })
            }
          />

          <p className="rounded-xl bg-alt/50 px-3 py-2 text-xs text-mute">{t("questionsAreAddedOnTheQuiz")}</p>
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
      </FormModal>

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={t("deleteQuizTitle", {
          name: deleteTarget?.title ?? t("quiz"),
        })}
        description={
          <>{t("thisRemoves")}<strong>{deleteTarget?.title ?? t("theQuiz")}</strong> from{" "}
            <strong>
              {deleteTarget ? courseName.get(deleteTarget.courseId) : ""}
            </strong>
            {deleteTarget && deleteTarget.questionCount > 0
              ? t("togetherWithQuestions", {
                  count: deleteTarget.questionCount,
                })
              : ""}
            {deleteTarget && deleteTarget.submissionCount > 0
              ? t("andSubmissions", {
                  count: deleteTarget.submissionCount,
                })
              : ""}
            . {t("thisActionCannotBeUndone")}
          </>
        }
        confirmLabel={t("deleteQuiz")}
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
            setNotice(t("quizDeleted"));
            setDeleteTarget(null);
          } catch (deleteError: any) {
            setError(deleteError?.message ?? t("failedToDeleteTheQuiz"));
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}

function formatDueDate(value: string): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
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
