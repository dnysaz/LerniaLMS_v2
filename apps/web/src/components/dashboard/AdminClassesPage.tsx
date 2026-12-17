"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { useAuth } from "@/lib/auth";
import { classesApi, idCodesApi, subscriptionsApi, uploadsApi, usersApi } from "@/lib/api";
import {
  compressImageToWebp,
  formatBytes,
  ImageCompressionError,
} from "@/lib/image";
import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { FormModal } from "@/components/ui/FormModal";
import { useFormDraft } from "@/hooks/useFormDraft";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { previewIdPattern } from "./IdPatternBuilderModal";
import {
  ActionButton,
  EmptyHint,
  FormField,
  FormSelect,
  FormTextarea,
  Pager,
  RowActions,
  TableShell,
  ToggleRow,
  Toolbar,
} from "./PageKit";
import { Badge, SectionCard, StatCard } from "./Primitives";
import {
  capacityLabel,
  type SchoolClass,
  type SchoolUser,
} from "./adminSchoolUtils";

const ADMIN_ROLE = "ADMIN" as const;

const EMPTY_FORM = {
  name: "",
  description: "",
  maxStudents: "",
  isActive: true,
  homeroomTeacherId: "",
  teacherIds: [] as string[],
  scheduleDays: [] as number[],
};

const WEEKDAY_OPTIONS = [
  { value: 1, labelKey: "dayMon" },
  { value: 2, labelKey: "dayTue" },
  { value: 3, labelKey: "dayWed" },
  { value: 4, labelKey: "dayThu" },
  { value: 5, labelKey: "dayFri" },
  { value: 6, labelKey: "daySat" },
  { value: 7, labelKey: "daySun" },
] as const;

export function AdminClassesPage() {
  const t = useTranslations("dashboard.adminClassesPage");
  const ts = useTranslations("dashboard.shared");
  const { accessToken: token } = useAuth();
  const [classes, setClasses] = useState<SchoolClass[] | null>(null);
  const [teachers, setTeachers] = useState<SchoolUser[]>([]);
  // The active package is the real limit for students, so the class capacity
  // field and the seats card follow the package, not the class inputs.
  const [planLimit, setPlanLimit] = useState<{
    planName: string;
    limit: number;
  } | null>(null);
  const [studentIdPattern, setStudentIdPattern] = useState("");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageInfo, setImageInfo] = useState("");
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SchoolClass | null>(null);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { clearDraft, draftSavedLabel } = useFormDraft(
    formOpen && !editingId ? "draft:admin-classes:create" : null,
    form,
    setForm,
  );

  async function refreshClasses() {
    if (!token) return;
    const [classesRes, teachersRes, subscription, patternsRes]: any = await Promise.all([
      classesApi.list(token, { limit: 100 }),
      usersApi.list(token, { role: "TEACHER", limit: 100 }),
      subscriptionsApi.current(token).catch(() => null),
      idCodesApi.patterns(token).catch(() => null),
    ]);
    if (Array.isArray(classesRes?.items)) setClasses(classesRes.items);
    if (Array.isArray(teachersRes?.items)) setTeachers(teachersRes.items);
    setStudentIdPattern(patternsRes?.student ?? "");
    setPlanLimit(
      subscription?.plan?.maxStudents != null
        ? {
            planName: subscription.plan.name,
            limit: subscription.plan.maxStudents,
          }
        : null,
    );
  }

  useEffect(() => {
    if (!token) return;
    refreshClasses().catch(() => setClasses(null));
  }, [token]);

  const list = classes ?? [];
  // Suspended teachers cannot take new classes, but an existing assignment
  // stays selectable so editing another field does not silently clear it.
  const teacherOptions = teachers.filter(
    (teacher) =>
      teacher.status !== "SUSPENDED" ||
      teacher.id === form.homeroomTeacherId ||
      form.teacherIds.includes(teacher.id),
  );
  const filtered = list.filter((classroom) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      classroom.name.toLowerCase().includes(term) ||
      classroom.code.toLowerCase().includes(term) ||
      (classroom.homeroomTeacherName ?? "").toLowerCase().includes(term)
    );
  });

  const totalStudents = list.reduce((total, c) => total + c.studentCount, 0);
  const activeClasses = list.filter((c) => c.isActive).length;
  const totalCapacity = list.reduce(
    (total, c) => total + (c.maxStudents ?? c.studentCount),
    0,
  );
  const seatsAvailable = planLimit
    ? Math.max(0, planLimit.limit - totalStudents)
    : Math.max(0, totalCapacity - totalStudents);
  const planQuotaFull = planLimit !== null && totalStudents >= planLimit.limit;

  function resetForm() {
    setForm(EMPTY_FORM);
    setImageUrl(null);
    setImageInfo("");
    setEditingId(null);
    setError(null);
  }

  function openCreate() {
    resetForm();
    setNotice(null);
    setFormOpen(true);
  }

  function openEdit(classroom: SchoolClass) {
    setEditingId(classroom.id);
    setForm({
      name: classroom.name,
      description: classroom.description ?? "",
      maxStudents: classroom.maxStudents ? String(classroom.maxStudents) : "",
      isActive: classroom.isActive,
      homeroomTeacherId: classroom.homeroomTeacherId ?? "",
      teacherIds: classroom.teacherIds ?? [],
      scheduleDays: classroom.scheduleDays ?? [],
    });
    setImageUrl(classroom.imageUrl);
    setImageInfo(classroom.imageUrl ? t("currentClassImage") : "");
    setError(null);
    setNotice(null);
    setFormOpen(true);
  }

  async function handleImageFile(file: File | undefined) {
    if (!file || !token) return;
    setCompressing(true);
    setError(null);
    try {
      const result = await compressImageToWebp(file);
      const uploaded = await uploadsApi.uploadImage(token, result.dataUrl, "cover");
      setImageUrl(uploaded.url);
      setImageInfo(
        `${result.width}×${result.height} · ${formatBytes(result.size)} WebP`,
      );
    } catch (uploadError) {
      setError(
        uploadError instanceof ImageCompressionError
          ? uploadError.message
          : uploadError instanceof Error
            ? uploadError.message
            : t("failedToProcessTheClassImage"),
      );
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function saveClass() {
    if (!token) return;
    if (form.name.trim().length < 2) {
      setError(t("classNameIsRequired"));
      return;
    }

    const maxStudents = form.maxStudents.trim()
      ? Number(form.maxStudents)
      : null;

    if (maxStudents !== null && (!Number.isFinite(maxStudents) || maxStudents < 1)) {
      setError(t("maximumStudentsMustBeAPositive"));
      return;
    }

    if (planLimit && maxStudents !== null && maxStudents > planLimit.limit) {
      setError(
        t("planStudentLimit", {
          plan: planLimit.planName,
          limit: planLimit.limit,
        }),
      );
      return;
    }

    if (editingId && maxStudents !== null) {
      const currentRoster = list.find((c) => c.id === editingId)?.studentCount ?? 0;
      if (maxStudents < currentRoster) {
        setError(t("maxStudentsBelowRoster", { count: currentRoster }));
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const body = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        imageUrl,
        maxStudents,
        isActive: form.isActive,
        homeroomTeacherId: form.homeroomTeacherId || null,
        teacherIds: form.teacherIds ?? [],
        scheduleDays: form.scheduleDays ?? [],
      };

      if (editingId) {
        await classesApi.update(token, editingId, body);
        setNotice(t("classUpdated"));
      } else {
        await classesApi.create(token, body);
        clearDraft();
        setNotice(t("classCreatedYouCanNowAdd"));
      }

      await refreshClasses();
      setFormOpen(false);
      resetForm();
    } catch (saveError: any) {
      setError(saveError?.message ?? t("failedToSaveTheClass"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title={t("classes")}
      subtitle={t("createTheDynamicClassesThatStudents")}
      actions={
        <ActionButton icon="plus" onClick={openCreate}>{t("addClass")}</ActionButton>
      }
    >
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error && !formOpen ? <p className="text-sm text-red-500">{error}</p> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("classes"),
            value: String(list.length),
            caption: t("activeCount", { count: activeClasses }),
            icon: "school",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("studentsPlaced"),
            value: String(totalStudents),
            caption: t("acrossAllClasses"),
            icon: "users",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: t("seatsAvailable"),
            value: String(seatsAvailable),
            caption: planLimit
              ? t("basedOnPlanLimit", { plan: planLimit.planName })
              : t("basedOnClassLimits"),
            icon: "inbox",
            tone: planQuotaFull ? "red" : "green",
          }}
        />
        <StatCard
          stat={{
            label: t("teachers"),
            value: String(teachers.length),
            caption: t("availableAsHomeroom"),
            icon: "user",
            tone: "sun",
          }}
        />
      </div>

      {planQuotaFull && planLimit ? (
        <EmptyHint tone="danger">
          {t("planQuotaFull", {
            plan: planLimit.planName,
            used: totalStudents,
            limit: planLimit.limit,
          })}
        </EmptyHint>
      ) : null}

      <EmptyHint>
        {studentIdPattern && previewIdPattern(studentIdPattern) ? (
          <>
            {t("classesMustBeCreatedHintCustom")}{" "}
            <strong>{previewIdPattern(studentIdPattern)}</strong>.
          </>
        ) : (
          <>
            {t("classesMustBeCreatedHint")}{" "}
            <strong>std-{"<class-code>"}-001</strong>.
          </>
        )}
      </EmptyHint>

      <SectionCard
        title={t("schoolClasses")}
        description={t("manageClassDetailsCapacityVisibilityAnd")}
        bodyClassName="p-0"
      >
        <Toolbar
          placeholder={t("searchClassNameCodeOrTeacher")}
          value={search}
          onChange={(event: any) => setSearch(event.target.value)}
        />
        <TableShell minWidth={900}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">{t("class")}</th>
              <th className="px-3 py-3 font-bold">{t("students")}</th>
              <th className="px-3 py-3 font-bold">{t("homeroomTeacher")}</th>
              <th className="px-3 py-3 font-bold">{t("status")}</th>
              <th className="px-5 py-3 text-right font-bold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-mute">
                  {list.length === 0
                    ? t("noClassesYetCreateYourFirst")
                    : t("noClassesMatchYourSearch")}
                </td>
              </tr>
            ) : null}
            {filtered.map((classroom) => (
              <tr key={classroom.id}>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    {classroom.imageUrl ? (
                      <img
                        src={classroom.imageUrl}
                        alt=""
                        className="h-11 w-11 rounded-xl object-cover"
                      />
                    ) : (
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                        <Icon name={"school"} className="h-5 w-5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold">{classroom.name}</p>
                      <p className="text-[11px] text-mute">
                        Code: {classroom.code}
                        {classroom.description
                          ? ` · ${classroom.description}`
                          : ""}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3">
                  <Badge
                    tone={
                      classroom.maxStudents !== null &&
                      classroom.studentCount >= classroom.maxStudents
                        ? "red"
                        : "neutral"
                    }
                  >
                    {capacityLabel(ts, classroom)}
                  </Badge>
                </td>
                <td className="px-3 py-3 text-mute">
                  {classroom.homeroomTeacherName ?? t("notAssigned")}
                  {classroom.teacherNames && classroom.teacherNames.length > 0 ? (
                    <span className="mt-1 block text-[11px]">
                      {t("subjectTeachersLabel")}: {classroom.teacherNames.join(", ")}
                    </span>
                  ) : null}
                </td>
                <td className="px-3 py-3">
                  <Badge tone={classroom.isActive ? "green" : "neutral"}>
                    {classroom.isActive ? t("active") : "Inactive"}
                  </Badge>
                </td>
                <td className="px-5 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <Link
                      href={`/app/classes/${classroom.id}`}
                      className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold hover:bg-alt"
                    >{t("dailyReport")}</Link>
                    <RowActions
                      editLabel={ts("editName", { name: classroom.name })}
                      deleteLabel={ts("deleteName", { name: classroom.name })}
                      onEditClick={() => openEdit(classroom)}
                      onDeleteClick={() => setDeleteTarget(classroom)}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
        <Pager
          range={t("pagerRange", { shown: filtered.length, total: list.length })}
        />
      </SectionCard>

      <FormModal
        open={formOpen}
        title={editingId ? "Edit class" : t("addClass")}
        description={
          editingId
            ? t("updateClassDetailsRenamingTheClass")
            : t("createAClassBeforeAssigningStudents")
        }
        onClose={() => {
          setFormOpen(false);
          resetForm();
        }}
        size="lg"
        submitLabel={editingId ? "Save changes" : "Create class"}
        submitting={submitting}
        draftSavedLabel={draftSavedLabel}
        onSubmit={saveClass}
      >
        <div className="grid gap-4">
          <FormField
            label={t("className")}
            placeholder={t("class7a")}
            value={form.name}
            onChange={(event: any) =>
              setForm({ ...form, name: event.target.value })
            }
          />
          <FormTextarea
            label={t("description")}
            value={form.description}
            rows={3}
            onChange={(event: any) =>
              setForm({ ...form, description: event.target.value })
            }
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={t("maximumStudents")}
              hint={
                planLimit
                  ? t("planStudentLimit", {
                      plan: planLimit.planName,
                      limit: planLimit.limit,
                    })
                  : t("leaveEmptyForNoLimit")
              }
              type="number"
              placeholder={planLimit ? String(planLimit.limit) : "32"}
              max={planLimit ? planLimit.limit : 1000}
              value={form.maxStudents}
              onChange={(event: any) =>
                setForm({ ...form, maxStudents: event.target.value })
              }
            />
            <FormSelect
              label={t("homeroomTeacher")}
              options={[
                { label: t("assignLater"), value: "" },
                ...teacherOptions.map((teacher) => ({
                  label:
                    teacher.status === "SUSPENDED"
                      ? t("teacherSuspendedOption", { name: teacher.name })
                      : teacher.name,
                  value: teacher.id,
                })),
              ]}
              value={form.homeroomTeacherId}
              onChange={(event: any) =>
                setForm({ ...form, homeroomTeacherId: event.target.value })
              }
            />
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-bold">{t("subjectTeachersLabel")}</span>
            <p className="mb-2 text-xs text-mute">{t("subjectTeachersHint")}</p>
            {teacherOptions.length === 0 ? (
              <EmptyHint>{t("noTeachersAvailable")}</EmptyHint>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {teacherOptions.map((teacher) => {
                  const checked = form.teacherIds.includes(teacher.id);
                  return (
                    <label
                      key={teacher.id}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-bg px-4 py-2.5"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold">
                          {teacher.name}
                        </span>
                        {teacher.status === "SUSPENDED" ? (
                          <span className="mt-0.5 block text-xs text-mute">
                            {t("teacherSuspendedOption", { name: "" }).replace(
                              /^\s*[—-]\s*/,
                              "",
                            ) || teacher.status}
                          </span>
                        ) : null}
                      </span>
                      <span className="relative shrink-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) => {
                            const next = event.target.checked
                              ? [...form.teacherIds, teacher.id]
                              : form.teacherIds.filter((id) => id !== teacher.id);
                            setForm({ ...form, teacherIds: next });
                          }}
                          className="peer sr-only"
                        />
                        <span className="block h-6 w-11 rounded-full bg-line transition-colors peer-checked:bg-brand" />
                        <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-bold">{t("classDays")}</span>
            <p className="mb-2 text-xs text-mute">{t("daysThisClassMeetsDailyActivity")}</p>
            <div className="flex flex-wrap gap-2">
              {WEEKDAY_OPTIONS.map((day) => {
                const selected = (form.scheduleDays ?? []).includes(day.value);
                return (
                  <button
                    key={day.value}
                    type="button"
                    onClick={() => {
                      const current = form.scheduleDays ?? [];
                      setForm({
                        ...form,
                        scheduleDays: selected
                          ? current.filter((value) => value !== day.value)
                          : [...current, day.value].sort((a, b) => a - b),
                      });
                    }}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                      selected
                        ? "border-transparent bg-brand text-white"
                        : "border-line hover:bg-alt"
                    }`}
                  >
                    {t(day.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-bold">{t("classImageOptional")}</span>
            <div className="flex flex-wrap items-center gap-3">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={t("classPreview")}
                  className="h-16 w-16 rounded-xl object-cover"
                />
              ) : (
                <span className="grid h-16 w-16 place-items-center rounded-xl bg-brand/10 text-brand">
                  <Icon name={"school"} className="h-6 w-6" />
                </span>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={compressing}
                  className="btn btn-o px-3 py-2 text-xs disabled:opacity-60"
                >
                  <Icon name="upload" className="h-3.5 w-3.5" />
                  {compressing ? "Compressing…" : "Upload image"}
                </button>
                {imageUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrl(null);
                      setImageInfo("");
                    }}
                    className="btn btn-o px-3 py-2 text-xs"
                  >{t("remove")}</button>
                ) : null}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => void handleImageFile(event.target.files?.[0])}
              />
            </div>
            <p className="mt-1.5 text-xs text-mute">
              {imageInfo ||
                "PNG, JPG, or WebP up to 512 KB. Compressed to WebP under 96 KB. A class icon is used when empty."}
            </p>
          </div>

          <ToggleRow
            label={t("activeClass")}
            description={t("inactiveClassesStayVisibleButCannot")}
            checked={form.isActive}
            onChange={(event: any) =>
              setForm({ ...form, isActive: event.target.checked })
            }
          />
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
      </FormModal>

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={t("deleteClassTitle", { name: deleteTarget?.name ?? t("class") })}
        description={
          <>{t("thisRemoves")}<strong>{deleteTarget?.name ?? t("theClass")}</strong>{t("studentsInClassKept")}
          </>
        }
        confirmLabel={ts("deleteClass")}
        loading={deleting}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!token || !deleteTarget) return;
          setDeleting(true);
          setError(null);
          try {
            await classesApi.remove(token, deleteTarget.id);
            await refreshClasses();
            setNotice(t("classDeletedAffectedStudentsAreNow"));
            setDeleteTarget(null);
          } catch (deleteError: any) {
            setError(deleteError?.message ?? t("failedToDeleteTheClass"));
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}
