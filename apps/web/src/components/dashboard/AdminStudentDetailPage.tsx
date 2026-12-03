"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { classesApi, usersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ImageCompressionError, compressImageToWebp } from "@/lib/image";
import { isValidEmail, statusLabel, statusTone, type SchoolClass, type SchoolUser } from "./adminSchoolUtils";
import { FormField, FormSelect, FormTextarea } from "./PageKit";
import { Badge, SectionCard } from "./Primitives";
import { RoleDashboardPage } from "./RoleDashboardPage";

const ADMIN_ROLE = "ADMIN" as const;

type Props = { studentId: string };

export function AdminStudentDetailPage({ studentId }: Props) {
  const { accessToken: token } = useAuth();
  const toast = useToast();
  const [student, setStudent] = useState<SchoolUser | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    classId: "",
    status: "ACTIVE",
    phone: "",
    bio: "",
    address: "",
    parentName: "",
    previousSchool: "",
    entryYear: "",
    avatarUrl: "",
  });
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [u, c] = await Promise.all([
        usersApi.findOne(token, studentId),
        classesApi.list(token),
      ]);
      const user = u as SchoolUser;
      setStudent(user);
      setClasses(((c as any)?.items ?? c ?? []) as SchoolClass[]);
      setForm({
        name: user.name ?? "",
        email: user.email ?? "",
        classId: user.classId ?? "",
        status: user.status ?? "ACTIVE",
        phone: user.phone ?? "",
        bio: user.bio ?? "",
        address: user.address ?? "",
        parentName: user.parentName ?? "",
        previousSchool: user.previousSchool ?? "",
        entryYear: user.entryYear != null ? String(user.entryYear) : "",
        avatarUrl: user.avatarUrl ?? "",
      });
    } catch (e: any) {
      setError(e?.message ?? "Failed to load student profile.");
    } finally {
      setLoading(false);
    }
  }, [token, studentId]);

  useEffect(() => {
    void load();
  }, [load]);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function onPhotoChange(file?: File | null) {
    if (!file) return;
    try {
      const result = await compressImageToWebp(file);
      set("avatarUrl", result.dataUrl);
    } catch (error) {
      toast.error(
        error instanceof ImageCompressionError
          ? error.message
          : "This image could not be processed.",
      );
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function save() {
    if (!token) return;
    if (form.name.trim().length < 2) {
      toast.error("Full name is required.");
      return;
    }
    if (!isValidEmail(form.email)) {
      toast.error("Enter a valid email address.");
      return;
    }
    const entryYear = form.entryYear.trim() ? Number(form.entryYear.trim()) : null;
    if (form.entryYear.trim() && (!Number.isInteger(entryYear) || (entryYear as number) < 1900 || (entryYear as number) > 2100)) {
      toast.error("Entry year must be a valid year.");
      return;
    }
    setSaving(true);
    try {
      const updated = (await usersApi.update(token, studentId, {
        name: form.name.trim(),
        email: form.email.trim(),
        status: form.status,
        classId: form.classId || null,
        avatarUrl: form.avatarUrl || null,
        phone: form.phone || null,
        bio: form.bio || null,
        address: form.address || null,
        parentName: form.parentName || null,
        previousSchool: form.previousSchool || null,
        entryYear,
      })) as SchoolUser;
      setStudent(updated);
      setForm((prev) => ({
        ...prev,
        name: updated.name ?? prev.name,
        email: updated.email ?? prev.email,
        classId: updated.classId ?? "",
        status: updated.status ?? prev.status,
        avatarUrl: updated.avatarUrl ?? "",
        phone: updated.phone ?? "",
        bio: updated.bio ?? "",
        address: updated.address ?? "",
        parentName: updated.parentName ?? "",
        previousSchool: updated.previousSchool ?? "",
        entryYear: updated.entryYear != null ? String(updated.entryYear) : "",
      }));
      toast.success("Student profile updated.");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to update student profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title={student?.name ?? "Student profile"}
      subtitle={student?.studentCode ? `Student ID: ${student.studentCode}` : "Student profile details"}
      actions={
        <Link href="/app/students" className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm">
          <Icon name="chev" className="h-4 w-4 rotate-90" />
          Back to students
        </Link>
      }
    >
      {loading ? <p className="text-sm text-mute">Loading student profile…</p> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}

      {student ? (
        <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <SectionCard title="Profile" description="Photo and account summary.">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-full border border-line bg-alt text-2xl font-bold text-mute">
                {form.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={form.avatarUrl} alt={form.name || "Student photo"} className="h-full w-full object-cover" />
                ) : (
                  (form.name || "S").trim().charAt(0).toUpperCase()
                )}
              </div>
              <div>
                <p className="font-semibold">{student.name}</p>
                <p className="text-xs text-mute">{student.email}</p>
                <div className="mt-2">
                  <Badge tone={statusTone(student.status)}>{statusLabel(student.status)}</Badge>
                </div>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" className="btn btn-o px-3 py-2 text-xs" onClick={() => fileRef.current?.click()}>
                  <Icon name="upload" className="h-3.5 w-3.5" /> Upload photo
                </button>
                {form.avatarUrl ? (
                  <button type="button" className="btn btn-o px-3 py-2 text-xs" onClick={() => set("avatarUrl", "")}>
                    Remove
                  </button>
                ) : null}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void onPhotoChange(e.target.files?.[0])}
              />
              <p className="text-[11px] text-mute">PNG, JPG or WebP up to 512 KB — stored as a compact WebP.</p>
            </div>
          </SectionCard>

          <SectionCard title="Student details" description="Edit the full student profile.">
            <div className="grid gap-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  label="Full name"
                  value={form.name}
                  onChange={(e: any) => set("name", e.target.value)}
                  placeholder="Student full name"
                />
                <FormField
                  label="Email"
                  type="email"
                  value={form.email}
                  onChange={(e: any) => set("email", e.target.value)}
                  placeholder="student@example.com"
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  label="Phone number"
                  value={form.phone}
                  onChange={(e: any) => set("phone", e.target.value)}
                  placeholder="+62 812-3456-7890"
                />
                <FormField
                  label="Entry year"
                  type="number"
                  value={form.entryYear}
                  onChange={(e: any) => set("entryYear", e.target.value)}
                  placeholder="2024"
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  label="Parent / guardian name"
                  value={form.parentName}
                  onChange={(e: any) => set("parentName", e.target.value)}
                  placeholder="Parent or guardian name"
                />
                <FormField
                  label="Previous school"
                  value={form.previousSchool}
                  onChange={(e: any) => set("previousSchool", e.target.value)}
                  placeholder="Previous school name"
                />
              </div>

              <FormField
                label="Address"
                value={form.address}
                onChange={(e: any) => set("address", e.target.value)}
                placeholder="Student address"
              />

              <FormTextarea
                label="Bio"
                value={form.bio}
                onChange={(e: any) => set("bio", e.target.value)}
                placeholder="Short bio or notes about the student"
                rows={4}
              />

              <div className="grid gap-5 sm:grid-cols-2">
                <FormSelect
                  label="Class"
                  hint="Changing class may update the student ID."
                  options={[
                    { label: "Not assigned", value: "" },
                    ...classes.map((c) => ({ label: `${c.name} (${c.code})`, value: c.id })),
                  ]}
                  value={form.classId}
                  onChange={(e: any) => set("classId", e.target.value)}
                />
                <FormSelect
                  label="Status"
                  options={[
                    { label: "Active", value: "ACTIVE" },
                    { label: "Suspended", value: "SUSPENDED" },
                    ...(student.status === "INVITED" ? [{ label: "Invited", value: "INVITED" }] : []),
                  ]}
                  value={form.status}
                  onChange={(e: any) => set("status", e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
                <button type="button" className="btn btn-p px-4 py-2.5 text-sm" onClick={() => void save()} disabled={saving}>
                  {saving ? "Saving…" : "Save profile"}
                </button>
              </div>
            </div>
          </SectionCard>
        </div>
      ) : null}
    </RoleDashboardPage>
  );
}
