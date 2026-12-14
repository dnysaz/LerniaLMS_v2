"use client";

import { CopyEmailButton } from "@/components/ui/CopyEmailButton";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth";
import { classesApi, subscriptionsApi, usersApi } from "@/lib/api";
import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { FormModal } from "@/components/ui/FormModal";
import { useFormDraft } from "@/hooks/useFormDraft";
import {
  downloadAccountSheetPdf,
  firstPasswordFor,
  loadAllSchoolAccounts,
  schoolPortalUrl,
} from "@/lib/accountSheetPdf";
import { ImageCompressionError, compressImageToWebp } from "@/lib/image";
import { RoleDashboardPage } from "./RoleDashboardPage";
import {
  ActionButton,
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
import {
  isValidEmail,
  statusLabel,
  statusTone,
  type SchoolClass,
  type SchoolUser,
} from "./adminSchoolUtils";

const ADMIN_ROLE = "ADMIN" as const;

export function AdminTeachersPage() {
  const t = useTranslations("dashboard.adminTeachersPage");
  const ts = useTranslations("dashboard.shared");
  const { accessToken: token, user } = useAuth();
  const [teachers, setTeachers] = useState<SchoolUser[] | null>(null);
  const [teacherTotal, setTeacherTotal] = useState(0);
  const [maxTeachers, setMaxTeachers] = useState<number | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    classIds: [] as string[],
    subjectClassIds: [] as string[],
  });
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [editing, setEditing] = useState<SchoolUser | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    status: "ACTIVE",
    preferredLocale: "id",
    avatarUrl: "",
    phone: "",
    bio: "",
    address: "",
    previousSchool: "",
    entryYear: "",
    classIds: [] as string[],
    subjectClassIds: [] as string[],
  });
  const editFileRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [assignTarget, setAssignTarget] = useState<SchoolUser | null>(null);
  const [assigningClassId, setAssigningClassId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SchoolUser | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [resetTarget, setResetTarget] = useState<SchoolUser | null>(null);
  const [resetting, setResetting] = useState(false);
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);

  // Drafts use the account id so a draft from another school (or an older
  // session) never restores class ids that this school cannot use.
  const draftKey = user?.id ? `draft:admin-teachers:create:${user.id}` : null;

  const { clearDraft, draftSavedLabel } = useFormDraft(
    createOpen ? draftKey : null,
    createForm,
    setCreateForm,
  );

  async function refresh() {
    if (!token) return;
    const [teachersRes, classesRes, subscription]: any = await Promise.all([
      usersApi.list(token, { role: "TEACHER", limit: 100 }),
      classesApi.list(token, { limit: 100 }),
      subscriptionsApi.current(token).catch(() => null),
    ]);
    if (Array.isArray(teachersRes?.items)) setTeachers(teachersRes.items);
    if (typeof teachersRes?.total === "number") {
      setTeacherTotal(teachersRes.total);
    }
    setMaxTeachers(subscription?.plan?.maxTeachers ?? null);
    if (Array.isArray(classesRes?.items)) setClasses(classesRes.items);
  }

  useEffect(() => {
    if (!token) return;
    refresh().catch(() => setTeachers(null));
  }, [token]);

  async function exportAccountsPdf() {
    if (!token) return;
    setExporting(true);
    try {
      const accounts = await loadAllSchoolAccounts(token, "TEACHER");
      if (accounts.length === 0) {
        toast.error(ts("noAccountsToExport"));
        return;
      }

      await downloadAccountSheetPdf({
        token,
        user,
        title: ts("pdfTitleTeachers"),
        filename: `akun-guru-${new Date().toISOString().slice(0, 10)}.pdf`,
        portalUrl: schoolPortalUrl(user?.schoolSlug, "teacher"),
        labels: {
          no: ts("pdfNo"),
          name: t("fullName"),
          email: t("email"),
          firstPassword: ts("pdfFirstPassword"),
          status: t("status"),
          loginAt: ts("pdfLoginAt"),
          passwordChanged: ts("pdfPasswordChanged"),
        },
        rows: accounts.map((account) => ({
          name: account.name,
          email: account.email,
          firstPassword: account.mustChangePassword
            ? firstPasswordFor(account.createdAt)
            : "",
          status: statusLabel(ts, account.status),
        })),
      });
      toast.success(ts("exportPdfDone"));
    } catch (exportError: any) {
      toast.error(exportError?.message ?? ts("exportPdfFailed"));
    } finally {
      setExporting(false);
    }
  }

  const list = teachers ?? [];
  // No subscription means no limit here, the same rule the API uses.
  const teacherLimit = maxTeachers;
  const teacherQuotaFull =
    teacherLimit !== null && teacherTotal >= teacherLimit;
  const filtered = list.filter((teacher) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    const homeroomNames = classes
      .filter((classroom) => classroom.homeroomTeacherId === teacher.id)
      .map((classroom) => classroom.name)
      .join(" ");
    const subjectNames = classes
      .filter((classroom) => classroom.teacherIds?.includes(teacher.id))
      .map((classroom) => classroom.name)
      .join(" ");
    return (
      teacher.name.toLowerCase().includes(term) ||
      teacher.email.toLowerCase().includes(term) ||
      (teacher.teacherCode ?? "").toLowerCase().includes(term) ||
      homeroomNames.toLowerCase().includes(term) ||
      subjectNames.toLowerCase().includes(term)
    );
  });

  const homeroomTeachers = list.filter((teacher) =>
    classes.some((classroom) => classroom.homeroomTeacherId === teacher.id),
  ).length;
  const subjectTeachers = list.filter((teacher) =>
    classes.some((classroom) => classroom.teacherIds?.includes(teacher.id)),
  ).length;
  const teachersWithoutClass = list.filter(
    (teacher) =>
      !classes.some(
        (classroom) =>
          classroom.homeroomTeacherId === teacher.id ||
          classroom.teacherIds?.includes(teacher.id),
      ),
  ).length;
  const unassignedClasses = classes.filter(
    (classroom) => !classroom.homeroomTeacherId,
  ).length;

  function openCreate() {
    setCreateForm({ name: "", classIds: [], subjectClassIds: [] });
    setError(null);
    setCreateOpen(true);
  }

  function openEdit(teacher: SchoolUser) {
    setEditing(teacher);
    setEditForm({
      name: teacher.name ?? "",
      email: teacher.email ?? "",
      status: teacher.status || "INVITED",
      preferredLocale: teacher.preferredLocale || "id",
      avatarUrl: teacher.avatarUrl ?? "",
      phone: teacher.phone ?? "",
      bio: teacher.bio ?? "",
      address: teacher.address ?? "",
      previousSchool: teacher.previousSchool ?? "",
      entryYear: teacher.entryYear != null ? String(teacher.entryYear) : "",
      classIds: classes
        .filter((classroom) => classroom.homeroomTeacherId === teacher.id)
        .map((classroom) => classroom.id),
      subjectClassIds: classes
        .filter((classroom) => classroom.teacherIds?.includes(teacher.id))
        .map((classroom) => classroom.id),
    });
    setError(null);
  }

  function setEdit<K extends keyof typeof editForm>(
    key: K,
    value: (typeof editForm)[K],
  ) {
    setEditForm((current) => ({ ...current, [key]: value }));
  }

  function toggleEditClass(classId: string, checked: boolean) {
    setEditForm((current) => ({
      ...current,
      classIds: checked
        ? [...current.classIds, classId]
        : current.classIds.filter((id) => id !== classId),
    }));
  }

  function toggleEditSubjectClass(classId: string, checked: boolean) {
    setEditForm((current) => ({
      ...current,
      subjectClassIds: checked
        ? [...current.subjectClassIds, classId]
        : current.subjectClassIds.filter((id) => id !== classId),
    }));
  }

  async function onEditPhotoChange(file?: File | null) {
    if (!file) return;
    try {
      const result = await compressImageToWebp(file);
      setEdit("avatarUrl", result.dataUrl);
    } catch (photoError) {
      toast.error(
        photoError instanceof ImageCompressionError
          ? photoError.message
          : ts("imageCouldNotBeProcessed"),
      );
    } finally {
      if (editFileRef.current) editFileRef.current.value = "";
    }
  }

  function toggleCreateClass(classId: string, checked: boolean) {
    setCreateForm((current) => ({
      ...current,
      classIds: checked
        ? [...current.classIds, classId]
        : current.classIds.filter((id) => id !== classId),
    }));
  }

  function toggleCreateSubjectClass(classId: string, checked: boolean) {
    setCreateForm((current) => ({
      ...current,
      subjectClassIds: checked
        ? [...current.subjectClassIds, classId]
        : current.subjectClassIds.filter((id) => id !== classId),
    }));
  }

  async function toggleClassAssignment(
    classroom: SchoolClass,
    checked: boolean,
    role: "homeroom" | "subject" = "homeroom",
  ) {
    if (!token || !assignTarget) return;
    setAssigningClassId(classroom.id);
    setError(null);
    try {
      if (role === "homeroom") {
        await classesApi.update(token, classroom.id, {
          homeroomTeacherId: checked ? assignTarget.id : null,
        });
      } else {
        const next = checked
          ? [...new Set([...(classroom.teacherIds ?? []), assignTarget.id])]
          : (classroom.teacherIds ?? []).filter((id) => id !== assignTarget.id);
        await classesApi.update(token, classroom.id, { teacherIds: next });
      }
      await refresh();
      toast.success(
        checked
          ? t("classAssignedToTeacher", {
              class: classroom.name,
              name: assignTarget.name,
            })
          : t("classUnassignedFromTeacher", {
              class: classroom.name,
              name: assignTarget.name,
            }),
      );
    } catch (assignError: any) {
      setError(assignError?.message ?? t("failedToUpdateTheClassAssignment"));
    } finally {
      setAssigningClassId(null);
    }
  }

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title={t("teachers")}
      subtitle={t("createTeacherAccountsAndAssignThem")}
      actions={
        <>
        <ActionButton
          icon="download"
          variant="outline"
          onClick={() => void exportAccountsPdf()}
          disabled={exporting || list.length === 0}
        >
          {exporting ? ts("exportingPdf") : ts("exportPdf")}
        </ActionButton>
        <ActionButton
          icon="plus"
          onClick={openCreate}
          disabled={teacherQuotaFull}
          title={
            teacherQuotaFull
              ? t("quotaReached", { used: teacherTotal, limit: teacherLimit })
              : undefined
          }
        >
          {t("addTeacher")}
        </ActionButton>
        </>
      }
    >
      {error && !assignTarget && !createOpen && editing === null ? (
        <p className="text-sm text-red-500">{error}</p>
      ) : null}

      {teacherQuotaFull ? (
        <EmptyHint tone="danger">
          {t("quotaReached", { used: teacherTotal, limit: teacherLimit })}
        </EmptyHint>
      ) : null}

      <EmptyHint>
        {t("newTeacherAccountsTemporaryPassword")}
      </EmptyHint>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard
          stat={{
            label: t("teachers"),
            value: String(list.length),
            caption: "total accounts",
            icon: "user",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("homeroomTeachers"),
            value: String(homeroomTeachers),
            caption: t("withAtLeastOneClass"),
            icon: "school",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: t("subjectTeacherLabel"),
            value: String(subjectTeachers),
            caption: t("assignedLabel"),
            icon: "user",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: t("teachersWithoutClass"),
            value: String(teachersWithoutClass),
            caption: t("waitingForAClass"),
            icon: "clock",
            tone: "sun",
          }}
        />
        <StatCard
          stat={{
            label: t("classesWithoutHomeroom"),
            value: String(unassignedClasses),
            caption: "need a teacher",
            icon: "inbox",
            tone: "violet",
          }}
        />
      </div>

      <SectionCard
        title={t("teacherAccounts")}
        description={t("createTeachersFirstThenUseAssign")}
        bodyClassName="p-0"
      >
        <Toolbar
          placeholder={t("searchNameEmailOrClass")}
          value={search}
          onChange={(event: any) => setSearch(event.target.value)}
        />
        <TableShell minWidth={960}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">{t("teacher")}</th>
              <th className="px-3 py-3 font-bold">{t("assignedClasses")}</th>
              <th className="px-3 py-3 font-bold">{t("status")}</th>
              <th className="px-5 py-3 text-right font-bold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-mute">
                  {list.length === 0
                    ? t("noTeacherAccountsYetAddA")
                    : t("noTeachersMatchYourSearch")}
                </td>
              </tr>
            ) : null}
            {filtered.map((teacher) => {
              const homeroomClasses = classes.filter(
                (classroom) => classroom.homeroomTeacherId === teacher.id,
              );
              const subjectClasses = classes.filter((classroom) =>
                classroom.teacherIds?.includes(teacher.id),
              );
              return (
                <tr key={teacher.id}>
                  <td className="px-5 py-3">
                    <p className="font-semibold">{teacher.name}</p>
                    <div className="flex items-center gap-1">
                      <p className="text-[11px] text-mute">{teacher.email}</p>
                      <CopyEmailButton email={teacher.email} />
                    </div>
                    {teacher.teacherCode ? (
                      <code className="mt-1 inline-block rounded-lg bg-alt px-2 py-1 text-[11px] font-semibold">
                        {teacher.teacherCode}
                      </code>
                    ) : null}
                  </td>
                  <td className="px-3 py-3">
                    {homeroomClasses.length === 0 && subjectClasses.length === 0 ? (
                      <Badge tone="neutral">{t("notAssigned")}</Badge>
                    ) : (
                      <div className="space-y-1.5">
                        {homeroomClasses.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-mute">
                              {t("homeroomLabel")}
                            </span>
                            {homeroomClasses.map((classroom) => (
                              <Badge key={classroom.id} tone="brand">
                                {classroom.name}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                        {subjectClasses.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-mute">
                              {t("subjectTeacherLabel")}
                            </span>
                            {subjectClasses.map((classroom) => (
                              <Badge key={classroom.id} tone="neutral">
                                {classroom.name}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={statusTone(teacher.status)}>
                      {statusLabel(ts, teacher.status)}
                    </Badge>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        aria-label={t("assignClassesToName", {
                          name: teacher.name,
                        })}
                        title={t("assignClasses")}
                        onClick={() => {
                          setAssignTarget(teacher);
                          setError(null);
                        }}
                        className="grid h-8 w-8 place-items-center rounded-lg border border-line text-mute transition-colors hover:border-brand/40 hover:text-brand"
                      >
                        <Icon name={"school"} className="h-3.5 w-3.5" />
                      </button>
                      <RowActions
                        onReset
                        resetLabel={ts("resetPasswordFor", { name: teacher.name })}
                        editLabel={ts("editName", { name: teacher.name })}
                        deleteLabel={ts("deleteName", { name: teacher.name })}
                        onResetClick={() => setResetTarget(teacher)}
                        onEditClick={() => openEdit(teacher)}
                        onDeleteClick={() => setDeleteTarget(teacher)}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableShell>
        <Pager
          range={t("pagerRange", { shown: filtered.length, total: list.length })}
        />
      </SectionCard>

      <FormModal
        open={createOpen}
        title={t("addTeacher")}
        description={t("createOneTeacherAccountPasswordsAre")}
        onClose={() => setCreateOpen(false)}
        size="lg"
        submitLabel={t("createTeacher")}
        submitting={submitting}
        draftSavedLabel={draftSavedLabel}
        onSubmit={async () => {
          if (!token) return;
          if (createForm.name.trim().length < 2) {
            setError(t("teacherNameIsRequired"));
            return;
          }
          setSubmitting(true);
          setError(null);
          // Keep only classes that still exist in this school. A restored
          // draft can contain ids of classes that were deleted or that belong
          // to another school, and the API rejects the whole request for them.
          const selectedClassIds = createForm.classIds.filter((id) =>
            classes.some((classroom) => classroom.id === id),
          );
          const selectedSubjectClassIds = (createForm.subjectClassIds ?? []).filter((id) =>
            classes.some((classroom) => classroom.id === id),
          );
          if (selectedClassIds.length !== createForm.classIds.length) {
            setCreateForm((current) => ({
              ...current,
              classIds: selectedClassIds,
            }));
          }
          try {
            const created: any = await usersApi.createTeacher(token, {
              name: createForm.name.trim(),
              classIds: selectedClassIds,
              subjectClassIds: selectedSubjectClassIds,
            });
            await refresh();
            clearDraft();
            setCreateForm({ name: "", classIds: [], subjectClassIds: [] });
            setCreateOpen(false);
            const classNote =
              selectedClassIds.length > 0
                ? t("homeroomAssignedNote", {
                    count: selectedClassIds.length,
                  })
                : t("assignClassesFromTheTeacherList");
            const createdMessage = t("teacherAccountCreated", {
              email: created?.user?.email ?? "",
              classNote: classNote.trim(),
              emailNote: t("defaultPasswordNote"),
            });
            toast.success(createdMessage);
          } catch (createError: any) {
            setError(createError?.message ?? t("failedToCreateTheTeacher"));
          } finally {
            setSubmitting(false);
          }
        }}
      >
        <div className="grid gap-4">
          <FormField
            label={t("fullName")}
            placeholder={t("fullNamePlaceholder")}
            value={createForm.name}
            onChange={(event: any) =>
              setCreateForm({ ...createForm, name: event.target.value })
            }
          />
          <EmptyHint>{t("emailIsGeneratedFromTheName")}</EmptyHint>

          <div>
            <span className="mb-1.5 block text-sm font-bold">{t("homeroomClassesOptional")}</span>
            <p className="mb-2 text-xs text-mute">{t("pickTheClassesThisTeacherIs")}</p>
            {classes.length === 0 ? (
              <EmptyHint>{t("noClassesYetCreateAClass")}</EmptyHint>
            ) : (
              <div className="grid gap-2">
                {classes.map((classroom) => {
                  const checked = createForm.classIds.includes(classroom.id);
                  return (
                    <label
                      key={classroom.id}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-bg px-4 py-2.5"
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">
                          {classroom.name}
                        </span>
                        <span className="mt-0.5 block text-xs text-mute">
                          {t("studentCountLabel", {
                            count: classroom.studentCount,
                          })}{" "}
                          {classroom.isActive ? t("active") : t("inactive")}
                          {classroom.homeroomTeacherId
                            ? ` · ${t("currentlyHeldBy", {
                                name:
                                  classroom.homeroomTeacherName ??
                                  t("anotherTeacher"),
                              })}`
                            : ""}
                        </span>
                      </span>
                      <span className="relative shrink-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(event) =>
                            toggleCreateClass(classroom.id, event.target.checked)
                          }
                          className="peer sr-only"
                        />
                        <span className="block h-6 w-11 rounded-full bg-line transition-colors peer-checked:bg-brand" />
                        <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white  shadow transition-transform peer-checked:translate-x-5" />
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-bold">{t("subjectClassesOptional")}</span>
            <p className="mb-2 text-xs text-mute">{t("subjectAssignHintCreate")}</p>
            {classes.length === 0 ? (
              <EmptyHint>{t("noClassesYetCreateAClass")}</EmptyHint>
            ) : (
              <div className="grid gap-2">
                {classes.map((classroom) => (
                  <label
                    key={classroom.id}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-bg px-4 py-2.5"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{classroom.name}</span>
                      <span className="mt-0.5 block text-xs text-mute">
                        {t("studentCountLabel", { count: classroom.studentCount })}{" "}
                        {classroom.isActive ? t("active") : t("inactive")}
                      </span>
                    </span>
                    <span className="relative shrink-0">
                      <input
                        type="checkbox"
                        checked={(createForm.subjectClassIds ?? []).includes(classroom.id)}
                        onChange={(event) =>
                          toggleCreateSubjectClass(classroom.id, event.target.checked)
                        }
                        className="peer sr-only"
                      />
                      <span className="block h-6 w-11 rounded-full bg-line transition-colors peer-checked:bg-brand" />
                      <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
      </FormModal>

      <FormModal
        open={assignTarget !== null}
        title={t("assignClassesToName", {
          name: assignTarget?.name ?? t("teacher"),
        })}
        description={t("checkTheClassesThisTeacherIs")}
        onClose={() => setAssignTarget(null)}
        size="lg"
      >
        <div className="grid gap-2">
          {classes.length === 0 ? (
            <EmptyHint>{t("noClassesHaveBeenCreatedYet")}</EmptyHint>
          ) : null}
          <p className="text-xs font-bold uppercase tracking-wide text-mute">
            {t("homeroomLabel")}
          </p>
          <p className="text-xs text-mute">{t("homeroomAssignHint")}</p>
          {classes.map((classroom) => {
            const checked = classroom.homeroomTeacherId === assignTarget?.id;
            const heldByOther =
              classroom.homeroomTeacherId !== null &&
              classroom.homeroomTeacherId !== assignTarget?.id;

            return (
              <label
                key={classroom.id}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-bg px-4 py-3"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">
                    {classroom.name}
                  </span>
                  <span className="mt-0.5 block text-xs text-mute">
                    {t("studentCountLabel", {
                      count: classroom.studentCount,
                    })}{" "}
                    {classroom.isActive ? t("active") : t("inactive")}
                    {heldByOther
                      ? ` · ${t("currentlyHeldBy", {
                          name:
                            classroom.homeroomTeacherName ??
                            t("anotherTeacher"),
                        })}`
                      : ""}
                  </span>
                </span>
                <span className="relative shrink-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={assigningClassId === classroom.id}
                    onChange={(event) =>
                      void toggleClassAssignment(classroom, event.target.checked)
                    }
                    className="peer sr-only"
                  />
                  <span className="block h-6 w-11 rounded-full bg-line transition-colors peer-checked:bg-brand peer-disabled:opacity-60" />
                  <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white  shadow transition-transform peer-checked:translate-x-5" />
                </span>
              </label>
            );
          })}
          <p className="mt-3 text-xs font-bold uppercase tracking-wide text-mute">
            {t("subjectTeacherLabel")}
          </p>
          <p className="text-xs text-mute">{t("subjectAssignHint")}</p>
          {classes.map((classroom) => {
            const checked = (classroom.teacherIds ?? []).includes(assignTarget?.id ?? "");
            return (
              <label
                key={`subject-${classroom.id}`}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-bg px-4 py-3"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">
                    {classroom.name}
                  </span>
                  <span className="mt-0.5 block text-xs text-mute">
                    {t("studentCountLabel", {
                      count: classroom.studentCount,
                    })}{" "}
                    {classroom.isActive ? t("active") : t("inactive")}
                  </span>
                </span>
                <span className="relative shrink-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={assigningClassId === classroom.id}
                    onChange={(event) =>
                      void toggleClassAssignment(classroom, event.target.checked, "subject")
                    }
                    className="peer sr-only"
                  />
                  <span className="block h-6 w-11 rounded-full bg-line transition-colors peer-checked:bg-brand peer-disabled:opacity-60" />
                  <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white  shadow transition-transform peer-checked:translate-x-5" />
                </span>
              </label>
            );
          })}
          {error ? <p className="text-sm text-red-500">{error}</p> : null}
        </div>
      </FormModal>

      <FormModal
        open={editing !== null}
        title={ts("editName", { name: editing?.name ?? t("teacher") })}
        description={t("updateTheTeacherSNameOr")}
        onClose={() => setEditing(null)}
        size="lg"
        submitLabel={t("saveChanges")}
        submitting={saving}
        onSubmit={async () => {
          if (!token || !editing) return;
          if (editForm.name.trim().length < 2) {
            setError(t("teacherNameMustBeAtLeast"));
            return;
          }
          if (!editForm.email.trim()) {
            setError(t("teacherEmailIsRequired"));
            return;
          }
          if (!isValidEmail(editForm.email)) {
            setError(t("enterAValidEmailAddress"));
            return;
          }
          const entryYear = editForm.entryYear.trim()
            ? Number(editForm.entryYear.trim())
            : null;
          if (
            entryYear !== null &&
            (!Number.isInteger(entryYear) || entryYear < 1900 || entryYear > 2100)
          ) {
            setError(ts("entryYearInvalid"));
            return;
          }
          setSaving(true);
          setError(null);
          try {
            await usersApi.update(token, editing.id, {
              name: editForm.name.trim(),
              email: editForm.email.trim(),
              status: editForm.status,
              preferredLocale: editForm.preferredLocale,
              avatarUrl: editForm.avatarUrl || null,
              phone: editForm.phone.trim() || null,
              bio: editForm.bio.trim() || null,
              address: editForm.address.trim() || null,
              previousSchool: editForm.previousSchool.trim() || null,
              entryYear,
            });
            // Homeroom classes: assign the checked ones and clear the rest
            // that this teacher used to lead.
            for (const classroom of classes) {
              const checked = editForm.classIds.includes(classroom.id);
              const held = classroom.homeroomTeacherId === editing.id;
              if (checked && !held) {
                await classesApi.update(token, classroom.id, {
                  homeroomTeacherId: editing.id,
                });
              } else if (!checked && held) {
                await classesApi.update(token, classroom.id, {
                  homeroomTeacherId: null,
                });
              }
              // Subject classes: this teacher only teaches 1 subject here.
              const subjectChecked = (editForm.subjectClassIds ?? []).includes(classroom.id);
              const subjectHeld = (classroom.teacherIds ?? []).includes(editing.id);
              if (subjectChecked !== subjectHeld) {
                const nextTeacherIds = subjectChecked
                  ? [...new Set([...(classroom.teacherIds ?? []), editing.id])]
                  : (classroom.teacherIds ?? []).filter((id) => id !== editing.id);
                await classesApi.update(token, classroom.id, { teacherIds: nextTeacherIds });
              }
            }
            await refresh();
            setEditing(null);
            toast.success(t("teacherUpdated"));
          } catch (updateError: any) {
            setError(updateError?.message ?? t("failedToUpdateTheTeacher"));
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="grid gap-5">
          <div className="flex flex-wrap items-center gap-4">
            <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-full border border-line bg-alt text-xl font-bold text-mute">
              {editForm.avatarUrl ? (
                <img
                  src={editForm.avatarUrl}
                  alt={ts("photoAlt")}
                  className="h-full w-full object-cover"
                />
              ) : (
                (editForm.name || "T").trim().charAt(0).toUpperCase()
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-o px-3 py-2 text-xs"
                onClick={() => editFileRef.current?.click()}
              >
                <Icon name="upload" className="h-3.5 w-3.5" />
                {ts("uploadPhoto")}
              </button>
              {editForm.avatarUrl ? (
                <button
                  type="button"
                  className="btn btn-o px-3 py-2 text-xs"
                  onClick={() => setEdit("avatarUrl", "")}
                >
                  {ts("removePhoto")}
                </button>
              ) : null}
              <input
                ref={editFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => void onEditPhotoChange(event.target.files?.[0])}
              />
              <p className="w-full text-[11px] text-mute">{ts("photoHint")}</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={t("fullName")}
              value={editForm.name}
              onChange={(event: any) => setEdit("name", event.target.value)}
            />
            <FormField
              label={t("email")}
              value={editForm.email}
              readOnly
              hint={t("emailIsGeneratedFromTheName")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormSelect
              label={t("status")}
              hint={
                editForm.status === "SUSPENDED"
                  ? t("suspendingRevokesTheTeacherSActive")
                  : editForm.status === "INVITED"
                    ? t("thisTeacherHasNotSignedIn")
                    : undefined
              }
              options={[
                { label: ts("statusInvited"), value: "INVITED" },
                { label: ts("statusActive"), value: "ACTIVE" },
                { label: ts("statusSuspended"), value: "SUSPENDED" },
              ]}
              value={editForm.status}
              onChange={(event: any) => setEdit("status", event.target.value)}
            />
            <FormSelect
              label={ts("interfaceLanguage")}
              options={[
                { label: ts("languageId"), value: "id" },
                { label: ts("languageEn"), value: "en" },
              ]}
              value={editForm.preferredLocale}
              onChange={(event: any) =>
                setEdit("preferredLocale", event.target.value)
              }
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={ts("phone")}
              value={editForm.phone}
              onChange={(event: any) => setEdit("phone", event.target.value)}
            />
            <FormTextarea
              label={ts("address")}
              value={editForm.address}
              onChange={(event: any) => setEdit("address", event.target.value)}
              rows={3}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={ts("previousSchool")}
              value={editForm.previousSchool}
              onChange={(event: any) =>
                setEdit("previousSchool", event.target.value)
              }
            />
            <FormField
              label={ts("entryYear")}
              type="number"
              min={1900}
              max={2100}
              hint={ts("entryYearHint")}
              value={editForm.entryYear}
              onChange={(event: any) =>
                setEdit("entryYear", event.target.value)
              }
            />
          </div>

          <FormTextarea
            label={ts("bio")}
            value={editForm.bio}
            onChange={(event: any) => setEdit("bio", event.target.value)}
          />

          <div>
            <span className="mb-1.5 block text-sm font-bold">
              {ts("homeroomClasses")}
            </span>
            <p className="mb-2 text-xs text-mute">{ts("homeroomClassesHint")}</p>
            {classes.length === 0 ? (
              <EmptyHint>{t("noClassesYetCreateAClass")}</EmptyHint>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {classes.map((classroom) => (
                  <label
                    key={classroom.id}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-bg px-4 py-2.5"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">
                        {classroom.name}
                      </span>
                      <span className="mt-0.5 block text-xs text-mute">
                        {t("studentCountLabel", {
                          count: classroom.studentCount,
                        })}{" "}
                        {classroom.homeroomTeacherId &&
                        classroom.homeroomTeacherId !== editing?.id
                          ? ` · ${t("currentlyHeldBy", {
                              name:
                                classroom.homeroomTeacherName ??
                                t("anotherTeacher"),
                            })}`
                          : ""}
                      </span>
                    </span>
                    <span className="relative shrink-0">
                      <input
                        type="checkbox"
                        checked={editForm.classIds.includes(classroom.id)}
                        onChange={(event) =>
                          toggleEditClass(classroom.id, event.target.checked)
                        }
                        className="peer sr-only"
                      />
                      <span className="block h-6 w-11 rounded-full bg-line transition-colors peer-checked:bg-brand" />
                      <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-bold">{ts("subjectClasses")}</span>
            <p className="mb-2 text-xs text-mute">{ts("subjectClassesHint")}</p>
            {classes.length === 0 ? (
              <EmptyHint>{t("noClassesYetCreateAClass")}</EmptyHint>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {classes.map((classroom) => (
                  <label
                    key={classroom.id}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-bg px-4 py-2.5"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{classroom.name}</span>
                      <span className="mt-0.5 block text-xs text-mute">
                        {t("studentCountLabel", { count: classroom.studentCount })}
                      </span>
                    </span>
                    <span className="relative shrink-0">
                      <input
                        type="checkbox"
                        checked={(editForm.subjectClassIds ?? []).includes(classroom.id)}
                        onChange={(event) =>
                          toggleEditSubjectClass(classroom.id, event.target.checked)
                        }
                        className="peer sr-only"
                      />
                      <span className="block h-6 w-11 rounded-full bg-line transition-colors peer-checked:bg-brand" />
                      <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
      </FormModal>

      <ConfirmModal
        open={resetTarget !== null}
        variant="info"
        title={t("resetPasswordTitle", {
          name: resetTarget?.name ?? t("teacher"),
        })}
        description={
          <>
            {t("resetSetsSharedPassword")}{" "}
            <strong>{resetTarget?.email}</strong>
            <CopyEmailButton email={resetTarget?.email ?? undefined} />
            {t("theUserMustChangeItAfterSignIn")}</>
        }
        confirmLabel={t("resetPassword")}
        loading={resetting}
        onClose={() => {
          if (!resetting) setResetTarget(null);
        }}
        onConfirm={async () => {
          if (!token || !resetTarget) return;
          setResetting(true);
          setError(null);
          try {
            await usersApi.resetPassword(token, resetTarget.id);
            toast.success(
              t("passwordResetToDefault", { email: resetTarget.email }),
            );
            setResetTarget(null);
          } catch (resetError: any) {
            toast.error(
              resetError?.message ?? t("failedToResetThePassword"),
            );
            setResetTarget(null);
          } finally {
            setResetting(false);
          }
        }}
      />

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={t("deleteTeacherTitle", {
          name: deleteTarget?.name ?? t("teacher"),
        })}
        description={
          <>
            {t("thisPermanentlyRemoves")}{" "}
            <strong>{deleteTarget?.name ?? t("theTeacher")}</strong>
            {t("andRevokesTheirSessionsTheirHomeroom")}</>
        }
        confirmLabel={ts("deleteTeacher")}
        loading={deleting}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!token || !deleteTarget) return;
          setDeleting(true);
          setError(null);
          try {
            await usersApi.remove(token, deleteTarget.id);
            await refresh();
            toast.success(t("teacherDeleted"));
            setDeleteTarget(null);
          } catch (deleteError: any) {
            setError(deleteError?.message ?? t("failedToDeleteTheTeacher"));
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}
