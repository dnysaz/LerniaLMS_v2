"use client";

import { useAuth } from "@/lib/auth";
import { classesApi, usersApi } from "@/lib/api";
import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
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
  isValidEmail,
  statusLabel,
  statusTone,
  type SchoolClass,
  type SchoolUser,
} from "./adminSchoolUtils";

const ADMIN_ROLE = "ADMIN" as const;

export function AdminTeachersPage() {
  const { accessToken: token } = useAuth();
  const [teachers, setTeachers] = useState<SchoolUser[] | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    classIds: [] as string[],
  });
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState<SchoolUser | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editStatus, setEditStatus] = useState("ACTIVE");
  const [saving, setSaving] = useState(false);
  const [assignTarget, setAssignTarget] = useState<SchoolUser | null>(null);
  const [assigningClassId, setAssigningClassId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SchoolUser | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [resetTarget, setResetTarget] = useState<SchoolUser | null>(null);
  const [resetting, setResetting] = useState(false);
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);

  const { clearDraft, draftSavedLabel } = useFormDraft(
    createOpen ? "draft:admin-teachers:create" : null,
    createForm,
    setCreateForm,
  );

  async function refresh() {
    if (!token) return;
    const [teachersRes, classesRes]: any = await Promise.all([
      usersApi.list(token, { role: "TEACHER", limit: 100 }),
      classesApi.list(token, { limit: 100 }),
    ]);
    if (Array.isArray(teachersRes?.items)) setTeachers(teachersRes.items);
    if (Array.isArray(classesRes?.items)) setClasses(classesRes.items);
  }

  useEffect(() => {
    if (!token) return;
    refresh().catch(() => setTeachers(null));
  }, [token]);

  const list = teachers ?? [];
  const filtered = list.filter((teacher) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    const assignedNames = classes
      .filter((classroom) => classroom.homeroomTeacherId === teacher.id)
      .map((classroom) => classroom.name)
      .join(" ");
    return (
      teacher.name.toLowerCase().includes(term) ||
      teacher.email.toLowerCase().includes(term) ||
      assignedNames.toLowerCase().includes(term)
    );
  });

  const assignedTeachers = list.filter((teacher) =>
    classes.some((classroom) => classroom.homeroomTeacherId === teacher.id),
  ).length;
  const unassignedClasses = classes.filter(
    (classroom) => !classroom.homeroomTeacherId,
  ).length;

  function openCreate() {
    setCreateForm({ name: "", email: "", classIds: [] });
    setError(null);
    setCreateOpen(true);
  }

  function openEdit(teacher: SchoolUser) {
    setEditing(teacher);
    setEditName(teacher.name);
    setEditEmail(teacher.email);
    // Accounts start as INVITED and become ACTIVE on their first sign-in, so
    // the form only offers the two states an admin can set explicitly.
    setEditStatus(teacher.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE");
    setError(null);
  }

  function toggleCreateClass(classId: string, checked: boolean) {
    setCreateForm((current) => ({
      ...current,
      classIds: checked
        ? [...current.classIds, classId]
        : current.classIds.filter((id) => id !== classId),
    }));
  }

  async function toggleClassAssignment(
    classroom: SchoolClass,
    checked: boolean,
  ) {
    if (!token || !assignTarget) return;
    setAssigningClassId(classroom.id);
    setError(null);
    try {
      await classesApi.update(token, classroom.id, {
        homeroomTeacherId: checked ? assignTarget.id : null,
      });
      await refresh();
      toast.success(
        checked
          ? `${classroom.name} is now assigned to ${assignTarget.name}.`
          : `${classroom.name} is no longer assigned to ${assignTarget.name}.`,
      );
    } catch (assignError: any) {
      setError(assignError?.message ?? "Failed to update the class assignment.");
    } finally {
      setAssigningClassId(null);
    }
  }

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title="Teachers"
      subtitle="Create teacher accounts and assign them to the classes they are responsible for."
      actions={
        <ActionButton icon="plus" onClick={openCreate}>
          Add teacher
        </ActionButton>
      }
    >
      {error && !assignTarget && !createOpen && editing === null ? (
        <p className="text-sm text-red-500">{error}</p>
      ) : null}

      <EmptyHint>
        New teacher accounts receive a temporary password by email. Passwords are
        never shown to admins — use Reset password whenever you need to send a
        fresh one.
      </EmptyHint>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: "Teachers",
            value: String(list.length),
            caption: "total accounts",
            icon: "user",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: "Assigned",
            value: String(assignedTeachers),
            caption: "with at least one class",
            icon: "school",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: "Unassigned",
            value: String(list.length - assignedTeachers),
            caption: "waiting for a class",
            icon: "clock",
            tone: "sun",
          }}
        />
        <StatCard
          stat={{
            label: "Classes without homeroom",
            value: String(unassignedClasses),
            caption: "need a teacher",
            icon: "inbox",
            tone: "violet",
          }}
        />
      </div>

      <SectionCard
        title="Teacher accounts"
        description="Create teachers first, then use Assign classes to set their homeroom classes."
        bodyClassName="p-0"
      >
        <Toolbar
          placeholder="Search name, email, or class…"
          value={search}
          onChange={(event: any) => setSearch(event.target.value)}
        />
        <TableShell minWidth={960}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">Teacher</th>
              <th className="px-3 py-3 font-bold">Assigned classes</th>
              <th className="px-3 py-3 font-bold">Status</th>
              <th className="px-5 py-3 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-mute">
                  {list.length === 0
                    ? "No teacher accounts yet. Add a teacher to get started."
                    : "No teachers match your search."}
                </td>
              </tr>
            ) : null}
            {filtered.map((teacher) => {
              const assignedClasses = classes.filter(
                (classroom) => classroom.homeroomTeacherId === teacher.id,
              );
              return (
                <tr key={teacher.id}>
                  <td className="px-5 py-3">
                    <p className="font-semibold">{teacher.name}</p>
                    <p className="text-[11px] text-mute">{teacher.email}</p>
                  </td>
                  <td className="px-3 py-3">
                    {assignedClasses.length === 0 ? (
                      <Badge tone="neutral">Not assigned</Badge>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {assignedClasses.map((classroom) => (
                          <Badge key={classroom.id} tone="brand">
                            {classroom.name}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <Badge tone={statusTone(teacher.status)}>
                      {statusLabel(teacher.status)}
                    </Badge>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        aria-label={`Assign classes to ${teacher.name}`}
                        title="Assign classes"
                        onClick={() => {
                          setAssignTarget(teacher);
                          setError(null);
                        }}
                        className="grid h-8 w-8 place-items-center rounded-lg border border-line text-mute transition-colors hover:border-brand/40 hover:text-brand"
                      >
                        <Icon name="school" className="h-3.5 w-3.5" />
                      </button>
                      <RowActions
                        onReset
                        resetLabel={`Reset password for ${teacher.name}`}
                        editLabel={`Edit ${teacher.name}`}
                        deleteLabel={`Delete ${teacher.name}`}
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
        <Pager range={`${filtered.length} of ${list.length} teachers`} />
      </SectionCard>

      <FormModal
        open={createOpen}
        title="Add teacher"
        description="Create one teacher account. Passwords are generated automatically and are never shown to the admin."
        onClose={() => setCreateOpen(false)}
        size="lg"
        submitLabel="Create teacher"
        submitting={submitting}
        draftSavedLabel={draftSavedLabel}
        onSubmit={async () => {
          if (!token) return;
          if (createForm.name.trim().length < 2) {
            setError("Teacher name is required.");
            return;
          }
          if (!createForm.email.trim()) {
            setError("Teacher email is required.");
            return;
          }
          if (!isValidEmail(createForm.email)) {
            setError("Enter a valid email address.");
            return;
          }
          setSubmitting(true);
          setError(null);
          try {
            const created: any = await usersApi.createTeacher(token, {
              name: createForm.name.trim(),
              email: createForm.email.trim(),
              classIds: createForm.classIds,
            });
            await refresh();
            clearDraft();
            setCreateForm({ name: "", email: "", classIds: [] });
            setCreateOpen(false);
            const classNote =
              createForm.classIds.length > 0
                ? ` Assigned as homeroom teacher for ${createForm.classIds.length} class${createForm.classIds.length === 1 ? "" : "es"}.`
                : " Assign classes from the teacher list when you are ready.";
            const emailNote =
              created?.credentialsEmailPending === false
                ? " Credentials were emailed to that address."
                : ` ${emailFailureNote(created?.emailError)}`;
            if (created?.credentialsEmailPending === false) {
              toast.success(`Teacher account created for ${createForm.email.trim()}.${classNote}${emailNote}`);
            } else {
              toast.warning(`Teacher account created for ${createForm.email.trim()}.${classNote}${emailNote}`);
            }
          } catch (createError: any) {
            setError(createError?.message ?? "Failed to create the teacher.");
          } finally {
            setSubmitting(false);
          }
        }}
      >
        <div className="grid gap-4">
          <FormField
            label="Full name"
            placeholder="Jordan Lee"
            value={createForm.name}
            onChange={(event: any) =>
              setCreateForm({ ...createForm, name: event.target.value })
            }
          />
          <FormField
            label="Email"
            type="email"
            placeholder="jordan@example.com"
            hint="Use an email the teacher can access. Credentials and password resets are sent here once email delivery is configured."
            value={createForm.email}
            onChange={(event: any) =>
              setCreateForm({ ...createForm, email: event.target.value })
            }
          />

          <div>
            <span className="mb-1.5 block text-sm font-bold">
              Homeroom classes (optional)
            </span>
            <p className="mb-2 text-xs text-mute">
              Pick the classes this teacher is responsible for. You can change
              this later with the Assign classes action.
            </p>
            {classes.length === 0 ? (
              <EmptyHint>
                No classes yet. Create a class first from the Classes page, then
                assign it here or later.
              </EmptyHint>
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
                          {classroom.studentCount} students ·{" "}
                          {classroom.isActive ? "Active" : "Inactive"}
                          {classroom.homeroomTeacherId
                            ? ` · Currently ${classroom.homeroomTeacherName ?? "another teacher"}`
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
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
      </FormModal>

      <FormModal
        open={assignTarget !== null}
        title={`Assign classes to ${assignTarget?.name ?? "teacher"}`}
        description="Check the classes this teacher is responsible for. Assigning a class replaces its current homeroom teacher."
        onClose={() => setAssignTarget(null)}
        size="lg"
      >
        <div className="grid gap-2">
          {classes.length === 0 ? (
            <EmptyHint>
              No classes have been created yet. Create a class first from the
              Classes page.
            </EmptyHint>
          ) : null}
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
                    {classroom.studentCount} students ·{" "}
                    {classroom.isActive ? "Active" : "Inactive"}
                    {heldByOther
                      ? ` · Currently ${classroom.homeroomTeacherName ?? "another teacher"}`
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
          {error ? <p className="text-sm text-red-500">{error}</p> : null}
        </div>
      </FormModal>

      <FormModal
        open={editing !== null}
        title={`Edit ${editing?.name ?? "teacher"}`}
        description="Update the teacher's name or email, or suspend access. Use Assign classes to change their homeroom classes."
        onClose={() => setEditing(null)}
        size="lg"
        submitLabel="Save changes"
        submitting={saving}
        onSubmit={async () => {
          if (!token || !editing) return;
          if (editName.trim().length < 2) {
            setError("Teacher name must be at least 2 characters.");
            return;
          }
          if (!editEmail.trim()) {
            setError("Teacher email is required.");
            return;
          }
          if (!isValidEmail(editEmail)) {
            setError("Enter a valid email address.");
            return;
          }
          setSaving(true);
          setError(null);
          try {
            await usersApi.update(token, editing.id, {
              name: editName.trim(),
              email: editEmail.trim(),
              status: editStatus,
            });
            await refresh();
            setEditing(null);
            toast.success("Teacher updated.");
          } catch (updateError: any) {
            setError(updateError?.message ?? "Failed to update the teacher.");
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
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
              hint="The teacher signs in with this address."
            />
          </div>
          <FormSelect
            label="Status"
            hint={
              editing?.status === "INVITED"
                ? "This teacher has not signed in yet. The account becomes Active automatically on first sign-in."
                : "Suspending revokes the teacher's active sessions immediately."
            }
            options={[
              { label: "Active", value: "ACTIVE" },
              { label: "Suspended", value: "SUSPENDED" },
            ]}
            value={editStatus}
            onChange={(event: any) => setEditStatus(event.target.value)}
          />
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
      </FormModal>

      <ConfirmModal
        open={resetTarget !== null}
        variant="info"
        title={`Reset password for ${resetTarget?.name ?? "teacher"}?`}
        description={
          <>
            A single-use reset link will be emailed to{" "}
            <strong>{resetTarget?.email}</strong>. The user chooses their own new
            password; passwords are never shown to admins.
          </>
        }
        confirmLabel="Reset password"
        loading={resetting}
        onClose={() => {
          if (!resetting) setResetTarget(null);
        }}
        onConfirm={async () => {
          if (!token || !resetTarget) return;
          setResetting(true);
          setError(null);
          try {
            const reset = await usersApi.resetPassword(token, resetTarget.id);
            if (reset.resetLinkEmailPending === false) {
              toast.success(`A password reset link was emailed to ${resetTarget.email}.`);
            } else {
              toast.error(`A password reset link could not be sent to ${resetTarget.email}. ${emailFailureNote(reset.emailError)}`);
            }
            setResetTarget(null);
          } catch (resetError: any) {
            setError(resetError?.message ?? "Failed to reset the password.");
          } finally {
            setResetting(false);
          }
        }}
      />

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={`Delete ${deleteTarget?.name ?? "teacher"}?`}
        description={
          <>
            This permanently removes{" "}
            <strong>{deleteTarget?.name ?? "the teacher"}</strong> and revokes
            their sessions. Their homeroom classes will become unassigned. This
            action cannot be undone.
          </>
        }
        confirmLabel="Delete teacher"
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
            toast.success("Teacher deleted.");
            setDeleteTarget(null);
          } catch (deleteError: any) {
            setError(deleteError?.message ?? "Failed to delete the teacher.");
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}
