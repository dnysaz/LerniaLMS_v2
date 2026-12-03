"use client";

import Link from "next/link";

import { useAuth } from "@/lib/auth";
import { classesApi, usersApi } from "@/lib/api";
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
  scheduleDays: [] as number[],
};

const WEEKDAY_OPTIONS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 7, label: "Sun" },
];

export function AdminClassesPage() {
  const { accessToken: token } = useAuth();
  const [classes, setClasses] = useState<SchoolClass[] | null>(null);
  const [teachers, setTeachers] = useState<SchoolUser[]>([]);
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
    const [classesRes, teachersRes]: any = await Promise.all([
      classesApi.list(token, { limit: 100 }),
      usersApi.list(token, { role: "TEACHER", limit: 100 }),
    ]);
    if (Array.isArray(classesRes?.items)) setClasses(classesRes.items);
    if (Array.isArray(teachersRes?.items)) setTeachers(teachersRes.items);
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
      teacher.status !== "SUSPENDED" || teacher.id === form.homeroomTeacherId,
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
      scheduleDays: classroom.scheduleDays ?? [],
    });
    setImageUrl(classroom.imageUrl);
    setImageInfo(classroom.imageUrl ? "Current class image" : "");
    setError(null);
    setNotice(null);
    setFormOpen(true);
  }

  async function handleImageFile(file: File | undefined) {
    if (!file) return;
    setCompressing(true);
    setError(null);
    try {
      const result = await compressImageToWebp(file);
      setImageUrl(result.dataUrl);
      setImageInfo(
        `${result.width}×${result.height} · ${formatBytes(result.size)} WebP`,
      );
    } catch (uploadError) {
      setError(
        uploadError instanceof ImageCompressionError
          ? uploadError.message
          : "Failed to process the class image.",
      );
    } finally {
      setCompressing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function saveClass() {
    if (!token) return;
    if (form.name.trim().length < 2) {
      setError("Class name is required.");
      return;
    }

    const maxStudents = form.maxStudents.trim()
      ? Number(form.maxStudents)
      : null;

    if (maxStudents !== null && (!Number.isFinite(maxStudents) || maxStudents < 1)) {
      setError("Maximum students must be a positive number.");
      return;
    }

    if (editingId && maxStudents !== null) {
      const currentRoster = list.find((c) => c.id === editingId)?.studentCount ?? 0;
      if (maxStudents < currentRoster) {
        setError(
          `Maximum students cannot be lower than the current roster (${currentRoster}).`,
        );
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
        scheduleDays: form.scheduleDays ?? [],
      };

      if (editingId) {
        await classesApi.update(token, editingId, body);
        setNotice("Class updated.");
      } else {
        await classesApi.create(token, body);
        clearDraft();
        setNotice("Class created. You can now add students and assign them to this class.");
      }

      await refreshClasses();
      setFormOpen(false);
      resetForm();
    } catch (saveError: any) {
      setError(saveError?.message ?? "Failed to save the class.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title="Classes"
      subtitle="Create the dynamic classes that students and teachers will be assigned to."
      actions={
        <ActionButton icon="plus" onClick={openCreate}>
          Add class
        </ActionButton>
      }
    >
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error && !formOpen ? <p className="text-sm text-red-500">{error}</p> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: "Classes",
            value: String(list.length),
            caption: `${activeClasses} active`,
            icon: "school",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: "Students placed",
            value: String(totalStudents),
            caption: "across all classes",
            icon: "users",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: "Seats available",
            value: String(Math.max(0, totalCapacity - totalStudents)),
            caption: "based on class limits",
            icon: "inbox",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: "Teachers",
            value: String(teachers.length),
            caption: "available as homeroom",
            icon: "user",
            tone: "sun",
          }}
        />
      </div>

      <EmptyHint>
        Classes must be created before students can be assigned. Student IDs use
        the class code automatically, for example{" "}
        <strong>std-{"<class-code>"}-001</strong>.
      </EmptyHint>

      <SectionCard
        title="School classes"
        description="Manage class details, capacity, visibility, and homeroom teachers."
        bodyClassName="p-0"
      >
        <Toolbar
          placeholder="Search class name, code, or teacher…"
          value={search}
          onChange={(event: any) => setSearch(event.target.value)}
        />
        <TableShell minWidth={900}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">Class</th>
              <th className="px-3 py-3 font-bold">Students</th>
              <th className="px-3 py-3 font-bold">Homeroom teacher</th>
              <th className="px-3 py-3 font-bold">Status</th>
              <th className="px-5 py-3 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-mute">
                  {list.length === 0
                    ? "No classes yet. Create your first class to start organizing students."
                    : "No classes match your search."}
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
                        <Icon name="school" className="h-5 w-5" />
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
                    {capacityLabel(classroom)}
                  </Badge>
                </td>
                <td className="px-3 py-3 text-mute">
                  {classroom.homeroomTeacherName ?? "Not assigned"}
                </td>
                <td className="px-3 py-3">
                  <Badge tone={classroom.isActive ? "green" : "neutral"}>
                    {classroom.isActive ? "Active" : "Inactive"}
                  </Badge>
                </td>
                <td className="px-5 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <Link
                      href={`/app/classes/${classroom.id}`}
                      className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold hover:bg-alt"
                    >
                      Daily report
                    </Link>
                    <RowActions
                      editLabel={`Edit ${classroom.name}`}
                      deleteLabel={`Delete ${classroom.name}`}
                      onEditClick={() => openEdit(classroom)}
                      onDeleteClick={() => setDeleteTarget(classroom)}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
        <Pager range={`${filtered.length} of ${list.length} classes`} />
      </SectionCard>

      <FormModal
        open={formOpen}
        title={editingId ? "Edit class" : "Add class"}
        description={
          editingId
            ? "Update class details. Renaming the class also refreshes its student ID prefix."
            : "Create a class before assigning students. Only the class name is required."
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
            label="Class name"
            placeholder="Class 7A"
            value={form.name}
            onChange={(event: any) =>
              setForm({ ...form, name: event.target.value })
            }
          />
          <FormTextarea
            label="Description"
            value={form.description}
            rows={3}
            onChange={(event: any) =>
              setForm({ ...form, description: event.target.value })
            }
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Maximum students"
              hint="Leave empty for no limit."
              type="number"
              placeholder="32"
              value={form.maxStudents}
              onChange={(event: any) =>
                setForm({ ...form, maxStudents: event.target.value })
              }
            />
            <FormSelect
              label="Homeroom teacher"
              options={[
                { label: "Assign later", value: "" },
                ...teacherOptions.map((teacher) => ({
                  label:
                    teacher.status === "SUSPENDED"
                      ? `${teacher.name} (suspended)`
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
            <span className="mb-1.5 block text-sm font-bold">Class days</span>
            <p className="mb-2 text-xs text-mute">
              Days this class meets. Daily activity and attendance navigation
              only stops on these days. Leave empty for every day.
            </p>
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
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-bold">
              Class image (optional)
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Class preview"
                  className="h-16 w-16 rounded-xl object-cover"
                />
              ) : (
                <span className="grid h-16 w-16 place-items-center rounded-xl bg-brand/10 text-brand">
                  <Icon name="school" className="h-6 w-6" />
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
                  >
                    Remove
                  </button>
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
            label="Active class"
            description="Inactive classes stay visible but cannot accept new students."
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
        title={`Delete ${deleteTarget?.name ?? "class"}?`}
        description={
          <>
            This removes <strong>{deleteTarget?.name ?? "the class"}</strong>.
            Students in this class are kept, but they will be unassigned and
            receive a pending student ID. This action cannot be undone.
          </>
        }
        confirmLabel="Delete class"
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
            setNotice("Class deleted. Affected students are now unassigned.");
            setDeleteTarget(null);
          } catch (deleteError: any) {
            setError(deleteError?.message ?? "Failed to delete the class.");
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}
