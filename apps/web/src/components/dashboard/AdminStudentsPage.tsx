"use client";

import { useAuth } from "@/lib/auth";
import { authApi, classesApi, getCsrfToken, usersApi } from "@/lib/api";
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
import { RoleDashboardPage } from "./RoleDashboardPage";
import {
  ActionButton,
  EmptyHint,
  FormField,
  FormSelect,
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
  const { accessToken: token } = useAuth();
  const [students, setStudents] = useState<SchoolUser[] | null>(null);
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
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editClassId, setEditClassId] = useState("");
  const [editStatus, setEditStatus] = useState("ACTIVE");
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

  const { clearDraft, draftSavedLabel } = useFormDraft(
    createOpen ? "draft:admin-students:create" : null,
    createForm,
    setCreateForm,
  );

  async function refresh() {
    if (!token) return;
    const [studentsRes, classesRes]: any = await Promise.all([
      usersApi.list(token, { role: "STUDENT", limit: 100 }),
      classesApi.list(token, { limit: 100 }),
    ]);
    if (Array.isArray(studentsRes?.items)) setStudents(studentsRes.items);
    if (Array.isArray(classesRes?.items)) setClasses(classesRes.items);
  }

  useEffect(() => {
    if (!token) return;
    refresh().catch(() => setStudents(null));
  }, [token]);

  const list = students ?? [];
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
    setEditName(student.name);
    setEditEmail(student.email);
    setEditClassId(student.classId ?? "");
    // Accounts start as INVITED and become ACTIVE on their first sign-in, so
    // the form only offers the two states an admin can set explicitly.
    setEditStatus(student.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE");
    setError(null);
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
          ? `${student.name} was assigned to ${updated?.className ?? "the class"}. Student ID: ${updated?.studentCode ?? "generated"}.`
          : `${student.name} was removed from the class. A pending student ID will be used until a class is assigned.`,
      );
    } catch (assignError: any) {
      toast.error(assignError?.message ?? "Failed to update the class assignment.");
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
        setBulkError(
          "No student rows were found. Use columns Name and Email, or lines in the format name|email.",
        );
      }
    } catch {
      setBulkRows([]);
      setBulkError(
        "This file could not be read. Upload a valid .xlsx, .xlsm, .csv, or .txt file.",
      );
    } finally {
      if (bulkInputRef.current) bulkInputRef.current.value = "";
    }
  }

  async function importStudents() {
    if (!token) return;
    const validRows = bulkRows.filter((row) => !row.error);

    if (validRows.length === 0) {
      setBulkError("There are no valid student rows to import.");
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
          toast.success(`${createdCount} student account${createdCount === 1 ? "" : "s"} created. Credentials were emailed to each address.`);
        } else {
          toast.warning(`${createdCount} student account${createdCount === 1 ? "" : "s"} created. ${emailFailureNote(response?.emailError)}`);
        }
      }
    } catch (importError: any) {
      setBulkError(importError?.message ?? "Failed to import students.");
    } finally {
      setBulkSubmitting(false);
    }
  }

  const validBulkCount = bulkRows.filter((row) => !row.error).length;
  const invalidBulkCount = bulkRows.filter((row) => row.error).length;

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title="Students"
      subtitle="Create student accounts one by one or import them from Excel, then assign each student to a class."
      actions={
        <div className="flex flex-wrap gap-2">
          <ActionButton icon="upload" variant="outline" onClick={openBulk}>
            Bulk import
          </ActionButton>
          <ActionButton icon="plus" onClick={openCreate}>
            Add student
          </ActionButton>
        </div>
      }
    >


      <EmptyHint>
        New student accounts receive a temporary password by email. Passwords
        are never shown to admins — use Reset password whenever you need to send
        a fresh one.
      </EmptyHint>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: "Students",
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
            caption: "placed in a class",
            icon: "school",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: "Unassigned",
            value: String(list.length - assigned),
            caption: "waiting for a class",
            icon: "clock",
            tone: "sun",
          }}
        />
        <StatCard
          stat={{
            label: "Invited",
            value: String(pendingCredentials),
            caption: "credentials not delivered",
            icon: "inbox",
            tone: "violet",
          }}
        />
      </div>

      <SectionCard
        title="Student accounts"
        description="Student IDs are generated automatically. Assign a class to finalize the ID prefix."
        bodyClassName="p-0"
      >
        <Toolbar
          placeholder="Search name, email, or student ID…"
          value={search}
          onChange={(event: any) => setSearch(event.target.value)}
        >
          <select
            value={classFilter}
            onChange={(event: any) => setClassFilter(event.target.value)}
            className="h-9 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-mute"
            aria-label="Filter by class"
          >
            <option value="">All classes</option>
            <option value="unassigned">Not assigned</option>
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
              <th className="px-5 py-3 font-bold">Student</th>
              <th className="px-3 py-3 font-bold">Student ID</th>
              <th className="px-3 py-3 font-bold">Class</th>
              <th className="px-3 py-3 font-bold">Status</th>
              <th className="px-5 py-3 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-mute">
                  {list.length === 0
                    ? "No student accounts yet. Add one manually or import an Excel file."
                    : "No students match your filters."}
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
                  <p className="text-[11px] text-mute">{student.email}</p>
                </td>
                <td className="px-3 py-3">
                  {isPendingStudentCode(student.studentCode) ? (
                    <Badge tone="sun">Pending class assignment</Badge>
                  ) : (
                    <code className="rounded-lg bg-alt px-2 py-1 text-[11px] font-semibold">
                      {student.studentCode ?? "Not generated"}
                    </code>
                  )}
                </td>
                <td className="px-3 py-3">
                  <select
                    value={student.classId ?? ""}
                    disabled={assigningId === student.id}
                    onChange={(event) => void assignClass(student, event.target.value)}
                    aria-label={`Class for ${student.name}`}
                    className="h-9 min-w-40 rounded-xl border border-line bg-bg px-2.5 text-xs font-semibold text-ink outline-none focus:border-brand disabled:opacity-60"
                  >
                    <option value="">Not assigned</option>
                    {classes.map((classroom) => (
                      <option key={classroom.id} value={classroom.id}>
                        {classroom.name}
                        {classroom.isActive ? "" : " (inactive)"}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-3 py-3">
                  <Badge tone={statusTone(student.status)}>
                    {statusLabel(student.status)}
                  </Badge>
                </td>
                <td className="px-5 py-3">
                  <RowActions
                    onReset
                    resetLabel={`Reset password for ${student.name}`}
                    editLabel={`Edit ${student.name}`}
                    deleteLabel={`Delete ${student.name}`}
                    onResetClick={() => setResetTarget(student)}
                    onEditClick={() => openEdit(student)}
                    onDeleteClick={() => setDeleteTarget(student)}
                    extraActions={<button
                      type="button"
                      className="btn btn-o px-2 py-1.5 text-xs"
                      title="Resend email to this student"
                      aria-label="Resend email to this student"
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
        <Pager range={`${filtered.length} of ${list.length} students`} />
      </SectionCard>

      <FormModal
        open={createOpen}
        title="Add student"
        description="Create one student account. The password is generated automatically and is never shown to the admin."
        onClose={() => setCreateOpen(false)}
        size="lg"
        submitLabel="Create student"
        submitting={submitting}
        draftSavedLabel={draftSavedLabel}
        onSubmit={async () => {
          if (!token) return;
          if (createForm.name.trim().length < 2) {
            setError("Student name is required.");
            return;
          }
          if (!createForm.email.trim()) {
            setError("Student email is required.");
            return;
          }
          if (!isValidEmail(createForm.email)) {
            setError("Enter a valid email address.");
            return;
          }
          setSubmitting(true);
          setError(null);
                try {
            const created: any = await usersApi.createStudent(token, {
              name: createForm.name.trim(),
              email: createForm.email.trim(),
              classId: createForm.classId || undefined,
            });
            await refresh();
            clearDraft();
            setCreateForm({ name: "", email: "", classId: "" });
            setCreateOpen(false);
            if (created?.credentialsEmailPending === false) {
              toast.success(`Student account created for ${createForm.email.trim()}. Credentials were emailed to that address.`);
            } else {
              toast.warning(`Student account created for ${createForm.email.trim()}. ${emailFailureNote(created?.emailError)}`);
            }
          } catch (createError: any) {
            setError(createError?.message ?? "Failed to create the student.");
          } finally {
            setSubmitting(false);
          }
        }}
      >
        <div className="grid gap-6">
          <FormField
            label="Full name"
            placeholder="Ayu Putri"
            value={createForm.name}
            onChange={(event: any) =>
              setCreateForm({ ...createForm, name: event.target.value })
            }
          />
          <FormField
            label="Email"
            type="email"
            placeholder="ayu@example.com"
            hint="Use an email the student can access. Credentials and password resets are sent here once email delivery is configured."
            value={createForm.email}
            onChange={(event: any) =>
              setCreateForm({ ...createForm, email: event.target.value })
            }
          />
          <FormSelect
            label="Class (optional)"
            hint="You can also create the student first and assign a class from the list."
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
        title="Bulk import students"
        description="Upload an Excel, CSV, or text file. Use Name and Email columns, or one name|email per line."
        onClose={() => setBulkOpen(false)}
        size="xl"
        submitLabel="Import students"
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
                <span aria-hidden="true">↑</span>
                Choose file
              </span>
            </button>
            <button
              type="button"
              onClick={() => void downloadStudentTemplate()}
              className="btn btn-o px-3 py-2 text-xs"
            >
              Download Excel template
            </button>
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

          <EmptyHint>
            Student IDs and passwords are generated by the system. Passwords are
            never displayed here. Only valid rows are imported.
          </EmptyHint>

          {bulkRows.length > 0 ? (
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-mute">
                <Badge tone="green">{validBulkCount} valid</Badge>
                {invalidBulkCount > 0 ? (
                  <Badge tone="red">{invalidBulkCount} invalid</Badge>
                ) : null}
                <span>Review the rows before importing.</span>
              </div>
              <div className="max-h-64 overflow-auto rounded-xl border border-line">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-surface text-left text-[11px] uppercase tracking-wide text-mute">
                    <tr>
                      <th className="px-3 py-2 font-bold">Line</th>
                      <th className="px-3 py-2 font-bold">Name</th>
                      <th className="px-3 py-2 font-bold">Email</th>
                      <th className="px-3 py-2 font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {bulkRows.map((row) => (
                      <tr key={`${row.line}-${row.email}`}>
                        <td className="px-3 py-2 text-mute">{row.line}</td>
                        <td className="px-3 py-2">{row.name || "—"}</td>
                        <td className="px-3 py-2">{row.email || "—"}</td>
                        <td className="px-3 py-2">
                          {row.error ? (
                            <span className="text-xs text-red-500">{row.error}</span>
                          ) : (
                            <Badge tone="green">Ready</Badge>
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
                {bulkResult.created} created
                {bulkResult.failed > 0 ? `, ${bulkResult.failed} failed` : ""}.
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
                  ? "Credentials were emailed to each address."
                  : emailFailureNote(bulkResult.emailError)}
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
        title={`Edit ${editing?.name ?? "student"}`}
        description="Update the name, email or class, or suspend access. Moving a student to another class issues a new student ID."
        onClose={() => setEditing(null)}
        size="lg"
        submitLabel="Save changes"
        submitting={saving}
        onSubmit={async () => {
          if (!token || !editing) return;
          if (editName.trim().length < 2) {
            setError("Student name must be at least 2 characters.");
            return;
          }
          if (!editEmail.trim()) {
            setError("Student email is required.");
            return;
          }
          if (!isValidEmail(editEmail)) {
            setError("Enter a valid email address.");
            return;
          }
          setSaving(true);
          setError(null);
          try {
            const updated: any = await usersApi.update(token, editing.id, {
              name: editName.trim(),
              email: editEmail.trim(),
              status: editStatus,
              classId: editClassId || null,
            });
            await refresh();
            setEditing(null);
            const classNote = updated?.classId
              ? ` Class: ${updated.className ?? "assigned"}.`
              : " Now without a class.";
            toast.success(`Student updated.${classNote} Student ID: ${updated?.studentCode ?? "unchanged"}.`);
          } catch (updateError: any) {
            toast.error(updateError?.message ?? "Failed to update the student.");
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="grid gap-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              label="Full name"
              value={editName}
              onChange={(event: any) => setEditName(event.target.value)}
            />
            <FormField
              label="Email"
              type="email"
              value={editEmail}
              onChange={(event: any) => setEditEmail(event.target.value)}
              hint="The teacher or student signs in with this address."
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormSelect
              label="Class"
              hint="Moving a student to another class issues a new student ID."
              options={[
                { label: "Not assigned", value: "" },
                ...classes.map((classroom) => ({
                  label: `${classroom.name} · ${classroom.studentCount}/${classroom.maxStudents ?? "∞"}`,
                  value: classroom.id,
                })),
              ]}
              value={editClassId}
              onChange={(event: any) => setEditClassId(event.target.value)}
            />
            <FormSelect
              label="Status"
              hint={
                editing?.status === "INVITED"
                  ? "This student has not signed in yet. The account becomes Active automatically on first sign-in."
                  : "Suspending revokes the student's active sessions immediately."
              }
              options={[
                { label: "Active", value: "ACTIVE" },
                { label: "Suspended", value: "SUSPENDED" },
              ]}
              value={editStatus}
              onChange={(event: any) => setEditStatus(event.target.value)}
            />
          </div>
          <EmptyHint>
            Student IDs follow the class code, for example{" "}
            <strong>std-{"<class-code>"}-001</strong>. Renaming a class or moving this
            student refreshes the ID automatically.
          </EmptyHint>
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
      </FormModal>

      <ConfirmModal
        open={resendTarget !== null}
        variant="info"
        title={`Resend email to ${resendTarget?.email ?? ""}?`}
        description={
          <>
            A verification or credentials email will be sent to <strong>
              {resendTarget?.email ?? ""}
            </strong>. If email delivery is paused, the message is not sent and
            the admin is not shown the password.
          </>
        }
        confirmLabel="Resend email"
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
              toast.success(`Verification email sent to ${resendTarget.email}.`);
            } else {
              toast.error(
                `Verification email could not be sent. ${emailFailureNote(response?.emailError ?? response?.message ?? null)}`,
              );
            }
            setResendTarget(null);
          } catch (resendError: any) {
            toast.error(resendError?.message ?? "Failed to resend the email.");
            setResendTarget(null);
          } finally {
            setResending(false);
          }
        }}
      />

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={`Delete ${deleteTarget?.name ?? "student"}?`}
        description={
          <>
            This permanently removes{" "}
            <strong>{deleteTarget?.name ?? "the student"}</strong> and revokes
            their sessions. This action cannot be undone.
          </>
        }
        confirmLabel="Delete student"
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
            toast.success("Student deleted.");
            setDeleteTarget(null);
          } catch (deleteError: any) {
            toast.error(deleteError?.message ?? "Failed to delete the student.");
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}
