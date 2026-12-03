"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { useAuth } from "@/lib/auth";
import { coursesApi, quizzesApi, usersApi } from "@/lib/api";
import {
  compressImageToWebp,
  formatBytes,
  ImageCompressionError,
} from "@/lib/image";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { FormField, FormSelect, FormTextarea } from "./PageKit";
import { Badge, SectionCard, StatCard } from "./Primitives";

type QuizPageRole = "ADMIN" | "TEACHER";

type QuizQuestionType =
  | "MULTIPLE_CHOICE"
  | "SHORT_ANSWER"
  | "VIDEO_ASSIGNMENT"
  | "CUSTOM";

type AdminCourse = {
  id: string;
  title: string;
  status?: string;
};

type AdminOption = {
  id: string;
  label: string;
  isCorrect: boolean;
};

type AdminQuestion = {
  id: string;
  prompt: string;
  type: QuizQuestionType;
  points: number;
  answerKey: string | null;
  allowedPlatforms: string[];
  explanation: string | null;
  options: AdminOption[];
};

type AdminQuizDetail = {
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
  teacherId?: string | null;
  teacherName?: string | null;
  questions: AdminQuestion[];
};

type DraftOption = {
  key: string;
  label: string;
  isCorrect: boolean;
};

type DraftQuestion = {
  key: string;
  prompt: string;
  type: QuizQuestionType;
  points: string;
  answerKey: string;
  allowedPlatforms: string[];
  explanation: string;
  options: DraftOption[];
};

type QuizSummary = {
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

type Props = {
  quizId: string;
  role?: QuizPageRole;
  basePath?: string;
};
type PageTab = "details" | "questions";

const VIDEO_PLATFORMS = [
  { value: "YOUTUBE", label: "YouTube" },
  { value: "TIKTOK", label: "TikTok" },
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "GOOGLE_DRIVE", label: "Google Drive" },
] as const;

const QUESTION_TABS: Array<{ value: QuizQuestionType; label: string }> = [
  { value: "MULTIPLE_CHOICE", label: "Multiple choice" },
  { value: "SHORT_ANSWER", label: "Short answer" },
  { value: "VIDEO_ASSIGNMENT", label: "Video assignment" },
  { value: "CUSTOM", label: "Custom" },
];

const QUESTION_LABEL: Record<QuizQuestionType, string> = {
  MULTIPLE_CHOICE: "Multiple choice",
  SHORT_ANSWER: "Short answer",
  VIDEO_ASSIGNMENT: "Video assignment",
  CUSTOM: "Custom",
};

const QUESTION_TONE: Record<
  QuizQuestionType,
  "brand" | "violet" | "sun" | "neutral"
> = {
  MULTIPLE_CHOICE: "brand",
  SHORT_ANSWER: "violet",
  VIDEO_ASSIGNMENT: "sun",
  CUSTOM: "neutral",
};

let keySeed = 0;
function nextKey(prefix: string): string {
  keySeed += 1;
  return `${prefix}-${Date.now()}-${keySeed}`;
}

function emptyOptions(): DraftOption[] {
  return [0, 1, 2, 3].map((index) => ({
    key: nextKey("option"),
    label: "",
    isCorrect: index === 0,
  }));
}

function allVideoPlatforms(): string[] {
  return VIDEO_PLATFORMS.map((platform) => platform.value);
}

function emptyQuestion(): DraftQuestion {
  return {
    key: nextKey("question"),
    prompt: "",
    type: "MULTIPLE_CHOICE",
    points: "1",
    answerKey: "",
    allowedPlatforms: allVideoPlatforms(),
    explanation: "",
    options: emptyOptions(),
  };
}

function toDraftQuestion(question: AdminQuestion): DraftQuestion {
  return {
    key: nextKey("question"),
    prompt: question.prompt,
    type: question.type,
    points: String(question.points),
    answerKey: question.answerKey ?? "",
    allowedPlatforms:
      question.type === "VIDEO_ASSIGNMENT" &&
      question.allowedPlatforms.length === 0
        ? allVideoPlatforms()
        : question.allowedPlatforms,
    explanation: question.explanation ?? "",
    options: question.options.map((option) => ({
      key: nextKey("option"),
      label: option.label,
      isCorrect: option.isCorrect,
    })),
  };
}

function platformLabel(value: string): string {
  return VIDEO_PLATFORMS.find((platform) => platform.value === value)?.label ?? value;
}

function questionMeta(question: DraftQuestion): string {
  switch (question.type) {
    case "MULTIPLE_CHOICE":
      return `${question.options.length} options · select one correct`;
    case "SHORT_ANSWER":
      return "Short answer · learners type a response";
    case "VIDEO_ASSIGNMENT":
      return `Video link · ${
        question.allowedPlatforms.length > 0
          ? question.allowedPlatforms.map(platformLabel).join(", ")
          : "no platforms selected"
      }`;
    case "CUSTOM":
      return "Custom task · manually graded";
  }
}

export function AdminQuizDetailPage({
  quizId,
  role = "ADMIN",
  basePath = "/app/quizzes",
}: Props) {
  const { accessToken: token } = useAuth();
  const toast = useToast();
  const isAdmin = role === "ADMIN";

  const [quiz, setQuiz] = useState<AdminQuizDetail | null>(null);
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PageTab>("questions");

  const [form, setForm] = useState({
    title: "",
    courseId: "",
    description: "",
    dueDate: "",
    status: "DRAFT",
    teacherId: "",
  });
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [coverInfo, setCoverInfo] = useState("");
  const [compressing, setCompressing] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [questions, setQuestions] = useState<DraftQuestion[]>([]);
  const [questionDraft, setQuestionDraft] = useState<DraftQuestion>(emptyQuestion);
  const [editingQuestionKey, setEditingQuestionKey] = useState<string | null>(null);
  const [questionError, setQuestionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);

    try {
      const [quizResponse, courseResponse, teachersResponse] = await Promise.all([
        quizzesApi.get(token, quizId),
        coursesApi.list(token, { limit: 100 }),
        isAdmin ? usersApi.list(token, { role: "TEACHER", limit: 100 }) : Promise.resolve({ items: [] }),
      ]);
      const detail = quizResponse as unknown as AdminQuizDetail;
      setQuiz(detail);
      setCourses(
        Array.isArray((courseResponse as any)?.items)
          ? ((courseResponse as any).items as AdminCourse[])
          : [],
      );
      setTeachers(Array.isArray((teachersResponse as any)?.items) ? (teachersResponse as any).items : []);
      setForm({
        title: detail.title,
        courseId: detail.courseId,
        description: detail.description ?? "",
        dueDate: toDateTimeLocal(detail.dueDate),
        status: detail.status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
        teacherId: detail.teacherId ?? "",
      });
      setCoverImage(detail.imageUrl);
      setCoverInfo("");
      setQuestions((detail.questions ?? []).map(toDraftQuestion));
      setQuestionDraft(emptyQuestion());
      setEditingQuestionKey(null);
      setQuestionError(null);
    } catch (loadError: any) {
      setError(loadError?.message ?? "Failed to load the quiz.");
    } finally {
      setLoading(false);
    }
  }, [token, quizId]);

  useEffect(() => {
    void load();
  }, [load]);

  function resetQuestionEditor() {
    setQuestionDraft(emptyQuestion());
    setEditingQuestionKey(null);
    setQuestionError(null);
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

  function updateQuestionDraft(patch: Partial<DraftQuestion>) {
    setQuestionDraft((current) => ({ ...current, ...patch }));
  }

  function setDraftType(type: QuizQuestionType) {
    setQuestionDraft((current) => ({
      ...current,
      type,
      options:
        type === "MULTIPLE_CHOICE"
          ? current.options.length >= 2
            ? current.options
            : emptyOptions()
          : [],
      allowedPlatforms:
        type === "VIDEO_ASSIGNMENT" && current.allowedPlatforms.length === 0
          ? allVideoPlatforms()
          : current.allowedPlatforms,
    }));
    setQuestionError(null);
  }

  function togglePlatform(value: string) {
    setQuestionDraft((current) => ({
      ...current,
      allowedPlatforms: current.allowedPlatforms.includes(value)
        ? current.allowedPlatforms.filter((platform) => platform !== value)
        : [...current.allowedPlatforms, value],
    }));
  }

  function updateDraftOption(key: string, label: string) {
    setQuestionDraft((current) => ({
      ...current,
      options: current.options.map((option) =>
        option.key === key ? { ...option, label } : option,
      ),
    }));
  }

  function markCorrectOption(key: string) {
    setQuestionDraft((current) => ({
      ...current,
      options: current.options.map((option) => ({
        ...option,
        isCorrect: option.key === key,
      })),
    }));
  }

  function addDraftOption() {
    setQuestionDraft((current) => ({
      ...current,
      options: [
        ...current.options,
        { key: nextKey("option"), label: "", isCorrect: false },
      ],
    }));
  }

  function removeDraftOption(key: string) {
    setQuestionDraft((current) => {
      if (current.options.length <= 2) return current;
      const next = current.options.filter((option) => option.key !== key);
      if (next.some((option) => option.isCorrect) || next.length === 0) {
        return { ...current, options: next };
      }
      return {
        ...current,
        options: next.map((option, index) =>
          index === 0 ? { ...option, isCorrect: true } : option,
        ),
      };
    });
  }

  function saveQuestionDraft() {
    setQuestionError(null);
    const prompt = questionDraft.prompt.trim();
    if (!prompt) {
      setQuestionError("Question prompt is required.");
      return;
    }

    const points = Number(questionDraft.points);
    if (!Number.isFinite(points) || points < 0) {
      setQuestionError("Points must be 0 or more.");
      return;
    }

    let options = questionDraft.options;
    if (questionDraft.type === "MULTIPLE_CHOICE") {
      options = options.map((option) => ({
        ...option,
        label: option.label.trim(),
      }));
      if (options.length < 2) {
        setQuestionError("A multiple-choice question needs at least two options.");
        return;
      }
      if (options.some((option) => !option.label)) {
        setQuestionError("Every option needs a label.");
        return;
      }
      if (!options.some((option) => option.isCorrect)) {
        setQuestionError("Mark one option as the correct answer.");
        return;
      }
    } else {
      options = [];
    }

    if (
      questionDraft.type === "VIDEO_ASSIGNMENT" &&
      questionDraft.allowedPlatforms.length === 0
    ) {
      setQuestionError("Select at least one accepted video platform.");
      return;
    }

    const nextQuestion: DraftQuestion = {
      ...questionDraft,
      prompt,
      points: String(points),
      options,
    };

    if (editingQuestionKey) {
      setQuestions((current) =>
        current.map((question) =>
          question.key === editingQuestionKey
            ? { ...nextQuestion, key: editingQuestionKey }
            : question,
        ),
      );
    } else {
      setQuestions((current) => [...current, nextQuestion]);
    }

    resetQuestionEditor();
  }

  function editQuestion(question: DraftQuestion) {
    setQuestionDraft({
      ...question,
      options: question.options.map((option) => ({ ...option })),
      allowedPlatforms: [...question.allowedPlatforms],
    });
    setEditingQuestionKey(question.key);
    setQuestionError(null);
  }

  function deleteQuestion(key: string) {
    setQuestions((current) => current.filter((question) => question.key !== key));
    if (editingQuestionKey === key) {
      resetQuestionEditor();
    }
  }

  async function saveAll() {
    if (!token) return;
    if (form.title.trim().length < 2) {
      setError("Quiz title is required (at least 2 characters).");
      return;
    }
    if (!form.courseId) {
      setError("Choose the course this quiz belongs to.");
      return;
    }
    if (questionDraft.prompt.trim() || editingQuestionKey) {
      const message =
        "You have a question that has not been added yet. Fix the error above, then click Add question before saving.";
      setActiveTab("questions");
      setQuestionError(message);
      toast.error(message);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const summary = (await quizzesApi.update(token, quizId, {
        title: form.title.trim(),
        courseId: form.courseId,
        description: form.description.trim() || null,
        imageUrl: coverImage ?? null,
        dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
        status: form.status,
        teacherId: isAdmin ? (form.teacherId || null) : undefined,
        ...(isAdmin
          ? {}
          : {
              questions: questions.map((question) => ({
                prompt: question.prompt.trim(),
                type: question.type,
                points: Number(question.points) || 0,
                answerKey:
                  question.type === "MULTIPLE_CHOICE"
                    ? null
                    : question.answerKey.trim() || null,
                allowedPlatforms:
                  question.type === "VIDEO_ASSIGNMENT"
                    ? question.allowedPlatforms
                    : [],
                explanation: question.explanation.trim() || null,
                options:
                  question.type === "MULTIPLE_CHOICE"
                    ? question.options.map((option) => ({
                        label: option.label.trim(),
                        isCorrect: option.isCorrect,
                      }))
                    : [],
              })),
            }),
      })) as unknown as QuizSummary;

      setQuiz((current) =>
        current
          ? {
              ...current,
              ...summary,
              questions: current.questions,
            }
          : current,
      );
      toast.success("Quiz saved.");
    } catch (saveError: any) {
      const message = saveError?.message ?? "Failed to save the quiz.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  const courseName = courses.find((course) => course.id === form.courseId)?.title;
  const totalPoints = questions.reduce(
    (total, question) => total + (Number(question.points) || 0),
    0,
  );
  const published = form.status === "PUBLISHED";

  return (
    <RoleDashboardPage
      role={role}
      title={form.title.trim() || "Quiz"}
      subtitle={
        courseName
          ? `${courseName} · ${published ? "Published" : "Draft"}`
          : "Quiz details and questions"
      }
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={basePath}
            className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm"
          >
            <Icon name="chev" className="h-4 w-4 rotate-90" />
            Back to quizzes
          </Link>
          <button
            type="button"
            className="btn btn-p px-4 py-2.5 text-sm disabled:opacity-60"
            onClick={() => void saveAll()}
            disabled={saving || loading}
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      }
    >
      {loading ? <p className="text-sm text-mute">Loading quiz…</p> : null}
      {error && !loading ? <p className="text-sm text-red-500">{error}</p> : null}

      {!loading && quiz ? (
        <div className="grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              stat={{
                label: "Questions",
                value: String(questions.length),
                caption: "across all question types",
                icon: "quiz",
                tone: "brand",
              }}
            />
            <StatCard
              stat={{
                label: "Total points",
                value: String(totalPoints),
                caption: "across all questions",
                icon: "award",
                tone: "violet",
              }}
            />
            <StatCard
              stat={{
                label: "Submissions",
                value: String(quiz.submissionCount),
                caption: "student responses received",
                icon: "inbox",
                tone: "sun",
              }}
            />
            <StatCard
              stat={{
                label: "Status",
                value: published ? "Published" : "Draft",
                caption: published
                  ? "visible to learners"
                  : "hidden from learners",
                icon: published ? "ok" : "file",
                tone: published ? "green" : "brand",
              }}
            />
          </div>

          <div className="flex flex-wrap gap-1 rounded-xl border border-line bg-alt/40 p-1">
            <TabButton
              active={activeTab === "details"}
              onClick={() => setActiveTab("details")}
            >
              Details
            </TabButton>
            <TabButton
              active={activeTab === "questions"}
              onClick={() => setActiveTab("questions")}
            >
              Questions
              <span className="ml-2 rounded-full bg-black/10 px-2 py-0.5 text-[11px]">
                {questions.length}
              </span>
            </TabButton>
          </div>

          {activeTab === "details" ? (
            <SectionCard
              title="Quiz details"
              description="Title, thumbnail, course, due date, and status."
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
                    onChange={(event) =>
                      void handleCoverFile(event.target.files?.[0])
                    }
                  />
                  <p className="text-xs text-mute">
                    {coverInfo ||
                      "PNG, JPG or WebP up to 512 KB — compressed to WebP before saving."}
                  </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField
                    label="Quiz title"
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
                  <FormSelect
                    label="Course"
                    options={courses.map((course) => ({
                      label: course.title,
                      value: course.id,
                    }))}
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
                  <FormField
                    label="Due date"
                    type="datetime-local"
                    hint="Optional. Leave empty when the quiz has no deadline."
                    value={form.dueDate}
                    onChange={(event: any) =>
                      setForm({ ...form, dueDate: event.target.value })
                    }
                  />
                </div>

                <FormTextarea
                  label="Description"
                  hint="Explain what the quiz covers and any instructions for learners."
                  value={form.description}
                  rows={4}
                  onChange={(event: any) =>
                    setForm({ ...form, description: event.target.value })
                  }
                />

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                  <p className="text-xs text-mute">
                    Created {formatDate(quiz.createdAt)}
                  </p>
                  <button
                    type="button"
                    className="btn btn-p px-4 py-2.5 text-sm disabled:opacity-60"
                    onClick={() => void saveAll()}
                    disabled={saving}
                  >
                    {saving ? "Saving…" : "Save details"}
                  </button>
                </div>
              </div>
            </SectionCard>
          ) : (
            <SectionCard
              title="Questions"
              description="Build the quiz learners will answer. Choose a question type, fill in the required details, and save when the set is ready."
              action={
                <Badge tone={questions.length > 0 ? "brand" : "neutral"}>
                  {questions.length} question{questions.length === 1 ? "" : "s"}
                </Badge>
              }
            >
              {questions.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line bg-surface px-3 py-3 text-xs text-mute">
                  {isAdmin
                    ? "No questions yet. The teacher has not added questions to this quiz."
                    : "No questions yet. Add at least one so learners have something to answer."}
                </p>
              ) : (
                <ul className="grid gap-2">
                  {questions.map((question, index) => (
                    <li
                      key={question.key}
                      className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand/10 text-xs font-bold text-brand">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {question.prompt}
                        </p>
                        <p className="truncate text-[11px] text-mute">
                          {questionMeta(question)}
                          {" · "}
                          {question.points} point
                          {question.points === "1" ? "" : "s"}
                        </p>
                      </div>
                      <Badge tone={QUESTION_TONE[question.type]}>
                        {QUESTION_LABEL[question.type]}
                      </Badge>
                      {isAdmin ? null : (
                        <>
                          <button
                            type="button"
                            aria-label={`Edit question ${index + 1}`}
                            onClick={() => editQuestion(question)}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-line text-mute transition-colors hover:border-brand hover:text-brand"
                          >
                            <Icon name="edit" className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove question ${index + 1}`}
                            onClick={() => deleteQuestion(question.key)}
                            className="grid h-8 w-8 place-items-center rounded-lg border border-line text-mute transition-colors hover:border-red-500/40 hover:text-red-500"
                          >
                            <Icon name="trash" className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {isAdmin ? (
                <p className="mt-4 rounded-xl border border-dashed border-line bg-surface px-3 py-3 text-xs text-mute">
                  Questions are authored by the teacher. Admins can review the
                  question set but cannot add, edit, or remove questions.
                </p>
              ) : (
              <>
              <div className="mt-4 grid gap-3 border-t border-line pt-4">
                <div>
                  <h3 className="text-sm font-bold">
                    {editingQuestionKey ? "Edit question" : "Add question"}
                  </h3>
                  <p className="mt-0.5 text-xs text-mute">
                    Select the question type, then fill in the fields below.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUESTION_TABS.map((tab) => (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setDraftType(tab.value)}
                      className={
                        "rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors " +
                        (questionDraft.type === tab.value
                          ? "border-brand bg-brand text-onb"
                          : "border-line bg-surface text-mute hover:text-ink")
                      }
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <FormField
                  label={
                    questionDraft.type === "VIDEO_ASSIGNMENT"
                      ? "Task prompt"
                      : "Question prompt"
                  }
                  placeholder={
                    questionDraft.type === "VIDEO_ASSIGNMENT"
                      ? "Record a 60-second video explaining the water cycle."
                      : questionDraft.type === "CUSTOM"
                        ? "Describe the task learners need to complete."
                        : "What is 3 × 4?"
                  }
                  value={questionDraft.prompt}
                  onChange={(event: any) =>
                    updateQuestionDraft({ prompt: event.target.value })
                  }
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField
                    label="Points"
                    type="number"
                    min={0}
                    value={questionDraft.points}
                    onChange={(event: any) =>
                      updateQuestionDraft({ points: event.target.value })
                    }
                  />
                  {questionDraft.type === "SHORT_ANSWER" ? (
                    <FormField
                      label="Answer key (optional)"
                      hint="Used as a reference when grading manually."
                      placeholder="12"
                      value={questionDraft.answerKey}
                      onChange={(event: any) =>
                        updateQuestionDraft({ answerKey: event.target.value })
                      }
                    />
                  ) : null}
                  {questionDraft.type === "VIDEO_ASSIGNMENT" ||
                  questionDraft.type === "CUSTOM" ? (
                    <FormField
                      label="Grading notes / rubric (optional)"
                      hint="Only visible to staff when reviewing the submission."
                      placeholder="Look for a clear explanation and a valid link."
                      value={questionDraft.answerKey}
                      onChange={(event: any) =>
                        updateQuestionDraft({ answerKey: event.target.value })
                      }
                    />
                  ) : null}
                </div>

                {questionDraft.type === "MULTIPLE_CHOICE" ? (
                  <div className="grid gap-2">
                    <span className="text-sm font-medium">Options</span>
                    {questionDraft.options.map((option, index) => (
                      <div
                        key={option.key}
                        className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2"
                      >
                        <input
                          type="radio"
                          name="quiz-correct-option"
                          checked={option.isCorrect}
                          onChange={() => markCorrectOption(option.key)}
                          aria-label={`Mark option ${index + 1} as correct`}
                        />
                        <input
                          type="text"
                          value={option.label}
                          onChange={(event) =>
                            updateDraftOption(option.key, event.target.value)
                          }
                          placeholder={`Option ${String.fromCharCode(65 + index)}`}
                          className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-surface px-3 text-sm outline-none focus:ring-2 focus:ring-brand/30"
                        />
                        <button
                          type="button"
                          aria-label={`Remove option ${index + 1}`}
                          onClick={() => removeDraftOption(option.key)}
                          disabled={questionDraft.options.length <= 2}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line text-mute transition-colors hover:border-red-500/40 hover:text-red-500 disabled:opacity-40"
                        >
                          <Icon name="trash" className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] text-mute">
                        Select the radio button next to the correct option.
                      </p>
                      <button
                        type="button"
                        onClick={addDraftOption}
                        className="btn btn-o px-3 py-2 text-xs"
                      >
                        <Icon name="plus" className="h-3.5 w-3.5" />
                        Add option
                      </button>
                    </div>
                  </div>
                ) : null}

                {questionDraft.type === "VIDEO_ASSIGNMENT" ? (
                  <div className="grid gap-2">
                    <span className="text-sm font-medium">
                      Accepted video platforms
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {VIDEO_PLATFORMS.map((platform) => {
                        const selected = questionDraft.allowedPlatforms.includes(
                          platform.value,
                        );
                        return (
                          <button
                            key={platform.value}
                            type="button"
                            onClick={() => togglePlatform(platform.value)}
                            className={
                              "rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors " +
                              (selected
                                ? "border-brand bg-brand/10 text-brand"
                                : "border-line bg-surface text-mute hover:text-ink")
                            }
                          >
                            {platform.label}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-mute">
                      Learners can submit a link from any selected platform.
                    </p>
                  </div>
                ) : null}

                {questionDraft.type === "SHORT_ANSWER" ? (
                  <p className="rounded-xl bg-alt/50 px-3 py-2 text-xs text-mute">
                    Learners type their answer directly. This question is graded
                    manually using the answer key as a reference.
                  </p>
                ) : null}

                {questionDraft.type === "CUSTOM" ? (
                  <p className="rounded-xl bg-alt/50 px-3 py-2 text-xs text-mute">
                    Use a custom question for any other task. Learners submit
                    their response, and staff grade it manually.
                  </p>
                ) : null}

                <FormTextarea
                  label="Explanation (optional)"
                  hint="Shown to learners after the quiz is graded."
                  value={questionDraft.explanation}
                  rows={2}
                  onChange={(event: any) =>
                    updateQuestionDraft({ explanation: event.target.value })
                  }
                />

                {questionError ? (
                  <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600">
                    {questionError}
                  </p>
                ) : null}

                <div className="flex flex-wrap justify-end gap-2">
                  {editingQuestionKey ? (
                    <button
                      type="button"
                      onClick={resetQuestionEditor}
                      className="btn btn-o px-3 py-2 text-xs"
                    >
                      Cancel edit
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={saveQuestionDraft}
                    className="btn btn-o px-3 py-2 text-xs"
                  >
                    <Icon name="plus" className="h-3.5 w-3.5" />
                    {editingQuestionKey ? "Save question" : "Add question"}
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                <p className="text-xs text-mute">
                  Saving replaces the quiz question set with the list above.
                </p>
                <button
                  type="button"
                  className="btn btn-p px-4 py-2.5 text-sm disabled:opacity-60"
                  onClick={() => void saveAll()}
                  disabled={saving}
                >
                  {saving ? "Saving…" : "Save questions"}
                </button>
              </div>
              </>
              )}
            </SectionCard>
          )}
        </div>
      ) : null}
    </RoleDashboardPage>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "inline-flex items-center rounded-lg px-4 py-2 text-sm font-bold transition-colors " +
        (active
          ? "bg-surface text-ink shadow-sm"
          : "text-mute hover:text-ink")
      }
    >
      {children}
    </button>
  );
}

function toDateTimeLocal(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "recently";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
  }).format(date);
}
