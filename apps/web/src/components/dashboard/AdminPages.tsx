"use client";

import { CopyEmailButton } from "@/components/ui/CopyEmailButton";
import { useLocale, useTranslations } from "next-intl";
import { PlanCarousel, type ApiPlan } from "@/components/landing/Pricing";
import { CustomPricingRequestForm } from "@/components/landing/CustomPricingRequestForm";
import { useAuth } from "@/lib/auth";
import { authApi } from "@/lib/api";
import { refreshSchoolBranding } from "@/lib/useSchoolBranding";
import {
  analyticsApi,
  announcementsApi,
  assignmentsApi,
  attendanceApi,
  coursesApi,
  classesApi,
  customPricingApi,
  idCodesApi,
  type IdCodeRole,
  invoicesApi,
  plansApi,
  paymentsApi,
  schoolsApi,
  settingsApi,
  subscriptionsApi,
  uploadsApi,
  usersApi,
  type PaymentHistoryItem,
} from "@/lib/api";
import { invoiceNumber } from "@/lib/invoicePdf";
import { compressImageToWebp, formatBytes, ImageCompressionError } from "@/lib/image";
import { planBreakdown } from "@/lib/planPricing";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RoleDashboardPage } from "./RoleDashboardPage";
import {
  ActionButton,
  EmptyHint,
  FormField,
  FormSelect,
  FormTextarea,
  PasswordField,
  RowActions,
  TableShell,
  Toolbar,
} from "./PageKit";
import { Badge, SectionCard, StatCard } from "./Primitives";
import { Icon } from "@/components/ui/Icon";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { FormModal } from "@/components/ui/FormModal";
import { useToast } from "@/components/ui/Toast";
import { PageLoadingSkeleton, Skeleton } from "@/components/ui/Skeleton";

const ADMIN_ROLE = "ADMIN" as const;

function rupiah(value: number): string {
  return `Rp${Math.round(value).toLocaleString("id-ID")}`;
}

export function AdminAttendancePage({ role = "ADMIN", title = "Attendance", subtitle = "Track student attendance." }: { role?: "ADMIN" | "TEACHER"; title?: string; subtitle?: string } = {}) {
  const t = useTranslations("dashboard.attendance");
  const { accessToken: token, user } = useAuth();
  const isAdmin = role === "ADMIN";
  const [records, setRecords] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [classId, setClassId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [status, setStatus] = useState("PRESENT");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [filterClass, setFilterClass] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editRecord, setEditRecord] = useState<any | null>(null);
  const [editStatus, setEditStatus] = useState("PRESENT");
  const [savingEdit, setSavingEdit] = useState(false);

  async function refresh() {
    if (!token) return;
    const [a, c, s] = await Promise.all([
      attendanceApi.list(token, { limit: 100, classId: filterClass || undefined }),
      classesApi.list(token, { limit: 100 }),
      usersApi.list(token, { role: "STUDENT", limit: 100 }).catch(() => ({ items: [] })),
    ]);
    setRecords(Array.isArray(a?.items) ? a.items : []);
    setClasses(Array.isArray(c?.items) ? c.items : []);
    setStudents(Array.isArray(s?.items) ? s.items : []);
  }

  useEffect(() => {
    if (token) refresh().catch(() => setRecords([]));
  }, [token, filterClass]);

  const classNameById = new Map(classes.map((c: any) => [c.id, c.name]));
  const studentNameById = new Map(students.map((s: any) => [s.id, s.name]));

  const filteredRecords = records.filter((r: any) =>
    filterClass ? r.classId === filterClass : true,
  );

  return (
    <RoleDashboardPage role={role} title={title} subtitle={subtitle}>
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      {isAdmin ? (
        <EmptyHint>
          {t("recordedByTeachersReview")}
        </EmptyHint>
      ) : null}
      {!isAdmin ? (
      <SectionCard title={t("recordAttendance")} description={t("addAnAttendanceRecordForA")}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <FormSelect
            label={t("class")}
            options={[{ label: t("selectClass"), value: "" }, ...classes.map((c: any) => ({ label: `${c.name} · ${c.code ?? ""}`, value: c.id }))]}
            value={classId}
            onChange={(e: any) => {
              setClassId(e.target.value);
              setStudentId("");
            }}
          />
          <FormSelect
            label={t("student")}
            options={[
              { label: "Select student", value: "" },
              ...students
                .filter((s: any) => !classId || s.classId === classId)
                .map((s: any) => ({ label: s.name, value: s.id })),
            ]}
            value={studentId}
            onChange={(e: any) => setStudentId(e.target.value)}
          />
          <FormField
            label={t("date")}
            type="date"
            value={date}
            onChange={(e: any) => setDate(e.target.value)}
          />
          <FormSelect
            label={t("status")}
            options={["PRESENT", "LATE", "ABSENT", "EXCUSED"].map((v) => ({ label: v, value: v }))}
            value={status}
            onChange={(e: any) => setStatus(e.target.value)}
          />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <ActionButton
            icon="plus"
            disabled={submitting}
            onClick={async () => {
              if (!token || !classId || !studentId) {
                setError(t("classAndStudentAreRequired"));
                return;
              }
              setSubmitting(true);
              setError(null);
              try {
                await attendanceApi.create(token, { classId, studentId, status, date });
                await refresh();
                setNotice(t("attendanceRecorded"));
              } catch (e: any) {
                setError(e?.message ?? t("failedToRecordAttendance"));
              } finally {
                setSubmitting(false);
              }
            }}
          >
            {submitting ? t("saving") : t("recordAttendance")}
          </ActionButton>
        </div>
      </SectionCard>
      ) : null}
      <SectionCard
        title={t("attendanceRecords")}
        description={
          isAdmin
            ? t("recordsSubmittedByTeachers")
            : t("recordsForTheClassesYouTeach")
        }
        bodyClassName="p-0"
      >
        <Toolbar placeholder={t("filterByClass")}>
          <select
            value={filterClass}
            onChange={(e: any) => setFilterClass(e.target.value)}
            className="h-9 rounded-lg border border-line bg-surface px-3 text-xs"
          >
            <option value="">{t("allClasses")}</option>
            {classes.map((c: any) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Toolbar>
        <TableShell minWidth={700}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">{t("student")}</th>
              <th className="px-3 py-3 font-bold">{t("class")}</th>
              <th className="px-3 py-3 font-bold">{t("status")}</th>
              <th className="px-3 py-3 font-bold">{t("date")}</th>
              <th className="px-5 py-3 text-right font-bold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-mute">{t("noAttendanceRecordsYet")}</td>
              </tr>
            ) : null}
            {filteredRecords.map((r: any) => (
              <tr key={r.id}>
                <td className="px-5 py-3 font-semibold">{studentNameById.get(r.studentId) ?? r.studentId}</td>
                <td className="px-3 py-3 text-mute">{classNameById.get(r.classId) ?? r.classId}</td>
                <td className="px-3 py-3">
                  <Badge tone={r.status === "PRESENT" ? "green" : r.status === "LATE" ? "sun" : r.status === "ABSENT" ? "red" : "neutral"}>
                    {r.status}
                  </Badge>
                </td>
                <td className="px-3 py-3 text-mute">{new Date(r.date).toLocaleDateString()}</td>
                <td className="px-5 py-3">
                  <RowActions
                    onEditClick={() => {
                      setEditRecord(r);
                      setEditStatus(r.status);
                      setError(null);
                    }}
                    onDelete
                    deleteLabel="Delete record"
                    onDeleteClick={async () => {
                      if (!token) return;
                      try {
                        await attendanceApi.remove(token, r.id);
                        await refresh();
                        setNotice(t("recordDeleted"));
                      } catch (e: any) {
                        setError(e?.message ?? t("failedToDeleteRecord"));
                      }
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      </SectionCard>

      <FormModal
        open={editRecord !== null}
        title={t("editAttendance")}
        description={t("correctTheStatusForThisDated")}
        onClose={() => {
          if (!savingEdit) setEditRecord(null);
        }}
        submitLabel={t("saveChanges")}
        submitting={savingEdit}
        onSubmit={async () => {
          if (!token || !editRecord) return;
          setSavingEdit(true);
          setError(null);
          try {
            await attendanceApi.update(token, editRecord.id, {
              status: editStatus,
            });
            await refresh();
            setEditRecord(null);
            setNotice(t("attendanceUpdated"));
          } catch (editError: any) {
            setError(editError?.message ?? t("failedToUpdateAttendance"));
          } finally {
            setSavingEdit(false);
          }
        }}
      >
        {editRecord ? (
          <div className="grid gap-3 text-sm">
            <p>
              <span className="font-bold">{t("student2")}</span>{" "}
              {studentNameById.get(editRecord.studentId) ?? editRecord.studentId}
            </p>
            <p>
              <span className="font-bold">{t("class2")}</span>{" "}
              {classNameById.get(editRecord.classId) ?? editRecord.classId}
            </p>
            <p>
              <span className="font-bold">{t("date2")}</span>{" "}
              {new Date(editRecord.date).toLocaleDateString()}
            </p>
            <FormSelect
              label={t("status")}
              options={["PRESENT", "LATE", "ABSENT", "EXCUSED"].map((value) => ({
                label: value,
                value,
              }))}
              value={editStatus}
              onChange={(event: any) => setEditStatus(event.target.value)}
            />
            {error ? <p className="text-sm text-red-500">{error}</p> : null}
          </div>
        ) : null}
      </FormModal>
    </RoleDashboardPage>
  );
}

export function AdminAnnouncementsPage() {
  const t = useTranslations("dashboard.announcements");
  const { accessToken: token } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("ALL");
  const [classId, setClassId] = useState("");
  const [classes, setClasses] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function refresh() {
    if (!token) return;
    const res: any = await announcementsApi.list(token, { limit: 100 });
    setItems(Array.isArray(res?.items) ? res.items : Array.isArray(res) ? res : []);
  }

  useEffect(() => {
    if (token) refresh().catch(() => setItems([]));
  }, [token]);

  useEffect(() => {
    if (!token) return;
    classesApi
      .list(token, { limit: 100 })
      .then((res: any) => setClasses(Array.isArray(res?.items) ? res.items : []))
      .catch(() => setClasses([]));
  }, [token]);

  async function handleCreate() {
    if (!token || title.trim().length < 2 || body.trim().length < 2) {
      setError(t("titleAndBodyAreRequired"));
      return;
    }
    if (audience === "CLASS" && !classId) {
      setError(t("chooseAClassForThisAnnouncement"));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await announcementsApi.create(token, {
        title: title.trim(),
        body: body.trim(),
        audience,
        ...(audience === "CLASS" ? { classId } : {}),
      });
      setTitle("");
      setBody("");
      setAudience("ALL");
      setClassId("");
      await refresh();
      setNotice(t("announcementPosted"));
      setModalOpen(false);
    } catch (e: any) {
      setError(e?.message ?? t("failedToPostAnnouncement"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RoleDashboardPage role={ADMIN_ROLE} title={t("announcements")} subtitle={t("schoolAnnouncements")}>
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      <div className="flex items-center gap-4 mb-4">
        <ActionButton
          icon="plus"
          onClick={() => setModalOpen(true)}
          disabled={submitting}
        >{t("postAnnouncement")}</ActionButton>
      </div>
      <SectionCard title={t("announcements")} description={t("allAnnouncements")} bodyClassName="p-0">
        <TableShell minWidth={600}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">{t("title")}</th>
              <th className="px-3 py-3 font-bold">{t("audience")}</th>
              <th className="px-3 py-3 font-bold">{t("body")}</th>
              <th className="px-5 py-3 text-right font-bold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-mute">{t("noAnnouncementsYet")}</td>
              </tr>
            ) : null}
            {items.map((a: any) => (
              <tr key={a.id}>
                <td className="px-5 py-3 font-semibold">{a.title}</td>
                <td className="px-3 py-3">
                  <Badge tone={a.audience === "CLASS" ? "violet" : a.audience === "ALL" ? "brand" : "neutral"}>
                    {a.audience === "CLASS"
                      ? classes.find((c: any) => c.id === a.classId)?.name ?? t("class")
                      : a.audience === "STUDENTS"
                        ? t("students")
                        : a.audience === "TEACHERS"
                          ? t("teachers")
                          : t("everyone")}
                  </Badge>
                </td>
                <td className="px-3 py-3 text-mute">{a.body}</td>
                <td className="px-5 py-3">
                  <RowActions
                    onDelete
                    deleteLabel={t("deleteAnnouncementWithName", { title: a.title })}
                    onDeleteClick={async () => {
                      if (!token) return;
                      try {
                        await announcementsApi.remove(token, a.id);
                        await refresh();
                        setNotice(t("announcementDeleted"));
                      } catch (e: any) {
                        setError(e?.message ?? t("failedToDeleteAnnouncement"));
                      }
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      </SectionCard>
      <FormModal
        open={modalOpen}
        title={t("postAnnouncement")}
        description={t("createANewSchoolAnnouncement")}
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreate}
        submitting={submitting}
        submitLabel={t("post")}
        cancelLabel={t("cancel")}
      >
        <div className="grid gap-3">
          <FormField label={t("title")} value={title} onChange={(e: any) => setTitle(e.target.value)} />
          <FormSelect
            label={t("audience")}
            options={[
              { label: t("everyoneInTheSchool"), value: "ALL" },
              { label: t("allStudents"), value: "STUDENTS" },
              { label: t("allTeachers"), value: "TEACHERS" },
              { label: t("oneClassOnly"), value: "CLASS" },
            ]}
            value={audience}
            onChange={(e: any) => setAudience(e.target.value)}
          />
          {audience === "CLASS" ? (
            <FormSelect
              label={t("class")}
              options={[
                { label: t("selectClass"), value: "" },
                ...classes.map((c: any) => ({
                  label: `${c.name} · ${c.code}`,
                  value: c.id,
                })),
              ]}
              value={classId}
              onChange={(e: any) => setClassId(e.target.value)}
              required
            />
          ) : null}
          <FormTextarea label={t("body")} value={body} onChange={(e: any) => setBody(e.target.value)} />
        </div>
      </FormModal>
    </RoleDashboardPage>
  );
}

export function AdminAnalyticsPage() {
  const t = useTranslations("dashboard.analytics");
  const { accessToken: token } = useAuth();
  const [overview, setOverview] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    analyticsApi
      .overview(token)
      .then((res: any) => setOverview(res ?? null))
      .catch(() => setError(t("failedToLoadAnalytics")));
  }, [token]);

  const entries = overview ? Object.entries(overview) : [];

  return (
    <RoleDashboardPage role={ADMIN_ROLE} title={t("analytics")} subtitle={t("schoolAnalytics")}>
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {entries.length === 0 ? (
          <EmptyHint>{t("noAnalyticsDataYet")}</EmptyHint>
        ) : (
          entries.map(([key, value]) => (
            <StatCard
              key={key}
              stat={{
                label: key,
                value: String(value),
                caption: "overview",
                icon: "chart",
                tone: "brand",
              }}
            />
          ))
        )}
      </div>
    </RoleDashboardPage>
  );
}

export function AdminCustomPricingPage() {
  const t = useTranslations("landing.customPricingRequest");
  const tPlan = useTranslations("dashboard.plan");
  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title={tPlan("requestCustomPricing")}
      subtitle={t("subtitle")}
      actions={
        <Link href="/app/plans" className="btn btn-o whitespace-nowrap px-4 py-2.5 text-sm">
          {tPlan("plansBilling")}
        </Link>
      }
    >
      <div className="grid gap-6">
        <SectionCard
          title={tPlan("requestDetails")}
          description={tPlan("requestDetailsDesc")}
        >
          <CustomPricingRequestForm variant="dashboard" />
        </SectionCard>
      </div>
    </RoleDashboardPage>
  );
}

export function AdminProfilePage() {
  const t = useTranslations("dashboard.profile");
  const { accessToken: token, user, updateUser } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [studentPattern, setStudentPattern] = useState("");
  const [teacherPattern, setTeacherPattern] = useState("");
  const [savingPatterns, setSavingPatterns] = useState(false);
  const [patternError, setPatternError] = useState<string | null>(null);
  const [applyTarget, setApplyTarget] = useState<IdCodeRole | null>(null);
  const [applying, setApplying] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoInfo, setLogoInfo] = useState("");
  const [brandDisplay, setBrandDisplay] = useState<"both" | "logo" | "name">(
    "logo",
  );
  const logoInputRef = useRef<HTMLInputElement>(null);
  const savedRef = useRef<{
    form: typeof form;
    logoUrl: string | null;
    brandDisplay: "both" | "logo" | "name";
  } | null>(null);
  const [form, setForm] = useState({
    name: user?.schoolName ?? "",
    address: "",
    city: "",
    bio: "",
    email: "",
    phone: "",
    academicYear: "2026/2027",
    semester: "Ganjil",
  });

  async function handleLogo(file: File | undefined) {
    if (!file || !token) return;
    setUploading(true);
    try {
      const compressed = await compressImageToWebp(file, { maxDimension: 512 });
      const uploaded = await uploadsApi.uploadImage(token, compressed.dataUrl, "logo");
      setLogoPreview(compressed.dataUrl);
      setLogoUrl(uploaded.url);
      setLogoInfo(
        `${compressed.width}×${compressed.height} · ${formatBytes(compressed.size)}`,
      );
      toast.success(t("logoUploaded"));
    } catch (error) {
      toast.error(
        error instanceof ImageCompressionError
          ? error.message
          : t("failedToUploadLogo"),
      );
    } finally {
      setUploading(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  }

  function resetForm() {
    const snapshot = savedRef.current;
    if (!snapshot) return;
    setForm(snapshot.form);
    setLogoUrl(snapshot.logoUrl);
    setLogoPreview(snapshot.logoUrl);
    setBrandDisplay(snapshot.brandDisplay);
    setLogoInfo("");
  }

  async function handleSave() {
    if (!token) return;
    if (form.name.trim().length < 2) {
      toast.error(t("institutionNameMustBeAtLeast"));
      return;
    }
    setSaving(true);
    try {
      await schoolsApi.updateMe(token, { name: form.name.trim() });
      const entries: Array<[string, string]> = [
        ["address", form.address.trim()],
        ["city", form.city.trim()],
        ["bio", form.bio.trim()],
        ["email", form.email.trim()],
        ["phone", form.phone.trim()],
        ["academicYear", form.academicYear.trim()],
        ["semester", form.semester.trim()],
        ["logoUrl", logoUrl || ""],
        ["brandDisplay", brandDisplay],
      ];
      await Promise.all(
        entries.map(([key, value]) => settingsApi.upsert(token, { key, value })),
      );
      const snapshot = {
        form: { ...form, name: form.name.trim() },
        logoUrl,
        brandDisplay,
      };
      savedRef.current = snapshot;
      setForm(snapshot.form);
      if (user) updateUser({ ...user, schoolName: snapshot.form.name });
      // The dashboard shell shows this name/logo, so refresh it right away.
      refreshSchoolBranding();
      toast.success(t("institutionProfileSaved"));
    } catch (e: any) {
      toast.error(e?.message ?? t("failedToSaveProfile"));
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const [settingsResult, schoolResult, patternResult] = await Promise.allSettled([
          settingsApi.list(token),
          schoolsApi.current(token),
          idCodesApi.patterns(token),
        ]);
        if (cancelled) return;

        const response: any =
          settingsResult.status === "fulfilled" ? settingsResult.value : [];
        const school: any =
          schoolResult.status === "fulfilled" ? schoolResult.value : null;
        const items: any[] = Array.isArray(response)
          ? response
          : (response?.items ?? []);
        const values = new Map<string, string>(
          items.map((item) => [item.key, String(item.value ?? "")]),
        );

        const next = {
          name: school?.name || values.get("schoolName") || user?.schoolName || "",
          address: values.get("address") || "",
          city: values.get("city") || "",
          bio: values.get("bio") || "",
          email: values.get("email") || "",
          phone: values.get("phone") || "",
          academicYear: values.get("academicYear") || "2026/2027",
          semester: values.get("semester") || "Ganjil",
        };
        const nextLogo = values.get("logoUrl") || null;
        const storedDisplay = values.get("brandDisplay");
        const nextBrandDisplay: "both" | "logo" | "name" =
          storedDisplay === "both" || storedDisplay === "name"
            ? storedDisplay
            : "logo";

        if (patternResult.status === "fulfilled") {
          setStudentPattern(patternResult.value.student ?? "");
          setTeacherPattern(patternResult.value.teacher ?? "");
        }

        setForm(next);
        setLogoUrl(nextLogo);
        setLogoPreview(nextLogo);
        setBrandDisplay(nextBrandDisplay);
        savedRef.current = {
          form: next,
          logoUrl: nextLogo,
          brandDisplay: nextBrandDisplay,
        };
      } catch {
        if (!cancelled) toast.error(t("failedToLoadInstitutionProfile"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

    function idPreview(pattern: string): string | null {
    const value = pattern.trim();
    if (!value) return null;
    return value
      .replace(/\{class\}/g, "7A")
      .replace(/\{year\}/g, String(new Date().getFullYear()))
      .replace(/\{seq(?::(\d{1,2}))?\}/g, (_match, width?: string) =>
        String(1).padStart(Number(width ?? 3), "0"),
      );
  }

  async function savePatterns() {
    if (!token) return;
    setSavingPatterns(true);
    setPatternError(null);
    try {
      await idCodesApi.savePattern(token, "student", studentPattern.trim() || null);
      await idCodesApi.savePattern(token, "teacher", teacherPattern.trim() || null);
      toast.success(t("idPatternSaved"));
    } catch (e: any) {
      setPatternError(e?.message ?? t("failedToSaveProfile"));
    } finally {
      setSavingPatterns(false);
    }
  }

  async function applyPattern(role: IdCodeRole) {
    if (!token) return;
    setApplying(true);
    try {
      const count = await idCodesApi.apply(token, role);
      toast.success(t("idPatternApplied", { count }));
      setApplyTarget(null);
    } catch (e: any) {
      toast.error(e?.message ?? t("failedToSaveProfile"));
    } finally {
      setApplying(false);
    }
  }

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title={t("institutionProfile")}
      subtitle={t("manageHowYourSchoolAppearsAcross")}
    >
      {loading ? (
        <PageLoadingSkeleton cards={2} />
      ) : (
        <div className="grid gap-6">
          <section className="panel overflow-hidden rounded-2xl shadow">
            <div className="h-24 bg-brand/10" />
            <div className="-mt-10 flex flex-col gap-5 px-6 pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl border-4 border-surface bg-alt text-brand shadow-sm">
                  {logoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logoPreview}
                      alt={t("institutionLogo")}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Icon name={"school"} className="h-9 w-9" />
                  )}
                </div>
                <div className="pb-1">
                  <h2 className="f text-xl font-bold">{form.name || "Your institution"}</h2>
                  <p className="mt-0.5 text-sm text-mute">
                    {form.address || form.city
                      ? [form.address, form.city].filter(Boolean).join(", ")
                      : t("addAnAddressSoStudentsAnd")}
                  </p>
                  <p className="mt-1 text-[11px] text-mute">
                    {logoInfo || t("institutionLogoNote")}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pb-1">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  disabled={uploading}
                  className="btn btn-o inline-flex items-center gap-2 px-3 py-2 text-xs disabled:opacity-60"
                >
                  <Icon name="upload" className="h-3.5 w-3.5" />
                  {uploading ? t("uploading") : t("uploadLogo")}
                </button>
                {logoPreview ? (
                  <button
                    type="button"
                    className="btn btn-o px-3 py-2 text-xs"
                    onClick={() => {
                      setLogoUrl(null);
                      setLogoPreview(null);
                      setLogoInfo("");
                    }}
                  >{t("remove")}</button>
                ) : null}
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleLogo(e.target.files?.[0])}
                />
              </div>
            </div>
          </section>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="grid gap-6">
              <SectionCard
                title={t("institutionDetails")}
                description={t("theNameAndDescriptionShownTo")}
              >
                <div className="grid gap-5">
                  <FormField
                    label={t("institutionName")}
                    value={form.name}
                    onChange={(e: any) => setForm({ ...form, name: e.target.value })}
                    placeholder={t("eGLerniaInternationalSchool")}
                  />
                  <FormTextarea
                    label={t("bioDescription")}
                    value={form.bio}
                    onChange={(e: any) => setForm({ ...form, bio: e.target.value })}
                    placeholder={t("shortDescriptionOfYourInstitution")}
                    rows={4}
                  />
                </div>
              </SectionCard>

              <SectionCard
                title={t("brandDisplay")}
                description={t("brandDisplayDescription")}
              >
                <div
                  role="group"
                  aria-label={t("brandDisplay")}
                  className="grid gap-2 sm:grid-cols-3"
                >
                  {(
                    [
                      { value: "both", label: t("brandDisplayBoth") },
                      { value: "logo", label: t("brandDisplayLogo") },
                      { value: "name", label: t("brandDisplayName") },
                    ] as const
                  ).map((option) => {
                    const active = brandDisplay === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setBrandDisplay(option.value)}
                        className={
                          active
                            ? "rounded-xl border border-brand bg-brand/10 px-3 py-2.5 text-sm font-semibold text-brand"
                            : "rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-semibold text-mute hover:bg-alt hover:text-ink"
                        }
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-alt/60 px-3 py-2.5">
                  {brandDisplay !== "name" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logoPreview || "https://cdn.lernialms.com/lernia-logo/1.png"}
                      alt=""
                      className="h-8 w-auto max-w-[96px] shrink-0 object-contain"
                    />
                  ) : null}
                  {brandDisplay !== "logo" ? (
                    <span className="truncate text-sm font-bold">
                      {form.name || "LerniaLMS"}
                    </span>
                  ) : null}
                </div>
              </SectionCard>

              <SectionCard
                title={t("contactInformation")}
                description={t("howParentsAndStaffCanReach")}
              >
                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField
                    label={t("email")}
                    type="email"
                    value={form.email}
                    onChange={(e: any) => setForm({ ...form, email: e.target.value })}
                    placeholder="school@example.com"
                  />
                  <FormField
                    label={t("phone")}
                    value={form.phone}
                    onChange={(e: any) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+62 21 1234 5678"
                  />
                  <FormField
                    label={t("city")}
                    value={form.city}
                    onChange={(e: any) => setForm({ ...form, city: e.target.value })}
                    placeholder={t("city")}
                  />
                  <FormTextarea
                    label={t("address")}
                    value={form.address}
                    onChange={(e: any) => setForm({ ...form, address: e.target.value })}
                    placeholder={t("streetAndNumber")}
                    rows={3}
                    className="sm:col-span-2"
                  />
                </div>
              </SectionCard>
            </div>

            <div className="grid gap-6">
              <SectionCard
                title={t("academicPeriod")}
                description={t("shownOnReportsAndDashboards")}
              >
                <div className="grid gap-5">
                  <FormField
                    label={t("academicYear")}
                    value={form.academicYear}
                    onChange={(e: any) =>
                      setForm({ ...form, academicYear: e.target.value })
                    }
                    placeholder="2026/2027"
                  />
                  <FormSelect
                    label={t("semester")}
                    options={[
                      { label: t("semesterOdd"), value: "Ganjil" },
                      { label: t("semesterEven"), value: "Genap" },
                    ]}
                    value={form.semester}
                    onChange={(e: any) => setForm({ ...form, semester: e.target.value })}
                  />
                </div>
              </SectionCard>

              <SectionCard title={t("atAGlance")} description={t("institutionSummary")}>
                <dl className="grid gap-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-mute">{t("name")}</dt>
                    <dd className="text-right font-semibold">{form.name || "—"}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-mute">{t("contact")}</dt>
                    <dd className="text-right font-semibold">
                      {form.email || form.phone || "—"}
                      {form.email ? <CopyEmailButton email={form.email} /> : null}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-mute">{t("academicPeriod")}</dt>
                    <dd className="text-right font-semibold">
                      {form.academicYear} · {
                        form.semester === "Ganjil" || form.semester === "Odd"
                          ? t("semesterOdd")
                          : form.semester === "Genap" || form.semester === "Even"
                            ? t("semesterEven")
                            : form.semester
                      }
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-mute">{t("logo")}</dt>
                    <dd className="text-right font-semibold">
                      {logoUrl ? t("uploaded") : t("notSet")}
                    </dd>
                  </div>
                </dl>
              </SectionCard>
            </div>
          </div>

          <SectionCard
            title={t("idPatternSection")}
            description={t("idPatternDescription")}
          >
            <div className="grid gap-5">
              <p className="text-xs text-mute">{t("idPatternHint")}</p>
              <div className="grid gap-5 md:grid-cols-2">
                <div className="grid gap-3">
                  <FormField
                    label={t("studentIdPattern")}
                    value={studentPattern}
                    onChange={(e: any) => setStudentPattern(e.target.value)}
                    placeholder="{year}{seq:3}"
                    hint={t("idPatternEmptyHint")}
                  />
                  {idPreview(studentPattern) ? (
                    <p className="text-xs text-mute">
                      {t("idPatternPreview")}:{" "}
                      <code className="rounded bg-alt px-1.5 py-0.5 font-semibold text-ink">
                        {idPreview(studentPattern)}
                      </code>
                    </p>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn-o w-fit px-3 py-2 text-xs"
                    onClick={() => setApplyTarget("student")}
                    disabled={!studentPattern.trim()}
                  >
                    {t("applyStudentPattern")}
                  </button>
                </div>
                <div className="grid gap-3">
                  <FormField
                    label={t("teacherIdPattern")}
                    value={teacherPattern}
                    onChange={(e: any) => setTeacherPattern(e.target.value)}
                    placeholder="GR-{year}-{seq:3}"
                    hint={t("idPatternEmptyHint")}
                  />
                  {idPreview(teacherPattern) ? (
                    <p className="text-xs text-mute">
                      {t("idPatternPreview")}:{" "}
                      <code className="rounded bg-alt px-1.5 py-0.5 font-semibold text-ink">
                        {idPreview(teacherPattern)}
                      </code>
                    </p>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn-o w-fit px-3 py-2 text-xs"
                    onClick={() => setApplyTarget("teacher")}
                    disabled={!teacherPattern.trim()}
                  >
                    {t("applyTeacherPattern")}
                  </button>
                </div>
              </div>
              {patternError ? (
                <p className="text-sm text-red-500">{patternError}</p>
              ) : null}
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  className="btn btn-p px-4 py-2.5 text-sm"
                  onClick={() => void savePatterns()}
                  disabled={savingPatterns}
                >
                  {savingPatterns ? t("saving") : t("saveIdPattern")}
                </button>
              </div>
            </div>
          </SectionCard>

          <div className="panel sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line px-5 py-4 shadow-lg">
            <p className="text-xs text-mute">{t("changesApplyToEveryoneInYour")}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-o px-4 py-2.5 text-sm"
                onClick={resetForm}
                disabled={saving}
              >{t("cancel")}</button>
              <button
                type="button"
                className="btn btn-p px-4 py-2.5 text-sm"
                onClick={() => void handleSave()}
                disabled={saving || uploading}
              >
                {saving ? t("saving") : t("saveChanges")}
              </button>
            </div>
          </div>
        </div>
      )}
      {applyTarget ? (
        <ConfirmModal
          open
          variant="warning"
          title={t("applyPatternTitle")}
          description={
            applyTarget === "student"
              ? t("applyStudentPatternDescription")
              : t("applyTeacherPatternDescription")
          }
          confirmLabel={t("applyIdPattern")}
          loading={applying}
          onClose={() => {
            if (!applying) setApplyTarget(null);
          }}
          onConfirm={async () => {
            await applyPattern(applyTarget);
          }}
        />
      ) : null}
    </RoleDashboardPage>
  );
}

export function AdminSettingsPage() {
  const t = useTranslations("dashboard.settings");
  const { accessToken: token, user, updateUser, logout } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user?.name ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user?.avatarUrl ?? null);
  const [avatarInfo, setAvatarInfo] = useState("");
  const [address, setAddress] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [password, setPassword] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [adminCount, setAdminCount] = useState<number | null>(null);
  const [admins, setAdmins] = useState<any[]>([]);
  const [adminLimit, setAdminLimit] = useState<number | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminForm, setAdminForm] = useState({ name: "", email: "" });
  const [adminCreateError, setAdminCreateError] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const savedRef = useRef<{ name: string; address: string; avatarUrl: string | null } | null>(
    null,
  );

  async function loadAdmins() {
    if (!token) return;
    const [adminsResult, subResult] = await Promise.allSettled([
      usersApi.list(token, { role: "ADMIN", limit: 100 }),
      subscriptionsApi.current(token),
    ]);
    if (adminsResult.status === "fulfilled") {
      const payload: any = adminsResult.value;
      const items: any[] = Array.isArray(payload?.items) ? payload.items : [];
      const onlyAdmins = items.filter((item) => item.role === "ADMIN");
      setAdmins(onlyAdmins);
      setAdminCount(onlyAdmins.length);
    }
    if (subResult.status === "fulfilled") {
      const sub: any = subResult.value;
      setAdminLimit(sub?.plan?.maxAdmins ?? null);
    }
  }

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.allSettled([
      settingsApi.list(token),
      usersApi.list(token, { role: "ADMIN", limit: 100 }),
      subscriptionsApi.current(token),
    ]).then(([settingsResult, adminsResult, subResult]) => {
      if (cancelled) return;

      const response: any =
        settingsResult.status === "fulfilled" ? settingsResult.value : [];
      const items: any[] = Array.isArray(response)
        ? response
        : (response?.items ?? []);
      const stored = items.find((item) => item.key === "adminAddress");
      const nextAddress = stored ? String(stored.value ?? "") : "";
      setAddress(nextAddress);
      savedRef.current = {
        name: user?.name ?? "",
        address: nextAddress,
        avatarUrl: user?.avatarUrl ?? null,
      };

      if (adminsResult.status === "fulfilled") {
        const payload: any = adminsResult.value;
        const adminItems: any[] = Array.isArray(payload?.items) ? payload.items : [];
        const onlyAdmins = adminItems.filter((item) => item.role === "ADMIN");
        setAdmins(onlyAdmins);
        setAdminCount(onlyAdmins.length);
      }
      if (subResult.status === "fulfilled") {
        const sub: any = subResult.value;
        setAdminLimit(sub?.plan?.maxAdmins ?? null);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const isOnlyAdmin = adminCount === 1;

  async function handleAvatar(file: File | undefined) {
    if (!file || !token) return;
    setUploading(true);
    try {
      const compressed = await compressImageToWebp(file, { maxDimension: 512 });
      const uploaded = await uploadsApi.uploadImage(token, compressed.dataUrl, "avatar");
      setAvatarPreview(compressed.dataUrl);
      setAvatarUrl(uploaded.url);
      setAvatarInfo(`${compressed.width}×${compressed.height} · ${formatBytes(compressed.size)}`);
      toast.success(t("photoUploaded"));
    } catch (caught) {
      toast.error(
        caught instanceof ImageCompressionError
          ? caught.message
          : t("thisImageCouldNotBeProcessed"),
      );
    } finally {
      setUploading(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  function resetProfile() {
    const snapshot = savedRef.current;
    if (!snapshot) return;
    setName(snapshot.name);
    setAddress(snapshot.address);
    setAvatarUrl(snapshot.avatarUrl);
    setAvatarPreview(snapshot.avatarUrl);
    setAvatarInfo("");
  }

  async function saveProfile() {
    if (!token) return;
    if (name.trim().length < 2) {
      toast.error(t("fullNameMustBeAtLeast"));
      return;
    }
    setSaving(true);
    try {
      await authApi.updateMe(token, { name: name.trim(), avatarUrl });
      await settingsApi.upsert(token, { key: "adminAddress", value: address.trim() });
      savedRef.current = { name: name.trim(), address, avatarUrl };
      setName(name.trim());
      if (user) {
        updateUser({ ...user, name: name.trim(), avatarUrl });
      }
      toast.success(t("settingsSaved"));
    } catch (e: any) {
      toast.error(e?.message ?? t("failedToSaveSettings"));
    } finally {
      setSaving(false);
    }
  }

  async function createAdminSubmit() {
    if (!token) return;
    if (adminForm.name.trim().length < 2) {
      setAdminCreateError(t("fullNameMustBeAtLeast"));
      return;
    }
    if (!adminForm.email.trim()) {
      setAdminCreateError(t("adminEmail"));
      return;
    }
    setAdminSaving(true);
    setAdminCreateError(null);
    try {
      await usersApi.create(token, {
        name: adminForm.name.trim(),
        email: adminForm.email.trim(),
        role: "ADMIN",
      });
      toast.success(t("adminCreated"));
      setAdminModalOpen(false);
      setAdminForm({ name: "", email: "" });
      await loadAdmins();
    } catch (e: any) {
      setAdminCreateError(e?.message ?? t("failedToSaveSettings"));
    } finally {
      setAdminSaving(false);
    }
  }

  async function changePasswordSubmit() {
    if (!token) return;
    if (password.newPassword.length < 10) {
      toast.error(t("newPasswordMustBeAtLeast"));
      return;
    }
    if (password.newPassword !== password.confirmPassword) {
      toast.error(t("newPasswordAndConfirmationDoNot"));
      return;
    }
    setPasswordSaving(true);
    try {
      await authApi.changePassword(token, {
        currentPassword: password.currentPassword,
        newPassword: password.newPassword,
        confirmPassword: password.confirmPassword,
      });
      setPassword({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast.success(t("passwordUpdated"));
    } catch (e: any) {
      toast.error(e?.message ?? t("failedToUpdatePassword"));
    } finally {
      setPasswordSaving(false);
    }
  }

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title={t("adminSettings")}
      subtitle={t("manageYourAdministratorAccountAndSecurity")}
    >
      <div className="grid gap-6">
        <section className="panel overflow-hidden rounded-2xl shadow">
          <div className="h-24 bg-brand/10" />
          <div className="-mt-10 flex flex-col gap-5 px-6 pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-surface bg-alt text-brand shadow-sm">
                {avatarPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarPreview}
                    alt={name || t("adminPhoto")}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Icon name="user" className="h-9 w-9" />
                )}
              </div>
              <div className="pb-1">
                <h2 className="f text-xl font-bold">{name || "Your account"}</h2>
                <div className="mt-0.5 flex items-center gap-1">
                  <p className="text-sm text-mute">{user?.email}</p>
                  <CopyEmailButton email={user?.email ?? undefined} />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <Badge tone="brand">{user?.role ?? "ADMIN"}</Badge>
                  <span className="text-[11px] text-mute">
                    {avatarInfo || "PNG, JPG or WebP up to 512 KB — compressed to WebP."}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pb-1">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploading}
                className="btn btn-o inline-flex items-center gap-2 px-3 py-2 text-xs disabled:opacity-60"
              >
                <Icon name="upload" className="h-3.5 w-3.5" />
                {uploading ? "Uploading…" : t("uploadPhoto")}
              </button>
              {avatarPreview ? (
                <button
                  type="button"
                  className="btn btn-o px-3 py-2 text-xs"
                  onClick={() => {
                    setAvatarUrl(null);
                    setAvatarPreview(null);
                    setAvatarInfo("");
                  }}
                >{t("remove")}</button>
              ) : null}
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleAvatar(e.target.files?.[0])}
              />
            </div>
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <SectionCard
            title={t("personalInformation")}
            description={t("thisIsHowYourNameAnd")}
          >
            <div className="grid gap-5">
              <FormField
                label={t("fullName")}
                value={name}
                onChange={(e: any) => setName(e.target.value)}
                placeholder={t("yourFullName")}
              />
              <FormField
                label={t("email")}
                value={user?.email ?? ""}
                readOnly
                hint={t("emailChangesAreHandledByYour")}
              />
              <FormTextarea
                label={t("address")}
                value={address}
                onChange={(e: any) => setAddress(e.target.value)}
                placeholder={t("yourAddress")}
                rows={3}
              />
              <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
                <button
                  type="button"
                  className="btn btn-o px-4 py-2.5 text-sm"
                  onClick={resetProfile}
                  disabled={saving}
                >{t("cancel")}</button>
                <button
                  type="button"
                  className="btn btn-p px-4 py-2.5 text-sm"
                  onClick={() => void saveProfile()}
                  disabled={saving || uploading}
                >
                  {saving ? t("saving") : t("saveChanges")}
                </button>
              </div>
            </div>
          </SectionCard>

          <div className="grid gap-6">
            <SectionCard title={t("account")} description={t("accountSummary")}>
              <dl className="grid gap-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-mute">{t("role")}</dt>
                  <dd className="font-semibold">{user?.role ?? "ADMIN"}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-mute">{t("institution")}</dt>
                  <dd className="text-right font-semibold">
                    {user?.schoolName || "—"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-mute">{t("photo")}</dt>
                  <dd className="font-semibold">{avatarUrl ? "Uploaded" : "Not set"}</dd>
                </div>
              </dl>
            </SectionCard>

            <SectionCard
              title={t("changePassword")}
              description={t("useAtLeast8Characters")}
            >
              <div className="grid gap-5">
                <PasswordField
                  label={t("currentPassword")}
                  value={password.currentPassword}
                  autoComplete="current-password"
                  onChange={(e) =>
                    setPassword({ ...password, currentPassword: e.target.value })
                  }
                />
                <PasswordField
                  label={t("newPassword")}
                  value={password.newPassword}
                  autoComplete="new-password"
                  hint={t("useAtLeast8Characters")}
                  onChange={(e) =>
                    setPassword({ ...password, newPassword: e.target.value })
                  }
                />
                <PasswordField
                  label={t("confirmNewPassword")}
                  value={password.confirmPassword}
                  autoComplete="new-password"
                  onChange={(e) =>
                    setPassword({ ...password, confirmPassword: e.target.value })
                  }
                />
                <button
                  type="button"
                  className="btn btn-o inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm"
                  onClick={() => void changePasswordSubmit()}
                  disabled={passwordSaving}
                >
                  <Icon name="shield" className="h-4 w-4" />
                  {passwordSaving ? t("updating") : t("updatePassword")}
                </button>
              </div>
            </SectionCard>
          </div>
        </div>

        <SectionCard
          title={t("adminAccounts")}
          description={t("adminAccountsDesc")}
          action={
            <div className="flex items-center gap-2">
              {adminLimit != null ? (
                <Badge tone={(adminCount ?? 0) >= adminLimit ? "red" : "brand"}>
                  {t("adminLimitUsage", { used: adminCount ?? 0, limit: adminLimit })}
                </Badge>
              ) : null}
              <button
                type="button"
                className="btn btn-p inline-flex items-center gap-2 px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                disabled={adminLimit != null && (adminCount ?? 0) >= adminLimit}
                onClick={() => {
                  setAdminCreateError(null);
                  setAdminForm({ name: "", email: "" });
                  setAdminModalOpen(true);
                }}
                title={adminLimit != null && (adminCount ?? 0) >= adminLimit ? t("adminLimitReached") : undefined}
              >
                <Icon name="plus" className="h-3.5 w-3.5" />
                {t("addAdmin")}
              </button>
            </div>
          }
        >
          <div className="grid gap-3">
            {adminLimit != null && (adminCount ?? 0) >= adminLimit ? (
              <p className="rounded-xl border border-amber-500/30 bg-amber-500/5 px-3 py-2 text-xs font-medium text-amber-700">
                {t("adminLimitReached")}
              </p>
            ) : null}
            {admins.length === 0 ? (
              <p className="text-sm text-mute">—</p>
            ) : (
              <div className="divide-y divide-line rounded-xl border border-line">
                {admins.map((admin) => (
                  <div key={admin.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {admin.name || admin.email}
                        {admin.id === user?.id ? (
                          <span className="ml-2 text-[11px] font-medium text-mute">({t("you")})</span>
                        ) : null}
                      </p>
                      <div className="flex items-center gap-1">
                        <p className="truncate text-xs text-mute">{admin.email}</p>
                        <CopyEmailButton email={admin.email} />
                      </div>
                    </div>
                    <Badge tone="brand">{t("adminRoleLabel")}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard title={t("dangerZone")} description={t("deleteYourAdminAccount")}>
          <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
            <p className="text-sm font-semibold text-red-600">
              {isOnlyAdmin
                ? t("youAreTheOnlyAdminDeleting")
                : t("deletingYourAccountWillRemoveYour")}
            </p>
            <button
              type="button"
              onClick={() => {
                setDeletePassword("");
                setDeleteError(null);
                setDeleteOpen(true);
              }}
              className="btn mt-3 border border-red-500/50 bg-surface px-3 py-2 text-xs font-semibold text-red-600 hover:border-red-500 hover:bg-red-500/5 hover:text-red-700"
            >
              <Icon name="trash" className="h-3.5 w-3.5" />{t("deleteAccount")}</button>
          </div>
        </SectionCard>
      </div>

      <FormModal
        open={adminModalOpen}
        title={t("addAdmin")}
        description={t("adminAccountsDesc")}
        onClose={() => { if (!adminSaving) setAdminModalOpen(false); }}
        onSubmit={() => void createAdminSubmit()}
        submitLabel={adminSaving ? t("saving") : t("createAdmin")}
        submitting={adminSaving}
      >
        <div className="grid gap-4">
          {adminCreateError ? (
            <p className="rounded-xl border border-red-500/30 bg-red-500/5 px-3 py-2 text-sm text-red-600">{adminCreateError}</p>
          ) : null}
          <FormField
            label={t("adminName")}
            value={adminForm.name}
            onChange={(e: any) => setAdminForm((f) => ({ ...f, name: e.target.value }))}
            placeholder={t("fullName")}
          />
          <FormField
            label={t("adminEmail")}
            type="email"
            value={adminForm.email}
            onChange={(e: any) => setAdminForm((f) => ({ ...f, email: e.target.value }))}
            placeholder="admin@school.com"
          />
          <p className="text-xs text-mute">
            {adminLimit != null ? t("adminLimitUsage", { used: adminCount ?? 0, limit: adminLimit }) : null}
          </p>
        </div>
      </FormModal>

      <ConfirmModal
        open={deleteOpen}
        variant="danger"
        title={t("deleteYourAccount")}
        description={
          <>
            <p>
              {isOnlyAdmin
                ? t("thisWillPermanentlyDeleteYourAccount")
                : t("thisWillPermanentlyDeleteYourAccount2")}
            </p>
            <p className="mt-2">{t("enterYourPasswordToConfirmThat")}</p>
          </>
        }
        confirmLabel={t("deleteAccount")}
        loading={deleting}
        onClose={() => {
          if (!deleting) {
            setDeleteOpen(false);
            setDeletePassword("");
            setDeleteError(null);
          }
        }}
        onConfirm={async () => {
          if (!token) return;
          if (!deletePassword.trim()) {
            setDeleteError(t("passwordRequired"));
            return;
          }
          setDeleting(true);
          setDeleteError(null);
          try {
            await authApi.deleteMe(token, deletePassword);
            await logout?.();
          } catch (e: any) {
            setDeleteError(e?.message ?? t("failedToDeleteAccount"));
          } finally {
            setDeleting(false);
          }
        }}
      >
        <label className="block">
          <span className="mb-2 block text-sm font-medium">{t("password")}</span>
          <input
            type="password"
            value={deletePassword}
            onChange={(e) => {
              setDeletePassword(e.target.value);
              setDeleteError(null);
            }}
            placeholder={t("enterYourCurrentPassword")}
            autoComplete="current-password"
            disabled={deleting}
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:ring-2 focus:ring-red-500/30 disabled:opacity-60"
          />
          {deleteError ? (
            <span className="mt-2 block text-xs font-medium text-red-600">
              {deleteError}
            </span>
          ) : null}
        </label>
      </ConfirmModal>
    </RoleDashboardPage>
  );
}

export function AdminPlanPage() {
  const t = useTranslations("dashboard.plan");
  const locale = useLocale();
  const router = useRouter();
  const { accessToken: token } = useAuth();
  const toast = useToast();
  const [plans, setPlans] = useState<ApiPlan[]>([]);
  const [subscription, setSubscription] = useState<any | null>(null);
  const [subscribingId, setSubscribingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [plansError, setPlansError] = useState(false);
  const [redeemCode, setRedeemCode] = useState("");
  const [redeemingCode, setRedeemingCode] = useState(false);
  const [payingCustom, setPayingCustom] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [redeemPreview, setRedeemPreview] = useState<Awaited<
    ReturnType<typeof customPricingApi.redeem>
  > | null>(null);
  const [payPlan, setPayPlan] = useState<ApiPlan | null>(null);
  const [payMonths, setPayMonths] = useState<number>(6);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    setLoading(true);
    plansApi
      .list(token, true)
      .then((res: any) => {
        if (cancelled) return;
        const all = Array.isArray(res) ? res : [];
        // Only platform plans created by the sysadmin are for sale. Custom
        // pricing plans are created with isPublic=false for a single school.
        setPlans(
          all.filter(
            (plan: any) =>
              plan.isPublic !== false &&
              !String(plan.name ?? "").startsWith("Custom "),
          ) as ApiPlan[],
        );
        setPlansError(false);
      })
      .catch(() => {
        if (cancelled) return;
        setPlans([]);
        setPlansError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    subscriptionsApi
      .current(token)
      .then((res: any) => {
        if (!cancelled) setSubscription(res ?? null);
      })
      .catch(() => {
        if (!cancelled) setSubscription(null);
      });

    paymentsApi
      .config(token)
      .then((res: any) => {
        if (cancelled) return;
        if (!res?.clientKey || !res?.snapUrl) return;
        if (window.snap) return;
        if (document.querySelector('script[src*="snap.js"]')) return;

        const script = document.createElement("script");
        script.src = res.snapUrl;
        script.setAttribute("data-client-key", res.clientKey);
        script.async = true;
        document.body.appendChild(script);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [token]);

  const currentPlan = subscription?.plan ?? null;

  async function waitForSnap(): Promise<void> {
    if (window.snap) return;

    await new Promise<void>((resolve, reject) => {
      let attempts = 0;
      const timer = window.setInterval(() => {
        attempts += 1;
        if (window.snap) {
          window.clearInterval(timer);
          resolve();
        } else if (attempts > 100) {
          window.clearInterval(timer);
          reject(
            new Error(
              t("midtransSnapLoading"),
            ),
          );
        }
      }, 100);
    });
  }

  async function refreshSubscription() {
    if (!token) return;
    try {
      const sub = await subscriptionsApi.current(token);
      setSubscription(sub ?? null);
    } catch {
      // Keep the previous subscription state when the refresh fails.
    }
  }

  async function applyCustomCode() {
    if (!token) return;
    if (!/^\d{6}$/.test(redeemCode)) {
      setRedeemError("Enter the 6-digit code from your approved request.");
      return;
    }

    setRedeemingCode(true);
    setRedeemError(null);
    setRedeemPreview(null);
    try {
      const result = await customPricingApi.redeem(token, redeemCode);
      setRedeemCode("");
      setRedeemPreview(result);
    } catch (error: any) {
      setRedeemError(error?.message ?? t("failedToApplyThisCode"));
    } finally {
      setRedeemingCode(false);
    }
  }

  async function payCustomPlan() {
    if (!token || !redeemPreview?.plan) return;
    const plan = redeemPreview.plan;
    setPayingCustom(true);
    setRedeemError(null);
    try {
      // Tax/discount can bring the custom plan down to zero. Midtrans cannot
      // charge zero, so activate it directly instead of opening Snap.
      const months = Number(plan.cycle) || 1;
      if (planBreakdown(plan, months).total <= 0) {
        const result: any = await paymentsApi.confirm(token, plan.id, undefined, months);
        setSubscription(
          result?.subscription ?? (await subscriptionsApi.current(token)),
        );
        setRedeemPreview(null);
        toast.success(t("yourCustomPlanIsNowActive"));
        return;
      }

      const payment = await paymentsApi.createSnap(token, plan.id, months);
      await waitForSnap();

      let completed = false;
      await new Promise<void>((resolve, reject) => {
        window.snap!.pay(payment.token, {
          onSuccess: async () => {
            try {
              const result: any = await paymentsApi.confirm(
                token,
                plan.id,
                payment.orderId,
                months,
              );
              completed = true;
              setSubscription(
                result?.subscription ?? (await subscriptionsApi.current(token)),
              );
              setRedeemPreview(null);
              toast.success(
                t("paymentSuccessfulCustomPlanActive"),
              );
              resolve();
            } catch (error) {
              reject(error);
            }
          },
          onPending: () => {
            completed = true;
            setRedeemPreview(null);
            toast.warning(
                              t("paymentPendingFromHistory"),
            );
            resolve();
          },
          onError: (result: any) => {
            reject(new Error(result?.status_message || "Payment failed."));
          },
          onClose: () => {
            if (!completed) {
              toast.warning(
                t("paymentWindowClosedCustomPlan"),
              );
            }
            resolve();
          },
        });
      });
    } catch (error: any) {
      setRedeemError(error?.message ?? t("failedToStartThePayment"));
    } finally {
      setPayingCustom(false);
    }
  }

  async function subscribe(plan: ApiPlan, monthsOverride?: number) {
    if (!token) return;
    setSubscribingId(plan.id);
    try {
      // A paid plan can still total zero after tax/discount. Check the same
      // net amount the server charges before opening Midtrans.
      const months = Number(monthsOverride ?? plan.cycle ?? 1) || 1;
      if (planBreakdown(plan, months).total <= 0) {
        const result: any = await paymentsApi.confirm(token, plan.id, undefined, months);
        setSubscription(result?.subscription ?? null);
        toast.success(`${plan.name} is now active.`);
        return;
      }

      const payment = await paymentsApi.createSnap(token, plan.id, months);
      await waitForSnap();

      await new Promise<void>((resolve, reject) => {
        window.snap!.pay(payment.token, {
          onSuccess: async () => {
            try {
              const result: any = await paymentsApi.confirm(
                token,
                plan.id,
                payment.orderId,
                months,
              );
              setSubscription(
                result?.subscription ?? (await subscriptionsApi.current(token)),
              );
              toast.success(t("paymentSuccessfulYourPlanIsNow"));
              resolve();
            } catch (error) {
              reject(error);
            }
          },
          onPending: () => {
            toast.warning(
              t("paymentPendingInMidtrans"),
            );
            resolve();
          },
          onError: (result: any) => {
            reject(new Error(result?.status_message || "Payment failed."));
          },
          onClose: () => {
            resolve();
          },
        });
      });
    } catch (error: any) {
      toast.error(error?.message ?? t("failedToProcessThePayment"));
      await refreshSubscription();
    } finally {
      setSubscribingId(null);
    }
  }

  const allPlans = plans;
  const previewPlan = redeemPreview?.plan ?? null;
  const previewMonths = Math.max(1, Number(previewPlan?.cycle) || 1);
  const previewBreakdown = previewPlan
    ? planBreakdown(previewPlan, previewMonths)
    : null;
  const previewStudents = previewBreakdown?.students ?? 1;
  const previewUnitPrice = previewBreakdown?.finalUnitPrice ?? 0;
  const previewTotal = previewBreakdown?.total ?? 0;

  const paySummary = payPlan
    ? (() => {
        const breakdown = planBreakdown(payPlan, payMonths);
        const start = new Date();
        const end = new Date(start);
        end.setMonth(end.getMonth() + payMonths);
        return { ...breakdown, start, end };
      })()
    : null;

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title={t("plansBilling")}
      subtitle={t("chooseThePlanThatFitsYour")}
    >
      <div className="grid gap-6">
        <SectionCard
          title={t("currentSubscription")}
          description={t("yourSchoolSActivePlanAnd")}
        >
          {currentPlan ? (
            <div className="grid gap-5">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div>
                  <p className="text-sm font-bold">{currentPlan.name}</p>
                  <p className="text-xs text-mute">
                    {currentPlan.pricePerStudent > 0
                      ? `${rupiah(currentPlan.pricePerStudent)} / student`
                      : t("freePlan")}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-bold">
                    {subscription?.status ?? "ACTIVE"}
                  </p>
                  <p className="text-xs text-mute">{t("statusLabel")}</p>
                </div>
                <div>
                  <p className="text-sm font-bold">
                    {(currentPlan.pricePerStudent ?? 0) === 0
                      ? "—"
                      : `${currentPlan.cycle ?? "—"} month${currentPlan.cycle === "1" ? "" : "s"}`}
                  </p>
                  <p className="text-xs text-mute">{t("billingCycle")}</p>
                </div>
                <div>
                  <p className="text-sm font-bold">
                    {(currentPlan.pricePerStudent ?? 0) === 0
                      ? t("noExpiry")
                      : subscription?.renewsAt
                        ? new Date(subscription.renewsAt).toLocaleDateString(
                            locale === "en" ? "en-US" : "id-ID",
                            { day: "2-digit", month: "short", year: "numeric" },
                          )
                        : "—"}
                  </p>
                  <p className="text-xs text-mute">{t("activeUntil")}</p>
                </div>
              </div>

              <p className="rounded-xl bg-alt px-4 py-3 text-xs text-mute">
                {subscription?.startedAt ? (
                  <>
                    {t("activeSince")} {" "}
                    <span className="font-semibold text-ink">
                      {new Date(subscription.startedAt).toLocaleDateString(
                        locale === "en" ? "en-US" : "id-ID",
                        { day: "2-digit", month: "long", year: "numeric" },
                      )}
                    </span>
                    {(currentPlan.pricePerStudent ?? 0) === 0 || subscription?.renewsAt ? " " : ". "}
                  </>
                ) : null}
                {(currentPlan.pricePerStudent ?? 0) === 0 ? (
                  <>{t("freePlanNoExpiry")} </>
                ) : subscription?.renewsAt ? (
                  <>
                    {t("validUntil")} {" "}
                    <span className="font-semibold text-ink">
                      {new Date(subscription.renewsAt).toLocaleDateString(
                        locale === "en" ? "en-US" : "id-ID",
                        { day: "2-digit", month: "long", year: "numeric" },
                      )}
                    </span>
                    .{" "}
                  </>
                ) : null}
                {t("planChangeImmediate")}
              </p>
            </div>
          ) : (
            <EmptyHint>{t("noActiveSubscriptionYetChooseA")}</EmptyHint>
          )}
        </SectionCard>

        <SectionCard
          id="redeem-code"
          title={t("applyCustomPricingCode")}
          description={t("enterYourApproved6DigitCode")}
        >
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <FormField
              label={t("customPricingCode")}
              value={redeemCode}
              onChange={(e: any) => {
                setRedeemCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                setRedeemError(null);
                setRedeemPreview(null);
              }}
              placeholder={t("exampleCode")}
              disabled={redeemingCode || payingCustom}
            />
            <button
              type="button"
              onClick={() => void applyCustomCode()}
              disabled={
                redeemingCode || payingCustom || redeemCode.length !== 6
              }
              className="btn btn-p h-12 px-5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              {redeemingCode ? t("checking") : t("applyCode")}
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-mute">
            {t("codesAreExactly6Digits")}
          </p>
          {redeemError ? (
            <p className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-500">
              {redeemError}
            </p>
          ) : null}

          {previewPlan ? (
            <div className="mt-4 overflow-hidden rounded-2xl border border-brand/30">
              <div className="flex flex-wrap items-start justify-between gap-3 bg-brand/5 px-4 py-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-brand">{t("approvedCustomPlan")}</p>
                  <p className="mt-0.5 text-base font-bold">
                    {previewPlan.name}
                  </p>
                  <p className="text-xs text-mute">
                    Code {redeemPreview?.request.code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRedeemPreview(null)}
                  disabled={payingCustom}
                  className="text-xs font-bold text-mute hover:text-ink disabled:opacity-50"
                >{t("cancel")}</button>
              </div>
              <div className="grid gap-px bg-line sm:grid-cols-2">
                <div className="bg-surface px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("students")}</p>
                  <p className="mt-0.5 text-sm font-bold">
                    {previewPlan.maxStudents}
                  </p>
                </div>
                <div className="bg-surface px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("teachers")}</p>
                  <p className="mt-0.5 text-sm font-bold">
                    {previewPlan.maxTeachers}
                  </p>
                </div>
                <div className="bg-surface px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("billingCycle2")}</p>
                  <p className="mt-0.5 text-sm font-bold">
                    {previewMonths} month{previewMonths === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="bg-surface px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("pricePerStudent")}</p>
                  <p className="mt-0.5 text-sm font-bold">
                    Rp{previewUnitPrice.toLocaleString("id-ID")}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("totalPayment")}</p>
                  <p className="text-xl font-bold">
                    Rp{previewTotal.toLocaleString("id-ID")}
                  </p>
                  <p className="text-[11px] text-mute">
                    {previewStudents} students × {previewMonths} month
                    {previewMonths === 1 ? "" : "s"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void payCustomPlan()}
                  disabled={payingCustom || previewTotal <= 0}
                  className="btn btn-p px-5 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {payingCustom ? "Opening payment…" : t("continueToPayment")}
                </button>
              </div>
              <p className="border-t border-line bg-alt/40 px-4 py-2.5 text-[11px] text-mute">{t("yourCurrentPlanStaysActiveUntil")}</p>
            </div>
          ) : null}
        </SectionCard>

        <SectionCard
          title={t("availablePlans")}
          description={t("pricesArePerStudentCustomPlans")}
          action={
            <Link href="/app/plans/custom-pricing" className="btn btn-o px-4 py-2 text-sm">
              {t("requestCustomPricing")}
            </Link>
          }
        >
          {loading ? (
            <div className="space-y-3" aria-busy="true"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-3/4" /></div>
          ) : (
            <>
              {plansError ? (
                <p className="mb-4 text-sm text-red-500">{t("couldNotLoadPlansPleaseRefresh")}</p>
              ) : null}
              <PlanCarousel
                plans={allPlans}
                showIntro={false}
                customPricingHref="/app/plans/custom-pricing"
                ctaFor={(plan) => {
                  const isCurrent = currentPlan?.id === plan.id;
                  const isFree = (plan.pricePerStudent || 0) <= 0;
                  const busy = subscribingId === plan.id;
                  return {
                    label: isCurrent
                      ? t("currentPlan")
                      : busy
                        ? "Processing…"
                        : isFree
                          ? t("choosePlan")
                          : t("payNow"),
                    onClick: () => {
                      if (isCurrent) return;
                      if (isFree) {
                        void subscribe(plan);
                        return;
                      }
                      setPayPlan(plan);
                      const cycle = Number(plan.cycle);
                      setPayMonths([1, 3, 6, 12].includes(cycle) ? cycle : 6);
                    },
                    disabled: isCurrent || subscribingId !== null,
                  };
                }}
              />
            </>
          )}
        </SectionCard>
      </div>

      <FormModal
        open={payPlan !== null}
        title={t("chooseBillingPeriod")}
        description={
          payPlan
            ? `Select the billing period for ${payPlan.name}. Tax and discounts are applied before payment.`
            : undefined
        }
        onClose={() => setPayPlan(null)}
        size="md"
        submitLabel={t("continueToPayment")}
        submitting={subscribingId !== null}
        onSubmit={async () => {
          if (!payPlan) return;
          const plan = payPlan;
          setPayPlan(null);
          await subscribe(plan, payMonths);
        }}
      >
        {payPlan ? (
          <div className="grid gap-4">
            <div className="grid gap-2">
              {[1, 3, 6, 12].map((months) => {
                const total = planBreakdown(payPlan, months).total;
                const selected = payMonths === months;
                return (
                  <button
                    key={months}
                    type="button"
                    onClick={() => setPayMonths(months)}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${
                      selected
                        ? "border-brand bg-brand/10"
                        : "border-line bg-surface"
                    }`}
                  >
                    <span className="text-sm font-bold">
                      {months} month{months === 1 ? "" : "s"}
                    </span>
                    <span className="text-sm font-semibold">
                      {rupiah(total)}
                    </span>
                  </button>
                );
              })}
            </div>
            {paySummary ? (
              <div className="rounded-xl border border-line bg-alt/40 p-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-mute">{t("subtotal")}</span>
                  <span className="font-semibold">{rupiah(paySummary.subtotal)}</span>
                </div>
                {payPlan.discountPercentage ? (
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-mute">{t("discount")}</span>
                    <span className="font-semibold">−{rupiah(paySummary.discount)}</span>
                  </div>
                ) : null}
                {payPlan.taxPercentage ? (
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-mute">{t("tax")}</span>
                    <span className="font-semibold">+{rupiah(paySummary.tax)}</span>
                  </div>
                ) : null}
                <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-sm font-bold">
                  <span>{t("total")}</span>
                  <span>{rupiah(paySummary.total)}</span>
                </div>
                <div className="mt-2 text-[11px] text-mute">
                  Billing period: {payMonths} month{payMonths === 1 ? "" : "s"}. Valid
                  from {paySummary.start.toISOString().slice(0, 10)} until{" "}
                  {paySummary.end.toISOString().slice(0, 10)}.
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </FormModal>
    </RoleDashboardPage>
  );
}

declare global {
  interface Window {
    snap?: { pay: (token: string, options: any) => void };
  }
}

type PaymentStatusMeta = {
  label: string;
  tone: "green" | "sun" | "red" | "neutral";
};

function paymentStatusMeta(status: string, t: (key: string) => string): PaymentStatusMeta {
  switch (status) {
    case "PAID":
      return { label: t("paid"), tone: "green" };
    case "PENDING":
      return { label: t("pending"), tone: "sun" };
    case "FAILED":
      return { label: t("failed"), tone: "red" };
    case "EXPIRED":
      return { label: t("expired"), tone: "neutral" };
    case "OVERDUE":
      return { label: t("overdue"), tone: "red" };
    default:
      return { label: status || t("unknown"), tone: "neutral" };
  }
}

export function AdminPaymentsPage() {
  const t = useTranslations("dashboard.payments");
  const { accessToken: token } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState<PaymentHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failedToLoad, setFailedToLoad] = useState(false);
  const [filter, setFilter] = useState<"ALL" | "PAID" | "PENDING" | "FAILED">(
    "ALL",
  );
  const [deleteTarget, setDeleteTarget] = useState<PaymentHistoryItem | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);

  async function refresh() {
    if (!token) return;
    setLoading(true);
    try {
      const rows = await paymentsApi.history(token);
      setItems(Array.isArray(rows) ? rows : []);
      setFailedToLoad(false);
    } catch (error: any) {
      setItems([]);
      setFailedToLoad(true);
      toast.error(error?.message ?? t("failedToLoadPaymentHistory"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function ensureSnapLoaded() {
    if (window.snap) return;
    if (!token) throw new Error("Please sign in again to continue.");

    const config = await paymentsApi.config(token);
    if (!config.clientKey || !config.snapUrl) {
      throw new Error("Midtrans is not configured on the server.");
    }

    if (!document.querySelector('script[src*="snap.js"]')) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = config.snapUrl;
        script.setAttribute("data-client-key", config.clientKey as string);
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () =>
          reject(new Error("Failed to load Midtrans Snap."));
        document.body.appendChild(script);
      });
    }

    await new Promise<void>((resolve, reject) => {
      let attempts = 0;
      const timer = window.setInterval(() => {
        attempts += 1;
        if (window.snap) {
          window.clearInterval(timer);
          resolve();
        } else if (attempts > 100) {
          window.clearInterval(timer);
          reject(
            new Error(
              t("midtransSnapLoading"),
            ),
          );
        }
      }, 100);
    });
  }

  async function payNow(item: PaymentHistoryItem) {
    if (!token || !item.orderId || !item.planId) return;
    if (item.expiresAt && new Date(item.expiresAt).getTime() <= Date.now()) {
      toast.warning(t("thisPaymentHasExpiredPleaseChoose"));
      return;
    }

    const previousOrderId = item.orderId;
    setPayingOrderId(previousOrderId);
    try {
      await ensureSnapLoaded();

      // Older pending rows may predate stored Snap tokens. Create a fresh
      // Midtrans order and retire the old one so the history stays clean.
      let snapToken = item.snapToken;
      let orderId = item.orderId;
      if (!snapToken) {
        const created = await paymentsApi.createSnap(token, item.planId, item.months ?? undefined);
        snapToken = created.token;
        orderId = created.orderId;
        await paymentsApi.removeOrder(token, previousOrderId).catch(() => null);
      }

      await new Promise<void>((resolve, reject) => {
        window.snap!.pay(snapToken as string, {
          onSuccess: async () => {
            try {
              await paymentsApi.confirm(
                token,
                item.planId as string,
                orderId as string,
                item.months ?? undefined,
              );
              toast.success(t("paymentSuccessful"));
              await refresh();
              resolve();
            } catch (error) {
              reject(error);
            }
          },
          onPending: () => {
            toast.warning(
              t("paymentPendingInMidtrans"),
            );
            void refresh();
            resolve();
          },
          onError: (result: any) => {
            reject(new Error(result?.status_message || "Payment failed."));
          },
          onClose: () => resolve(),
        });
      });
    } catch (error: any) {
      toast.error(error?.message ?? t("failedToProcessThePayment"));
      await refresh();
    } finally {
      setPayingOrderId(null);
    }
  }

  const paid = items.filter((item) => item.status === "PAID");
  const pending = items.filter((item) => item.status === "PENDING");
  const failed = items.filter(
    (item) =>
      item.status === "FAILED" ||
      item.status === "EXPIRED" ||
      item.status === "OVERDUE",
  );

  const paidTotal = paid.reduce((sum, item) => sum + item.amount, 0);
  const pendingTotal = pending.reduce((sum, item) => sum + item.amount, 0);

  const visible =
    filter === "ALL"
      ? items
      : filter === "PAID"
        ? paid
        : filter === "PENDING"
          ? pending
          : failed;

  const filters = [
    { key: "ALL" as const, label: t("all"), count: items.length },
    { key: "PAID" as const, label: t("paid"), count: paid.length },
    { key: "PENDING" as const, label: t("pending"), count: pending.length },
    { key: "FAILED" as const, label: t("failed"), count: failed.length },
  ];

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title={t("paymentsTransactions")}
      subtitle={t("paymentHistoryPendingChargesAndPaid")}
    >
      <div className="grid gap-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="panel rounded-2xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">{t("totalPaid")}</p>
            <p className="f mt-2 text-2xl font-bold">{rupiah(paidTotal)}</p>
            <p className="mt-1 text-[11px] text-mute">
              {paid.length} paid transaction{paid.length === 1 ? "" : "s"}
            </p>
          </div>
          <div className="panel rounded-2xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">{t("pending")}</p>
            <p className="f mt-2 text-2xl font-bold text-sun">
              {rupiah(pendingTotal)}
            </p>
            <p className="mt-1 text-[11px] text-mute">
              {pending.length} awaiting payment
            </p>
          </div>
          <div className="panel rounded-2xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">{t("failedExpired")}</p>
            <p className="f mt-2 text-2xl font-bold text-red-600">
              {failed.length}
            </p>
            <p className="mt-1 text-[11px] text-mute">{t("transactionsThatDidNotComplete")}</p>
          </div>
          <div className="panel rounded-2xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">{t("transactions")}</p>
            <p className="f mt-2 text-2xl font-bold">{items.length}</p>
            <p className="mt-1 text-[11px] text-mute">{t("allPaymentRecords")}</p>
          </div>
        </div>

        <SectionCard
          title={t("paymentHistory")}
          description={t("everyMidtransPaymentAndInvoiceFor")}
          bodyClassName="p-0"
          action={
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={loading}
              className="btn btn-o px-3 py-2 text-xs disabled:opacity-60"
            >
              {loading ? t("refreshing") : t("refresh")}
            </button>
          }
        >
          <div className="flex flex-wrap gap-2 border-b border-line px-5 py-3">
            {filters.map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-brand text-onb"
                      : "bg-alt text-mute hover:text-ink"
                  }`}
                >
                  {tab.label}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      active ? "bg-white/20" : "bg-surface"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="space-y-3 px-5 py-6" aria-busy="true"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-2/3" /></div>
          ) : failedToLoad ? (
            <p className="px-5 py-8 text-center text-sm text-red-500">{t("couldNotLoadPaymentHistoryPlease")}</p>
          ) : (
            <TableShell minWidth={820}>
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                  <th className="px-5 py-3 font-bold">{t("invoice")}</th>
                  <th className="px-3 py-3 font-bold">{t("plan")}</th>
                  <th className="px-3 py-3 font-bold">{t("amount")}</th>
                  <th className="px-3 py-3 font-bold">{t("status")}</th>
                  <th className="px-3 py-3 font-bold">{t("date")}</th>
                  <th className="px-5 py-3 text-right font-bold">{t("actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-mute">
                      {filter === "ALL"
                        ? t("noPaymentsYetChooseAPlan")
                        : t("noTransactionsMatchThisFilter")}
                    </td>
                  </tr>
                ) : null}

                {visible.map((item) => {
                  const meta = paymentStatusMeta(item.status, t);
                  const canPrint = item.status === "PAID" && item.invoiceId;
                  const isExpired = item.expiresAt
                    ? new Date(item.expiresAt).getTime() <= Date.now()
                    : false;
                  const showPay =
                    Boolean(item.orderId) &&
                    (item.status === "PENDING" || item.status === "EXPIRED");
                  const canPay =
                    item.status === "PENDING" &&
                    !isExpired &&
                    Boolean(item.planId);

                  return (
                    <tr key={`${item.id}-${item.orderId ?? ""}`}>
                      <td className="px-5 py-3">
                        <p className="font-mono text-xs font-semibold">
                          {item.invoiceId
                            ? invoiceNumber(item.invoiceId, item.issuedAt)
                            : (item.orderId ?? item.id)}
                        </p>
                        {item.orderId ? (
                          <p className="mt-0.5 text-[11px] text-mute">
                            Midtrans · {item.orderId}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-[11px] text-mute">{t("subscriptionInvoice")}</p>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <p className="text-sm font-semibold">{item.planName}</p>
                      </td>
                      <td className="px-3 py-3 font-semibold">
                        {rupiah(item.amount)}
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                      </td>
                      <td className="px-3 py-3 text-sm text-mute">
                        {new Date(item.issuedAt).toLocaleDateString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {canPrint ? (
                            <Link
                              href={`/app/payments/invoice/${item.invoiceId}`}
                              target="_blank"
                              className="btn btn-o inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                            >
                              <Icon name="file" className="h-3.5 w-3.5" />{t("printInvoice")}</Link>
                          ) : null}

                          {showPay ? (
                            <button
                              type="button"
                              onClick={() => void payNow(item)}
                              disabled={!canPay || payingOrderId === item.orderId}
                              title={
                                !canPay
                                  ? t("thisPaymentHasExpired")
                                  : t("continueThisPayment")
                              }
                              className={
                                canPay
                                  ? "btn btn-p inline-flex items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-60"
                                  : "btn inline-flex cursor-not-allowed items-center gap-1.5 border border-line bg-alt px-3 py-1.5 text-xs font-semibold text-mute"
                              }
                            >
                              <Icon name="check" className="h-3.5 w-3.5" />
                              {payingOrderId === item.orderId
                                ? "Processing…"
                                : t("payNow")}
                            </button>
                          ) : null}

                          {(item.status === "PENDING" ||
                            item.status === "EXPIRED") &&
                          item.orderId ? (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              className="btn inline-flex items-center gap-1.5 border border-red-500/50 bg-surface px-3 py-1.5 text-xs font-semibold text-red-600 hover:border-red-500 hover:bg-red-500/5 hover:text-red-700"
                            >
                              <Icon name="trash" className="h-3.5 w-3.5" />{t("delete")}</button>
                          ) : null}

                          {!canPrint && !showPay ? (
                            <span className="text-[11px] text-mute">—</span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </TableShell>
          )}
        </SectionCard>
      </div>
      <ConfirmModal
        open={Boolean(deleteTarget)}
        variant="danger"
        title={t("deleteThisPendingPayment")}
        description={
          deleteTarget
            ? `Payment ${deleteTarget.orderId} will be removed from your payment history. Any open Midtrans transaction will no longer appear here.`
            : undefined
        }
        confirmLabel="Delete payment"
        loading={deleting}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!token || !deleteTarget?.orderId) return;
          setDeleting(true);
          try {
            await paymentsApi.removeOrder(token, deleteTarget.orderId);
            setDeleteTarget(null);
            toast.success(t("pendingPaymentDeleted"));
            await refresh();
          } catch (error: any) {
            toast.error(error?.message ?? t("failedToDeleteThePayment"));
          } finally {
            setDeleting(false);
          }
        }}
      />

    </RoleDashboardPage>
  );
}
