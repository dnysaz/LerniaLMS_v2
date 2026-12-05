"use client";

import { PlanCarousel, type ApiPlan } from "@/components/landing/Pricing";
import { useAuth } from "@/lib/auth";
import { authApi } from "@/lib/api";
import {
  analyticsApi,
  announcementsApi,
  assignmentsApi,
  attendanceApi,
  coursesApi,
  classesApi,
  customPricingApi,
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

const ADMIN_ROLE = "ADMIN" as const;

function rupiah(value: number): string {
  return `Rp${Math.round(value).toLocaleString("id-ID")}`;
}

export function AdminAttendancePage({ role = "ADMIN", title = "Attendance", subtitle = "Track student attendance." }: { role?: "ADMIN" | "TEACHER"; title?: string; subtitle?: string } = {}) {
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
          Attendance is recorded by teachers. Review the records below, correct
          a status when needed, or delete a record that should not exist.
        </EmptyHint>
      ) : null}
      {!isAdmin ? (
      <SectionCard title="Record attendance" description="Add an attendance record for a student.">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <FormSelect
            label="Class"
            options={[{ label: "Select class", value: "" }, ...classes.map((c: any) => ({ label: `${c.name} · ${c.code ?? ""}`, value: c.id }))]}
            value={classId}
            onChange={(e: any) => {
              setClassId(e.target.value);
              setStudentId("");
            }}
          />
          <FormSelect
            label="Student"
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
            label="Date"
            type="date"
            value={date}
            onChange={(e: any) => setDate(e.target.value)}
          />
          <FormSelect
            label="Status"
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
                setError("Class and student are required.");
                return;
              }
              setSubmitting(true);
              setError(null);
              try {
                await attendanceApi.create(token, { classId, studentId, status, date });
                await refresh();
                setNotice("Attendance recorded.");
              } catch (e: any) {
                setError(e?.message ?? "Failed to record attendance");
              } finally {
                setSubmitting(false);
              }
            }}
          >
            {submitting ? "Saving…" : "Record attendance"}
          </ActionButton>
        </div>
      </SectionCard>
      ) : null}
      <SectionCard
        title="Attendance records"
        description={
          isAdmin
            ? "Records submitted by teachers."
            : "Records for the classes you teach."
        }
        bodyClassName="p-0"
      >
        <Toolbar placeholder="Filter by class…">
          <select
            value={filterClass}
            onChange={(e: any) => setFilterClass(e.target.value)}
            className="h-9 rounded-lg border border-line bg-surface px-3 text-xs"
          >
            <option value="">All classes</option>
            {classes.map((c: any) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Toolbar>
        <TableShell minWidth={700}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">Student</th>
              <th className="px-3 py-3 font-bold">Class</th>
              <th className="px-3 py-3 font-bold">Status</th>
              <th className="px-3 py-3 font-bold">Date</th>
              <th className="px-5 py-3 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-mute">
                  No attendance records yet.
                </td>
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
                        setNotice("Record deleted.");
                      } catch (e: any) {
                        setError(e?.message ?? "Failed to delete record");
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
        title="Edit attendance"
        description="Correct the status for this dated record."
        onClose={() => {
          if (!savingEdit) setEditRecord(null);
        }}
        submitLabel="Save changes"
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
            setNotice("Attendance updated.");
          } catch (editError: any) {
            setError(editError?.message ?? "Failed to update attendance");
          } finally {
            setSavingEdit(false);
          }
        }}
      >
        {editRecord ? (
          <div className="grid gap-3 text-sm">
            <p>
              <span className="font-bold">Student:</span>{" "}
              {studentNameById.get(editRecord.studentId) ?? editRecord.studentId}
            </p>
            <p>
              <span className="font-bold">Class:</span>{" "}
              {classNameById.get(editRecord.classId) ?? editRecord.classId}
            </p>
            <p>
              <span className="font-bold">Date:</span>{" "}
              {new Date(editRecord.date).toLocaleDateString()}
            </p>
            <FormSelect
              label="Status"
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
      setError("Title and body are required.");
      return;
    }
    if (audience === "CLASS" && !classId) {
      setError("Choose a class for this announcement.");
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
      setNotice("Announcement posted.");
      setModalOpen(false);
    } catch (e: any) {
      setError(e?.message ?? "Failed to post announcement");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RoleDashboardPage role={ADMIN_ROLE} title="Announcements" subtitle="School announcements.">
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      <div className="flex items-center gap-4 mb-4">
        <ActionButton
          icon="plus"
          onClick={() => setModalOpen(true)}
          disabled={submitting}
        >
          Post announcement
        </ActionButton>
      </div>
      <SectionCard title="Announcements" description="All announcements." bodyClassName="p-0">
        <TableShell minWidth={600}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">Title</th>
              <th className="px-3 py-3 font-bold">Audience</th>
              <th className="px-3 py-3 font-bold">Body</th>
              <th className="px-5 py-3 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {items.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-mute">
                  No announcements yet.
                </td>
              </tr>
            ) : null}
            {items.map((a: any) => (
              <tr key={a.id}>
                <td className="px-5 py-3 font-semibold">{a.title}</td>
                <td className="px-3 py-3">
                  <Badge tone={a.audience === "CLASS" ? "violet" : a.audience === "ALL" ? "brand" : "neutral"}>
                    {a.audience === "CLASS"
                      ? classes.find((c: any) => c.id === a.classId)?.name ?? "Class"
                      : a.audience === "STUDENTS"
                        ? "Students"
                        : a.audience === "TEACHERS"
                          ? "Teachers"
                          : "Everyone"}
                  </Badge>
                </td>
                <td className="px-3 py-3 text-mute">{a.body}</td>
                <td className="px-5 py-3">
                  <RowActions
                    onDelete
                    deleteLabel={`Delete ${a.title}`}
                    onDeleteClick={async () => {
                      if (!token) return;
                      try {
                        await announcementsApi.remove(token, a.id);
                        await refresh();
                        setNotice("Announcement deleted.");
                      } catch (e: any) {
                        setError(e?.message ?? "Failed to delete announcement");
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
        title="Post announcement"
        description="Create a new school announcement."
        onClose={() => setModalOpen(false)}
        onSubmit={handleCreate}
        submitting={submitting}
        submitLabel="Post"
        cancelLabel="Cancel"
      >
        <div className="grid gap-3">
          <FormField label="Title" value={title} onChange={(e: any) => setTitle(e.target.value)} />
          <FormSelect
            label="Audience"
            options={[
              { label: "Everyone in the school", value: "ALL" },
              { label: "All students", value: "STUDENTS" },
              { label: "All teachers", value: "TEACHERS" },
              { label: "One class only", value: "CLASS" },
            ]}
            value={audience}
            onChange={(e: any) => setAudience(e.target.value)}
          />
          {audience === "CLASS" ? (
            <FormSelect
              label="Class"
              options={[
                { label: "Select class", value: "" },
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
          <FormTextarea label="Body" value={body} onChange={(e: any) => setBody(e.target.value)} />
        </div>
      </FormModal>
    </RoleDashboardPage>
  );
}

export function AdminAnalyticsPage() {
  const { accessToken: token } = useAuth();
  const [overview, setOverview] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    analyticsApi
      .overview(token)
      .then((res: any) => setOverview(res ?? null))
      .catch(() => setError("Failed to load analytics"));
  }, [token]);

  const entries = overview ? Object.entries(overview) : [];

  return (
    <RoleDashboardPage role={ADMIN_ROLE} title="Analytics" subtitle="School analytics.">
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {entries.length === 0 ? (
          <EmptyHint>No analytics data yet.</EmptyHint>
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
  const router = useRouter();
  useEffect(() => {
    // Custom pricing codes are reviewed and redeemed from the billing page.
    router.replace("/app/plans");
  }, [router]);
  return null;
}

export function AdminProfilePage() {
  const { accessToken: token, user, updateUser } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoInfo, setLogoInfo] = useState("");
  const logoInputRef = useRef<HTMLInputElement>(null);
  const savedRef = useRef<{ form: typeof form; logoUrl: string | null } | null>(null);
  const [form, setForm] = useState({
    name: user?.schoolName ?? "",
    address: "",
    city: "",
    bio: "",
    email: "",
    phone: "",
    academicYear: "2026/2027",
    semester: "Odd",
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
      toast.success("Logo uploaded.");
    } catch (error) {
      toast.error(
        error instanceof ImageCompressionError
          ? error.message
          : "Failed to upload logo.",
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
    setLogoInfo("");
  }

  async function handleSave() {
    if (!token) return;
    if (form.name.trim().length < 2) {
      toast.error("Institution name must be at least 2 characters.");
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
      ];
      await Promise.all(
        entries.map(([key, value]) => settingsApi.upsert(token, { key, value })),
      );
      const snapshot = {
        form: { ...form, name: form.name.trim() },
        logoUrl,
      };
      savedRef.current = snapshot;
      setForm(snapshot.form);
      if (user) updateUser({ ...user, schoolName: snapshot.form.name });
      toast.success("Institution profile saved.");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to save profile.");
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
        const [settingsResult, schoolResult] = await Promise.allSettled([
          settingsApi.list(token),
          schoolsApi.current(token),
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
          semester: values.get("semester") || "Odd",
        };
        const nextLogo = values.get("logoUrl") || null;

        setForm(next);
        setLogoUrl(nextLogo);
        setLogoPreview(nextLogo);
        savedRef.current = { form: next, logoUrl: nextLogo };
      } catch {
        if (!cancelled) toast.error("Failed to load institution profile.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title="Institution profile"
      subtitle="Manage how your school appears across LerniaLMS."
    >
      {loading ? (
        <p className="text-sm text-mute">Loading institution profile…</p>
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
                      alt="Institution logo"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Icon name="school" className="h-9 w-9" />
                  )}
                </div>
                <div className="pb-1">
                  <h2 className="f text-xl font-bold">{form.name || "Your institution"}</h2>
                  <p className="mt-0.5 text-sm text-mute">
                    {form.address || form.city
                      ? [form.address, form.city].filter(Boolean).join(", ")
                      : "Add an address so students and parents can find you."}
                  </p>
                  <p className="mt-1 text-[11px] text-mute">
                    {logoInfo ||
                      "PNG, JPG or WebP up to 512 KB — compressed to WebP and stored in R2."}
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
                  {uploading ? "Uploading…" : "Upload logo"}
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
                  >
                    Remove
                  </button>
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
                title="Institution details"
                description="The name and description shown to your school community."
              >
                <div className="grid gap-5">
                  <FormField
                    label="Institution name"
                    value={form.name}
                    onChange={(e: any) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Lernia International School"
                  />
                  <FormTextarea
                    label="Bio / description"
                    value={form.bio}
                    onChange={(e: any) => setForm({ ...form, bio: e.target.value })}
                    placeholder="Short description of your institution"
                    rows={4}
                  />
                </div>
              </SectionCard>

              <SectionCard
                title="Contact information"
                description="How parents and staff can reach the institution."
              >
                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField
                    label="Email"
                    type="email"
                    value={form.email}
                    onChange={(e: any) => setForm({ ...form, email: e.target.value })}
                    placeholder="school@example.com"
                  />
                  <FormField
                    label="Phone"
                    value={form.phone}
                    onChange={(e: any) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+62 21 1234 5678"
                  />
                  <FormField
                    label="Address"
                    value={form.address}
                    onChange={(e: any) => setForm({ ...form, address: e.target.value })}
                    placeholder="Street and number"
                  />
                  <FormField
                    label="City"
                    value={form.city}
                    onChange={(e: any) => setForm({ ...form, city: e.target.value })}
                    placeholder="City"
                  />
                </div>
              </SectionCard>
            </div>

            <div className="grid gap-6">
              <SectionCard
                title="Academic period"
                description="Shown on reports and dashboards."
              >
                <div className="grid gap-5">
                  <FormField
                    label="Academic year"
                    value={form.academicYear}
                    onChange={(e: any) =>
                      setForm({ ...form, academicYear: e.target.value })
                    }
                    placeholder="2026/2027"
                  />
                  <FormSelect
                    label="Semester"
                    options={[
                      { label: "Odd", value: "Odd" },
                      { label: "Even", value: "Even" },
                    ]}
                    value={form.semester}
                    onChange={(e: any) => setForm({ ...form, semester: e.target.value })}
                  />
                </div>
              </SectionCard>

              <SectionCard title="At a glance" description="Institution summary.">
                <dl className="grid gap-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-mute">Name</dt>
                    <dd className="text-right font-semibold">{form.name || "—"}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-mute">Contact</dt>
                    <dd className="text-right font-semibold">
                      {form.email || form.phone || "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-mute">Academic period</dt>
                    <dd className="text-right font-semibold">
                      {form.academicYear} · {form.semester}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-mute">Logo</dt>
                    <dd className="text-right font-semibold">
                      {logoUrl ? "Uploaded" : "Not set"}
                    </dd>
                  </div>
                </dl>
              </SectionCard>
            </div>
          </div>

          <div className="panel sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line px-5 py-4 shadow-lg">
            <p className="text-xs text-mute">
              Changes apply to everyone in your institution.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-o px-4 py-2.5 text-sm"
                onClick={resetForm}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-p px-4 py-2.5 text-sm"
                onClick={() => void handleSave()}
                disabled={saving || uploading}
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </RoleDashboardPage>
  );
}

export function AdminSettingsPage() {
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
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const savedRef = useRef<{ name: string; address: string; avatarUrl: string | null } | null>(
    null,
  );

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.allSettled([
      settingsApi.list(token),
      usersApi.list(token, { role: "ADMIN", limit: 100 }),
    ]).then(([settingsResult, adminsResult]) => {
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
        const admins: any[] = Array.isArray(payload?.items) ? payload.items : [];
        setAdminCount(admins.filter((item) => item.role === "ADMIN").length);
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
      toast.success("Photo uploaded.");
    } catch (caught) {
      toast.error(
        caught instanceof ImageCompressionError
          ? caught.message
          : "This image could not be processed. Please choose another file.",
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
      toast.error("Full name must be at least 2 characters.");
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
      toast.success("Settings saved.");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  }

  async function changePasswordSubmit() {
    if (!token) return;
    if (password.newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (password.newPassword !== password.confirmPassword) {
      toast.error("New password and confirmation do not match.");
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
      toast.success("Password updated.");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to update password.");
    } finally {
      setPasswordSaving(false);
    }
  }

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title="Admin settings"
      subtitle="Manage your administrator account and security."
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
                    alt={name || "Admin photo"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Icon name="user" className="h-9 w-9" />
                )}
              </div>
              <div className="pb-1">
                <h2 className="f text-xl font-bold">{name || "Your account"}</h2>
                <p className="mt-0.5 text-sm text-mute">{user?.email}</p>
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
                {uploading ? "Uploading…" : "Upload photo"}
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
                >
                  Remove
                </button>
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
            title="Personal information"
            description="This is how your name and photo appear in the dashboard."
          >
            <div className="grid gap-5">
              <FormField
                label="Full name"
                value={name}
                onChange={(e: any) => setName(e.target.value)}
                placeholder="Your full name"
              />
              <FormField
                label="Email"
                value={user?.email ?? ""}
                readOnly
                hint="Email changes are handled by your institution administrator."
              />
              <FormTextarea
                label="Address"
                value={address}
                onChange={(e: any) => setAddress(e.target.value)}
                placeholder="Your address"
                rows={3}
              />
              <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
                <button
                  type="button"
                  className="btn btn-o px-4 py-2.5 text-sm"
                  onClick={resetProfile}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-p px-4 py-2.5 text-sm"
                  onClick={() => void saveProfile()}
                  disabled={saving || uploading}
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </div>
          </SectionCard>

          <div className="grid gap-6">
            <SectionCard title="Account" description="Account summary.">
              <dl className="grid gap-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-mute">Role</dt>
                  <dd className="font-semibold">{user?.role ?? "ADMIN"}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-mute">Institution</dt>
                  <dd className="text-right font-semibold">
                    {user?.schoolName || "—"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-mute">Photo</dt>
                  <dd className="font-semibold">{avatarUrl ? "Uploaded" : "Not set"}</dd>
                </div>
              </dl>
            </SectionCard>

            <SectionCard
              title="Change password"
              description="Use at least 8 characters."
            >
              <div className="grid gap-5">
                <PasswordField
                  label="Current password"
                  value={password.currentPassword}
                  autoComplete="current-password"
                  onChange={(e) =>
                    setPassword({ ...password, currentPassword: e.target.value })
                  }
                />
                <PasswordField
                  label="New password"
                  value={password.newPassword}
                  autoComplete="new-password"
                  hint="Use at least 8 characters."
                  onChange={(e) =>
                    setPassword({ ...password, newPassword: e.target.value })
                  }
                />
                <PasswordField
                  label="Confirm new password"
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
                  {passwordSaving ? "Updating…" : "Update password"}
                </button>
              </div>
            </SectionCard>
          </div>
        </div>

        <SectionCard title="Danger zone" description="Delete your admin account.">
          <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4">
            <p className="text-sm font-semibold text-red-600">
              {isOnlyAdmin
                ? "You are the only admin. Deleting your account will also delete the school and all of its data."
                : "Deleting your account will remove your admin access."}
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
              <Icon name="trash" className="h-3.5 w-3.5" />
              Delete account
            </button>
          </div>
        </SectionCard>
      </div>

      <ConfirmModal
        open={deleteOpen}
        variant="danger"
        title="Delete your account?"
        description={
          <>
            <p>
              {isOnlyAdmin
                ? "This will permanently delete your account and the entire school, including all students, teachers, and data. This cannot be undone."
                : "This will permanently delete your account. This cannot be undone."}
            </p>
            <p className="mt-2">
              Enter your password to confirm that you want to delete this
              account.
            </p>
          </>
        }
        confirmLabel="Delete account"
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
            setDeleteError("Password is required.");
            return;
          }
          setDeleting(true);
          setDeleteError(null);
          try {
            await authApi.deleteMe(token, deletePassword);
            await logout?.();
          } catch (e: any) {
            setDeleteError(e?.message ?? "Failed to delete account.");
          } finally {
            setDeleting(false);
          }
        }}
      >
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Password</span>
          <input
            type="password"
            value={deletePassword}
            onChange={(e) => {
              setDeletePassword(e.target.value);
              setDeleteError(null);
            }}
            placeholder="Enter your current password"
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
              "Midtrans Snap is still loading. Please refresh and try again.",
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
      setRedeemError(error?.message ?? "Failed to apply this code.");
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
      const students = Math.max(1, plan.maxStudents || 1);
      const unitPrice = Math.round(
        plan.pricePerStudent *
          (1 + (plan.taxPercentage || 0) / 100) *
          (1 - (plan.discountPercentage || 0) / 100),
      );
      if (unitPrice * students * months <= 0) {
        const result: any = await paymentsApi.confirm(token, plan.id, undefined, months);
        setSubscription(
          result?.subscription ?? (await subscriptionsApi.current(token)),
        );
        setRedeemPreview(null);
        toast.success("Your custom plan is now active.");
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
                "Payment successful. Your custom plan is now active.",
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
              "Payment is pending. Complete it from Payment history, then refresh.",
            );
            resolve();
          },
          onError: (result: any) => {
            reject(new Error(result?.status_message || "Payment failed."));
          },
          onClose: () => {
            if (!completed) {
              toast.warning(
                "Payment window closed. Your custom plan will activate after payment is completed.",
              );
            }
            resolve();
          },
        });
      });
    } catch (error: any) {
      setRedeemError(error?.message ?? "Failed to start the payment.");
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
      const students = Math.max(1, plan.maxStudents || 1);
      const netUnit = Math.round(
        (plan.pricePerStudent || 0) *
          (1 + (plan.taxPercentage || 0) / 100) *
          (1 - (plan.discountPercentage || 0) / 100),
      );
      if (netUnit * students * months <= 0) {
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
              toast.success("Payment successful. Your plan is now active.");
              resolve();
            } catch (error) {
              reject(error);
            }
          },
          onPending: () => {
            toast.warning(
              "Payment is pending. Complete it in Midtrans, then refresh this page.",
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
      toast.error(error?.message ?? "Failed to process the payment.");
      await refreshSubscription();
    } finally {
      setSubscribingId(null);
    }
  }

  const customPlan: ApiPlan = {
    id: "custom-pricing",
    name: "Custom Pricing",
    pricePerStudent: 0,
    maxStudents: 0,
    maxTeachers: 0,
    maxAdmins: 0,
    cycle: "1",
    taxPercentage: 0,
    discountPercentage: 0,
    features:
      "Request a plan that fits your institution\nCustom student count\nCustom teacher count\nCustom billing cycle\nCustom pricing",
    recommended: false,
    showDiscount: false,
  };
  const allPlans = [...plans, customPlan];
  const previewPlan = redeemPreview?.plan ?? null;
  const previewMonths = Math.max(1, Number(previewPlan?.cycle) || 1);
  const previewStudents = Math.max(1, previewPlan?.maxStudents || 1);
  const previewUnitPrice = previewPlan
    ? Math.round(
        previewPlan.pricePerStudent *
          (1 + (previewPlan.taxPercentage || 0) / 100) *
          (1 - (previewPlan.discountPercentage || 0) / 100),
      )
    : 0;
  const previewTotal = previewUnitPrice * previewStudents * previewMonths;

  const paySummary = payPlan
    ? (() => {
        const students = Math.max(1, payPlan.maxStudents || 1);
        const unit = Math.round(
          (payPlan.pricePerStudent || 0) *
            (1 + (payPlan.taxPercentage || 0) / 100) *
            (1 - (payPlan.discountPercentage || 0) / 100),
        );
        const subtotal = unit * students * payMonths;
        const discount = Math.round((subtotal * (payPlan.discountPercentage || 0)) / 100);
        const afterDiscount = subtotal - discount;
        const tax = Math.round((afterDiscount * (payPlan.taxPercentage || 0)) / 100);
        const total = afterDiscount + tax;
        const start = new Date();
        const end = new Date(start);
        end.setMonth(end.getMonth() + payMonths);
        return { students, unit, subtotal, discount, tax, total, start, end };
      })()
    : null;

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title="Plans & billing"
      subtitle="Choose the plan that fits your school. Plans are managed by the LerniaLMS team."
    >
      <div className="grid gap-6">
        <SectionCard
          title="Current subscription"
          description="Your school's active plan and limits."
        >
          {currentPlan ? (
            <div className="grid gap-5">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div>
                  <p className="text-sm font-bold">{currentPlan.name}</p>
                  <p className="text-xs text-mute">
                    {currentPlan.pricePerStudent > 0
                      ? `${rupiah(currentPlan.pricePerStudent)} / student`
                      : "Free plan"}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-bold">
                    {subscription?.status ?? "ACTIVE"}
                  </p>
                  <p className="text-xs text-mute">status</p>
                </div>
                <div>
                  <p className="text-sm font-bold">
                    {currentPlan.cycle ?? "—"} month
                    {currentPlan.cycle === "1" ? "" : "s"}
                  </p>
                  <p className="text-xs text-mute">billing cycle</p>
                </div>
                <div>
                  <p className="text-sm font-bold">
                    {subscription?.renewsAt
                      ? new Date(subscription.renewsAt).toLocaleDateString(
                          "id-ID",
                          { day: "2-digit", month: "short", year: "numeric" },
                        )
                      : "—"}
                  </p>
                  <p className="text-xs text-mute">active until</p>
                </div>
              </div>

              <p className="rounded-xl bg-alt px-4 py-3 text-xs text-mute">
                {subscription?.startedAt ? (
                  <>
                    Active since{" "}
                    <span className="font-semibold text-ink">
                      {new Date(subscription.startedAt).toLocaleDateString(
                        "id-ID",
                        { day: "2-digit", month: "long", year: "numeric" },
                      )}
                    </span>{" "}
                  </>
                ) : null}
                {subscription?.renewsAt ? (
                  <>
                    and valid until{" "}
                    <span className="font-semibold text-ink">
                      {new Date(subscription.renewsAt).toLocaleDateString(
                        "id-ID",
                        { day: "2-digit", month: "long", year: "numeric" },
                      )}
                    </span>
                    .{" "}
                  </>
                ) : null}
                Changing to another plan takes effect immediately; the previous
                plan ends when the new one starts.
              </p>
            </div>
          ) : (
            <EmptyHint>No active subscription yet. Choose a plan below.</EmptyHint>
          )}
        </SectionCard>

        <SectionCard
          id="redeem-code"
          title="Apply custom pricing code"
          description="Enter your approved 6-digit code to review the custom plan and continue to payment."
        >
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <FormField
              label="Custom pricing code"
              value={redeemCode}
              onChange={(e: any) => {
                setRedeemCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                setRedeemError(null);
                setRedeemPreview(null);
              }}
              placeholder="e.g. 483920"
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
              {redeemingCode ? "Checking…" : "Apply code"}
            </button>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-mute">
            Codes are exactly 6 digits and can only be used once. Applying a
            code shows the approved plan first; your plan is activated only
            after payment succeeds.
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
                  <p className="text-[10px] font-bold uppercase tracking-wide text-brand">
                    Approved custom plan
                  </p>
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
                >
                  Cancel
                </button>
              </div>
              <div className="grid gap-px bg-line sm:grid-cols-2">
                <div className="bg-surface px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-mute">
                    Students
                  </p>
                  <p className="mt-0.5 text-sm font-bold">
                    {previewPlan.maxStudents}
                  </p>
                </div>
                <div className="bg-surface px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-mute">
                    Teachers
                  </p>
                  <p className="mt-0.5 text-sm font-bold">
                    {previewPlan.maxTeachers}
                  </p>
                </div>
                <div className="bg-surface px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-mute">
                    Billing cycle
                  </p>
                  <p className="mt-0.5 text-sm font-bold">
                    {previewMonths} month{previewMonths === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="bg-surface px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-mute">
                    Price per student
                  </p>
                  <p className="mt-0.5 text-sm font-bold">
                    Rp{previewUnitPrice.toLocaleString("id-ID")}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-mute">
                    Total payment
                  </p>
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
                  {payingCustom ? "Opening payment…" : "Continue to payment"}
                </button>
              </div>
              <p className="border-t border-line bg-alt/40 px-4 py-2.5 text-[11px] text-mute">
                Your current plan stays active until this payment is completed.
              </p>
            </div>
          ) : null}
        </SectionCard>

        <SectionCard
          title="Available plans"
          description="Prices are per student. Custom plans are arranged separately with our team."
        >
          {loading ? (
            <p className="text-sm text-mute">Loading plans…</p>
          ) : (
            <>
              {plansError ? (
                <p className="mb-4 text-sm text-red-500">
                  Could not load plans. Please refresh the page and try again.
                </p>
              ) : null}
              <PlanCarousel
                plans={allPlans}
                showIntro={false}
                ctaFor={(plan) => {
                  if (plan.id === "custom-pricing") {
                    return {
                      label: "Apply code",
                      onClick: () => {
                        document
                          .getElementById("redeem-code")
                          ?.scrollIntoView({ behavior: "smooth", block: "center" });
                      },
                      disabled: false,
                    };
                  }
                  const isCurrent = currentPlan?.id === plan.id;
                  const isFree = (plan.pricePerStudent || 0) <= 0;
                  const busy = subscribingId === plan.id;
                  return {
                    label: isCurrent
                      ? "Current plan"
                      : busy
                        ? "Processing…"
                        : isFree
                          ? "Choose plan"
                          : "Pay now",
                    onClick: () => {
                      if (isCurrent) return;
                      if (isFree) {
                        void subscribe(plan);
                        return;
                      }
                      setPayPlan(plan);
                      setPayMonths(6);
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
        title="Choose billing period"
        description={
          payPlan
            ? `Select the billing period for ${payPlan.name}. Tax and discounts are applied before payment.`
            : undefined
        }
        onClose={() => setPayPlan(null)}
        size="md"
        submitLabel="Continue to payment"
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
              {[6, 12].map((months) => {
                const unit = paySummary?.unit ?? 0;
                const students = paySummary?.students ?? 1;
                const total = Math.round(unit * students * months);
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
                  <span className="text-mute">Subtotal</span>
                  <span className="font-semibold">{rupiah(paySummary.subtotal)}</span>
                </div>
                {payPlan.discountPercentage ? (
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-mute">Discount</span>
                    <span className="font-semibold">−{rupiah(paySummary.discount)}</span>
                  </div>
                ) : null}
                {payPlan.taxPercentage ? (
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-mute">Tax</span>
                    <span className="font-semibold">+{rupiah(paySummary.tax)}</span>
                  </div>
                ) : null}
                <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-sm font-bold">
                  <span>Total</span>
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

function paymentStatusMeta(status: string): PaymentStatusMeta {
  switch (status) {
    case "PAID":
      return { label: "Paid", tone: "green" };
    case "PENDING":
      return { label: "Pending", tone: "sun" };
    case "FAILED":
      return { label: "Failed", tone: "red" };
    case "EXPIRED":
      return { label: "Expired", tone: "neutral" };
    case "OVERDUE":
      return { label: "Overdue", tone: "red" };
    default:
      return { label: status || "Unknown", tone: "neutral" };
  }
}

export function AdminPaymentsPage() {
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
      toast.error(error?.message ?? "Failed to load payment history.");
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
              "Midtrans Snap is still loading. Please refresh and try again.",
            ),
          );
        }
      }, 100);
    });
  }

  async function payNow(item: PaymentHistoryItem) {
    if (!token || !item.orderId || !item.planId) return;
    if (item.expiresAt && new Date(item.expiresAt).getTime() <= Date.now()) {
      toast.warning("This payment has expired. Please choose the plan again.");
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
        const created = await paymentsApi.createSnap(token, item.planId, item.months);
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
                item.months,
              );
              toast.success("Payment successful.");
              await refresh();
              resolve();
            } catch (error) {
              reject(error);
            }
          },
          onPending: () => {
            toast.warning(
              "Payment is pending. Complete it in Midtrans, then refresh this page.",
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
      toast.error(error?.message ?? "Failed to process the payment.");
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
    { key: "ALL" as const, label: "All", count: items.length },
    { key: "PAID" as const, label: "Paid", count: paid.length },
    { key: "PENDING" as const, label: "Pending", count: pending.length },
    { key: "FAILED" as const, label: "Failed", count: failed.length },
  ];

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title="Payments & transactions"
      subtitle="Payment history, pending charges and paid invoices for your school."
    >
      <div className="grid gap-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="panel rounded-2xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">
              Total paid
            </p>
            <p className="f mt-2 text-2xl font-bold">{rupiah(paidTotal)}</p>
            <p className="mt-1 text-[11px] text-mute">
              {paid.length} paid transaction{paid.length === 1 ? "" : "s"}
            </p>
          </div>
          <div className="panel rounded-2xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">
              Pending
            </p>
            <p className="f mt-2 text-2xl font-bold text-sun">
              {rupiah(pendingTotal)}
            </p>
            <p className="mt-1 text-[11px] text-mute">
              {pending.length} awaiting payment
            </p>
          </div>
          <div className="panel rounded-2xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">
              Failed / expired
            </p>
            <p className="f mt-2 text-2xl font-bold text-red-600">
              {failed.length}
            </p>
            <p className="mt-1 text-[11px] text-mute">
              Transactions that did not complete
            </p>
          </div>
          <div className="panel rounded-2xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">
              Transactions
            </p>
            <p className="f mt-2 text-2xl font-bold">{items.length}</p>
            <p className="mt-1 text-[11px] text-mute">All payment records</p>
          </div>
        </div>

        <SectionCard
          title="Payment history"
          description="Every Midtrans payment and invoice for your institution."
          bodyClassName="p-0"
          action={
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={loading}
              className="btn btn-o px-3 py-2 text-xs disabled:opacity-60"
            >
              {loading ? "Refreshing…" : "Refresh"}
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
            <p className="px-5 py-8 text-center text-sm text-mute">
              Loading payment history…
            </p>
          ) : failedToLoad ? (
            <p className="px-5 py-8 text-center text-sm text-red-500">
              Could not load payment history. Please try again.
            </p>
          ) : (
            <TableShell minWidth={820}>
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                  <th className="px-5 py-3 font-bold">Invoice</th>
                  <th className="px-3 py-3 font-bold">Plan</th>
                  <th className="px-3 py-3 font-bold">Amount</th>
                  <th className="px-3 py-3 font-bold">Status</th>
                  <th className="px-3 py-3 font-bold">Date</th>
                  <th className="px-5 py-3 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-mute">
                      {filter === "ALL"
                        ? "No payments yet. Choose a plan to get started."
                        : "No transactions match this filter."}
                    </td>
                  </tr>
                ) : null}

                {visible.map((item) => {
                  const meta = paymentStatusMeta(item.status);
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
                          <p className="mt-0.5 text-[11px] text-mute">
                            Subscription invoice
                          </p>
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
                              <Icon name="file" className="h-3.5 w-3.5" />
                              Print invoice
                            </Link>
                          ) : null}

                          {showPay ? (
                            <button
                              type="button"
                              onClick={() => void payNow(item)}
                              disabled={!canPay || payingOrderId === item.orderId}
                              title={
                                !canPay
                                  ? "This payment has expired"
                                  : "Continue this payment"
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
                                : "Pay now"}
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
                              <Icon name="trash" className="h-3.5 w-3.5" />
                              Delete
                            </button>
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
        title="Delete this pending payment?"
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
            toast.success("Pending payment deleted.");
            await refresh();
          } catch (error: any) {
            toast.error(error?.message ?? "Failed to delete the payment.");
          } finally {
            setDeleting(false);
          }
        }}
      />

    </RoleDashboardPage>
  );
}
