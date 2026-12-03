"use client";

import {
  MATERIAL_TYPES,
  MATERIAL_TYPE_LABEL,
  PROVIDER_LABEL,
  detectMaterialType,
  resolveMaterialLink,
  type MaterialType,
} from "@lernialms/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useAuth } from "@/lib/auth";
import { classesApi, coursesApi, uploadsApi, usersApi } from "@/lib/api";
import {
  compressImageToWebp,
  formatBytes,
  ImageCompressionError,
} from "@/lib/image";
import { safeExternalUrl } from "@/lib/safe-url";
import { Icon, type IconName } from "@/components/ui/Icon";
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
import { Badge, SectionCard } from "./Primitives";
import type { SchoolClass, SchoolUser } from "./adminSchoolUtils";

const ADMIN_ROLE = "ADMIN" as const;

/** Matches the documented upload rule: bigger files belong on Google Drive. */
const MAX_PDF_BYTES = 2 * 1024 * 1024;
const MAX_CURRICULUM_BYTES = 5 * 1024 * 1024;

type CoursePageRole = "ADMIN" | "TEACHER";

type AdminCoursesPageProps = {
  role?: CoursePageRole;
  title?: string;
  subtitle?: string;
  mode?: "list" | "create" | "edit";
  courseId?: string;
};

type AdminCourse = {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  curriculumUrl: string | null;
  curriculumName: string | null;
  classId: string | null;
  className: string | null;
  teacherId: string | null;
  teacherName: string | null;
  status: string;
  lessonCount: number;
  createdAt: string;
  updatedAt: string;
};

type CourseMaterial = {
  id: string;
  title: string;
  type: MaterialType;
  url: string | null;
  embedUrl: string | null;
  description: string | null;
  order: number;
};

type DraftMaterial = {
  id: string;
  title: string;
  type: MaterialType;
  url: string;
  embedUrl: string | null;
};

const EMPTY_FORM = {
  title: "",
  description: "",
  status: "DRAFT",
  classId: "",
  teacherId: "",
};

const MATERIAL_ICON: Record<MaterialType, IconName> = {
  PDF: "file",
  GOOGLE_DRIVE: "inbox",
  YOUTUBE: "play",
  CANVA: "file",
  LINK: "eye",
};

export function AdminCoursesPage({
  role = "ADMIN",
  title = "Courses",
  subtitle = "Build a course, attach its materials, and publish it to your learners.",
  mode = "list",
  courseId,
}: AdminCoursesPageProps = {}) {
  const { accessToken: token, user } = useAuth();
  const router = useRouter();
  const isAdmin = role === "ADMIN";
  const isFormPage = mode !== "list" && (isAdmin || role === "TEACHER");
  const coursesHref = isAdmin ? "/app/curriculum" : "/teacher/courses";
  const pageTitle =
    mode === "create"
      ? isAdmin
        ? "Add curriculum"
        : "Add course"
      : mode === "edit"
        ? isAdmin
          ? "Edit curriculum"
          : "Edit course"
        : title;
  const pageSubtitle =
    mode === "create"
      ? isAdmin
        ? "Set the curriculum outline, upload the official PDF, and attach reference materials for teachers."
        : "Set up the course shell, then attach the materials learners will open."
      : mode === "edit"
        ? isAdmin
          ? "Update the curriculum outline, PDF, and reference materials shared with teachers."
          : "Update the course shell and the materials learners will open."
        : subtitle;
  const [courses, setCourses] = useState<AdminCourse[] | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [teachers, setTeachers] = useState<SchoolUser[]>([]);
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [coverInfo, setCoverInfo] = useState("");
  const [curriculumUrl, setCurriculumUrl] = useState<string | null>(null);
  const [curriculumName, setCurriculumName] = useState("");
  const [curriculumInfo, setCurriculumInfo] = useState("");
  const [uploadingCurriculum, setUploadingCurriculum] = useState(false);
  const [materials, setMaterials] = useState<DraftMaterial[]>([]);
  const [materialType, setMaterialType] = useState<MaterialType>("CANVA");
  const [materialTitle, setMaterialTitle] = useState("");
  const [materialUrl, setMaterialUrl] = useState("");
  const [materialFileName, setMaterialFileName] = useState("");
  const [materialError, setMaterialError] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCourse | null>(null);
  const [deleting, setDeleting] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const curriculumInputRef = useRef<HTMLInputElement>(null);
  const draftId = useRef(0);

  async function refreshCourses() {
    if (!token) return;
    const res: any = await coursesApi.list(token, { limit: 100 });
    setCourses(Array.isArray(res?.items) ? (res.items as AdminCourse[]) : []);
  }

  async function refreshLookups() {
    if (!token) return;
    const [classesRes, teachersRes]: any = await Promise.all([
      classesApi.list(token, { limit: 100 }),
      isAdmin ? usersApi.list(token, { role: "TEACHER", limit: 100 }) : Promise.resolve({ items: [] }),
    ]);
    if (Array.isArray(classesRes?.items)) setClasses(classesRes.items);
    if (Array.isArray(teachersRes?.items)) setTeachers(teachersRes.items);
  }

  useEffect(() => {
    if (!token) return;
    refreshCourses().catch(() => setCourses([]));
    refreshLookups().catch(() => undefined);
  }, [token]);

  useEffect(() => {
    if (!isFormPage || !token) return;
    if (mode === "edit" && courseId) {
      void openEdit({ id: courseId } as AdminCourse);
      return;
    }
    resetForm();
    setFormOpen(true);
  }, [isFormPage, mode, courseId, token]);

  const list = courses ?? [];
  const filtered = list.filter((course) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      course.title.toLowerCase().includes(term) ||
      (course.description ?? "").toLowerCase().includes(term) ||
      (course.className ?? "").toLowerCase().includes(term) ||
      (course.teacherName ?? "").toLowerCase().includes(term)
    );
  });

  const materialPreview = materialUrl.trim()
    ? resolveMaterialLink({ url: materialUrl, type: materialType })
    : null;
  const uploadedPdfPreview = usePdfPreviewUrl(
    isDataUrl(materialUrl) ? materialUrl : null,
  );
  const previewSrc =
    materialPreview?.embedUrl && isDataUrl(materialPreview.embedUrl)
      ? uploadedPdfPreview
      : (materialPreview?.embedUrl ?? null);

  function resetMaterialEditor() {
    setMaterialTitle("");
    setMaterialUrl("");
    setMaterialFileName("");
    setMaterialError(null);
    if (pdfInputRef.current) pdfInputRef.current.value = "";
  }

  function resetForm() {
    setForm(EMPTY_FORM);
    setCoverImage(null);
    setCoverInfo("");
    setCurriculumUrl(null);
    setCurriculumName("");
    setCurriculumInfo("");
    setMaterials([]);
    setMaterialType("CANVA");
    resetMaterialEditor();
    setError(null);
    setEditingCourseId(null);
  }

  function openCreate() {
    resetForm();
    setNotice(null);
    setFormOpen(true);
  }

  async function openEdit(course: AdminCourse) {
    if (!token) return;
    resetForm();
    setNotice(null);
    setFormOpen(true);
    setEditingCourseId(course.id);
    try {
      const detail: any = await coursesApi.get(token, course.id);
      setForm({
        title: detail.title ?? course.title,
        description: detail.description ?? course.description ?? "",
        status: detail.status ?? course.status,
        classId: detail.classId ?? course.classId ?? "",
        teacherId: detail.teacherId ?? course.teacherId ?? "",
      });
      setCoverImage(detail.imageUrl ?? course.imageUrl ?? null);
      setCurriculumUrl(
        detail.curriculumUrl ?? course.curriculumUrl ?? null,
      );
      setCurriculumName(
        detail.curriculumName ?? course.curriculumName ?? "",
      );
      setCurriculumInfo(
        detail.curriculumName ?? course.curriculumName ?? "",
      );
      setMaterials(
        Array.isArray(detail.materials)
          ? detail.materials.map((material: any) => ({
              id: material.id,
              title: material.title,
              type: material.type,
              url: material.url,
              embedUrl: material.embedUrl,
            }))
          : [],
      );
    } catch (loadError: any) {
      setError(loadError?.message ?? "Failed to load the course.");
    }
  }

  async function handleCoverFile(file: File | undefined) {
    if (!file) return;
    setCompressing(true);
    setError(null);
    try {
      const result = await compressImageToWebp(file);
      setCoverImage(result.dataUrl);
      setCoverInfo(`${result.width}×${result.height} · ${formatBytes(result.size)} WebP`);
    } catch (uploadError) {
      setError(
        uploadError instanceof ImageCompressionError
          ? uploadError.message
          : "Failed to process the course image.",
      );
    } finally {
      setCompressing(false);
      if (coverInputRef.current) coverInputRef.current.value = "";
    }
  }

  async function handleCurriculumFile(file: File | undefined) {
    if (!file || !token) return;
    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setError("Curriculum document must be a PDF file.");
      return;
    }
    if (file.size > MAX_CURRICULUM_BYTES) {
      setError("Curriculum PDF must be 5 MB or smaller.");
      return;
    }

    setUploadingCurriculum(true);
    setError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const uploaded = await uploadsApi.uploadDocument(
        token,
        dataUrl,
        "curriculum",
      );
      setCurriculumUrl(uploaded.url);
      setCurriculumName(file.name);
      setCurriculumInfo(`${file.name} · ${formatBytes(uploaded.size)}`);
    } catch (uploadError: any) {
      setError(uploadError?.message ?? "Failed to upload the curriculum PDF.");
    } finally {
      setUploadingCurriculum(false);
      if (curriculumInputRef.current) curriculumInputRef.current.value = "";
    }
  }

  async function handlePdfFile(file: File | undefined) {
    if (!file) return;
    setMaterialError(null);
    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setMaterialError("Only PDF files can be uploaded. Use a link for other formats.");
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setMaterialError(
        `PDF must be ${formatBytes(MAX_PDF_BYTES)} or smaller. Upload it to Google Drive and add the Drive link instead.`,
      );
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const resolved = resolveMaterialLink({ url: dataUrl, type: "PDF" });
      if (resolved.error) {
        setMaterialError(resolved.error);
        return;
      }

      // Attach the uploaded PDF immediately so it cannot be lost when the
      // teacher saves the course without pressing "Add material" first.
      draftId.current += 1;
      setMaterials((current) => [
        ...current,
        {
          id: `material-${draftId.current}`,
          title:
            materialTitle.trim() || file.name.replace(/\.pdf$/i, ""),
          type: "PDF",
          url: resolved.url,
          embedUrl: resolved.embedUrl,
        },
      ]);
      resetMaterialEditor();
    } catch {
      setMaterialError("This file could not be read. Please choose another PDF.");
    } finally {
      if (pdfInputRef.current) pdfInputRef.current.value = "";
    }
  }

  function addMaterial() {
    setMaterialError(null);
    if (!materialUrl.trim()) {
      setMaterialError("Add a link, or upload a PDF file first.");
      return;
    }

    const resolved = resolveMaterialLink({ url: materialUrl, type: materialType });
    if (resolved.error) {
      setMaterialError(resolved.error);
      return;
    }

    draftId.current += 1;
    setMaterials((current) => [
      ...current,
      {
        id: `material-${draftId.current}`,
        title:
          materialTitle.trim() ||
          materialFileName ||
          `${MATERIAL_TYPE_LABEL[materialType]} ${current.length + 1}`,
        type: materialType,
        url: resolved.url,
        embedUrl: resolved.embedUrl,
      },
    ]);
    resetMaterialEditor();
  }

  async function saveCourse() {
    if (!token) return;
    if (form.title.trim().length < 2) {
      setError(
        isAdmin
          ? "Curriculum title is required."
          : "Course title is required.",
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        status: form.status,
        classId: form.classId || null,
        teacherId: isAdmin ? (form.teacherId || null) : undefined,
        imageUrl: coverImage ?? null,
        curriculumUrl: curriculumUrl ?? null,
        curriculumName: curriculumName || null,
        materials: materials.map((material) => ({
          title: material.title,
          type: material.type,
          url: material.url,
        })),
      };

      if (editingCourseId) {
        await coursesApi.update(token, editingCourseId, payload);
        setNotice(isAdmin ? "Curriculum updated." : "Course updated.");
      } else {
        await coursesApi.create(token, payload);
        setNotice(
          isAdmin
            ? "Curriculum created with its reference materials."
            : "Course created with its materials.",
        );
      }
      await refreshCourses();
      setFormOpen(false);
      resetForm();
      if (isFormPage) {
        router.push(coursesHref);
      }
    } catch (saveError: any) {
      setError(saveError?.message ?? "Failed to save the course.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RoleDashboardPage
      role={role}
      title={isFormPage ? pageTitle : title}
      subtitle={isFormPage ? pageSubtitle : subtitle}
      actions={
        isFormPage ? (
          <Link href={coursesHref} className="btn btn-o px-4 py-2.5 text-sm">
            <Icon name="chev" className="h-4 w-4 me-2 rotate-90" />
            {isAdmin ? "Back to curriculum" : "Back to my courses"}
          </Link>
        ) : isAdmin ? (
          <Link
            href="/app/curriculum/create"
            className="btn btn-p px-4 py-2.5 text-sm"
          >
            <Icon name="plus" className="h-4 w-4 me-2" />
            Add curriculum
          </Link>
        ) : (
          <Link
            href="/teacher/courses/create"
            className="btn btn-p px-4 py-2.5 text-sm"
          >
            <Icon name="plus" className="h-4 w-4 me-2" />
            Add course
          </Link>
        )
      }
    >
      {!isFormPage ? (
        <>
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error && !formOpen ? <p className="text-sm text-red-500">{error}</p> : null}

      <EmptyHint>
        {isAdmin
          ? "Curriculum is the reference for teachers: course outline, reference material titles, and links. Teachers create their own teaching materials, quizzes, and assignments from it. Materials can be an uploaded PDF (max 2 MB), Canva, Google Drive, YouTube, or any web link."
          : "Your admin sets the curriculum. Open a course to add your own materials, videos, and links for the classes you teach. Materials can be a PDF (max 2 MB), Canva, Google Drive, YouTube, or any web link."}
      </EmptyHint>

      <SectionCard
        title={isAdmin ? "Curriculum outlines" : "All courses"}
        description={
          isAdmin
            ? "Curriculum cover, status, assigned class and teacher, and reference materials."
            : "Course cover, status, assigned class, and teaching materials."
        }
        bodyClassName="p-0"
      >
        <Toolbar
          placeholder={
            isAdmin
              ? "Search curriculum, class, or teacher…"
              : "Search course, class, or teacher…"
          }
          value={search}
          onChange={(event: any) => setSearch(event.target.value)}
        />
        <TableShell minWidth={900}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">
                {isAdmin ? "Curriculum" : "Course"}
              </th>
              <th className="px-3 py-3 font-bold">Class</th>
              <th className="px-3 py-3 font-bold">Teacher</th>
              <th className="px-3 py-3 font-bold">
                {isAdmin ? "Reference materials" : "Materials"}
              </th>
              <th className="px-3 py-3 font-bold">Status</th>
              <th className="px-5 py-3 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-mute">
                  {list.length === 0
                    ? isAdmin
                      ? "No curriculum yet. Create the first course outline and reference materials."
                      : "No curriculum assigned yet. Your admin needs to create a course and assign you to it."
                    : "No courses match your search."}
                </td>
              </tr>
            ) : null}
            {filtered.map((course) => (
              <tr key={course.id}>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    {course.imageUrl ? (
                      <img
                        src={course.imageUrl}
                        alt=""
                        className="h-11 w-11 rounded-xl object-cover"
                      />
                    ) : (
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                        <Icon name="book" className="h-5 w-5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold">{course.title}</p>
                      <p className="line-clamp-1 text-[11px] text-mute">
                        {course.description || "No description yet"}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 text-mute">
                  {course.className ?? "All classes"}
                </td>
                <td className="px-3 py-3 text-mute">
                  {course.teacherName ?? "Not assigned"}
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={course.lessonCount > 0 ? "brand" : "neutral"}>
                      {course.lessonCount} material
                      {course.lessonCount === 1 ? "" : "s"}
                    </Badge>
                    {(() => {
                      const href = safeExternalUrl(course.curriculumUrl);
                      return href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          title={course.curriculumName ?? "Curriculum PDF"}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-brand hover:underline"
                        >
                          <Icon name="file" className="h-3.5 w-3.5" />
                          Curriculum PDF
                        </a>
                      ) : null;
                    })()}
                  </div>
                </td>
                <td className="px-3 py-3">
                  <Badge tone={course.status === "PUBLISHED" ? "green" : "sun"}>
                    {course.status === "PUBLISHED" ? "Published" : "Draft"}
                  </Badge>
                </td>
                <td className="px-5 py-3">
                  <RowActions
                    onEditClick={() => {
                      if (isAdmin) {
                        router.push(`/app/curriculum/${course.id}/edit`);
                        return;
                      }
                      void openEdit(course);
                    }}
                    deleteLabel={`Delete ${course.title}`}
                    onDeleteClick={() => setDeleteTarget(course)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
        <Pager
          range={`${filtered.length} of ${list.length} ${
            isAdmin ? "curriculum items" : "courses"
          }`}
        />
      </SectionCard>
        </>
      ) : null}

      <FormModal
        open={formOpen}
        inline={isFormPage}
        title={
          isFormPage
            ? isAdmin
              ? "Curriculum details"
              : "Course details"
            : editingCourseId
              ? isAdmin
                ? "Edit curriculum"
                : "Edit course & materials"
              : isAdmin
                ? "Add curriculum"
                : "Add course"
        }
        description={
          isFormPage
            ? isAdmin
              ? "Complete the outline, attach the official PDF, and add reference materials for teachers."
              : "Set up the course shell, then attach the materials learners will open."
            : editingCourseId
              ? isAdmin
                ? "Update the curriculum outline and reference materials shared with teachers."
                : "Update the course and your teaching materials."
              : isAdmin
                ? "Set the curriculum outline, then attach reference material titles and links for teachers."
                : "Set up the course shell, then attach the materials learners will open."
        }
        onClose={() => {
          if (isFormPage) {
            router.push(coursesHref);
            return;
          }
          setFormOpen(false);
          resetForm();
        }}
        cancelLabel={
          isFormPage
            ? isAdmin
              ? "Back to curriculum"
              : "Back to my courses"
            : "Cancel"
        }
        size="xl"
        submitLabel={
          editingCourseId
            ? isAdmin
              ? "Save curriculum"
              : "Save course"
            : isAdmin
              ? "Create curriculum"
              : "Create course"
        }
        submitting={submitting}
        onSubmit={saveCourse}
      >
        <div className="grid gap-5">
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-alt/40 p-4">
            {coverImage ? (
              <img
                src={coverImage}
                alt={isAdmin ? "Curriculum cover preview" : "Course cover preview"}
                className="h-16 w-24 rounded-xl object-cover"
              />
            ) : (
              <span className="grid h-16 w-24 place-items-center rounded-xl bg-brand/10 text-brand">
                <Icon name="book" className="h-6 w-6" />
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
                {compressing
                  ? "Compressing…"
                  : isAdmin
                    ? "Upload curriculum cover"
                    : "Upload cover"}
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
                "Optional. PNG, JPG or WebP up to 512 KB — stored as a compact WebP."}
            </p>
          </div>

          <section className="rounded-2xl border border-line bg-alt/30 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">
                  Curriculum document (PDF)
                </h3>
                <p className="mt-0.5 text-xs text-mute">
                  Upload the school curriculum, KOSP, CP/ATP, or the complete
                  curriculum document teachers should follow. Max 5 MB.
                </p>
              </div>
              <Badge tone={curriculumUrl ? "green" : "neutral"}>
                {curriculumUrl ? "PDF attached" : "No file"}
              </Badge>
            </div>

            {curriculumUrl ? (
              <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
                  <Icon name="file" className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  {(() => {
                    const href = safeExternalUrl(curriculumUrl);
                    return href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate text-sm font-semibold hover:text-brand hover:underline"
                      >
                        {curriculumName || "Curriculum document.pdf"}
                      </a>
                    ) : (
                      <span className="truncate text-sm font-semibold">
                        {curriculumName || "Curriculum document.pdf"}
                      </span>
                    );
                  })()}
                  <p className="text-[11px] text-mute">
                    {curriculumInfo || "PDF stored securely"}
                  </p>
                </div>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCurriculumUrl(null);
                      setCurriculumName("");
                      setCurriculumInfo("");
                    }}
                    className="btn btn-o px-3 py-2 text-xs"
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-line bg-surface px-3 py-3 text-xs text-mute">
                {isAdmin
                  ? "No curriculum document attached yet. Upload a PDF to give teachers the official reference."
                  : "No curriculum document has been attached by the admin yet."}
              </p>
            )}

            {isAdmin ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => curriculumInputRef.current?.click()}
                  disabled={uploadingCurriculum}
                  className="btn btn-o px-3 py-2 text-xs disabled:opacity-60"
                >
                  <Icon name="upload" className="h-3.5 w-3.5" />
                  {uploadingCurriculum
                    ? "Uploading…"
                    : curriculumUrl
                      ? "Replace PDF"
                      : "Upload curriculum PDF"}
                </button>
                <span className="text-[11px] text-mute">
                  PDF only, up to 5 MB.
                </span>
              </div>
            ) : null}
            <input
              ref={curriculumInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(event) =>
                void handleCurriculumFile(event.target.files?.[0])
              }
            />
          </section>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <FormField
              label={isAdmin ? "Curriculum title" : "Course title"}
              placeholder={
                isAdmin
                  ? "Grade 10 Mathematics — 2026/2027"
                  : "Introduction to Data Science"
              }
              value={form.title}
              onChange={(event: any) =>
                setForm({ ...form, title: event.target.value })
              }
            />
            <FormSelect
              label="Status"
              hint={
                isAdmin
                  ? "Published curriculum is visible to assigned teachers."
                  : "Published courses are visible to learners right away."
              }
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

          <FormTextarea
            label={isAdmin ? "Curriculum description" : "Description"}
            hint={
              isAdmin
                ? "Explain the scope and sequence teachers should follow."
                : "A short summary shown on the course card."
            }
            value={form.description}
            rows={3}
            onChange={(event: any) =>
              setForm({ ...form, description: event.target.value })
            }
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormSelect
              label="Class"
              hint={
                isAdmin
                  ? "Leave empty when the curriculum applies to every class."
                  : "Leave empty when the course is open to every class."
              }
              options={[
                { label: "All classes", value: "" },
                ...classes.map((classroom) => ({
                  label: `${classroom.name} · ${classroom.code}`,
                  value: classroom.id,
                })),
              ]}
              value={form.classId}
              onChange={(event: any) =>
                setForm({ ...form, classId: event.target.value })
              }
            />
            {isAdmin ? (
              <FormSelect
                label="Teacher"
                hint="The teacher uses this curriculum as the basis for materials and assessments."
                options={[
                  { label: "Assign later", value: "" },
                  ...teachers.map((teacher) => ({
                    label: teacher.name,
                    value: teacher.id,
                  })),
                ]}
                value={form.teacherId}
                onChange={(event: any) =>
                  setForm({ ...form, teacherId: event.target.value })
                }
              />
            ) : (
              <div className="rounded-xl border border-line bg-alt/40 px-4 py-3 text-sm text-mute">
                <span className="font-bold text-ink">Curriculum owner: admin</span>
                <p className="mt-1 text-xs">
                  Use this outline as your reference, then add your own teaching
                  materials below.
                </p>
              </div>
            )}
          </div>

          <section className="rounded-2xl border border-line bg-alt/30 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">
                  {isAdmin ? "Reference materials" : "Teaching materials"}
                </h3>
                <p className="mt-0.5 text-xs text-mute">
                  {isAdmin
                    ? "Titles and links teachers can use as a reference. PDF, Google Drive, YouTube, Canva, or any web link."
                    : "PDF upload, Google Drive, YouTube, Canva, or any web link."}
                </p>
              </div>
              <Badge tone={materials.length > 0 ? "brand" : "neutral"}>
                {materials.length} added
              </Badge>
            </div>

            {materials.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-line bg-surface px-3 py-3 text-xs text-mute">
                {isAdmin
                  ? "No reference materials yet. Add titles or links so teachers have a starting point."
                  : "No materials yet. Add at least one so learners have something to open when the course is published."}
              </p>
            ) : (
              <ul className="mt-3 grid gap-2">
                {materials.map((material, index) => (
                  <li
                    key={material.id}
                    className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
                      <Icon name={MATERIAL_ICON[material.type]} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {index + 1}. {material.title}
                      </p>
                      <p className="truncate text-[11px] text-mute">
                        {MATERIAL_TYPE_LABEL[material.type]} ·{" "}
                        {summariseLink(material.url)}
                      </p>
                    </div>
                    <Badge tone={material.embedUrl ? "green" : "neutral"}>
                      {!material.url
                        ? "No link"
                        : material.embedUrl
                          ? "Embeddable"
                          : "New tab"}
                    </Badge>
                    <button
                      type="button"
                      aria-label={`Remove ${material.title}`}
                      onClick={() =>
                        setMaterials((current) =>
                          current.filter((item) => item.id !== material.id),
                        )
                      }
                      className="grid h-8 w-8 place-items-center rounded-lg border border-line text-mute transition-colors hover:border-red-500/40 hover:text-red-500"
                    >
                      <Icon name="trash" className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 grid gap-3 border-t border-line pt-4">
              <div className="flex flex-wrap gap-1.5">
                {MATERIAL_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      setMaterialType(type);
                      setMaterialError(null);
                      if (type !== "PDF") setMaterialFileName("");
                      // Do not keep a pasted Canva link attached to a PDF tab.
                      if (isDataUrl(materialUrl) && type !== "PDF") {
                        setMaterialUrl("");
                      }
                    }}
                    className={
                      "rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors " +
                      (materialType === type
                        ? "border-brand bg-brand text-onb"
                        : "border-line bg-surface text-mute hover:text-ink")
                    }
                  >
                    {MATERIAL_TYPE_LABEL[type]}
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <FormField
                  label={isAdmin ? "Reference title" : "Material title"}
                  placeholder={
                    isAdmin
                      ? "Week 1 — Suggested reading"
                      : "Week 1 — Intro slides"
                  }
                  value={materialTitle}
                  onChange={(event: any) => setMaterialTitle(event.target.value)}
                />
                {materialType === "PDF" ? (
                  <div>
                    <span className="mb-1.5 block text-sm font-bold">
                      PDF file
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => pdfInputRef.current?.click()}
                        className="btn btn-o px-3 py-2.5 text-xs"
                      >
                        <Icon name="upload" className="h-3.5 w-3.5" />
                        {materialFileName ? "Replace PDF" : "Choose PDF"}
                      </button>
                      <span className="text-xs text-mute">
                        {materialFileName || "Max 2 MB per file"}
                      </span>
                    </div>
                    <input
                      ref={pdfInputRef}
                      type="file"
                      accept="application/pdf,.pdf"
                      className="hidden"
                      onChange={(event) =>
                        void handlePdfFile(event.target.files?.[0])
                      }
                    />
                  </div>
                ) : (
                  <FormField
                    label={
                      materialType === "CANVA"
                        ? "Canva design link"
                        : materialType === "GOOGLE_DRIVE"
                          ? "Drive link"
                          : materialType === "YOUTUBE"
                            ? "YouTube link"
                            : "Material link"
                    }
                    placeholder={
                      materialType === "CANVA"
                        ? "https://www.canva.com/design/…/view"
                        : materialType === "GOOGLE_DRIVE"
                          ? "https://drive.google.com/file/d/…/view"
                          : materialType === "YOUTUBE"
                            ? "https://youtu.be/…"
                            : "https://…"
                    }
                    value={isDataUrl(materialUrl) ? "" : materialUrl}
                    onChange={(event: any) => {
                      const next = event.target.value;
                      setMaterialUrl(next);
                      setMaterialError(null);
                      // Switch the tab automatically when a known platform link
                      // is pasted, so it is normalised the right way.
                      const detected = detectMaterialType(next);
                      if (detected && detected !== materialType) {
                        setMaterialType(detected);
                      }
                    }}
                    hint={
                      materialType === "CANVA"
                        ? "Share → See all → Embed. Editor links are converted automatically."
                        : materialType === "GOOGLE_DRIVE"
                          ? "Files, folders, Docs, Slides, Sheets and Forms are supported."
                          : undefined
                    }
                  />
                )}
              </div>

              {materialType === "PDF" && !isDataUrl(materialUrl) ? (
                <FormField
                  label="…or link to a PDF"
                  placeholder="https://…/handout.pdf"
                  value={materialUrl}
                  onChange={(event: any) => {
                    setMaterialUrl(event.target.value);
                    setMaterialError(null);
                  }}
                />
              ) : null}

              {materialPreview && !materialPreview.error ? (
                <div className="rounded-xl border border-line bg-surface p-2">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
                    <Badge tone="brand">{PROVIDER_LABEL[materialPreview.provider]}</Badge>
                    <span className="text-[11px] text-mute">
                      {materialPreview.embedUrl
                        ? "Preview below — this is how learners will see it."
                        : "Opens in a new tab, so no inline preview."}
                    </span>
                  </div>
                  {materialPreview.embedUrl ? (
                    previewSrc ? (
                      <iframe
                        src={previewSrc}
                        title="Material preview"
                        loading="lazy"
                        allowFullScreen
                        className={
                          materialPreview.provider === "canva" ||
                          materialPreview.provider === "youtube"
                            ? "aspect-video w-full rounded-lg border border-line"
                            : "h-64 w-full rounded-lg border border-line"
                        }
                      />
                    ) : (
                      <p className="px-1 py-6 text-center text-xs text-mute">
                        Preparing the PDF preview…
                      </p>
                    )
                  ) : null}
                  {materialPreview.warnings.length > 0 ? (
                    <ul className="mt-2 grid gap-1 px-1 text-[11px] text-mute">
                      {materialPreview.warnings.map((warning) => (
                        <li key={warning}>• {warning}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}

              {materialError || materialPreview?.error ? (
                <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600">
                  {materialError ?? materialPreview?.error}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-mute">
                  {materialPreview?.provider && materialUrl.trim()
                    ? `Detected as ${PROVIDER_LABEL[materialPreview.provider]}.`
                    : "Paste a link to see which platform it is and how it will embed."}
                </p>
                <button
                  type="button"
                  onClick={addMaterial}
                  className="btn btn-o px-3 py-2 text-xs"
                >
                  <Icon name="plus" className="h-3.5 w-3.5" />
                  {isAdmin ? "Add reference material" : "Add material"}
                </button>
              </div>
            </div>
          </section>
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
      </FormModal>

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={`Delete ${deleteTarget?.title ?? (isAdmin ? "curriculum" : "course")}?`}
        description={
          <>
            This removes{" "}
            <strong>
              {deleteTarget?.title ?? (isAdmin ? "the curriculum" : "the course")}
            </strong>{" "}
            together with its {deleteTarget?.lessonCount ?? 0}{" "}
            {isAdmin ? "reference material(s)" : "material(s)"}. This action
            cannot be undone.
          </>
        }
        confirmLabel={isAdmin ? "Delete curriculum" : "Delete course"}
        loading={deleting}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!token || !deleteTarget) return;
          setDeleting(true);
          setError(null);
          try {
            await coursesApi.remove(token, deleteTarget.id);
            await refreshCourses();
            setNotice(isAdmin ? "Curriculum deleted." : "Course deleted.");
            setDeleteTarget(null);
          } catch (deleteError: any) {
            setError(
              deleteError?.message ??
                (isAdmin
                  ? "Failed to delete the curriculum."
                  : "Failed to delete the course."),
            );
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}

function isDataUrl(url: string | null | undefined): boolean {
  return typeof url === "string" && url.startsWith("data:");
}

function summariseLink(url: string | null | undefined): string {
  if (!url) return "No link";
  if (isDataUrl(url)) return "Uploaded file";
  return url.length > 72 ? `${url.slice(0, 69)}…` : url;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

/**
 * Browsers refuse to render `data:application/pdf` sources inside an iframe,
 * so uploaded PDFs are previewed through a short-lived blob URL.
 */
function usePdfPreviewUrl(dataUrl: string | null): string | null {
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
