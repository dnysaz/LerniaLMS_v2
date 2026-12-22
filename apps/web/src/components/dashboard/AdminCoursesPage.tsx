"use client";

import { useTranslations } from "next-intl";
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
import { safeEmbedUrl, safeExternalUrl } from "@/lib/safe-url";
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
const MAX_SYLLABUS_BYTES = 5 * 1024 * 1024;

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
  syllabusUrl: string | null;
  syllabusName: string | null;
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
  const t = useTranslations("dashboard.adminCoursesPage");
  const { accessToken: token, user } = useAuth();
  const router = useRouter();
  const isAdmin = role === "ADMIN";
  const isFormPage = mode !== "list" && (isAdmin || role === "TEACHER");
  const coursesHref = isAdmin ? "/app/syllabus" : "/teacher/courses";
  const pageTitle =
    mode === "create"
      ? isAdmin
        ? t("addSyllabus")
        : t("addCourse")
      : mode === "edit"
        ? isAdmin
          ? t("editSyllabus")
          : t("editCourse")
        : title;
  const pageSubtitle =
    mode === "create"
      ? isAdmin
        ? t("setTheSyllabusOutlineUploadThe")
        : t("setUpTheCourseShellThen")
      : mode === "edit"
        ? isAdmin
          ? t("updateTheSyllabusOutlinePdfAnd")
          : t("updateTheCourseShellAndThe")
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
  const [syllabusUrl, setSyllabusUrl] = useState<string | null>(null);
  const [syllabusName, setSyllabusName] = useState("");
  const [syllabusInfo, setSyllabusInfo] = useState("");
  const [uploadingSyllabus, setUploadingSyllabus] = useState(false);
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
  const [previewCourse, setPreviewCourse] = useState<AdminCourse | null>(null);
  const [previewDetail, setPreviewDetail] = useState<{
    description: string | null;
    className: string | null;
    status: string;
    materials: CourseMaterial[];
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const syllabusInputRef = useRef<HTMLInputElement>(null);
  const draftId = useRef(0);

  async function refreshCourses() {
    if (!token) return;
    const res: any = await coursesApi.list(token, {
      limit: 100,
      // The admin screen is the syllabus list. Teacher materials belong to the
      // teacher, so keep them out of it.
      ...(isAdmin ? { isSyllabus: true } : {}),
    });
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
    setSyllabusUrl(null);
    setSyllabusName("");
    setSyllabusInfo("");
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
      setSyllabusUrl(
        detail.syllabusUrl ?? course.syllabusUrl ?? null,
      );
      setSyllabusName(
        detail.syllabusName ?? course.syllabusName ?? "",
      );
      setSyllabusInfo(
        detail.syllabusName ?? course.syllabusName ?? "",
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
      setError(loadError?.message ?? t("failedToLoadTheCourse"));
    }
  }

  async function openPreview(course: AdminCourse) {
    if (!token) return;
    setPreviewCourse(course);
    setPreviewDetail(null);
    setPreviewError(null);
    setPreviewLoading(true);
    try {
      const detail: any = await coursesApi.get(token, course.id);
      setPreviewDetail({
        description: detail.description ?? course.description ?? null,
        className: detail.className ?? course.className ?? null,
        status: detail.status ?? course.status,
        materials: Array.isArray(detail.materials)
          ? detail.materials.map((material: any) => ({
              id: material.id,
              title: material.title,
              type: material.type,
              url: material.url ?? null,
              embedUrl: material.embedUrl ?? null,
              description: material.description ?? null,
              order: material.order ?? 0,
            }))
          : [],
      });
    } catch (loadError: any) {
      setPreviewError(loadError?.message ?? t("failedToLoadTheCourse"));
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleCoverFile(file: File | undefined) {
    if (!file || !token) return;
    setCompressing(true);
    setError(null);
    try {
      const result = await compressImageToWebp(file);
      const uploaded = await uploadsApi.uploadImage(token, result.dataUrl, "cover");
      setCoverImage(uploaded.url);
      setCoverInfo(`${result.width}×${result.height} · ${formatBytes(result.size)} WebP`);
    } catch (uploadError) {
      setError(
        uploadError instanceof ImageCompressionError
          ? uploadError.message
          : uploadError instanceof Error
            ? uploadError.message
            : t("failedToProcessTheCourseImage"),
      );
    } finally {
      setCompressing(false);
      if (coverInputRef.current) coverInputRef.current.value = "";
    }
  }

  async function handleSyllabusFile(file: File | undefined) {
    if (!file || !token) return;
    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setError(t("syllabusDocumentMustBeAPdf"));
      return;
    }
    if (file.size > MAX_SYLLABUS_BYTES) {
      setError(t("syllabusPdfMustBe5Mb"));
      return;
    }

    setUploadingSyllabus(true);
    setError(null);
    try {
      // The syllabus lives in its own folder, which the API keeps admin-only.
      const uploaded = await uploadsApi.uploadFile(token, file, "syllabus");
      setSyllabusUrl(uploaded.url);
      setSyllabusName(file.name);
      setSyllabusInfo(`${file.name} · ${formatBytes(file.size)}`);
    } catch (uploadError: any) {
      setError(uploadError?.message ?? t("failedToUploadTheSyllabusPdf"));
    } finally {
      setUploadingSyllabus(false);
      if (syllabusInputRef.current) syllabusInputRef.current.value = "";
    }
  }

  async function handlePdfFile(file: File | undefined) {
    if (!file) return;
    setMaterialError(null);
    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setMaterialError(t("onlyPdfFiles"));
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setMaterialError(
        t("pdfTooLarge", { limit: formatBytes(MAX_PDF_BYTES) }),
      );
      return;
    }
    try {
      if (!token) {
        setMaterialError(t("signInToUploadPdf"));
        return;
      }

      const uploaded = await uploadsApi.uploadFile(token, file, "lessons");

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
          url: uploaded.url,
          embedUrl: uploaded.url,
        },
      ]);
      resetMaterialEditor();
    } catch (uploadError: any) {
      setMaterialError(
        uploadError?.message ?? t("thisPdfCouldNotBeUploaded"),
      );
    } finally {
      if (pdfInputRef.current) pdfInputRef.current.value = "";
    }
  }

  function addMaterial() {
    setMaterialError(null);
    if (!materialUrl.trim()) {
      setMaterialError(t("addLinkOrUploadPdf"));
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
          ? t("syllabusTitleIsRequired")
          : t("courseTitleIsRequired"),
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
        // Only school admins own the syllabus PDF; teachers keep it read-only.
        ...(isAdmin
          ? {
              syllabusUrl: syllabusUrl ?? null,
              syllabusName: syllabusName || null,
            }
          : {}),
        materials: materials.map((material) => ({
          id: material.id,
          title: material.title,
          type: material.type,
          url: material.url,
        })),
      };

      if (editingCourseId) {
        await coursesApi.update(token, editingCourseId, payload);
        setNotice(isAdmin ? t("syllabusUpdated") : t("courseUpdated"));
      } else {
        await coursesApi.create(token, payload);
        setNotice(
          isAdmin
            ? t("syllabusCreatedWithItsReferenceMaterials")
            : t("courseCreatedWithItsMaterials"),
        );
      }
      await refreshCourses();
      setFormOpen(false);
      resetForm();
      if (isFormPage) {
        router.push(coursesHref);
      }
    } catch (saveError: any) {
      setError(saveError?.message ?? t("failedToSaveTheCourse"));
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
            {isAdmin ? t("backToSyllabus") : t("backToMyCourses")}
          </Link>
        ) : isAdmin ? (
          <Link
            href="/app/syllabus/create"
            className="btn btn-p px-4 py-2.5 text-sm"
          >
            <Icon name="plus" className="h-4 w-4 me-2" />{t("addSyllabus")}</Link>
        ) : (
          <Link
            href="/teacher/courses/create"
            className="btn btn-p px-4 py-2.5 text-sm"
          >
            <Icon name="plus" className="h-4 w-4 me-2" />{t("addCourse")}</Link>
        )
      }
    >
      {!isFormPage ? (
        <>
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error && !formOpen ? <p className="text-sm text-red-500">{error}</p> : null}

      <EmptyHint>
        {isAdmin
          ? t("syllabusIsTheReferenceForTeachers")
          : t("yourAdminSetsTheSyllabusOpen")}
      </EmptyHint>

      <SectionCard
        title={isAdmin ? "Syllabus outlines" : "All courses"}
        description={
          isAdmin
            ? t("syllabusCoverStatusAssignedClassAnd")
            : t("courseCoverStatusAssignedClassAnd")
        }
        bodyClassName="p-0"
      >
        <Toolbar
          placeholder={
            isAdmin
              ? t("searchSyllabusClassOrTeacher")
              : t("searchCourseClassOrTeacher")
          }
          value={search}
          onChange={(event: any) => setSearch(event.target.value)}
        />
        <TableShell minWidth={900}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">
                {isAdmin ? "Syllabus" : t("course")}
              </th>
              <th className="px-3 py-3 font-bold">{t("class")}</th>
              <th className="px-3 py-3 font-bold">{t("teacher")}</th>
              <th className="px-3 py-3 font-bold">
                {isAdmin ? "Reference materials" : t("materials")}
              </th>
              <th className="px-3 py-3 font-bold">{t("status")}</th>
              <th className="px-5 py-3 text-right font-bold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-8 text-center text-mute">
                  {list.length === 0
                    ? isAdmin
                      ? t("noSyllabusYetCreateTheFirst")
                      : t("noSyllabusAssignedYetYourAdmin")
                    : t("noCoursesMatchYourSearch")}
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
                      {isAdmin ? (
                        <p className="font-semibold">{course.title}</p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void openPreview(course)}
                          className="block max-w-full truncate text-left font-semibold text-brand hover:underline"
                        >
                          {course.title}
                        </button>
                      )}
                      <p className="line-clamp-1 text-[11px] text-mute">
                        {course.description || t("noDescriptionYet")}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 text-mute">
                  {course.className ?? t("allClasses")}
                </td>
                <td className="px-3 py-3 text-mute">
                  {course.teacherName ?? t("notAssigned")}
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {isAdmin ? (
                      <Badge tone={course.lessonCount > 0 ? "brand" : "neutral"}>
                        {course.lessonCount} material
                        {course.lessonCount === 1 ? "" : "s"}
                      </Badge>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void openPreview(course)}
                        title="Preview materials"
                        className="rounded-full transition-opacity hover:opacity-80"
                      >
                        <Badge tone={course.lessonCount > 0 ? "brand" : "neutral"}>
                          {course.lessonCount} material
                          {course.lessonCount === 1 ? "" : "s"}
                        </Badge>
                      </button>
                    )}
                    {(() => {
                      const href = safeExternalUrl(course.syllabusUrl);
                      return href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noreferrer"
                          title={course.syllabusName ?? t("syllabusPdf")}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-brand hover:underline"
                        >
                          <Icon name="file" className="h-3.5 w-3.5" />{t("syllabusPdf")}</a>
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
                        router.push(`/app/syllabus/${course.id}/edit`);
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
            isAdmin ? "syllabus items" : "courses"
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
              ? t("syllabusDetails")
              : t("courseDetails")
            : editingCourseId
              ? isAdmin
                ? t("editSyllabus")
                : t("editCourseMaterials")
              : isAdmin
                ? t("addSyllabus")
                : t("addCourse")
        }
        description={
          isFormPage
            ? isAdmin
              ? t("completeTheOutlineAttachTheOfficial")
              : t("setUpTheCourseShellThen")
            : editingCourseId
              ? isAdmin
                ? t("updateTheSyllabusOutlineAndReference")
                : t("updateTheCourseAndYourTeaching")
              : isAdmin
                ? t("setTheSyllabusOutlineThenAttach")
                : t("setUpTheCourseShellThen")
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
              ? t("backToSyllabus")
              : t("backToMyCourses")
            : t("cancel")
        }
        size="xl"
        submitLabel={
          editingCourseId
            ? isAdmin
              ? t("saveSyllabus")
              : t("saveCourse")
            : isAdmin
              ? t("createSyllabus")
              : t("createCourse")
        }
        submitting={submitting}
        onSubmit={saveCourse}
      >
        <div className="grid gap-5">
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-alt/40 p-4">
            {coverImage ? (
              <img
                src={coverImage}
                alt={isAdmin ? t("syllabusCoverPreview") : t("courseCoverPreview")}
                className="h-16 w-24 rounded-xl object-cover"
              />
            ) : (
              <span className="grid h-16 w-24 place-items-center rounded-xl bg-brand/10 text-brand">
                <Icon name="book" className="h-6 w-6" />
              </span>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button type="button"
                onClick={() => coverInputRef.current?.click()}
                disabled={compressing}
                className="btn btn-o px-3 py-2 text-xs disabled:opacity-60"
              >
                <Icon name="upload" className="h-3.5 w-3.5" />
                {compressing
                  ? t("compressing")
                  : isAdmin
                    ? t("uploadSyllabusCover")
                    : "Upload cover"}
              </button>
              {coverImage ? (
                <button type="button"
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
                t("coverImageHint")}
            </p>
          </div>

          <section className="rounded-2xl border border-line bg-alt/30 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">{t("syllabusDocumentPdf")}</h3>
                <p className="mt-0.5 text-xs text-mute">
                  {isAdmin
                    ? t("uploadSyllabusDocument")
                    : t("syllabusReadOnlyHint")}
                </p>
              </div>
              <Badge tone={syllabusUrl ? "green" : "neutral"}>
                {syllabusUrl ? "PDF attached" : "No file"}
              </Badge>
            </div>

            {syllabusUrl ? (
              <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
                  <Icon name="file" className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  {(() => {
                    const href = safeExternalUrl(syllabusUrl);
                    return href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate text-sm font-semibold hover:text-brand hover:underline"
                      >
                        {syllabusName || t("syllabusFileName")}
                      </a>
                    ) : (
                      <span className="truncate text-sm font-semibold">
                        {syllabusName || t("syllabusFileName")}
                      </span>
                    );
                  })()}
                  <p className="text-[11px] text-mute">
                    {syllabusInfo || "PDF stored securely"}
                  </p>
                </div>
                {isAdmin ? (
                  <button type="button"
                    onClick={() => {
                      setSyllabusUrl(null);
                      setSyllabusName("");
                      setSyllabusInfo("");
                    }}
                    className="btn btn-o px-3 py-2 text-xs"
                  >{t("remove")}</button>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-line bg-surface px-3 py-3 text-xs text-mute">
                {isAdmin
                  ? t("noSyllabusDocumentAttachedYetUpload")
                  : t("noSyllabusDocumentHasBeenAttached")}
              </p>
            )}

            {isAdmin ? (
              <>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button type="button"
                    onClick={() => syllabusInputRef.current?.click()}
                    disabled={uploadingSyllabus}
                    className="btn btn-o px-3 py-2 text-xs disabled:opacity-60"
                  >
                    <Icon name="upload" className="h-3.5 w-3.5" />
                    {uploadingSyllabus
                      ? t("uploading")
                      : syllabusUrl
                        ? t("replacePdf")
                        : t("uploadSyllabusPdf")}
                  </button>
                  <span className="text-[11px] text-mute">{t("pdfOnlyUpTo5Mb")}</span>
                </div>
                <input
                  ref={syllabusInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(event) =>
                    void handleSyllabusFile(event.target.files?.[0])
                  }
                />
              </>
            ) : null}
          </section>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <FormField
              label={isAdmin ? "Syllabus title" : "Course title"}
              placeholder={
                isAdmin
                  ? t("grade10Mathematics20262027")
                  : t("introductionToDataScience")
              }
              value={form.title}
              onChange={(event: any) =>
                setForm({ ...form, title: event.target.value })
              }
            />
            <FormSelect
              label={t("status")}
              hint={
                isAdmin
                  ? t("publishedSyllabusIsVisibleToAssigned")
                  : t("publishedCoursesAreVisibleToLearners")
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
            label={isAdmin ? "Syllabus description" : t("description")}
            hint={
              isAdmin
                ? t("explainTheScopeAndSequenceTeachers")
                : t("aShortSummaryShownOnThe")
            }
            value={form.description}
            rows={3}
            onChange={(event: any) =>
              setForm({ ...form, description: event.target.value })
            }
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormSelect
              label={t("class")}
              hint={
                isAdmin
                  ? t("leaveEmptyWhenTheSyllabusApplies")
                  : t("leaveEmptyWhenTheCourseIs")
              }
              options={[
                { label: t("allClasses"), value: "" },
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
                label={t("teacher")}
                hint={t("theTeacherUsesThisSyllabusAs")}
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
                <span className="font-bold text-ink">{t("syllabusOwnerAdmin")}</span>
                <p className="mt-1 text-xs">{t("useThisOutlineAsYourReference")}</p>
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
                    ? t("titlesAndLinksTeachersCanUse")
                    : t("pdfUploadGoogleDriveYoutubeCanva")}
                </p>
              </div>
              <Badge tone={materials.length > 0 ? "brand" : "neutral"}>
                {materials.length} added
              </Badge>
            </div>

            {materials.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-line bg-surface px-3 py-3 text-xs text-mute">
                {isAdmin
                  ? t("noReferenceMaterialsYetAddTitles")
                  : t("noMaterialsYetAddAtLeast")}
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
                        {summariseLink(t, material.url)}
                      </p>
                    </div>
                    <Badge tone={material.embedUrl ? "green" : "neutral"}>
                      {!material.url
                        ? t("noLink")
                        : material.embedUrl
                          ? t("embeddable")
                          : t("newTab")}
                    </Badge>
                    <button type="button"
                      aria-label={t("removeNamed", { name: material.title })}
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
                  <button type="button"
                    key={type}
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
                      ? t("week1SuggestedReading")
                      : t("week1IntroSlides")
                  }
                  value={materialTitle}
                  onChange={(event: any) => setMaterialTitle(event.target.value)}
                />
                {materialType === "PDF" ? (
                  <div>
                    <span className="mb-1.5 block text-sm font-bold">{t("pdfFile")}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button"
                        onClick={() => pdfInputRef.current?.click()}
                        className="btn btn-o px-3 py-2.5 text-xs"
                      >
                        <Icon name="upload" className="h-3.5 w-3.5" />
                        {materialFileName ? t("replacePdf") : t("choosePdf")}
                      </button>
                      <span className="text-xs text-mute">
                        {materialFileName || t("maxFileSize")}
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
                        ? t("canvaDesignLink")
                        : materialType === "GOOGLE_DRIVE"
                          ? t("driveLink")
                          : materialType === "YOUTUBE"
                            ? t("youtubeLink")
                            : t("materialLink")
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
                        ? t("shareSeeAllEmbedEditorLinks")
                        : materialType === "GOOGLE_DRIVE"
                          ? t("filesFoldersDocsSlidesSheetsAnd")
                          : undefined
                    }
                  />
                )}
              </div>

              {materialType === "PDF" && !isDataUrl(materialUrl) ? (
                <FormField
                  label={t("orLinkToAPdf")}
                  placeholder={t("httpsHandoutPdf")}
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
                        ? t("previewBelowThisIsHowLearners")
                        : t("opensInANewTabSo")}
                    </span>
                  </div>
                  {materialPreview.embedUrl ? (
                    previewSrc ? (
                      <iframe
                        src={previewSrc}
                        title={t("materialPreview")}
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
                      <p className="px-1 py-6 text-center text-xs text-mute">{t("preparingThePdfPreview")}</p>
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
                    ? t("detectedAs", {
                        provider: PROVIDER_LABEL[materialPreview.provider] ?? "",
                      })
                    : t("pasteALinkToSeeWhich")}
                </p>
                <button type="button"
                  onClick={addMaterial}
                  className="btn btn-o px-3 py-2 text-xs"
                >
                  <Icon name="plus" className="h-3.5 w-3.5" />
                  {isAdmin ? t("addReferenceMaterial") : "Add material"}
                </button>
              </div>
            </div>
          </section>
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
      </FormModal>

      <FormModal
        open={previewCourse !== null}
        title={previewCourse?.title ?? ""}
        description={t("materials")}
        onClose={() => {
          setPreviewCourse(null);
          setPreviewDetail(null);
          setPreviewError(null);
        }}
        cancelLabel="Close"
        size="xl"
      >
        {previewLoading ? (
          <p className="text-sm text-mute" aria-busy="true">
            Loading materials…
          </p>
        ) : null}
        {previewError ? (
          <p className="text-sm text-red-500">{previewError}</p>
        ) : null}
        {previewDetail ? (
          <div className="grid gap-4">
            <div className="rounded-xl border border-line bg-alt/40 p-4">
              <div className="flex items-start gap-3">
                {previewCourse?.imageUrl ? (
                  <img
                    src={previewCourse.imageUrl}
                    alt=""
                    className="h-14 w-20 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <span className="grid h-14 w-20 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
                    <Icon name="book" className="h-5 w-5" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold">
                    {previewCourse?.title ?? previewDetail.className ?? "Course"}
                  </p>
                  <p className="mt-1 text-sm text-mute">
                    {previewDetail.description ||
                      previewCourse?.description ||
                      "No description yet."}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge tone={previewDetail.status === "PUBLISHED" ? "green" : "sun"}>
                      {previewDetail.status === "PUBLISHED" ? "Published" : "Draft"}
                    </Badge>
                    <Badge tone="neutral">
                      {previewDetail.className ?? "All classes"}
                    </Badge>
                    <Badge tone="brand">
                      {previewDetail.materials.length} material
                      {previewDetail.materials.length === 1 ? "" : "s"}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>
            {previewDetail.materials.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line bg-alt/40 px-4 py-6 text-center text-sm text-mute">
                {t("noMaterialsYetAddAtLeast")}
              </p>
            ) : (
              <ul className="grid gap-3">
                {previewDetail.materials.map((material, index) => (
                  <TeacherMaterialReviewItem
                    key={material.id}
                    material={material}
                    index={index}
                  />
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </FormModal>

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={`Delete ${deleteTarget?.title ?? (isAdmin ? "syllabus" : "course")}?`}
        description={
          <>
            This removes{" "}
            <strong>
              {deleteTarget?.title ?? (isAdmin ? "the syllabus" : "the course")}
            </strong>{" "}
            together with its {deleteTarget?.lessonCount ?? 0}{" "}
            {isAdmin ? "reference material(s)" : "material(s)"}. This action
            cannot be undone.
          </>
        }
        confirmLabel={isAdmin ? "Delete syllabus" : "Delete course"}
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
            setNotice(isAdmin ? t("syllabusDeleted") : t("courseDeleted"));
            setDeleteTarget(null);
          } catch (deleteError: any) {
            setError(
              deleteError?.message ??
                (isAdmin
                  ? t("failedToDeleteTheSyllabus")
                  : t("failedToDeleteTheCourse")),
            );
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}

function TeacherMaterialReviewItem({
  material,
  index,
}: {
  material: CourseMaterial;
  index: number;
}) {
  const raw = material.url ?? material.embedUrl ?? "";
  const isUpload = isDataUrl(raw);
  const blobUrl = usePdfPreviewUrl(isUpload ? raw : null);
  const resolved = raw
    ? resolveMaterialLink({ url: raw, type: material.type })
    : null;
  const embed = material.embedUrl ?? resolved?.embedUrl ?? null;
  const isDataEmbed = Boolean(embed?.startsWith("data:"));
  const embedSrc = isDataEmbed ? blobUrl : safeEmbedUrl(embed);
  const href = isUpload ? blobUrl : safeExternalUrl(raw);
  const canEmbed =
    Boolean(embedSrc) &&
    (isUpload ||
      isDataEmbed ||
      Boolean(material.embedUrl) ||
      resolved?.provider === "pdf" ||
      resolved?.provider === "youtube" ||
      resolved?.provider === "canva" ||
      resolved?.provider === "google-drive");

  return (
    <li className="rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
            <Icon name={MATERIAL_ICON[material.type]} className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="block truncate text-sm font-semibold text-brand hover:underline"
              >
                {index + 1}. {material.title}
              </a>
            ) : (
              <p className="truncate text-sm font-semibold">
                {index + 1}. {material.title}
              </p>
            )}
            <p className="mt-0.5 truncate text-[11px] text-mute">
              {MATERIAL_TYPE_LABEL[material.type]}
              {resolved?.provider ? ` · ${PROVIDER_LABEL[resolved.provider]}` : ""}
            </p>
          </div>
        </div>
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="btn btn-o inline-flex shrink-0 items-center gap-1.5 px-3 py-2 text-xs"
          >
            <Icon name="arrow" className="h-3.5 w-3.5" />
            Open
          </a>
        ) : null}
      </div>
      {material.description ? (
        <p className="mt-3 text-sm text-mute">{material.description}</p>
      ) : null}
      {canEmbed && embedSrc ? (
        <iframe
          src={embedSrc}
          title={`${material.title} preview`}
          loading="lazy"
          allowFullScreen
          className="mt-3 h-[420px] w-full rounded-xl border border-line bg-white"
        />
      ) : null}
    </li>
  );
}

function isDataUrl(url: string | null | undefined): boolean {
  return typeof url === "string" && url.startsWith("data:");
}

function summariseLink(
  t: (key: string) => string,
  url: string | null | undefined,
): string {
  if (!url) return t("noLink");
  if (isDataUrl(url)) return t("uploadedFile");
  return url.length > 72 ? `${url.slice(0, 69)}…` : url;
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
