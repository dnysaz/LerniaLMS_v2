"use client";

import { CopyEmailButton } from "@/components/ui/CopyEmailButton";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth";
import {
  authApi,
  classesApi,
  getCsrfToken,
  subscriptionsApi,
  usersApi,
} from "@/lib/api";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import {
  downloadStudentTemplate,
  parseStudentImportFile,
  type StudentImportRow,
} from "@/lib/studentImport";
import { useEffect, useRef, useState } from "react";

import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { FormModal } from "@/components/ui/FormModal";
import { useFormDraft } from "@/hooks/useFormDraft";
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
  emailFailureNote,
  isPendingStudentCode,
  isValidEmail,
  statusLabel,
  statusTone,
  type SchoolClass,
  type SchoolUser,
} from "./adminSchoolUtils";

const ADMIN_ROLE = "ADMIN" as const;

type BulkResult = {
  created: number;
  failed: number;
  errors: string[];
  emailed: boolean;
  emailError: string | null;
};

export function AdminStudentsPage() {
  const t = useTranslations("dashboard.adminStudentsPage");
  const ts = useTranslations("dashboard.shared");
  const { accessToken: token, user } = useAuth();
  const [students, setStudents] = useState<SchoolUser[] | null>(null);
  const [studentTotal, setStudentTotal] = useState(0);
  const [maxStudents, setMaxStudents] = useState<number | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    classId: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [editing, setEditing] = useState<SchoolUser | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    classId: "",
    status: "ACTIVE",
    preferredLocale: "id",
    avatarUrl: "",
    phone: "",
    bio: "",
    address: "",
    parentName: "",
    previousSchool: "",
    entryYear: "",
  });
  const editFileRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SchoolUser | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [resetTarget, setResetTarget] = useState<SchoolUser | null>(null);
  const [resendTarget, setResendTarget] = useState<SchoolUser | null>(null);
  const [resending, setResending] = useState(false);
  const [resetting, setResetting] = useState(false);
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkFileName, setBulkFileName] = useState("");
  const [bulkRows, setBulkRows] = useState<StudentImportRow[]>([]);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [bulkResult, setBulkResult] = useState<BulkResult | null>(null);
  const bulkInputRef = useRef<HTMLInputElement>(null);

  // Scope the draft to the account so a draft from another school never
  // restores a class id that this school cannot use.
  const draftKey = user?.id ? `draft:admin-students:create:${user.id}` : null;

  const { clearDraft, draftSavedLabel } = useFormDraft(
    createOpen ? draftKey : null,
    createForm,
    setCreateForm,
  );

  async function refresh() {
    if (!token) return;
    const [studentsRes, classesRes, subscription]: any = await Promise.all([
      usersApi.list(token, { role: "STUDENT", limit: 100 }),
      classesApi.list(token, { limit: 100 }),
      subscriptionsApi.current(token).catch(() => null),
    ]);
    if (Array.isArray(studentsRes?.items)) setStudents(studentsRes.items);
    if (typeof studentsRes?.total === "number") {
      setStudentTotal(studentsRes.total);
    }
    setMaxStudents(subscription?.plan?.maxStudents ?? null);
    if (Array.isArray(classesRes?.items)) setClasses(classesRes.items);
  }

  useEffect(() => {
    if (!token) return;
    refresh().catch(() => setStudents(null));
  }, [token]);

  const list = students ?? [];
  // No subscription means no limit here, the same rule the API uses.
  const studentLimit = maxStudents;
  const studentQuotaFull =
    studentLimit !== null && studentTotal >= studentLimit;
  const filtered = list.filter((student) => {
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      student.name.toLowerCase().includes(term) ||
      student.email.toLowerCase().includes(term) ||
      (student.studentCode ?? "").toLowerCase().includes(term);
    const matchesClass =
      !classFilter ||
      (classFilter === "unassigned"
        ? !student.classId
        : student.classId === classFilter);
    return matchesSearch && matchesClass;
  });

  const assigned = list.filter((student) => student.classId).length;
  const pendingCredentials = list.filter(
    (student) => student.status === "INVITED",
  ).length;

  function openCreate() {
    setCreateForm({ name: "", email: "", classId: "" });
    setError(null);
    setCreateOpen(true);
  }

  function openEdit(student: SchoolUser) {
    setEditing(student);
    setEditForm({
      name: student.name ?? "",
      email: student.email ?? "",
      classId: student.classId ?? "",
      status: student.status || "INVITED",
      preferredLocale: student.preferredLocale || "id",
      avatarUrl: student.avatarUrl ?? "",
      phone: student.phone ?? "",
      bio: student.bio ?? "",
      address: student.address ?? "",
      parentName: student.parentName ?? "",
      previousSchool: student.previousSchool ?? "",
      entryYear: student.entryYear != null ? String(student.entryYear) : "",
    });
    setError(null);
  }

  function setEdit<K extends keyof typeof editForm>(
    key: K,
    value: (typeof editForm)[K],
  ) {
    setEditForm((current) => ({ ...current, [key]: value }));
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

  function openBulk() {
    setBulkFileName("");
    setBulkRows([]);
    setBulkError(null);
    setBulkResult(null);
    setError(null);
    setBulkOpen(true);
  }

  async function assignClass(student: SchoolUser, classId: string) {
    if (!token) return;
    setAssigningId(student.id);
    setError(null);
    try {
      const updated: any = await usersApi.assignClass(
        token,
        student.id,
        classId || null,
      );
      await refresh();
      toast.success(
        classId
          ? t("studentAssignedToClass", {
              name: student.name,
              class: updated?.className ?? t("theClass"),
              code: updated?.studentCode ?? t("generated"),
            })
          : t("studentRemovedFromClass", { name: student.name }),
      );
    } catch (assignError: any) {
      toast.error(assignError?.message ?? t("failedToUpdateTheClassAssignment"));
    } finally {
      setAssigningId(null);
    }
  }

  async function handleBulkFile(file: File | undefined) {
    if (!file) return;
    setBulkFileName(file.name);
    setBulkError(null);
    setBulkResult(null);
    try {
      const rows = await parseStudentImportFile(file);
      setBulkRows(rows);
      if (rows.length === 0) {
        setBulkError(t("noStudentRowsFound"));
      }
    } catch {
      setBulkRows([]);
      setBulkError(t("fileCouldNotBeRead"));
    } finally {
      if (bulkInputRef.current) bulkInputRef.current.value = "";
    }
  }

  async function importStudents() {
    if (!token) return;
    const validRows = bulkRows.filter((row) => !row.error);

    if (validRows.length === 0) {
      setBulkError(t("noValidStudentRows"));
      return;
    }

    setBulkSubmitting(true);
    setBulkError(null);
    try {
      const response: any = await usersApi.bulkCreateStudents(
        token,
        validRows.map((row) => ({ name: row.name, email: row.email })),
      );
      const createdCount = Array.isArray(response?.created)
        ? response.created.length
        : 0;
      const failedRows = Array.isArray(response?.failed) ? response.failed : [];

      const emailed = response?.credentialsEmailPending === false;

      setBulkResult({
        created: createdCount,
        failed: failedRows.length,
        errors: failedRows.map(
          (row: any) => `${row.email || row.name}: ${row.error}`,
        ),
        emailed,
        emailError: response?.emailError ?? null,
      });
      setBulkRows([]);
      setBulkFileName("");
      await refresh();

      if (createdCount > 0) {
        if (emailed) {
          toast.success(
            t("bulkCreatedEmailed", { count: createdCount }),
          );
        } else {
          toast.warning(
            t("bulkCreatedEmailFailed", { count: createdCount }) +
              " " +
              emailFailureNote(ts, response?.emailError),
          );
        }
      }
    } catch (importError: any) {
      setBulkError(importError?.message ?? t("failedToImportStudents"));
    } finally {
      setBulkSubmitting(false);
    }
  }

  const validBulkCount = bulkRows.filter((row) => !row.error).length;
  const invalidBulkCount = bulkRows.filter((row) => row.error).length;

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title={t("students")}
      subtitle={t("createStudentAccountsOneByOne")}
      actions={
        <div className="flex flex-wrap gap-2">
          <ActionButton
            icon="upload"
            variant="outline"
            onClick={openBulk}
            disabled={studentQuotaFull}
            title={
              studentQuotaFull
                ? t("quotaReached", { used: studentTotal, limit: studentLimit })
                : undefined
            }
          >
            {t("bulkImport")}
          </ActionButton>
          <ActionButton
            icon="plus"
            onClick={openCreate}
            disabled={studentQuotaFull}
            title={
              studentQuotaFull
                ? t("quotaReached", { used: studentTotal, limit: studentLimit })
                : undefined
            }
          >
            {t("addStudent")}
          </ActionButton>
        </div>
      }
    >


      {studentQuotaFull ? (
        <EmptyHint tone="danger">
          {t("quotaReached", { used: studentTotal, limit: studentLimit })}
        </EmptyHint>
      ) : null}

      <EmptyHint>
        {t("newStudentAccountsTemporaryPassword")}
      </EmptyHint>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("students"),
            value: String(list.length),
            caption: "total accounts",
            icon: "users",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: "Assigned",
            value: String(assigned),
            caption: t("placedInAClass"),
            icon: "school",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: "Unassigned",
            value: String(list.length - assigned),
            caption: t("waitingForAClass"),
            icon: "clock",
            tone: "sun",
          }}
        />
        <StatCard
          stat={{
            label: t("invited"),
            value: String(pendingCredentials),
            caption: "credentials not delivered",
            icon: "inbox",
            tone: "violet",
          }}
        />
      </div>

      <SectionCard
        title={t("studentAccounts")}
        description={t("studentIdsAreGeneratedAutomaticallyAssign")}
        bodyClassName="p-0"
      >
        <Toolbar
          placeholder={t("searchNameEmailOrStudentId")}
          value={search}
          onChange={(event: any) => setSearch(event.target.value)}
        >
          <select
            value={classFilter}
            onChange={(event: any) => setClassFilter(event.target.value)}
            className="h-9 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-mute"
            aria-label={t("filterByClass")}
          >
            <option value="">{t("allClasses")}</option>
            <option value="unassigned">{t("notAssigned")}</option>
            {classes.map((classroom) => (
              <option key={classroom.id} value={classroom.id}>
                {classroom.name}
              </option>
            ))}
          </select>
        </Toolbar>
        <TableShell minWidth={1040}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">{t("student")}</th>
              <th className="px-3 py-3 font-bold">{t("studentId")}</th>
              <th className="px-3 py-3 font-bold">{t("class")}</th>
              <th className="px-3 py-3 font-bold">{t("status")}</th>
              <th className="px-5 py-3 text-right font-bold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-mute">
                  {list.length === 0
                    ? t("noStudentAccountsYetAddOne")
                    : t("noStudentsMatchYourFilters")}
                </td>
              </tr>
            ) : null}
            {filtered.map((student) => (
              <tr key={student.id}>
                <td className="px-5 py-3">
                  <Link
                    href={`/app/students/${encodeURIComponent(student.studentCode || student.id)}`}
                    className="font-semibold text-brand hover:underline"
                  >
                    {student.name}
                  </Link>
                  <div className="flex items-center gap-1">
                    <p className="text-[11px] text-mute">{student.email}</p>
                    <CopyEmailButton email={student.email} />
                  </div>
                </td>
                <td className="px-3 py-3">
                  {isPendingStudentCode(student.studentCode) ? (
                    <Badge tone="sun">{t("pendingClassAssignment")}</Badge>
                  ) : (
                    <code className="rounded-lg bg-alt px-2 py-1 text-[11px] font-semibold">
                      {student.studentCode ?? t("notGenerated")}
                    </code>
                  )}
                </td>
                <td className="px-3 py-3">
                  <select
                    value={student.classId ?? ""}
                    disabled={assigningId === student.id}
                    onChange={(event) => void assignClass(student, event.target.value)}
                    aria-label={ts("classFor", { name: student.name })}
                    className="h-9 min-w-40 rounded-xl border border-line bg-bg px-2.5 text-xs font-semibold text-ink outline-none focus:border-brand disabled:opacity-60"
                  >
                    <option value="">{t("notAssigned")}</option>
                    {classes.map((classroom) => (
                      <option key={classroom.id} value={classroom.id}>
                        {classroom.name}
                        {classroom.isActive ? "" : ` ${t("inactive")}`}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-3">
                  <Badge tone={statusTone(student.status)}>
                    {statusLabel(ts, student.status)}
                  </Badge>
                </td>
                <td className="px-5 py-3">
                  <RowActions
                    onReset
                    resetLabel={ts("resetPasswordFor", { name: student.name })}
                    editLabel={ts("editName", { name: student.name })}
                    deleteLabel={ts("deleteName", { name: student.name })}
                    onResetClick={() => setResetTarget(student)}
                    onEditClick={() => openEdit(student)}
                    onDeleteClick={() => setDeleteTarget(student)}
                    extraActions={<button
                      type="button"
                      className="btn btn-o px-2 py-1.5 text-xs"
                      title={t("resendEmailToThisStudent")}
                      aria-label={t("resendEmailToThisStudent")}
                      onClick={() => setResendTarget(student)}
                    >
                      <Icon name="inbox" className="h-3.5 w-3.5" />
                    </button>}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
        <Pager
          range={t("pagerRange", {
            shown: filtered.length,
            total: list.length,
          })}
        />
      </SectionCard>

      <FormModal
        open={createOpen}
        title={t("addStudent")}
        description={t("createOneStudentAccountThePassword")}
        onClose={() => setCreateOpen(false)}
        size="lg"
        submitLabel={t("createStudent")}
        submitting={submitting}
        draftSavedLabel={draftSavedLabel}
        onSubmit={async () => {
          if (!token) return;
          if (createForm.name.trim().length < 2) {
            setError(t("studentNameIsRequired"));
            return;
          }
          if (!createForm.email.trim()) {
            setError(t("studentEmailIsRequired"));
            return;
          }
          if (!isValidEmail(createForm.email)) {
            setError(t("enterAValidEmailAddress"));
            return;
          }
          setSubmitting(true);
          setError(null);
          // Ignore a restored draft class id that no longer exists in this
          // school; the select already shows "Assign later" for it.
          const selectedClassId = classes.some(
            (classroom) => classroom.id === createForm.classId,
          )
            ? createForm.classId
            : "";
          if (selectedClassId !== createForm.classId) {
            setCreateForm((current) => ({
              ...current,
              classId: selectedClassId,
            }));
          }
                try {
            const created: any = await usersApi.createStudent(token, {
              name: createForm.name.trim(),
              email: createForm.email.trim(),
              classId: selectedClassId || undefined,
            });
            await refresh();
            clearDraft();
            setCreateForm({ name: "", email: "", classId: "" });
            setCreateOpen(false);
            if (created?.credentialsEmailPending === false) {
              toast.success(
                t("studentAccountCreatedEmailed", {
                  email: createForm.email.trim(),
                }),
              );
            } else {
              toast.warning(
                t("studentAccountCreatedEmailFailed", {
                  email: createForm.email.trim(),
                }) +
                  " " +
                  emailFailureNote(ts, created?.emailError),
              );
            }
          } catch (createError: any) {
            setError(createError?.message ?? t("failedToCreateTheStudent"));
          } finally {
            setSubmitting(false);
          }
        }}
      >
        <div className="grid gap-6">
          <FormField
            label={t("fullName")}
            placeholder="Ayu Putri"
            value={createForm.name}
            onChange={(event: any) =>
              setCreateForm({ ...createForm, name: event.target.value })
            }
          />
          <FormField
            label={t("email")}
            type="email"
            placeholder="ayu@example.com"
            hint={t("useAnEmailTheStudentCan")}
            value={createForm.email}
            onChange={(event: any) =>
              setCreateForm({ ...createForm, email: event.target.value })
            }
          />
          <FormSelect
            label={t("classOptional")}
            hint={t("youCanAlsoCreateTheStudent")}
            options={[
              { label: "Assign later", value: "" },
              ...classes.map((classroom) => ({
                label: `${classroom.name} (${classroom.studentCount}/${classroom.maxStudents ?? "∞"})`,
                value: classroom.id,
              })),
            ]}
            value={createForm.classId}
            onChange={(event: any) =>
              setCreateForm({ ...createForm, classId: event.target.value })
            }
          />
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
      </FormModal>

      <FormModal
        open={bulkOpen}
        title={t("bulkImportStudents")}
        description={t("uploadAnExcelCsvOrText")}
        onClose={() => setBulkOpen(false)}
        size="xl"
        submitLabel={t("importStudents")}
        submitting={bulkSubmitting}
        onSubmit={importStudents}
      >
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => bulkInputRef.current?.click()}
              className="btn btn-o px-3 py-2 text-xs"
            >
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden="true">↑</span>{t("chooseFile")}</span>
            </button>
            <button
              type="button"
              onClick={() => void downloadStudentTemplate()}
              className="btn btn-o px-3 py-2 text-xs"
            >{t("downloadExcelTemplate")}</button>
            <input
              ref={bulkInputRef}
              type="file"
              accept=".xlsx,.xlsm,.csv,.txt"
              className="hidden"
              onChange={(event) => void handleBulkFile(event.target.files?.[0])}
            />
            {bulkFileName ? (
              <span className="text-xs text-mute">{bulkFileName}</span>
            ) : null}
          </div>

          <EmptyHint>{t("studentIdsAndPasswordsAreGenerated")}</EmptyHint>

          {bulkRows.length > 0 ? (
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-mute">
                <Badge tone="green">{validBulkCount} valid</Badge>
                {invalidBulkCount > 0 ? (
                  <Badge tone="red">{invalidBulkCount} invalid</Badge>
                ) : null}
                <span>{t("reviewTheRowsBeforeImporting")}</span>
              </div>
              <div className="max-h-64 overflow-auto rounded-xl border border-line">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-surface text-left text-[11px] uppercase tracking-wide text-mute">
                    <tr>
                      <th className="px-3 py-2 font-bold">{t("line")}</th>
                      <th className="px-3 py-2 font-bold">{t("name")}</th>
                      <th className="px-3 py-2 font-bold">{t("email")}</th>
                      <th className="px-3 py-2 font-bold">{t("status")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {bulkRows.map((row) => (
                      <tr key={`${row.line}-${row.email}`}>
                        <td className="px-3 py-2 text-mute">{row.line}</td>
                        <td className="px-3 py-2">{row.name || "—"}</td>
                        <td className="px-3 py-2">
                          {row.email ? (
                            <span className="break-all">{row.email}</span>
                          ) : (
                            "—"
                          )}
                          <CopyEmailButton email={row.email || undefined} />
                        </td>
                        <td className="px-3 py-2">
                          {row.error ? (
                            <span className="text-xs text-red-500">{row.error}</span>
                          ) : (
                            <Badge tone="green">{t("ready")}</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {bulkResult ? (
            <div className="rounded-xl border border-line bg-alt/50 p-3 text-sm">
              <p className="font-semibold">
                {t("bulkResultCreated", { created: bulkResult.created })}
                {bulkResult.failed > 0
                  ? t("bulkResultFailed", { failed: bulkResult.failed })
                  : ""}
                .
              </p>
              {bulkResult.errors.length > 0 ? (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-500">
                  {bulkResult.errors.slice(0, 10).map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              ) : null}
              <p className="mt-2 text-xs text-mute">
                {bulkResult.emailed
                  ? t("credentialsWereEmailedToEachAddress")
                  : emailFailureNote(ts, bulkResult.emailError)}
              </p>
            </div>
          ) : null}

          {bulkError ? (
            <p className="text-sm text-red-500">{bulkError}</p>
          ) : null}
        </div>
      </FormModal>

      <FormModal
        open={editing !== null}
        title={ts("editName", { name: editing?.name ?? t("student") })}
        description={t("updateTheNameEmailOrClass")}
        onClose={() => setEditing(null)}
        size="lg"
        submitLabel={t("saveChanges")}
        submitting={saving}
        onSubmit={async () => {
          if (!token || !editing) return;
          if (editForm.name.trim().length < 2) {
            setError(t("studentNameMustBeAtLeast"));
            return;
          }
          if (!editForm.email.trim()) {
            setError(t("studentEmailIsRequired"));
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
            const selectedClassId = classes.some(
              (classroom) => classroom.id === editForm.classId,
            )
              ? editForm.classId
              : "";
            const updated: any = await usersApi.update(token, editing.id, {
              name: editForm.name.trim(),
              email: editForm.email.trim(),
              status: editForm.status,
              preferredLocale: editForm.preferredLocale,
              classId: selectedClassId || null,
              avatarUrl: editForm.avatarUrl || null,
              phone: editForm.phone.trim() || null,
              bio: editForm.bio.trim() || null,
              address: editForm.address.trim() || null,
              parentName: editForm.parentName.trim() || null,
              previousSchool: editForm.previousSchool.trim() || null,
              entryYear,
            });
            await refresh();
            setEditing(null);
            const classNote = updated?.classId
              ? t("classNote", {
                  class: updated.className ?? t("assigned"),
                })
              : t("nowWithoutAClass");
            toast.success(
              t("studentUpdatedDetails", {
                classNote: classNote.trim(),
                code: updated?.studentCode ?? t("unchanged"),
              }),
            );
          } catch (updateError: any) {
            toast.error(updateError?.message ?? t("failedToUpdateTheStudent"));
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="grid gap-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-full border border-line bg-alt text-xl font-bold text-mute">
              {editForm.avatarUrl ? (
                <img
                  src={editForm.avatarUrl}
                  alt={ts("photoAlt")}
                  className="h-full w-full object-cover"
                />
              ) : (
                (editForm.name || "S").trim().charAt(0).toUpperCase()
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

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              label={t("fullName")}
              value={editForm.name}
              onChange={(event: any) => setEdit("name", event.target.value)}
            />
            <FormField
              label={t("email")}
              type="email"
              value={editForm.email}
              onChange={(event: any) => setEdit("email", event.target.value)}
              hint={t("theTeacherOrStudentSignsIn")}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <FormSelect
              label={t("class")}
              hint={t("movingAStudentToAnotherClass")}
              options={[
                { label: t("notAssigned"), value: "" },
                ...classes.map((classroom) => ({
                  label: `${classroom.name} · ${classroom.studentCount}/${classroom.maxStudents ?? "∞"}`,
                  value: classroom.id,
                })),
              ]}
              value={editForm.classId}
              onChange={(event: any) => setEdit("classId", event.target.value)}
            />
            <FormSelect
              label={t("status")}
              hint={
                editForm.status === "SUSPENDED"
                  ? t("suspendingRevokesTheStudentSActive")
                  : editForm.status === "INVITED"
                    ? t("thisStudentHasNotSignedIn")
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
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              label={ts("phone")}
              value={editForm.phone}
              onChange={(event: any) => setEdit("phone", event.target.value)}
            />
            <FormField
              label={ts("entryYear")}
              type="number"
              min={1900}
              max={2100}
              hint={ts("entryYearHint")}
              value={editForm.entryYear}
              onChange={(event: any) => setEdit("entryYear", event.target.value)}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              label={ts("parentName")}
              value={editForm.parentName}
              onChange={(event: any) => setEdit("parentName", event.target.value)}
            />
            <FormField
              label={ts("previousSchool")}
              value={editForm.previousSchool}
              onChange={(event: any) =>
                setEdit("previousSchool", event.target.value)
              }
            />
          </div>

          <FormTextarea
            label={ts("address")}
            value={editForm.address}
            onChange={(event: any) => setEdit("address", event.target.value)}
            rows={3}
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

          <FormTextarea
            label={ts("bio")}
            value={editForm.bio}
            onChange={(event: any) => setEdit("bio", event.target.value)}
          />

          <EmptyHint>{t("studentIdHint")}</EmptyHint>
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
      </FormModal>

      <ConfirmModal
        open={resendTarget !== null}
        variant="info"
        title={ts("resendEmailTo", { email: resendTarget?.email ?? "" })}
        description={
          <>
            {t("aVerificationOrCredentialsEmailWill")}<strong>
              {resendTarget?.email ?? ""}
            </strong>
            <CopyEmailButton email={resendTarget?.email ?? undefined} />
            {t("ifEmailDeliveryIsPausedThe")}
          </>
        }
        confirmLabel={ts("resendEmail")}
        loading={resending}
        onClose={() => {
          if (!resending) setResendTarget(null);
        }}
        onConfirm={async () => {
          if (!token || !resendTarget) return;
          setResending(true);
          try {
            const csrf = (await getCsrfToken()) ?? undefined;
            const response: any = await authApi.resendVerification(token, resendTarget.id, csrf);
            const delivered = response?.sent === true;
            if (delivered) {
              toast.success(
                t("verificationEmailSentTo", { email: resendTarget.email }),
              );
            } else {
              toast.error(
                t("verificationEmailFailed") +
                  " " +
                  emailFailureNote(
                    ts,
                    response?.emailError ?? response?.message ?? null,
                  ),
              );
            }
            setResendTarget(null);
          } catch (resendError: any) {
            toast.error(resendError?.message ?? t("failedToResendTheEmail"));
            setResendTarget(null);
          } finally {
            setResending(false);
          }
        }}
      />

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={t("deleteStudentTitle", {
          name: deleteTarget?.name ?? t("student"),
        })}
        description={
          <>
            {t("thisPermanentlyRemoves")}{" "}
            <strong>{deleteTarget?.name ?? t("theStudent")}</strong>
            {t("andRevokesTheirSessionsThisAction")}</>
        }
        confirmLabel={ts("deleteStudent")}
        loading={deleting}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!token || !deleteTarget) return;
          setDeleting(true);
          try {
            await usersApi.remove(token, deleteTarget.id);
            await refresh();
            toast.success(t("studentDeleted"));
            setDeleteTarget(null);
          } catch (deleteError: any) {
            toast.error(deleteError?.message ?? t("failedToDeleteTheStudent"));
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}
