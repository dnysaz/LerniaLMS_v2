"use client";

import { CopyEmailButton } from "@/components/ui/CopyEmailButton";
import { FormModal } from "@/components/ui/FormModal";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { classesApi, uploadsApi, usersApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ImageCompressionError, compressImageToWebp } from "@/lib/image";
import { isValidEmail, statusLabel, statusTone, type SchoolClass, type SchoolUser } from "./adminSchoolUtils";
import { FormField, FormSelect, FormTextarea } from "./PageKit";
import { Badge, SectionCard } from "./Primitives";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";

const ADMIN_ROLE = "ADMIN" as const;

type StudentProfileFormProps = {
  studentId: string;
  readOnly?: boolean;
  onLoaded?: (student: SchoolUser) => void;
  onSaved?: () => void;
};

export function StudentProfileForm({
  studentId,
  readOnly = false,
  onLoaded,
  onSaved,
}: StudentProfileFormProps) {
  const t = useTranslations("dashboard.adminStudentDetailPage");
  const ts = useTranslations("dashboard.shared");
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
    preferredLocale: "id",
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
      onLoaded?.(user);
      setClasses(((c as any)?.items ?? c ?? []) as SchoolClass[]);
      setForm({
        name: user.name ?? "",
        email: user.email ?? "",
        classId: user.classId ?? "",
        status: user.status ?? "ACTIVE",
        preferredLocale: user.preferredLocale ?? "id",
        phone: user.phone ?? "",
        bio: user.bio ?? "",
        address: user.address ?? "",
        parentName: user.parentName ?? "",
        previousSchool: user.previousSchool ?? "",
        entryYear: user.entryYear != null ? String(user.entryYear) : "",
        avatarUrl: user.avatarUrl ?? "",
      });
    } catch (e: any) {
      setError(e?.message ?? t("failedToLoadStudentProfile"));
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
    if (!file || !token) return;
    try {
      const result = await compressImageToWebp(file);
      const uploaded = await uploadsApi.uploadImage(token, result.dataUrl, "avatar");
      set("avatarUrl", uploaded.url);
    } catch (error) {
      toast.error(
        error instanceof ImageCompressionError
          ? error.message
          : t("thisImageCouldNotBeProcessed"),
      );
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function save() {
    if (!token) return;
    if (form.name.trim().length < 2) {
      toast.error(t("fullNameIsRequired"));
      return;
    }
    if (!isValidEmail(form.email)) {
      toast.error(t("enterAValidEmailAddress"));
      return;
    }
    const entryYear = form.entryYear.trim() ? Number(form.entryYear.trim()) : null;
    if (form.entryYear.trim() && (!Number.isInteger(entryYear) || (entryYear as number) < 1900 || (entryYear as number) > 2100)) {
      toast.error(t("entryYearMustBeAValid"));
      return;
    }
    setSaving(true);
    try {
      const updated = (await usersApi.update(token, studentId, {
        name: form.name.trim(),
        email: form.email.trim(),
        status: form.status,
        preferredLocale: form.preferredLocale,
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
        preferredLocale: updated.preferredLocale ?? prev.preferredLocale,
        avatarUrl: updated.avatarUrl ?? "",
        phone: updated.phone ?? "",
        bio: updated.bio ?? "",
        address: updated.address ?? "",
        parentName: updated.parentName ?? "",
        previousSchool: updated.previousSchool ?? "",
        entryYear: updated.entryYear != null ? String(updated.entryYear) : "",
      }));
      toast.success(t("studentProfileUpdated"));
      onSaved?.();
    } catch (e: any) {
      toast.error(e?.message ?? t("failedToUpdateStudentProfile"));
    } finally {
      setSaving(false);
    }
    // Reload so the graduation date and the new status come from the API.
    void load();
  }

  return (
    <>
      {loading ? <PageLoadingSkeleton cards={1} /> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}

      {student ? (
        <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <SectionCard title={t("profile")} description={t("photoAndAccountSummary")}>
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-full border border-line bg-alt text-2xl font-bold text-mute">
                {form.avatarUrl ? (
                  <img src={form.avatarUrl} alt={ts("photoAlt")} className="h-full w-full object-cover" />
                ) : (
                  (form.name || "S").trim().charAt(0).toUpperCase()
                )}
              </div>
              <div>
                <p className="font-semibold">{student.name}</p>
                <div className="flex items-center gap-1">
                  <p className="text-xs text-mute">{student.email}</p>
                  <CopyEmailButton email={student.email} />
                </div>
                <div className="mt-2">
                  <Badge tone={statusTone(student.status)}>
                    {statusLabel(ts, student.status)}
                  </Badge>
                </div>
              </div>
              {!readOnly ? (
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" className="btn btn-o px-3 py-2 text-xs" onClick={() => fileRef.current?.click()}>
                  <Icon name="upload" className="h-3.5 w-3.5" />{t("uploadPhoto")}</button>
                {form.avatarUrl ? (
                  <button type="button" className="btn btn-o px-3 py-2 text-xs" onClick={() => set("avatarUrl", "")}>{t("remove")}</button>
                ) : null}
              </div>
              ) : null}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void onPhotoChange(e.target.files?.[0])}
              />
              <p className="text-[11px] text-mute">{t("pngJpgOrWebpUpTo")}</p>
            </div>
          </SectionCard>

          <SectionCard title={t("studentDetails")} description={t("editTheFullStudentProfile")}>
            <div className="grid gap-6">
              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  label={t("fullName")}
                  readOnly={readOnly}
                  value={form.name}
                  onChange={(e: any) => set("name", e.target.value)}
                  placeholder={t("studentFullName")}
                />
                <FormField
                  label={t("email")}
                  type="email"
                  readOnly={readOnly}
                  value={form.email}
                  onChange={(e: any) => set("email", e.target.value)}
                  placeholder="student@example.com"
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  label={t("phoneNumber")}
                  readOnly={readOnly}
                  value={form.phone}
                  onChange={(e: any) => set("phone", e.target.value)}
                  placeholder="+62 812-3456-7890"
                />
                <FormField
                  label={t("entryYear")}
                  type="number"
                  readOnly={readOnly}
                  value={form.entryYear}
                  onChange={(e: any) => set("entryYear", e.target.value)}
                  placeholder="2024"
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  label={t("parentGuardianName")}
                  readOnly={readOnly}
                  value={form.parentName}
                  onChange={(e: any) => set("parentName", e.target.value)}
                  placeholder={t("parentOrGuardianName")}
                />
                <FormField
                  label={t("previousSchool")}
                  readOnly={readOnly}
                  value={form.previousSchool}
                  onChange={(e: any) => set("previousSchool", e.target.value)}
                  placeholder={t("previousSchoolName")}
                />
              </div>

              <FormTextarea
                label={t("address")}
                readOnly={readOnly}
                value={form.address}
                onChange={(e: any) => set("address", e.target.value)}
                placeholder={t("studentAddress")}
                rows={3}
              />

              <FormTextarea
                label={t("bio")}
                readOnly={readOnly}
                value={form.bio}
                onChange={(e: any) => set("bio", e.target.value)}
                placeholder={t("shortBioOrNotesAboutThe")}
                rows={4}
              />

              <div className="grid gap-5 sm:grid-cols-2">
                <FormSelect
                  label={t("class")}
                  disabled={readOnly}
                  hint={t("changingClassMayUpdateTheStudent")}
                  options={[
                    { label: t("notAssigned"), value: "" },
                    ...classes.map((c) => ({ label: `${c.name} (${c.code})`, value: c.id })),
                  ]}
                  value={form.classId}
                  onChange={(e: any) => set("classId", e.target.value)}
                />
                <FormSelect
                  label={t("status")}
                  disabled={readOnly}
                  options={[
                    { label: t("invited"), value: "INVITED" },
                    { label: t("active"), value: "ACTIVE" },
                    { label: t("suspended"), value: "SUSPENDED" },
                    { label: t("graduated"), value: "GRADUATED" },
                  ]}
                  value={form.status}
                  onChange={(e: any) => set("status", e.target.value)}
                />
              </div>

              {student.graduatedAt ? (
                <p className="text-[11px] text-mute">
                  {t("graduatedOn", {
                    date: new Date(student.graduatedAt).toLocaleDateString(
                      "id-ID",
                    ),
                  })}
                </p>
              ) : null}

              <FormSelect
                label={ts("interfaceLanguage")}
                disabled={readOnly}
                options={[
                  { label: ts("languageId"), value: "id" },
                  { label: ts("languageEn"), value: "en" },
                ]}
                value={form.preferredLocale}
                onChange={(e: any) => set("preferredLocale", e.target.value)}
              />

              {!readOnly ? (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
                <button type="button" className="btn btn-p px-4 py-2.5 text-sm" onClick={() => void save()} disabled={saving}>
                  {saving ? ts("saving") : ts("saveProfile")}
                </button>
              </div>
              ) : null}
            </div>
          </SectionCard>
        </div>
      ) : null}
    </>
  );
}

type Props = {
  studentId: string;
  readOnly?: boolean;
  backHref?: string;
};

export function AdminStudentDetailPage({
  studentId,
  readOnly = false,
  backHref,
}: Props) {
  const t = useTranslations("dashboard.adminStudentDetailPage");
  const [loadedStudent, setLoadedStudent] = useState<SchoolUser | null>(null);

  useEffect(() => {
    setLoadedStudent(null);
  }, [studentId]);

  return (
    <RoleDashboardPage
      role={readOnly ? "TEACHER" : ADMIN_ROLE}
      title={loadedStudent?.name ?? t("studentProfileDetails")}
      subtitle={
        loadedStudent?.studentCode
          ? t("studentIdLabel", { code: loadedStudent.studentCode })
          : t("studentProfileDetails")
      }
      actions={
        <Link href={backHref ?? "/app/students"} className="btn btn-o inline-flex items-center gap-2 px-4 py-2.5 text-sm">
          <Icon name="chev" className="h-4 w-4 rotate-90" />{t("backToStudents")}</Link>
      }
    >
      <StudentProfileForm
        studentId={studentId}
        readOnly={readOnly}
        onLoaded={setLoadedStudent}
      />
    </RoleDashboardPage>
  );
}

type StudentProfileModalProps = {
  studentId: string | null;
  readOnly?: boolean;
  onClose: () => void;
  onSaved?: () => void;
};

export function StudentProfileModal({
  studentId,
  readOnly = false,
  onClose,
  onSaved,
}: StudentProfileModalProps) {
  const t = useTranslations("dashboard.adminStudentDetailPage");
  const tc = useTranslations("common");
  const [loadedStudent, setLoadedStudent] = useState<SchoolUser | null>(null);

  useEffect(() => {
    setLoadedStudent(null);
  }, [studentId]);

  return (
    <FormModal
      open={!!studentId}
      title={loadedStudent?.name ?? t("studentProfileDetails")}
      description={
        loadedStudent?.studentCode
          ? t("studentIdLabel", { code: loadedStudent.studentCode })
          : t("studentProfileDetails")
      }
      onClose={onClose}
      size="xl"
      cancelLabel={tc("close")}
    >
      {studentId ? (
        <StudentProfileForm
          studentId={studentId}
          readOnly={readOnly}
          onLoaded={setLoadedStudent}
          onSaved={onSaved}
        />
      ) : null}
    </FormModal>
  );
}
