"use client";

import { CopyEmailButton } from "@/components/ui/CopyEmailButton";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { EmailDeliveryBanner } from "./EmailDeliveryBanner";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { useAuth } from "@/lib/auth";
import { refreshPlatformSettings } from "@/lib/usePlatformSettings";
import {
  analyticsApi,
  auditApi,
  classesApi,
  healthApi,
  invoicesApi,
  plansApi,
  schoolsApi,
  settingsApi,
  uploadsApi,
  usersApi,
  type AuditLogItem,
  type SchoolDetail,
  type ServerLogEntry,
  type ServerLogSource,
  type SystemHealth,
  type VisitorTrace,
} from "@/lib/api";
import { useEffect, useRef, useState } from "react";
import {
  ActionButton,
  EmptyHint,
  FormField,
  FormSelect,
  FormTextarea,
  Pager,
  RowActions,
  TableShell,
  Tabs,
  ToggleRow,
  Toolbar,
} from "./PageKit";
import {
  Badge,
  BarChart,
  Donut,
  InitialsAvatar,
  Legend,
  Progress,
  SectionCard,
  StatCard,
  cx,
} from "./Primitives";
import { Icon } from "@/components/ui/Icon";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { FormModal } from "@/components/ui/FormModal";
import { useToast } from "@/components/ui/Toast";
import { ImageCompressionError, compressImageToWebp } from "@/lib/image";
import { isValidEmail } from "./adminSchoolUtils";
import { ReportDownloadModal } from "./ReportDownloadModal";
import type { ReportData } from "@/lib/reportExport";
import { useFormDraft } from "@/hooks/useFormDraft";
import { formatBytes } from "@/lib/format";
import type { Tone } from "@/data/dashboard";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";

const SYSADMIN_ROLE = "SUPERADMIN" as const;
const AUDIT_PAGE_SIZE = 50;

const ROLE_LABEL: Record<string, string> = {
  SUPERADMIN: "Superadmin",
  ADMIN: "Admin",
  TEACHER: "Teacher",
  STUDENT: "Student",
};

function rupiah(value: number): string {
  return `Rp${value.toLocaleString("en-US")}`;
}

function formatDate(value: unknown): string {
  if (!value) return "—";
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

/* ---------------- Schools ---------------- */
export function SysAdminSchoolsPage() {
  const t = useTranslations("dashboard.schools");
  const { accessToken: token } = useAuth();
  const [apiSchools, setApiSchools] = useState<any[] | null>(null);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState<SchoolDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  async function refreshSchools() {
    if (!token) return;
    const res: any = await schoolsApi.list(token, { limit: 100 });
    if (Array.isArray(res?.items)) setApiSchools(res.items);
  }

  useEffect(() => {
    if (!token) return;
    refreshSchools().catch(() => {
      setApiSchools([]);
      setError(t("failedToLoadSchoolsPleaseRefresh"));
    });
  }, [token]);

  const schools = apiSchools
    ? apiSchools.map((s: any) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
        users: s.userCount ?? 0,
        planName: s.plan?.name ?? null,
        planStatus: s.plan?.status ?? null,
        logoUrl: s.logoUrl ?? null,
        joinedAt: s.createdAt as string,
      }))
    : [];

  const filtered = schools.filter((s) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      s.name.toLowerCase().includes(term) ||
      s.slug.toLowerCase().includes(term) ||
      String(s.planName ?? "").toLowerCase().includes(term)
    );
  });

  const totalUsers = apiSchools
    ? apiSchools.reduce((sum: number, s: any) => sum + (s.userCount ?? 0), 0)
    : 0;

  function openEdit(s: (typeof schools)[number]) {
    setEditing(s);
    setEditName(s.name);
  }

  async function openDetail(s: { id: string; name: string }) {
    setDetailOpen(true);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    if (!token) {
      setDetailError(t("sessionUnavailable"));
      setDetailLoading(false);
      return;
    }
    try {
      setDetail(await schoolsApi.detail(token, s.id));
    } catch (e: any) {
      setDetailError(e?.message ?? `Failed to load details for ${s.name}.`);
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <RoleDashboardPage
      role={SYSADMIN_ROLE}
      title={t("schools")}
      subtitle={t("manageSchoolsRegisteredOnThePlatform")}
      actions={
        <div className="rounded-xl border border-line bg-alt/60 px-4 py-2 text-xs text-mute">{t("schoolsSignUpViaThePublic")}</div>
      }
    >
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard stat={{ label: "Schools active", value: String(schools.length), caption: "registered", icon: "school", tone: "brand" }} />
        <StatCard stat={{ label: "Total users", value: totalUsers.toLocaleString("en-US"), caption: "across all schools", icon: "users", tone: "violet" }} />
        <StatCard stat={{ label: "Average users", value: String(schools.length ? Math.round(totalUsers / schools.length) : 0), caption: "per school", icon: "chart", tone: "green" }} />
        <StatCard stat={{ label: "Self-registered", value: String(schools.length), caption: "via public form", icon: "shield", tone: "sun" }} />
      </div>
      <SectionCard
        title={t("schoolList")}
        description={`${filtered.length} of ${schools.length} school${schools.length === 1 ? "" : "s"}`}
        bodyClassName="p-0"
      >
        <Toolbar
          placeholder={t("searchSchoolSlugOrPlan")}
          value={search}
          onChange={(e: any) => setSearch(e.target.value)}
        />

        {apiSchools === null ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-48 animate-pulse rounded-2xl border border-line bg-slate-200/80 dark:bg-white/10"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="grid place-items-center px-5 py-14 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-alt text-mute">
              <Icon name={"school"} className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-semibold">{t("noSchoolsFound")}</p>
            <p className="mt-1 text-xs text-mute">
              {search.trim()
                ? t("tryADifferentSchoolNameSlug")
                : t("schoolsThatRegisterWillAppearHere")}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
            {filtered.map((s) => (
              <article
                key={s.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-all hover:border-brand/40 hover:bg-alt/20"
              >
                <button type="button"
                  onClick={() => void openDetail(s)}
                  className="flex flex-1 flex-col p-4 text-left"
                  title={`View ${s.name} details`}
                >
                  <div className="flex items-start gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-brand/10 text-brand">
                      {s.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={s.logoUrl}
                          alt={`${s.name} logo`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Icon name={"school"} className="h-5 w-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold transition-colors group-hover:text-brand">
                        {s.name}
                      </p>
                      <p className="truncate text-[11px] text-mute">
                        {s.slug}
                      </p>
                    </div>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-mute transition-colors group-hover:bg-brand/10 group-hover:text-brand">
                      <Icon name="arrow" className="h-3.5 w-3.5" />
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <Badge
                      tone={
                        s.planStatus === "ACTIVE"
                          ? "green"
                          : s.planName
                            ? "sun"
                            : "neutral"
                      }
                    >
                      {s.planName ?? t("noPlan")}
                    </Badge>
                    {s.planStatus ? (
                      <span className="text-[10px] font-bold uppercase tracking-wide text-mute">
                        {s.planStatus}
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <div className="rounded-xl bg-alt/60 px-3 py-2.5">
                      <p className="f text-lg font-bold leading-none">
                        {s.users.toLocaleString("en-US")}
                      </p>
                      <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-mute">{t("users")}</p>
                    </div>
                    <div className="rounded-xl bg-alt/60 px-3 py-2.5">
                      <p className="text-xs font-bold leading-none">
                        {formatDate(s.joinedAt)}
                      </p>
                      <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wide text-mute">{t("joined")}</p>
                    </div>
                  </div>
                </button>

                <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-mute">
                    <Icon name="eye" className="h-3.5 w-3.5" />{t("viewDetails")}</span>
                  <RowActions
                    onEdit
                    onDelete
                    editLabel={`Rename ${s.name}`}
                    onEditClick={() => openEdit(s)}
                    deleteLabel={`Delete ${s.name}`}
                    onDeleteClick={() =>
                      setDeleteTarget({ id: s.id, name: s.name })
                    }
                  />
                </div>
              </article>
            ))}
          </div>
        )}
        <Pager range={`1–${filtered.length} of ${schools.length} schools`} />
      </SectionCard>

      <FormModal
        open={detailOpen}
        title={detail?.name ?? t("schoolDetails")}
        description={
          detail
            ? `${detail.slug} · joined ${formatDate(detail.createdAt)}`
            : t("institutionProfileActivePlanAndAdmin")
        }
        onClose={() => {
          setDetailOpen(false);
          setDetail(null);
          setDetailError(null);
        }}
        size="xl"
        cancelLabel={t("close")}
      >
        {detailLoading ? (
          <PageLoadingSkeleton cards={1} />
        ) : null}
        {detailError ? (
          <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-500">
            {detailError}
          </p>
        ) : null}
        {detail ? (
          <div className="grid gap-5">
            <div className="flex flex-wrap items-start gap-4 rounded-2xl border border-line bg-alt/40 p-4">
              <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-surface text-brand">
                {detail.profile.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={detail.profile.logoUrl}
                    alt={`${detail.name} logo`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Icon name={"school"} className="h-7 w-7" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="f text-xl font-bold">{detail.name}</h3>
                  <Badge
                    tone={
                      detail.subscription?.status === "ACTIVE"
                        ? "green"
                        : detail.subscription
                          ? "sun"
                          : "red"
                    }
                  >
                    {detail.subscription?.status ?? "No plan"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-mute">{detail.slug}</p>
                <p className="mt-2 text-sm text-mute">
                  {detail.profile.bio || t("noInstitutionDescription")}
                </p>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <SectionCard
                title={t("institutionProfile")}
                description={t("profileInformationFilledInByThe")}
              >
                <dl className="grid gap-3 text-sm">
                  {[
                    [t("email"), detail.profile.email],
                    [t("phone"), detail.profile.phone],
                    [t("address"), detail.profile.address],
                    [t("city"), detail.profile.city],
                    [
                      t("academicPeriod"),
                      [detail.profile.academicYear, detail.profile.semester]
                        .filter(Boolean)
                        .join(" · "),
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex items-start justify-between gap-3"
                    >
                      <dt className="text-mute">{label}</dt>
                      <dd className="max-w-[60%] text-right font-semibold">
                        {value || "—"}
                        {typeof value === "string" && value.includes("@") ? (
                          <CopyEmailButton email={value} />
                        ) : null}
                      </dd>
                    </div>
                  ))}
                </dl>
                {detail.profile.logoUrl ? (
                  <p className="mt-4 rounded-lg bg-alt px-3 py-2 text-[11px] text-mute">{t("schoolLogoHasBeenUploaded")}</p>
                ) : null}
              </SectionCard>

              <SectionCard
                title={t("activePlan")}
                description={
                  detail.subscription
                    ? t("currentSubscriptionAndPlanLimits")
                    : t("thisSchoolHasNotSubscribedTo")
                }
              >
                {detail.subscription ? (
                  <div className="grid gap-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-bold">
                          {detail.subscription.plan.name}
                        </p>
                        <p className="text-xs text-mute">
                          {rupiah(detail.subscription.plan.pricePerStudent)} /
                          student / month
                        </p>
                      </div>
                      <Badge
                        tone={
                          detail.subscription.status === "ACTIVE"
                            ? "green"
                            : "sun"
                        }
                      >
                        {detail.subscription.status}
                      </Badge>
                    </div>
                    <dl className="grid gap-2 text-sm">
                      {[
                        [
                          t("monthlyValue"),
                          rupiah(
                            detail.subscription.plan.pricePerStudent *
                              detail.subscription.plan.maxStudents,
                          ),
                        ],
                        [
                          t("cycle"),
                          `${detail.subscription.plan.cycle} month${Number(detail.subscription.plan.cycle) === 1 ? "" : "s"}`,
                        ],
                        [
                          t("studentLimit"),
                          String(detail.subscription.plan.maxStudents),
                        ],
                        [
                          t("teacherLimit"),
                          String(detail.subscription.plan.maxTeachers),
                        ],
                        [
                          t("adminLimit"),
                          String(detail.subscription.plan.maxAdmins),
                        ],
                        [
                          t("started"),
                          detail.subscription.startedAt
                            ? formatDate(detail.subscription.startedAt)
                            : "—",
                        ],
                        [
                          t("renews"),
                          detail.subscription.renewsAt
                            ? formatDate(detail.subscription.renewsAt)
                            : "—",
                        ],
                      ].map(([label, value]) => (
                        <div
                          key={label}
                          className="flex items-center justify-between gap-3"
                        >
                          <dt className="text-mute">{label}</dt>
                          <dd className="font-semibold">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    {detail.subscription.plan.features ? (
                      <p className="rounded-lg bg-alt px-3 py-2 text-[11px] leading-relaxed text-mute">
                        {detail.subscription.plan.features}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-sm text-mute">
                    {t("noActivePlanSubscribe")}
                  </p>
                )}
              </SectionCard>
            </div>

            <SectionCard
              title={t("schoolUsage")}
              description={t("currentRecordsLinkedToThisSchool")}
              bodyClassName="p-5"
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: t("students"), value: detail.counts.students },
                  { label: t("teachers"), value: detail.counts.teachers },
                  { label: t("classes"), value: detail.counts.classes },
                  { label: "Courses", value: detail.counts.courses },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-line bg-alt/40 px-3 py-3"
                  >
                    <p className="f text-xl font-bold leading-none">
                      {item.value}
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-mute">
                      {item.label}
                    </p>
                  </div>
                ))}
              </div>
            </SectionCard>

            <SectionCard
              title={t("schoolAdmins")}
              description={`${detail.admins.length} admin account${detail.admins.length === 1 ? "" : "s"} linked to this school.`}
              bodyClassName="p-5"
            >
              {detail.admins.length === 0 ? (
                <p className="text-sm text-mute">{t("noAdminAccountIsLinkedTo")}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {detail.admins.map((admin) => (
                    <li
                      key={admin.id}
                      className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <InitialsAvatar
                        name={admin.name}
                        tone="brand"
                        className="h-10 w-10 text-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{admin.name}</p>
                          <Badge
                            tone={
                              admin.status === "ACTIVE"
                                ? "green"
                                : admin.status === "INVITED"
                                  ? "sun"
                                  : "red"
                            }
                          >
                            {admin.status}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-1">
                          <p className="text-xs text-mute">{admin.email}</p>
                          <CopyEmailButton email={admin.email} />
                        </div>
                        <p className="mt-0.5 text-[11px] text-mute">
                          {admin.phone || t("noPhoneNumber")} · {t("lastLogin")}:{" "}
                          {admin.lastLoginAt
                            ? formatDate(admin.lastLoginAt)
                            : "never"}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>
          </div>
        ) : null}
      </FormModal>

      <FormModal
        open={editing !== null}
        title={t("renameSchool")}
        description={t("updateTheSchoolSDisplayName")}
        onClose={() => setEditing(null)}
 size="lg"
        submitLabel={t("saveChanges")}
        submitting={saving}
        onSubmit={async () => {
          if (!token || !editing) return;
          setSaving(true);
          setError(null);
          try {
            await schoolsApi.update(token, editing.id, { name: editName.trim() });
            await refreshSchools();
            setEditing(null);
            setNotice(t("schoolUpdated"));
          } catch (e: any) {
            setError(e?.message ?? t("failedToUpdateSchool"));
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="grid gap-4">
          <FormField
            label={t("schoolName")}
            value={editName}
            onChange={(e: any) => setEditName(e.target.value)}
          />
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
        </FormModal>

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={`Delete ${deleteTarget?.name ?? t("schoolLabel")}?`}
        description={
          <>
            This will permanently remove{" "}
            <strong>{deleteTarget?.name ?? "the selected school"}</strong>{t("andAllOfItsDataThis")}</>
        }
        confirmLabel={t("deleteSchool")}
        loading={deleting}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!token || !deleteTarget) return;
          setDeleting(true);
          setError(null);
          setNotice(null);
          try {
            await schoolsApi.remove(token, deleteTarget.id);
            await refreshSchools();
            setNotice(t("schoolDeleted"));
            setDeleteTarget(null);
          } catch (e: any) {
            setError(e?.message ?? t("failedToDeleteSchool"));
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}

/* ---------------- Users ---------------- */
export function SysAdminUsersPage() {
  const t = useTranslations("dashboard.users");
  const ts = useTranslations("dashboard.shared");
  const toast = useToast();
  const { accessToken: token } = useAuth();
  const [apiUsers, setApiUsers] = useState<any[] | null>(null);
  const [search, setSearch] = useState("");
  const [roleTab, setRoleTab] = useState<"ADMIN" | "TEACHER" | "STUDENT">(
    "ADMIN",
  );
  const [statusFilter, setStatusFilter] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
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
    parentName: "",
    classId: "",
  });
  const [editClasses, setEditClasses] = useState<
    { id: string; name: string; homeroomTeacherId: string | null }[]
  >([]);
  const [editClassIds, setEditClassIds] = useState<string[]>([]);
  const [editLoading, setEditLoading] = useState(false);
  const editFileRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [userDetailOpen, setUserDetailOpen] = useState(false);
  const [userDetail, setUserDetail] = useState<any | null>(null);
  const [userDetailLoading, setUserDetailLoading] = useState(false);
  const [userDetailError, setUserDetailError] = useState<string | null>(null);

  async function refreshUsers() {
    if (!token) return;
    const usersRes: any = await usersApi.list(token, { limit: 100 });
    if (Array.isArray(usersRes?.items)) setApiUsers(usersRes.items);
  }

  useEffect(() => {
    if (!token) return;
    refreshUsers().catch(() => setApiUsers(null));
  }, [token]);

  const users = apiUsers
    ? apiUsers.map((u: any) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: ROLE_LABEL[u.role] ?? u.role,
        roleKey: u.role,
        school: u.schoolName ?? "Platform",
        status:
          u.status === "ACTIVE"
            ? t("active")
            : u.status === "INVITED"
              ? t("invited")
              : t("suspended"),
        statusKey: u.status,
      }))
    : [];

  const tabs = [
    { key: "ADMIN" as const, label: "Admin", icon: "school" as const },
    { key: "TEACHER" as const, label: t("teacher"), icon: "cap" as const },
    { key: "STUDENT" as const, label: t("student"), icon: "users" as const },
  ];
  const tabUsers = users.filter((u) => u.roleKey === roleTab);
  const filtered = tabUsers.filter((u) => {
    const term = search.trim().toLowerCase();
    const matchSearch =
      !term ||
      u.name.toLowerCase().includes(term) ||
      u.email.toLowerCase().includes(term) ||
      u.school.toLowerCase().includes(term);
    const matchStatus = !statusFilter || u.statusKey === statusFilter;
    return matchSearch && matchStatus;
  });
  const activeTabLabel =
    tabs.find((tab) => tab.key === roleTab)?.label ?? "User";

  function setEdit<K extends keyof typeof editForm>(
    key: K,
    value: (typeof editForm)[K],
  ) {
    setEditForm((current) => ({ ...current, [key]: value }));
  }

  async function openEdit(u: (typeof users)[number]) {
    setEditing(u);
    setError(null);
    setNotice(null);
    setEditClasses([]);
    setEditClassIds([]);
    setEditForm({
      name: u.name,
      email: u.email,
      status: u.statusKey === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
      preferredLocale: "id",
      avatarUrl: "",
      phone: "",
      bio: "",
      address: "",
      previousSchool: "",
      entryYear: "",
      parentName: "",
      classId: "",
    });

    if (!token) return;

    // The list only carries a summary, so read the full profile first.
    setEditLoading(true);
    try {
      const detail: any = await usersApi.findOne(token, u.id);
      setEditForm((current) => ({
        ...current,
        name: detail.name ?? current.name,
        email: detail.email ?? current.email,
        status: detail.status || "INVITED",
        preferredLocale: detail.preferredLocale || "id",
        avatarUrl: detail.avatarUrl ?? "",
        phone: detail.phone ?? "",
        bio: detail.bio ?? "",
        address: detail.address ?? "",
        previousSchool: detail.previousSchool ?? "",
        entryYear: detail.entryYear != null ? String(detail.entryYear) : "",
        parentName: detail.parentName ?? "",
        classId: detail.classId ?? "",
      }));

      // Classes of the user's own school: the student class and the teacher
      // homeroom pickers both need that list.
      if (
        detail.schoolId &&
        (detail.role === "STUDENT" || detail.role === "TEACHER")
      ) {
        const classesRes: any = await classesApi.list(token, {
          limit: 100,
          schoolId: detail.schoolId,
        });
        const list = Array.isArray(classesRes?.items) ? classesRes.items : [];
        setEditClasses(list);
        setEditClassIds(
          list
            .filter((classroom: any) => classroom.homeroomTeacherId === detail.id)
            .map((classroom: any) => classroom.id),
        );
      }
    } catch (e: any) {
      setError(e?.message ?? t("failedToUpdateUser"));
    } finally {
      setEditLoading(false);
    }
  }

  async function onEditPhotoChange(file?: File | null) {
    if (!file) return;
    try {
      const result = await compressImageToWebp(file);
      const uploaded = await uploadsApi.uploadImage(token, result.dataUrl, "avatar");
      setEdit("avatarUrl", uploaded.url);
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

  function toggleEditClass(classId: string, checked: boolean) {
    setEditClassIds((current) =>
      checked
        ? [...current, classId]
        : current.filter((id) => id !== classId),
    );
  }

  async function openUserDetail(u: (typeof users)[number]) {
    setUserDetailOpen(true);
    setUserDetail(null);
    setUserDetailError(null);
    setUserDetailLoading(true);
    if (!token) {
      setUserDetailError(t("sessionUnavailable"));
      setUserDetailLoading(false);
      return;
    }
    try {
      setUserDetail(await usersApi.findOne(token, u.id));
    } catch (e: any) {
      setUserDetailError(e?.message ?? `Failed to load details for ${u.name}.`);
    } finally {
      setUserDetailLoading(false);
    }
  }

  return (
    <RoleDashboardPage
      role={SYSADMIN_ROLE}
      title={t("platformUsers")}
      subtitle={t("manageAllUsersAcrossSchoolsSchool")}
    >
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard stat={{ label: "Total users", value: String(users.length), caption: "all roles", icon: "users", tone: "brand" }} />
        <StatCard stat={{ label: "Superadmin", value: String(users.filter((u) => u.roleKey === "SUPERADMIN").length), caption: "platform", icon: "shield", tone: "green" }} />
        <StatCard stat={{ label: "School admin", value: String(users.filter((u) => u.roleKey === "ADMIN").length), caption: "active", icon: "school", tone: "violet" }} />
        <StatCard stat={{ label: t("teachersStudents"), value: String(users.filter((u) => u.roleKey === "TEACHER" || u.roleKey === "STUDENT").length), caption: "active", icon: "cap", tone: "sun" }} />
      </div>
      <SectionCard
        title={t("platformUserList")}
        description={t("browsePlatformAccountsByRole")}
        bodyClassName="p-0"
      >
        <div className="flex flex-wrap items-center gap-1 border-b border-line px-4 pt-3 sm:px-5">
          {tabs.map((tab) => {
            const active = roleTab === tab.key;
            const count = users.filter((u) => u.roleKey === tab.key).length;
            return (
              <button type="button"
                key={tab.key}
                onClick={() => setRoleTab(tab.key)}
                aria-pressed={active}
                className={cx(
                  "relative inline-flex items-center gap-2 rounded-t-xl px-3.5 py-2.5 text-sm font-semibold transition-colors sm:px-4",
                  active
                    ? "bg-brand/10 text-brand"
                    : "text-mute hover:bg-alt hover:text-ink",
                )}
              >
                <Icon name={tab.icon} className="h-4 w-4" />
                {tab.label}
                <span
                  className={cx(
                    "rounded-full px-2 py-0.5 text-[10px] font-bold",
                    active ? "bg-brand text-onb" : "bg-alt text-mute",
                  )}
                >
                  {count}
                </span>
                {active ? (
                  <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand" />
                ) : null}
              </button>
            );
          })}
        </div>

        <Toolbar
          placeholder={`Search ${activeTabLabel.toLowerCase()} users…`}
          value={search}
          onChange={(e: any) => setSearch(e.target.value)}
        >
          <select
            value={statusFilter}
            onChange={(e: any) => setStatusFilter(e.target.value)}
            className="h-9 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-mute"
            aria-label={t("filterByStatus")}
          >
            <option value="">{t("allStatus")}</option>
            <option value="ACTIVE">{t("active")}</option>
            <option value="INVITED">{t("invited")}</option>
            <option value="SUSPENDED">{t("suspended")}</option>
          </select>
        </Toolbar>

        <TableShell minWidth={680}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">{t("users")}</th>
              <th className="px-3 py-3 font-bold">{t("schoolLabel")}</th>
              <th className="px-3 py-3 font-bold">{t("status")}</th>
              <th className="px-5 py-3 text-right font-bold">{t("actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-10 text-center text-mute">
                  No {activeTabLabel.toLowerCase()} users found.
                </td>
              </tr>
            ) : null}
            {filtered.map((u) => (
              <tr key={u.id}>
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <InitialsAvatar
                      name={u.name}
                      tone={roleTab === "ADMIN" ? "violet" : roleTab === "TEACHER" ? "sun" : "brand"}
                      className="h-9 w-9 text-[10px]"
                    />
                    <div className="min-w-0">
                      <button type="button"
                        onClick={() => void openUserDetail(u)}
                        className="block max-w-full truncate text-left font-semibold hover:text-brand hover:underline"
                        title={`View ${u.name} details`}
                      >
                        {u.name}
                      </button>
                      <div className="flex items-center gap-1">
                        <p className="truncate text-[11px] text-mute">{u.email}</p>
                        <CopyEmailButton email={u.email} />
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3 text-mute">{u.school}</td>
                <td className="px-3 py-3">
                  <Badge tone={u.status === "Active" ? "green" : u.status === "Invited" ? "sun" : "red"}>
                    {u.status}
                  </Badge>
                </td>
                <td className="px-5 py-3">
                  <RowActions
                    onEdit={u.roleKey !== "SUPERADMIN"}
                    onDelete={u.roleKey !== "SUPERADMIN"}
                    onEditClick={() => openEdit(u)}
                    onDeleteClick={() => setDeleteTarget({ id: u.id, name: u.name })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
        <Pager range={`${filtered.length} of ${tabUsers.length} ${activeTabLabel.toLowerCase()} account${tabUsers.length === 1 ? "" : "s"}`} />
      </SectionCard>

      <FormModal
        open={userDetailOpen}
        title={userDetail?.name ?? t("userDetails")}
        description={
          userDetail
            ? `${ROLE_LABEL[userDetail.role] ?? userDetail.role} · ${userDetail.schoolName ?? "Platform"}`
            : t("accountProfileAndContactDetails")
        }
        onClose={() => {
          setUserDetailOpen(false);
          setUserDetail(null);
          setUserDetailError(null);
        }}
        size="lg"
        cancelLabel={t("close")}
      >
        {userDetailLoading ? (
          <PageLoadingSkeleton cards={1} />
        ) : null}
        {userDetailError ? (
          <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-500">
            {userDetailError}
          </p>
        ) : null}
        {userDetail ? (
          <div className="grid gap-5">
            <div className="flex flex-wrap items-start gap-4 rounded-2xl border border-line bg-alt/40 p-4">
              <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-brand/10 text-brand">
                {userDetail.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={userDetail.avatarUrl}
                    alt={userDetail.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <InitialsAvatar
                    name={userDetail.name}
                    tone="brand"
                    className="h-16 w-16 text-lg"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="f text-xl font-bold">{userDetail.name}</h3>
                <div className="mt-0.5 flex items-center gap-1">
                  <p className="text-sm text-mute">{userDetail.email}</p>
                  <CopyEmailButton email={userDetail.email} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Badge tone="brand">
                    {ROLE_LABEL[userDetail.role] ?? userDetail.role}
                  </Badge>
                  <Badge
                    tone={
                      userDetail.status === "ACTIVE"
                        ? "green"
                        : userDetail.status === "INVITED"
                          ? "sun"
                          : "red"
                    }
                  >
                    {userDetail.status}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <SectionCard title={t("account")} description={t("roleAndSchoolInformation")}>
                <dl className="grid gap-3 text-sm">
                  {[
                    ["Role", ROLE_LABEL[userDetail.role] ?? userDetail.role],
                    ["Status", userDetail.status],
                    [t("school"), userDetail.schoolName || t("platform")],
                    ["Class", userDetail.className],
                    [t("studentCode"), userDetail.studentCode],
                    [
                      t("emailVerified"),
                      userDetail.emailVerifiedAt
                        ? formatDate(userDetail.emailVerifiedAt)
                        : t("notVerified"),
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex items-start justify-between gap-3"
                    >
                      <dt className="text-mute">{label}</dt>
                      <dd className="max-w-[60%] text-right font-semibold">
                        {value || "—"}
                      </dd>
                    </div>
                  ))}
                </dl>
              </SectionCard>

              <SectionCard title={t("contactProfile")} description={t("personalDetailsOnFile")}>
                <dl className="grid gap-3 text-sm">
                  {[
                    [t("phone"), userDetail.phone],
                    [t("parentName"), userDetail.parentName],
                    [t("previousSchool"), userDetail.previousSchool],
                    [t("entryYear"), userDetail.entryYear],
                    [t("address"), userDetail.address],
                    [t("bio"), userDetail.bio],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="flex items-start justify-between gap-3"
                    >
                      <dt className="text-mute">{label}</dt>
                      <dd className="max-w-[60%] text-right font-semibold">
                        {value || "—"}
                      </dd>
                    </div>
                  ))}
                </dl>
              </SectionCard>
            </div>
          </div>
        ) : null}
      </FormModal>

      <FormModal
        open={editing !== null}
        title={ts("editName", { name: editing?.name ?? t("editUser") })}
        description={t("updateTheUserSNameOr")}
        onClose={() => setEditing(null)}
        size="lg"
        submitLabel={t("saveChanges")}
        submitting={saving}
        onSubmit={async () => {
          if (!token || !editing) return;
          if (editForm.name.trim().length < 2) {
            setError(t("nameTooShort"));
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

          const isStudent = editing.roleKey === "STUDENT";
          const isTeacher = editing.roleKey === "TEACHER";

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
              ...(isStudent
                ? {
                    parentName: editForm.parentName.trim() || null,
                    classId: editForm.classId || null,
                  }
                : {}),
            });

            // Homeroom classes: assign the checked ones and clear the rest
            // that this teacher used to lead.
            if (isTeacher) {
              for (const classroom of editClasses) {
                const checked = editClassIds.includes(classroom.id);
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
              }
            }

            await refreshUsers();
            setEditing(null);
            setNotice(null);
            toast.success(t("userUpdated"));
          } catch (e: any) {
            setError(e?.message ?? t("failedToUpdateUser"));
          } finally {
            setSaving(false);
          }
        }}
      >
        {editLoading ? <PageLoadingSkeleton cards={1} /> : null}
        <div className="grid gap-5">
          <div className="flex flex-wrap items-center gap-4">
            <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-full border border-line bg-alt text-xl font-bold text-mute">
              {editForm.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={editForm.avatarUrl}
                  alt={ts("photoAlt")}
                  className="h-full w-full object-cover"
                />
              ) : (
                (editForm.name || "U").trim().charAt(0).toUpperCase()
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
                onChange={(event) =>
                  void onEditPhotoChange(event.target.files?.[0])
                }
              />
              <p className="w-full text-[11px] text-mute">{ts("photoHint")}</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={t("fullName")}
              value={editForm.name}
              onChange={(e: any) => setEdit("name", e.target.value)}
            />
            <FormField
              label={t("email")}
              type="email"
              value={editForm.email}
              onChange={(e: any) => setEdit("email", e.target.value)}
              hint={t("emailHint")}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormSelect
              label={t("status")}
              options={[
                { label: ts("statusInvited"), value: "INVITED" },
                { label: ts("statusActive"), value: "ACTIVE" },
                { label: ts("statusSuspended"), value: "SUSPENDED" },
              ]}
              value={editForm.status}
              onChange={(e: any) => setEdit("status", e.target.value)}
            />
            <FormSelect
              label={ts("interfaceLanguage")}
              options={[
                { label: ts("languageId"), value: "id" },
                { label: ts("languageEn"), value: "en" },
              ]}
              value={editForm.preferredLocale}
              onChange={(e: any) => setEdit("preferredLocale", e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={ts("phone")}
              value={editForm.phone}
              onChange={(e: any) => setEdit("phone", e.target.value)}
            />
            <FormTextarea
              label={ts("address")}
              value={editForm.address}
              onChange={(e: any) => setEdit("address", e.target.value)}
              rows={3}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={ts("previousSchool")}
              value={editForm.previousSchool}
              onChange={(e: any) => setEdit("previousSchool", e.target.value)}
            />
            <FormField
              label={ts("entryYear")}
              type="number"
              min={1900}
              max={2100}
              hint={ts("entryYearHint")}
              value={editForm.entryYear}
              onChange={(e: any) => setEdit("entryYear", e.target.value)}
            />
          </div>

          {editing?.roleKey === "STUDENT" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label={ts("parentName")}
                value={editForm.parentName}
                onChange={(e: any) => setEdit("parentName", e.target.value)}
              />
              <FormSelect
                label={t("classLabel")}
                hint={t("classHint")}
                options={[
                  { label: t("noClass"), value: "" },
                  ...editClasses.map((classroom) => ({
                    label: classroom.name,
                    value: classroom.id,
                  })),
                ]}
                value={editForm.classId}
                onChange={(e: any) => setEdit("classId", e.target.value)}
              />
            </div>
          ) : null}

          <FormTextarea
            label={ts("bio")}
            value={editForm.bio}
            onChange={(e: any) => setEdit("bio", e.target.value)}
          />

          {editing?.roleKey === "TEACHER" ? (
            <div>
              <span className="mb-1.5 block text-sm font-bold">
                {ts("homeroomClasses")}
              </span>
              <p className="mb-2 text-xs text-mute">
                {ts("homeroomClassesHint")}
              </p>
              {editClasses.length === 0 ? (
                <EmptyHint>{t("noClassesInSchool")}</EmptyHint>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {editClasses.map((classroom) => (
                    <label
                      key={classroom.id}
                      className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-bg px-4 py-2.5"
                    >
                      <input
                        type="checkbox"
                        checked={editClassIds.includes(classroom.id)}
                        onChange={(event) =>
                          toggleEditClass(classroom.id, event.target.checked)
                        }
                        className="h-4 w-4 accent-brand"
                      />
                      <span className="min-w-0 truncate text-sm font-semibold">
                        {classroom.name}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
      </FormModal>

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={`Delete ${deleteTarget?.name ?? "user"}?`}
        description={
          <>
            This will permanently remove{" "}
            <strong>{deleteTarget?.name ?? "the selected user"}</strong>{t("andRevokeTheirSessionsThisAction")}</>
        }
        confirmLabel={t("deleteUser")}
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
            await refreshUsers();
            setNotice(t("userDeleted"));
            setDeleteTarget(null);
          } catch (e: any) {
            setError(e?.message ?? t("failedToDeleteUser"));
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}

/* ---------------- Plans ---------------- */
type PlanDetailData = {
  id: string;
  name: string;
  price: string;
  priceValue: number;
  students: number;
  teachers: number;
  admins: number;
  cycle: string;
  tax: number;
  discount: number;
  features: string;
  recommended: boolean;
  showDiscount: boolean;
  isPublic: boolean;
  schoolCount: number;
};

function PlanDetailModal({
  plan,
  onClose,
  onEdit,
  onDelete,
}: {
  plan: PlanDetailData | null;
  onClose: () => void;
  onEdit: (plan: PlanDetailData) => void;
  onDelete: (plan: PlanDetailData) => void;
}) {
  const t = useTranslations("dashboard.plans");
  if (!plan) return null;
  const features = plan.features
    .split(/\r?\n/)
    .map((feature: string) => feature.trim())
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-bold">{plan.name}</h3>
            <p className="mt-1 text-xs text-mute">
              {plan.price} {t("studentMonth")} ·{" "}
              {t("billingCycle", { count: Number(plan.cycle) || 0 })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn btn-o grid h-8 w-8 place-items-center p-0 text-sm"
            aria-label={t("close")}
          >
            ×
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          <Badge tone={plan.isPublic ? "brand" : "neutral"}>
            {plan.isPublic ? t("public") : t("custom")}
          </Badge>
          {plan.recommended ? (
            <Badge tone="brand">{t("recommended")}</Badge>
          ) : null}
          {plan.discount ? (
            <Badge tone="neutral">
              {t("discountBadge", { value: plan.discount })}
            </Badge>
          ) : null}
          {plan.tax ? (
            <Badge tone="neutral">{t("taxBadge", { value: plan.tax })}</Badge>
          ) : null}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { label: t("students"), value: plan.students, icon: "users" as const },
            { label: t("teachers"), value: plan.teachers, icon: "cap" as const },
            { label: t("admins"), value: plan.admins, icon: "shield" as const },
          ].map((limit) => (
            <div
              key={limit.label}
              className="rounded-xl bg-alt/60 px-2 py-2.5 text-center"
            >
              <Icon
                name={limit.icon}
                className="mx-auto h-3.5 w-3.5 text-mute"
              />
              <p className="mt-1 text-sm font-bold leading-none">
                {limit.value}
              </p>
              <p className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-mute">
                {limit.label}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-line pt-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-mute">
            {t("includedFeatures")}
          </p>
          {features.length === 0 ? (
            <p className="mt-2 text-xs text-mute">{t("noFeaturesListedYet")}</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {features.map((feature: string) => (
                <li
                  key={feature}
                  className="flex items-start gap-1.5 text-xs text-mute"
                >
                  <Icon
                    name="check"
                    className="mt-0.5 h-3 w-3 shrink-0 text-brand"
                  />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-3">
          <div>
            <p className="text-sm font-bold leading-none">
              {plan.schoolCount}
            </p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-mute">
              {t("schoolsSubscribedLabel", { count: plan.schoolCount })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(plan)}
              className="btn btn-o px-3.5 py-2 text-xs font-bold"
            >
              {t("edit")}
            </button>
            <button
              type="button"
              onClick={() => onDelete(plan)}
              className="btn btn-o px-3.5 py-2 text-xs font-bold text-red-500"
            >
              {t("deletePlan")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SysAdminPlansPage() {
  const t = useTranslations("dashboard.plans");
  const { accessToken: token } = useAuth();
  const [apiPlans, setApiPlans] = useState<any[] | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    pricePerStudent: "",
    maxStudents: "",
    maxTeachers: "",
    maxAdmins: "",
    cycle: "12",
    taxPercentage: "",
    discountPercentage: "",
    features: "",
    recommended: false,
    showDiscount: false,
    isPublic: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const { clearDraft: clearPlanDraft, draftSavedLabel: planDraftSavedLabel } = useFormDraft(
    showForm ? `draft:sys-plans:${editingId ?? 'new'}` : null,
    form,
    setForm,
  );

  const [detailTarget, setDetailTarget] = useState<
    (typeof plans)[number] | null
  >(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const emptyForm = {
    name: "",
    pricePerStudent: "",
    maxStudents: "",
    maxTeachers: "",
    maxAdmins: "",
    cycle: "12",
    taxPercentage: "",
    discountPercentage: "",
    features: "",
    recommended: false,
    showDiscount: false,
    isPublic: true,
  };

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setError(null);
    setNotice(null);
    setShowForm(true);
  }

  function openEdit(plan: (typeof plans)[number]) {
    setEditingId(plan.id);
    setForm({
      name: plan.name,
      pricePerStudent: String(plan.priceValue),
      maxStudents: String(plan.students),
      maxTeachers: String(plan.teachers),
      maxAdmins: String(plan.admins ?? 1),
      cycle: plan.cycle,
      taxPercentage: plan.tax ? String(plan.tax) : "",
      discountPercentage: plan.discount ? String(plan.discount) : "",
      features: plan.features ?? "",
      recommended: Boolean(plan.recommended),
      showDiscount: Boolean(plan.showDiscount),
      isPublic: Boolean(plan.isPublic ?? true),
    });
    setError(null);
    setNotice(null);
    setShowForm(true);
  }

  async function refreshPlans() {
    if (!token) return;
    const res: any = await plansApi.list(token);
    const items = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
    setApiPlans(items);
  }

  useEffect(() => {
    if (!token) return;
    refreshPlans().catch(() => setApiPlans(null));
  }, [token]);

  const plans = (apiPlans ?? []).map((p: any) => ({
    id: p.id,
    name: p.name,
    price: rupiah(p.pricePerStudent ?? 0),
    priceValue: Number(p.pricePerStudent ?? 0),
    students: p.maxStudents ?? 0,
    teachers: p.maxTeachers ?? 0,
    admins: p.maxAdmins ?? 1,
    cycle: p.cycle ?? "12",
    tax: p.taxPercentage ?? 0,
    discount: p.discountPercentage ?? 0,
    features: p.features ?? "",
    recommended: Boolean(p.recommended),
    showDiscount: Boolean(p.showDiscount),
    isPublic: Boolean(p.isPublic ?? true),
    schoolCount: Number(p.schoolCount ?? 0),
  }));

  const publicPlans = plans.filter((plan) => plan.isPublic);
  const subscribedSchools = plans.reduce(
    (sum, plan) => sum + plan.schoolCount,
    0,
  );

  return (
    <RoleDashboardPage
      role={SYSADMIN_ROLE}
      title={t("plansBilling")}
      subtitle={t("managePlatformSubscriptionPlansWithDynamic")}
      actions={
        <ActionButton
          icon="plus"
          onClick={() => (showForm ? setShowForm(false) : openCreate())}
        >
          {showForm ? t("close") : t("addPlan")}
        </ActionButton>
      }
    >
      {notice ? <p className="text-sm text-brand">{notice}</p> : null}
      <FormModal
        open={showForm}
        title={editingId ? t("editPlan") : t("addPlan")}
        description={
          editingId
            ? t("updateThisSubscriptionPlanAndIts")
            : t("createANewSubscriptionPlanWith")
        }
        onClose={() => setShowForm(false)}
        size="lg"
        submitLabel={editingId ? t("saveChanges") : t("createPlan")}
        submitting={submitting}
        draftSavedLabel={planDraftSavedLabel}
        onSubmit={async () => {
          if (!token) return;
          if (
            !form.name ||
            form.pricePerStudent === "" ||
            form.maxStudents === "" ||
            form.maxTeachers === "" || form.maxAdmins === ""
          ) {
            setError(t("allRequiredFieldsAreRequired"));
            return;
          }
          setSubmitting(true);
          setError(null);
          setNotice(null);
          const payload = {
            name: form.name,
            pricePerStudent: Number(form.pricePerStudent),
            maxStudents: Number(form.maxStudents),
            maxTeachers: Number(form.maxTeachers),
            maxAdmins: Number(form.maxAdmins),
            cycle: form.cycle || "12",
            taxPercentage: form.taxPercentage ? Number(form.taxPercentage) : 0,
            discountPercentage: form.discountPercentage ? Number(form.discountPercentage) : 0,
            features: form.features.trim() || null,
            recommended: form.recommended,
            showDiscount: form.showDiscount,
            isPublic: form.isPublic,
          };
          try {
            if (editingId) {
              await plansApi.update(token, editingId, payload);
            } else {
              await plansApi.create(token, payload);
            }
            await refreshPlans();
            clearPlanDraft();
            setForm(emptyForm);
            setEditingId(null);
            setShowForm(false);
            setNotice(editingId ? t("planUpdated") : t("planCreated"));
          } catch (e: any) {
            setError(e?.message ?? t("failedToSavePlan"));
          } finally {
            setSubmitting(false);
          }
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={t("planName")}
              value={form.name}
              onChange={(e: any) => setForm({ ...form, name: e.target.value })}
            />
            <FormField
              label={t("pricePerStudent")}
              value={form.pricePerStudent}
              onChange={(e: any) =>
                setForm({ ...form, pricePerStudent: e.target.value })
              }
            />
            <FormField
              label={t("maxStudents")}
              value={form.maxStudents}
              onChange={(e: any) =>
                setForm({ ...form, maxStudents: e.target.value })
              }
            />
            <FormField
              label={t("maxTeachers")}
              value={form.maxTeachers}
              onChange={(e: any) =>
                setForm({ ...form, maxTeachers: e.target.value })
              }
            />
            <FormField
              label={t("maxAdmins")}
              value={form.maxAdmins}
              onChange={(e: any) =>
                setForm({ ...form, maxAdmins: e.target.value })
              }
            />
            <FormField
              label={t("cycleMonths")}
              value={form.cycle}
              onChange={(e: any) => setForm({ ...form, cycle: e.target.value })}
            />
            <FormField
              label={t("tax")}
              value={form.taxPercentage}
              onChange={(e: any) => setForm({ ...form, taxPercentage: e.target.value })}
            />
            <FormField
              label={t("discount")}
              value={form.discountPercentage}
              onChange={(e: any) => setForm({ ...form, discountPercentage: e.target.value })}
            />
          </div>
          <div className="mt-4">
            <FormTextarea
              label={t("featuresOnePerLine")}
              hint={t("fillOneFeaturePerLine")}
              value={form.features}
              onChange={(e: any) => setForm({ ...form, features: e.target.value })}
              rows={7}
            />
          </div>
          <div className="mt-4 grid gap-2">
            <ToggleRow
              label={t("recommended")}
              description={t("showThisPlanWithABlack")}
              checked={form.recommended}
              onChange={(checked: boolean) =>
                setForm({ ...form, recommended: checked })
              }
            />
            <ToggleRow
              label={t("showDiscount")}
              description={t("showADiscountRibbonWithThe")}
              checked={form.showDiscount}
              onChange={(checked: boolean) =>
                setForm({ ...form, showDiscount: checked })
              }
            />
            <ToggleRow
              label={t("publicPlan")}
              description={t("showThisPlanOnTheHomepage")}
              checked={form.isPublic}
              onChange={(checked: boolean) =>
                setForm({ ...form, isPublic: checked })
              }
            />
          </div>
          {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
        </FormModal>

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("totalPlans"),
            value: String(plans.length),
            caption: t("configuredOnThePlatform"),
            icon: "shield",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("publicPlans"),
            value: String(publicPlans.length),
            caption: t("visibleOnThePricingPage"),
            icon: "file",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: t("subscribedSchools"),
            value: String(subscribedSchools),
            caption: t("acrossAllPlans"),
            icon: "school",
            tone: "brand",
          }}
        />
      </div>

      <section className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="f text-lg font-bold">{t("publicPlans")}</h2>
            <p className="mt-0.5 text-xs text-mute">{t("plansShownOnTheHomepageAnd")}</p>
          </div>
          <Badge tone="brand">
            {t("plansLive", { count: publicPlans.length })}
          </Badge>
        </div>
        {publicPlans.length === 0 ? (
          <div className="grid place-items-center rounded-2xl border border-dashed border-line bg-alt/30 px-6 py-12 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand/10 text-brand">
              <Icon name="shield" className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-bold">{t("noPublicPlansYet")}</p>
            <p className="mt-1 max-w-sm text-xs text-mute">{t("createAPlanToMakeIt")}</p>
            <ActionButton icon="plus" className="mt-4" onClick={openCreate}>{t("createPublicPlan")}</ActionButton>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {publicPlans.map((plan) => (
              <article
                key={plan.id}
                className="flex flex-col rounded-2xl border border-line bg-surface px-5 py-6 transition-shadow hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{plan.name}</p>
                    <p className="mt-2 flex flex-wrap items-baseline gap-x-1">
                      <span className="f text-xl font-extrabold leading-none">
                        {plan.price}
                      </span>
                      <span className="text-[11px] font-semibold text-mute">
                        {t("studentMonth")}
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] text-mute">
                      {t("billingCycle", { count: Number(plan.cycle) || 0 })}
                    </p>
                  </div>
                  {plan.recommended ? (
                    <Badge tone="brand">{t("recommended")}</Badge>
                  ) : null}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  {[
                    { label: t("students"), value: plan.students, icon: "users" as const },
                    { label: t("teachers"), value: plan.teachers, icon: "cap" as const },
                    { label: t("admins"), value: plan.admins, icon: "shield" as const },
                  ].map((limit) => (
                    <div
                      key={limit.label}
                      className="rounded-xl bg-alt/60 px-2 py-2 text-center"
                    >
                      <Icon
                        name={limit.icon}
                        className="mx-auto h-3.5 w-3.5 text-mute"
                      />
                      <p className="mt-1 text-sm font-bold leading-none">
                        {limit.value}
                      </p>
                      <p className="mt-1 truncate text-[9px] font-semibold uppercase tracking-wide text-mute">
                        {limit.label}
                      </p>
                    </div>
                  ))}
                </div>

                {plan.discount || plan.tax ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {plan.discount ? (
                      <Badge tone="neutral">
                        {t("discountBadge", { value: plan.discount })}
                      </Badge>
                    ) : null}
                    {plan.tax ? (
                      <Badge tone="neutral">
                        {t("taxBadge", { value: plan.tax })}
                      </Badge>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex-1" />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
                  <span className="text-[11px] font-semibold text-mute">
                    {t("schoolsSubscribedCount", { count: plan.schoolCount })}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDetailTarget(plan)}
                    className="btn btn-o inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold whitespace-nowrap"
                  >
                    {t("detail")}
                    <Icon name="arrow-right" className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <SectionCard
        title={t("planDistribution")}
        description={t("schoolsSubscribedToEachPlan")}
      >
        {plans.length === 0 || subscribedSchools === 0 ? (
          <EmptyHint>{t("noSchoolsSubscribedYet")}</EmptyHint>
        ) : (
          <BarChart
            bars={plans.map((plan) => ({
              label: plan.name,
              value: plan.schoolCount,
              display: String(plan.schoolCount),
            }))}
          />
        )}
      </SectionCard>

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={t("deletePlanTitle", { name: deleteTarget?.name ?? "" })}
        description={
          <>
            {t("deletePlanWarningPrefix")}{" "}
            <strong>{deleteTarget?.name ?? ""}</strong>{" "}
            {t("deletePlanWarningSuffix")}
          </>
        }
        confirmLabel={t("deletePlan")}
        loading={deleting}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!token || !deleteTarget) return;
          setDeleting(true);
          setError(null);
          setNotice(null);
          try {
            await plansApi.remove(token, deleteTarget.id);
            await refreshPlans();
            setNotice(t("planDeleted"));
            setDeleteTarget(null);
          } catch (e: any) {
            setError(e?.message ?? t("failedToDeletePlan"));
          } finally {
            setDeleting(false);
          }
        }}
      />

      <PlanDetailModal
        plan={detailTarget}
        onClose={() => setDetailTarget(null)}
        onEdit={(p) => {
          setDetailTarget(null);
          openEdit(p);
        }}
        onDelete={(p) => {
          setDetailTarget(null);
          setDeleteTarget({ id: p.id, name: p.name });
        }}
      />
    </RoleDashboardPage>
  );
}

/* ---------------- Revenue ---------------- */
export function SysAdminRevenuePage() {
  const t = useTranslations("dashboard.revenue");
  const { accessToken: token } = useAuth();
  const [apiInvoices, setApiInvoices] = useState<any[] | null>(null);
  const [apiSchools, setApiSchools] = useState<any[] | null>(null);
  const [bars, setBars] = useState<
    { label: string; value: number; display?: string }[]
  >([]);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      invoicesApi.list(token),
      schoolsApi.list(token, { limit: 100 }),
      analyticsApi.platform(token),
    ])
      .then(([invoicesRes, schoolsRes, analytics]: any[]) => {
        if (Array.isArray(invoicesRes?.items)) setApiInvoices(invoicesRes.items);
        if (Array.isArray(schoolsRes?.items)) setApiSchools(schoolsRes.items);
        setBars(
          (Array.isArray(analytics?.revenue?.bars)
            ? analytics.revenue.bars
            : []
          ).map((bar: any) => ({
            label: new Date(`${bar.month}-01T00:00:00Z`).toLocaleDateString(
              "en-US",
              { month: "short", timeZone: "UTC" },
            ),
            value: Number(bar.total ?? 0),
            display: rupiah(Number(bar.total ?? 0)),
          })),
        );
      })
      .catch(() => {
        setApiInvoices(null);
        setBars([]);
      });
  }, [token]);

  const schoolName = (schoolId: string) =>
    (apiSchools ?? []).find((s: any) => s.id === schoolId)?.name ?? t("schoolLabel");

  const invoices = (apiInvoices ?? []).map((inv: any) => ({
    id: inv.id.slice(0, 10).toUpperCase(),
    school: schoolName(inv.schoolId),
    amount: rupiah(inv.amount ?? 0),
    date: formatDate(inv.issuedAt),
    status:
      inv.status === "PAID"
        ? t("paid")
        : inv.status === "PENDING"
          ? t("pending")
          : inv.status === "OVERDUE"
            ? t("overdue")
            : t("cancelled"),
  }));
  const paidTotal = (apiInvoices ?? [])
    .filter((inv: any) => inv.status === "PAID")
    .reduce((sum: number, inv: any) => sum + Number(inv.amount ?? 0), 0);
  const payingSchools = new Set(
    (apiInvoices ?? [])
      .filter((inv: any) => inv.status === "PAID")
      .map((inv: any) => inv.schoolId),
  ).size;

  const [report, setReport] = useState<ReportData | null>(null);
  return (
    <RoleDashboardPage
      role={SYSADMIN_ROLE}
      title={t("revenue")}
      subtitle={t("subscriptionRevenueAndBillingHistory")}
      actions={
        <ActionButton
          variant="outline"
          icon="download"
          onClick={() =>
            setReport({
              title: t("revenueReport"),
              filename: "revenue-report",
              columns: [t("invoice"), t("schools"), t("amount"), t("date"), t("status")],
              rows: invoices.map((inv: any) => [inv.id, inv.school, inv.amount, inv.date, inv.status]),
              summaryLines: [
                ["MRR (paid)", rupiah(paidTotal)],
                [t("payingSchools"), String(payingSchools)],
                [t("invoices"), String(invoices.length)],
                ["Overdue", String(invoices.filter((i: any) => i.status === "Overdue").length)],
              ],
            })
          }
        >{t("downloadReport")}</ActionButton>
      }
    >
      <ReportDownloadModal open={!!report} onClose={() => setReport(null)} report={report} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard stat={{ label: t("mrr"), value: rupiah(paidTotal), caption: "total paid", icon: "chart", tone: "brand" }} />
        <StatCard stat={{ label: "Paying schools", value: String(payingSchools), caption: `of ${(apiSchools ?? []).length}`, icon: "school", tone: "violet" }} />
        <StatCard stat={{ label: "Invoices", value: String(invoices.length), caption: "issued", icon: "file", tone: "sun" }} />
        <StatCard stat={{ label: t("overdue"), value: String(invoices.filter((i) => i.status === "Overdue").length), caption: "invoices", icon: "ok", tone: "green" }} />
      </div>
      <SectionCard title={t("revenueTrends")} description={t("lastSixMonthsMillionRupiah")}>
        <BarChart bars={bars} />
      </SectionCard>
      <SectionCard title={t("invoiceHistory")} bodyClassName="p-0">
        <TableShell minWidth={620}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">{t("invoice")}</th>
              <th className="px-3 py-3 font-bold">{t("schools")}</th>
              <th className="px-3 py-3 font-bold">{t("amount")}</th>
              <th className="px-3 py-3 font-bold">{t("date")}</th>
              <th className="px-3 py-3 font-bold">{t("status")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {invoices.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-mute">{t("noInvoicesYet")}</td>
              </tr>
            ) : null}
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td className="px-5 py-3 font-semibold">{inv.id}</td>
                <td className="px-3 py-3 text-mute">{inv.school}</td>
                <td className="px-3 py-3 font-bold">{inv.amount}</td>
                <td className="px-3 py-3 text-mute">{inv.date}</td>
                <td className="px-3 py-3">
                  <Badge tone={inv.status === "Paid" ? "green" : inv.status === "Pending" ? "sun" : "red"}>
                    {inv.status}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </TableShell>
      </SectionCard>
    </RoleDashboardPage>
  );
}

/* ---------------- Activity ---------------- */
function auditScalar(value: unknown): value is string | number | boolean {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

function auditLabel(from: Record<string, unknown>, to: Record<string, unknown>): string {
  const keys = [
    "name",
    "title",
    "institution",
    "code",
    "email",
    "targetEmail",
    "planName",
    "className",
    "courseTitle",
  ];
  for (const key of keys) {
    for (const source of [to, from]) {
      const value = source[key];
      if (typeof value === "string" && value.trim()) return value;
    }
  }
  return "";
}

function auditDetail(from: Record<string, unknown>, to: Record<string, unknown>): string {
  const parts: string[] = [];
  const keys = new Set([...Object.keys(to), ...Object.keys(from)]);
  for (const key of keys) {
    if (key === "id" || key.endsWith("Id") || /url/i.test(key)) continue;
    const before = from[key] ?? null;
    const after = to[key] ?? null;
    if (!auditScalar(before) || !auditScalar(after)) continue;
    const fromText = before === null ? "—" : String(before);
    const toText = after === null ? "—" : String(after);
    if (fromText === toText) continue;
    const label = key
      .replace(/_/g, " ")
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/^./, (c) => c.toUpperCase());
    const changed = Object.keys(from).length > 0 && Object.keys(to).length > 0;
    parts.push(changed ? `${label}: ${fromText} → ${toText}` : `${label}: ${toText}`);
    if (parts.length >= 3) break;
  }
  return parts.join(" · ");
}

export function SysAdminActivityPage() {
  const t = useTranslations("dashboard.activity");
  const locale = useLocale();
  const { accessToken: token } = useAuth();
  const [report, setReport] = useState<ReportData | null>(null);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [logsTotal, setLogsTotal] = useState(0);
  const [schools, setSchools] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  const [schoolFilter, setSchoolFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    auditApi
      .list(token, { scope: "all", limit: AUDIT_PAGE_SIZE, offset: 0 })
      .then((result) => {
        if (!cancelled) {
          setLogs(Array.isArray(result.items) ? result.items : []);
          setLogsTotal(result.total ?? 0);
          setLoadError(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLogs([]);
          setLoadError(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    schoolsApi
      .list(token, { limit: 200 })
      .then((result) => {
        if (cancelled) return;
        setSchools(
          (result.items ?? [])
            .map((item: any) => ({ id: String(item.id), name: String(item.name) }))
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })),
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token]);

  const loadMore = () => {
    if (!token || loadingMore) return;
    setLoadingMore(true);
    auditApi
      .list(token, {
        scope: "all",
        limit: AUDIT_PAGE_SIZE,
        offset: logs.length,
      })
      .then((result) => {
        const next = Array.isArray(result.items) ? result.items : [];
        setLogs((current) => {
          const seen = new Set(current.map((item) => item.id));
          return [...current, ...next.filter((item) => !seen.has(item.id))];
        });
        setLogsTotal(result.total ?? 0);
      })
      .catch(() => undefined)
      .finally(() => setLoadingMore(false));
  };

  const actionLabel = (action: AuditLogItem["action"]) =>
    action === "CREATE"
      ? t("actionCreate")
      : action === "UPDATE"
        ? t("actionUpdate")
        : action === "DELETE"
          ? t("actionDelete")
          : t("actionRestore");

  const entityLabel = (entity: string) => {
    const known: Record<string, string> = {
      plan: t("entityPlan"),
      invoice: t("entityInvoice"),
      platform_setting: t("entityPlatformSetting"),
      custom_pricing: t("entityCustomPricing"),
      school: t("entitySchool"),
      user: t("entityUser"),
      subscription: t("entitySubscription"),
    };
    return (
      known[entity] ??
      entity
        .replace(/_/g, " ")
        .replace(/^./, (c) => c.toUpperCase())
    );
  };

  const entries = logs
    .filter((item) => {
      const after = (item.after ?? {}) as Record<string, unknown>;
      const before = (item.before ?? {}) as Record<string, unknown>;
      if (schoolFilter === "platform" && item.schoolId) return false;
      if (schoolFilter !== "all" && schoolFilter !== "platform" && item.schoolId !== schoolFilter) {
        return false;
      }
      const role = item.actor?.role ?? item.actorRole ?? "";
      if (roleFilter === "superadmin" && role !== "SUPERADMIN") return false;
      if (roleFilter === "admin" && role !== "ADMIN") return false;
      if (!search.trim()) return true;
      const haystack = [
        item.actor?.name,
        item.actor?.email,
        item.entity,
        item.schoolName,
        auditLabel(before, after),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(search.trim().toLowerCase());
    })
    .map((item) => {
      const after = (item.after ?? {}) as Record<string, unknown>;
      const before = (item.before ?? {}) as Record<string, unknown>;
      const target = auditLabel(before, after);
      const detail = auditDetail(before, after);
      return {
        id: item.id,
        action: item.action,
        actionText: actionLabel(item.action),
        entity: entityLabel(item.entity),
        target,
        detail,
        actorName: item.actor?.name ?? t("unknownActor"),
        actorRole: item.actor?.role ?? item.actorRole ?? "—",
        school: item.schoolName ?? t("platform"),
        time: new Date(item.createdAt).toLocaleString(
          locale === "en" ? "en-US" : "id-ID",
          {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          },
        ),
      };
    });

  return (
    <RoleDashboardPage
      role={SYSADMIN_ROLE}
      title={t("activity")}
      subtitle={t("platformActivityAcrossAllSchools")}
      actions={
        <ActionButton
          variant="outline"
          icon="download"
          onClick={() =>
            setReport({
              title: t("activityLog"),
              filename: "activity-log",
              columns: [
                t("time"),
                t("actor"),
                t("action"),
                t("target"),
                t("school"),
                t("detail"),
              ],
              rows: entries.map((entry) => [
                entry.time,
                `${entry.actorName} (${entry.actorRole})`,
                `${entry.actionText} ${entry.entity}`,
                entry.target || "—",
                entry.school,
                entry.detail || "—",
              ]),
              summaryLines: [[t("totalEntries"), String(entries.length)]],
            })
          }
        >{t("downloadLog")}</ActionButton>
      }
    >
      <ReportDownloadModal open={!!report} onClose={() => setReport(null)} report={report} />
      <SectionCard
        title={t("activityLog")}
        description={t("activityLogDesc")}
        bodyClassName="p-0"
      >
        <Toolbar
          placeholder={t("searchActivity")}
          value={search}
          onChange={(e: any) => setSearch(e.target.value)}
        >
          <select
            value={schoolFilter}
            onChange={(e: any) => setSchoolFilter(e.target.value)}
            className="h-9 rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:ring-2 focus:ring-brand/30"
          >
            <option value="all">{t("allSchools")}</option>
            <option value="platform">{t("platform")}</option>
            {schools.map((school) => (
              <option key={school.id} value={school.id}>{school.name}</option>
            ))}
          </select>
          <select
            value={roleFilter}
            onChange={(e: any) => setRoleFilter(e.target.value)}
            className="h-9 rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:ring-2 focus:ring-brand/30"
          >
            <option value="all">{t("allRoles")}</option>
            <option value="superadmin">{t("roleSuperadmin")}</option>
            <option value="admin">{t("roleAdmin")}</option>
          </select>
        </Toolbar>
        {loading ? (
          <div className="p-5"><PageLoadingSkeleton cards={1} /></div>
        ) : entries.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-mute">
            {loadError
              ? t("activityLoadFailed")
              : logs.length > 0
                ? t("noMatchingActivity")
                : t("noActivityRecordedYet")}
          </p>
        ) : (
          <TableShell minWidth={860}>
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                <th className="px-5 py-3 font-bold">{t("time")}</th>
                <th className="px-3 py-3 font-bold">{t("actor")}</th>
                <th className="px-3 py-3 font-bold">{t("action")}</th>
                <th className="px-3 py-3 font-bold">{t("target")}</th>
                <th className="px-5 py-3 font-bold">{t("detail")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="whitespace-nowrap px-5 py-3 text-xs text-mute">{entry.time}</td>
                  <td className="px-3 py-3">
                    <p className="text-sm font-semibold">{entry.actorName}</p>
                    <p className="text-[11px] uppercase tracking-wide text-mute">{entry.actorRole}</p>
                  </td>
                  <td className="px-3 py-3">
                    <Badge
                      tone={
                        entry.action === "CREATE"
                          ? "green"
                          : entry.action === "DELETE"
                            ? "red"
                            : entry.action === "RESTORE"
                              ? "violet"
                              : "sun"
                      }
                    >
                      {entry.actionText}
                    </Badge>
                    <p className="mt-1 text-[11px] text-mute">{entry.entity}</p>
                  </td>
                  <td className="px-3 py-3">
                    <p className="text-sm font-semibold">{entry.target || "—"}</p>
                    <p className="text-[11px] text-mute">{entry.school}</p>
                  </td>
                  <td className="max-w-[320px] px-5 py-3 text-xs text-mute">
                    <span className="line-clamp-2 break-words">{entry.detail || "—"}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableShell>
        )}
        {!loading && logs.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
            <p className="text-xs text-mute">
              {t("showingCount", { shown: entries.length, total: logsTotal })}
            </p>
            {logs.length < logsTotal ? (
              <ActionButton
                icon="download"
                variant="outline"
                onClick={loadMore}
                disabled={loadingMore}
              >
                {loadingMore ? t("loadingMore") : t("loadMore")}
              </ActionButton>
            ) : null}
          </div>
        ) : null}
      </SectionCard>
    </RoleDashboardPage>
  );
}

/* ---------------- Health ---------------- */
export function SysAdminHealthPage() {
  const t = useTranslations("dashboard.health");
  const { accessToken: token } = useAuth();
  const [report, setReport] = useState<ReportData | null>(null);
  const [health, setHealth] = useState<any | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [email, setEmail] = useState<any | null>(null);
  const [sys, setSys] = useState<SystemHealth | null>(null);
  const [sysError, setSysError] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<{ at: number; cpu: number; mem: number; rx: number; tx: number }>>([]);
  const [visitors, setVisitors] = useState<VisitorTrace[]>([]);
  const [visitorsTotal, setVisitorsTotal] = useState(0);
  const [visitorsHasMore, setVisitorsHasMore] = useState(false);
  const [visitorsShown, setVisitorsShown] = useState(50);
  const [portsShown, setPortsShown] = useState(50);
  const [accessTab, setAccessTab] = useState<"visitors" | "ports" | "logs">("visitors");
  const [logSources, setLogSources] = useState<ServerLogSource[]>([]);
  const [logSource, setLogSource] = useState("");
  const [logLevel, setLogLevel] = useState("all");
  const [logQuery, setLogQuery] = useState("");
  const [logEntries, setLogEntries] = useState<ServerLogEntry[]>([]);
  const [logTotal, setLogTotal] = useState(0);
  const [logLoading, setLogLoading] = useState(false);
  const [logError, setLogError] = useState(false);
  const [logRefreshKey, setLogRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    healthApi
      .check()
      .then((result) => { if (!cancelled) { setHealth(result); setHealthError(false); } })
      .catch(() => { if (!cancelled) { setHealth(null); setHealthError(true); } });
    if (token) {
      usersApi.emailStatus(token).then((result) => { if (!cancelled) setEmail(result); }).catch(() => { if (!cancelled) setEmail(null); });
    }
    return () => { cancelled = true; };
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const load = async () => {
      try {
        const offset = Math.max(0, visitorsShown - 50);
        const [snap, vis] = await Promise.all([
          analyticsApi.systemHealth(token),
          analyticsApi.visitors(token, { limit: visitorsShown, offset: offset }).catch(() => ({ items: [] as VisitorTrace[], total: 0, hasMore: false, limit: visitorsShown, offset: offset })),
        ]);
        if (cancelled) return;
        setSys(snap);
        setVisitors(vis.items ?? []);
        setVisitorsTotal((vis as any).total ?? (vis.items ?? []).length);
        setVisitorsHasMore(!!(vis as any).hasMore);
        setSysError(null);
        setHistory((prev) => {
          const next = [...prev, {
            at: Date.parse(snap.timestamp) || Date.now(),
            cpu: snap.cpu.usagePercent,
            mem: snap.memory.usedPercent,
            rx: snap.network.rxBytesPerSec,
            tx: snap.network.txBytesPerSec,
          }];
          return next.slice(-40);
        });
      } catch (e: any) {
        if (!cancelled) setSysError(e?.message ?? "Failed to load system health");
      } finally {
        if (!cancelled) timer = setTimeout(load, 5000);
      }
    };
    void load();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [token, visitorsShown]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    analyticsApi
      .serverLogSources(token)
      .then((list) => {
        if (cancelled) return;
        const items = Array.isArray(list) ? list : [];
        setLogSources(items);
        setLogSource((current) => current || items[0]?.id || "");
      })
      .catch(() => { if (!cancelled) setLogSources([]); });
    return () => { cancelled = true; };
  }, [token]);

  useEffect(() => {
    if (!token || accessTab !== "logs") return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLogLoading(true);
      analyticsApi
        .serverLogs(token, { source: logSource || undefined, level: logLevel, q: logQuery, limit: 50, offset: 0 })
        .then((page) => {
          if (cancelled) return;
          setLogEntries(page.items ?? []);
          setLogTotal(page.total ?? 0);
          setLogError(false);
        })
        .catch(() => {
          if (cancelled) return;
          setLogEntries([]);
          setLogTotal(0);
          setLogError(true);
        })
        .finally(() => { if (!cancelled) setLogLoading(false); });
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [token, accessTab, logSource, logLevel, logQuery, logRefreshKey]);

  const loadMoreLogs = () => {
    if (!token || logLoading) return;
    setLogLoading(true);
    analyticsApi
      .serverLogs(token, { source: logSource || undefined, level: logLevel, q: logQuery, limit: 50, offset: logEntries.length })
      .then((page) => {
        setLogEntries((current) => [...current, ...(page.items ?? [])]);
        setLogTotal(page.total ?? 0);
      })
      .catch(() => undefined)
      .finally(() => setLogLoading(false));
  };

  const services = [
    {
      name: t("apiGateway"),
      value: health ? `Operational · uptime ${Math.floor(Number(health.uptime ?? 0) / 60)}m` : healthError ? t("unreachable") : t("checking"),
      status: health ? t("normal") : healthError ? t("down") : t("checking"),
      ok: !!health,
      warn: false,
      detail: health ? `API ${String(health.status ?? "ok")}` : undefined,
    },
    {
      name: "PostgreSQL",
      value: sys?.database?.connected ? `${sys.database.version ?? "Connected"} · ${sys.database.name ?? ""}` : sys?.database ? t("unreachable") : t("checking"),
      status: sys?.database?.connected ? t("normal") : sys?.database ? t("down") : t("checking"),
      ok: !!sys?.database?.connected,
      warn: false,
      detail: sys?.database?.sizeBytes != null ? `${formatBytes(sys.database.sizeBytes)} · ${sys.database.connections?.total ?? 0} conn` : sys?.database?.error ?? undefined,
    },
    {
      name: t("emailDelivery"),
      value: email?.configured ? `Configured · ${email.provider ?? "Brevo"}` : email ? t("notConfigured") : t("checking"),
      status: email ? (email.configured ? t("normal") : t("down")) : t("checking"),
      ok: !!email?.configured,
      warn: !!email && !email.configured,
      detail: email?.sender ? `${email.sender}${email.senderName ? ` (${email.senderName})` : ""}` : undefined,
    },
    {
      name: "SSL",
      value: sys?.ssl?.primary?.active ? `${sys.ssl.primary.domain} · ${sys.ssl.primary.daysRemaining ?? "?"}d left` : sys ? (sys?.ssl?.primary?.error ?? "Unavailable") : t("checking"),
      status: sys?.ssl?.primary?.active ? (Number(sys.ssl.primary.daysRemaining ?? 99) < 14 ? t("down") : t("normal")) : sys ? t("down") : t("checking"),
      ok: !!sys?.ssl?.primary?.active && Number(sys?.ssl?.primary?.daysRemaining ?? 99) >= 14,
      warn: !!sys?.ssl?.primary?.active && Number(sys?.ssl?.primary?.daysRemaining ?? 99) < 14,
      detail: sys?.ssl?.primary?.issuer ? `Issuer: ${sys.ssl.primary.issuer}` : undefined,
    },
    {
      name: "Cloudflare",
      value: sys?.cloudflare?.connected ? `Connected · ${sys.cloudflare.trace?.colo ?? "edge"} (${sys.cloudflare.trace?.loc ?? "-"})` : sys ? t("unreachable") : t("checking"),
      status: sys?.cloudflare?.connected ? t("normal") : sys ? t("down") : t("checking"),
      ok: !!sys?.cloudflare?.connected,
      warn: false,
      detail: sys?.cloudflare?.trace?.ip ? `Edge sees IP ${sys.cloudflare.trace.ip}` : sys?.cloudflare?.error ?? undefined,
    },
  ];

  return (
    <RoleDashboardPage role={SYSADMIN_ROLE} title={t("platformHealth")} subtitle={t("serviceStatusAndIncidents")}>
      <SectionCard title={t("platformHealth")}
        description={t("serviceStatusAndIncidents")}
        action={<ActionButton icon="download" onClick={() => {
          const rows: Array<Array<string | number>> = [];
          const add = (section: string, field: string, value: string | number | null | undefined) => {
            rows.push([section, field, value == null || value === "" ? "-" : String(value)]);
          };
          services.forEach((sv) => {
            add("Service status", sv.name, sv.status);
            add("Service status", `${sv.name} - value`, sv.value);
            if (sv.detail) add("Service status", `${sv.name} - detail`, sv.detail);
          });
          add("Server", "Hostname", sys?.server.hostname);
          add("Server", "Platform", sys ? `${sys.server.platform} (${sys.server.arch})` : null);
          add("Server", "OS release", sys?.server.release);
          add("Server", "Node.js", sys?.server.nodeVersion);
          add("Server", "Process PID", sys?.server.pid);
          add("Server", "Server uptime", sys ? formatDuration(sys.server.uptimeSeconds) : null);
          add("Server", "Process uptime", sys ? formatDuration(sys.server.processUptimeSeconds) : null);
          add("Server", "Environment", sys?.env.nodeEnv);
          add("Server", "Port", sys?.env.port ?? "-");
          add("CPU", "Model", sys?.cpu.model);
          add("CPU", "Cores", sys?.cpu.cores);
          add("CPU", "Speed (MHz)", sys?.cpu.speedMHz ?? null);
          add("CPU", "Usage (%)", sys?.cpu.usagePercent);
          add("CPU", "Load avg (1m)", sys?.cpu.loadAvg?.[0]);
          add("CPU", "Load avg (5m)", sys?.cpu.loadAvg?.[1]);
          add("CPU", "Load avg (15m)", sys?.cpu.loadAvg?.[2]);
          add("Memory", "Total", sys ? formatBytes(sys.memory.totalBytes) : null);
          add("Memory", "Used", sys ? formatBytes(sys.memory.usedBytes) : null);
          add("Memory", "Free", sys ? formatBytes(sys.memory.freeBytes) : null);
          add("Memory", "Usage (%)", sys?.memory.usedPercent);
          add("Disk", "Path", sys?.disk?.path);
          add("Disk", "Total", sys?.disk ? formatBytes(sys.disk.totalBytes) : null);
          add("Disk", "Used", sys?.disk ? formatBytes(sys.disk.usedBytes) : null);
          add("Disk", "Free", sys?.disk ? formatBytes(sys.disk.freeBytes) : null);
          add("Disk", "Usage (%)", sys?.disk?.usedPercent);
          add("Network", "RX / sec", sys ? formatBytes(sys.network.rxBytesPerSec) + "/s" : null);
          add("Network", "TX / sec", sys ? formatBytes(sys.network.txBytesPerSec) + "/s" : null);
          add("Network", "Total RX", sys ? formatBytes(sys.network.totalRxBytes) : null);
          add("Network", "Total TX", sys ? formatBytes(sys.network.totalTxBytes) : null);
          (sys?.network.interfaces ?? []).forEach((n, i) => { add("Network interface", `#${i + 1} ${n.iface}`, `${n.address} (${n.family}, MAC ${n.mac})`); });
          add("Database", "Connected", sys ? (sys.database.connected ? "Yes" : "No") : null);
          add("Database", "Name", sys?.database.name);
          add("Database", "Version", sys?.database.version);
          add("Database", "Size", sys?.database.sizeBytes != null ? formatBytes(sys.database.sizeBytes) : null);
          add("Database", "Connections total", sys?.database.connections?.total);
          add("Database", "Connections active", sys?.database.connections?.active);
          add("Database", "Connections idle", sys?.database.connections?.idle);
          add("Database", "Error", sys?.database.error ?? "-");
          add("SSL/TLS", "Domain", sys?.ssl.primary.domain);
          add("SSL/TLS", "Active", sys ? (sys.ssl.primary.active ? "Yes" : "No") : null);
          add("SSL/TLS", "Issuer", sys?.ssl.primary.issuer);
          add("SSL/TLS", "Subject", sys?.ssl.primary.subject);
          add("SSL/TLS", "Valid from", sys?.ssl.primary.validFrom ? new Date(sys.ssl.primary.validFrom).toLocaleString() : null);
          add("SSL/TLS", "Valid to", sys?.ssl.primary.validTo ? new Date(sys.ssl.primary.validTo).toLocaleString() : null);
          add("SSL/TLS", "Days remaining", sys?.ssl.primary.daysRemaining);
          add("SSL/TLS", "Authorized", sys ? (sys.ssl.primary.authorized ? "Yes" : `No (${sys.ssl.primary.authorizationError ?? "unknown"})`) : null);
          add("Cloudflare", "Edge reachable", sys ? (sys.cloudflare.connected ? "Yes" : "No") : null);
          add("Cloudflare", "Edge IP", sys?.cloudflare.trace?.ip);
          add("Cloudflare", "Colo", sys?.cloudflare.trace?.colo);
          add("Cloudflare", "Location", sys?.cloudflare.trace?.loc);
          add("Cloudflare", "HTTP", sys?.cloudflare.trace?.http);
          add("Cloudflare", "TLS", sys?.cloudflare.trace?.tls);
          add("Cloudflare", "WARP", sys?.cloudflare.trace?.warp);
          add("Cloudflare", "Gateway", sys?.cloudflare.trace?.gateway);
          add("Server IP / Provider", "Public IP", sys?.ip?.ip);
          add("Server IP / Provider", "Hostname", sys?.ip?.hostname);
          add("Server IP / Provider", "Provider / Org", sys?.ip?.org);
          add("Server IP / Provider", "City", sys?.ip?.city);
          add("Server IP / Provider", "Region", sys?.ip?.region);
          add("Server IP / Provider", "Country", sys?.ip?.country);
          add("Server IP / Provider", "Location (lat,lon)", sys?.ip?.loc);
          add("Server IP / Provider", "Postal", sys?.ip?.postal);
          add("Server IP / Provider", "Timezone", sys?.ip?.timezone);
          (sys?.ports ?? []).forEach((port, i) => { add("Open port", `#${i + 1}`, `${port.proto.toUpperCase()} ${port.address}:${port.port}${port.process ? ` (${port.process})` : ""}`); });
          visitors.slice(0, 100).forEach((v, i) => { add("Recent visitor", `#${i + 1} ${new Date(v.at).toLocaleString()}`, `${v.method} ${v.path} -> ${v.statusCode} (${v.durationMs}ms)${v.ip ? ` IP:${v.ip}` : ""}${v.userName ? ` user:${v.userName}` : ""}${v.role ? ` role:${v.role}` : ""}`); });
          setReport({
            title: t("platformHealth"),
            filename: "platform-health-report",
            columns: ["Section", "Field", "Value"],
            rows,
            summaryLines: [
              ["Generated at", new Date().toLocaleString()],
              ["Server hostname", sys?.server.hostname ?? "-"],
              ["Server uptime", sys ? formatDuration(sys.server.uptimeSeconds) : "-"],
              ["CPU usage", sys ? `${sys.cpu.usagePercent}% (${sys.cpu.cores} cores)` : "-"],
              ["Memory usage", sys ? `${sys.memory.usedPercent}% (${formatBytes(sys.memory.usedBytes)} / ${formatBytes(sys.memory.totalBytes)})` : "-"],
              ["Disk usage", sys?.disk ? `${sys.disk.usedPercent}% (${formatBytes(sys.disk.usedBytes)} / ${formatBytes(sys.disk.totalBytes)})` : "-"],
              ["Database", sys?.database.connected ? `${sys.database.version ?? "Connected"} / ${formatBytes(sys.database.sizeBytes ?? 0)}` : (sys?.database?.error ?? "Unavailable")],
              ["SSL", sys?.ssl.primary.active ? `${sys.ssl.primary.domain} (${sys.ssl.primary.daysRemaining ?? "?"} days left)` : (sys?.ssl.primary.error ?? "Unavailable")],
              ["Cloudflare", sys?.cloudflare.connected ? `${sys.cloudflare.trace?.colo ?? "-"} (${sys.cloudflare.trace?.loc ?? "-"}) ${sys.cloudflare.trace?.ip ?? ""}` : "Unavailable"],
              ["Public IP / Provider", sys?.ip ? `${sys.ip.ip ?? "-"} / ${sys.ip.org ?? "-"}` : "-"],
              ["Open ports", String(sys?.ports?.length ?? 0)],
              ["Recent visitors (shown)", String(Math.min(visitors.length, 100))],
            ],
          });
        }}>{t("downloadReport")}</ActionButton>}
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {services.map((service) => (
            <div key={service.name} className="rounded-xl border border-line bg-alt/20 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={cx("h-2.5 w-2.5 shrink-0 rounded-full", service.ok ? "bg-emerald-500" : service.warn ? "bg-amber-500" : "bg-red-500")} />
                  <p className="text-sm font-bold truncate">{service.name}</p>
                </div>
                <Badge tone={service.ok ? "green" : service.warn ? "sun" : "red"}>{service.status}</Badge>
              </div>
              <p className="mt-2 pl-[18px] text-xs text-mute break-words">{service.value}</p>
              {service.detail ? <p className="mt-1 pl-[18px] text-[11px] text-mute/80 break-words">{service.detail}</p> : null}
            </div>
          ))}
        </div>
        {sysError ? <p className="mt-3 text-xs text-red-600">{sysError}</p> : null}
      </SectionCard>

      <div className="grid gap-4 xl:grid-cols-2">
        <RealtimeChart title={t("cpuUsage")} subtitle={t("realtime5s")} color="#3b82f6" unit="%" max={100} data={history.map((h) => h.cpu)} labels={history.map((h) => new Date(h.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }))} current={sys?.cpu.usagePercent ?? null} />
        <RealtimeChart title={t("memoryUsage")} subtitle={t("realtime5s")} color="#8b5cf6" unit="%" max={100} data={history.map((h) => h.mem)} labels={history.map((h) => new Date(h.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }))} current={sys?.memory.usedPercent ?? null} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <RealtimeChart title={t("networkRx")} subtitle={t("bytesPerSecRealtime")} color="#10b981" unit="/s" max={Math.max(1024, ...history.map((h) => h.rx))} data={history.map((h) => h.rx)} labels={history.map((h) => new Date(h.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }))} current={sys?.network.rxBytesPerSec ?? null} formatValue={formatBytes} />
        <RealtimeChart title={t("networkTx")} subtitle={t("bytesPerSecRealtime")} color="#f59e0b" unit="/s" max={Math.max(1024, ...history.map((h) => h.tx))} data={history.map((h) => h.tx)} labels={history.map((h) => new Date(h.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }))} current={sys?.network.txBytesPerSec ?? null} formatValue={formatBytes} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon="activity" label="CPU" value={sys ? `${sys.cpu.usagePercent}%` : "—"} caption={sys ? `${sys.cpu.cores} cores · load ${sys.cpu.loadAvg[0]?.toFixed(2) ?? "0"}` : t("checking")} tone={pctTone(sys?.cpu.usagePercent)} />
        <MetricCard icon="server" label="RAM" value={sys ? `${sys.memory.usedPercent}%` : "—"} caption={sys ? `${formatBytes(sys.memory.usedBytes)} / ${formatBytes(sys.memory.totalBytes)}` : t("checking")} tone={pctTone(sys?.memory.usedPercent)} />
        <MetricCard icon="file" label="Disk (/)" value={sys?.disk ? `${sys.disk.usedPercent}%` : "—"} caption={sys?.disk ? `${formatBytes(sys.disk.usedBytes)} / ${formatBytes(sys.disk.totalBytes)}` : t("checking")} tone={pctTone(sys?.disk?.usedPercent)} />
        <MetricCard icon="globe" label="Network" value={sys ? `↓ ${formatBytes(sys.network.rxBytesPerSec)}/s` : "—"} caption={sys ? `↑ ${formatBytes(sys.network.txBytesPerSec)}/s` : t("checking")} tone="brand" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard title={t("serverDetails")} description={t("serverDetailsDesc")}>
          <InfoGrid rows={[
            [t("hostname"), sys?.server.hostname],
            [t("platform"), sys ? `${sys.server.platform} (${sys.server.arch})` : null],
            [t("osRelease"), sys?.server.release],
            ["Node.js", sys?.server.nodeVersion],
            [t("processPid"), sys?.server.pid != null ? String(sys.server.pid) : null],
            [t("serverUptime"), sys ? formatDuration(sys.server.uptimeSeconds) : null],
            [t("processUptime"), sys ? formatDuration(sys.server.processUptimeSeconds) : null],
            [t("environment"), sys?.env.nodeEnv],
            [t("port"), sys?.env.port ?? "-"],
          ]} />
        </SectionCard>

        <SectionCard title={t("cpuDetails")} description={t("cpuDetailsDesc")}>
          <InfoGrid rows={[
            [t("model"), sys?.cpu.model],
            [t("cores"), sys?.cpu.cores != null ? String(sys.cpu.cores) : null],
            [t("speed"), sys?.cpu.speedMHz ? `${sys.cpu.speedMHz} MHz` : null],
            [t("loadAvg1m"), sys?.cpu.loadAvg?.[0]?.toFixed(2)],
            [t("loadAvg5m"), sys?.cpu.loadAvg?.[1]?.toFixed(2)],
            [t("loadAvg15m"), sys?.cpu.loadAvg?.[2]?.toFixed(2)],
            [t("usage"), sys ? `${sys.cpu.usagePercent}%` : null],
          ]} />
        </SectionCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard title={t("database")} description={t("databaseDesc")}>
          <InfoGrid rows={[
            [t("dbStatus"), sys ? (sys.database.connected ? t("connected") : t("unreachable")) : null],
            [t("dbName"), sys?.database.name],
            [t("version"), sys?.database.version],
            [t("size"), sys?.database.sizeBytes != null ? formatBytes(sys.database.sizeBytes) : null],
            [t("connectionsTotal"), sys?.database.connections?.total != null ? String(sys.database.connections.total) : null],
            [t("active"), sys?.database.connections?.active != null ? String(sys.database.connections.active) : null],
            [t("idle"), sys?.database.connections?.idle != null ? String(sys.database.connections.idle) : null],
            [t("error"), sys?.database.error ?? "-"],
          ]} />
        </SectionCard>

        <SectionCard title={t("sslTls")} description={t("sslTlsDesc")}>
          <InfoGrid rows={[
            ["Domain", sys?.ssl.primary.domain],
            [t("sslActive"), sys ? (sys.ssl.primary.active ? t("yes") : t("no")) : null],
            [t("issuer"), sys?.ssl.primary.issuer],
            [t("subject"), sys?.ssl.primary.subject],
            [t("validFrom"), sys?.ssl.primary.validFrom ? new Date(sys.ssl.primary.validFrom).toLocaleString() : null],
            [t("validTo"), sys?.ssl.primary.validTo ? new Date(sys.ssl.primary.validTo).toLocaleString() : null],
            [t("daysRemaining"), sys?.ssl.primary.daysRemaining != null ? String(sys.ssl.primary.daysRemaining) : null],
            [t("authorized"), sys ? (sys.ssl.primary.authorized ? t("yes") : `${t("no")} (${sys.ssl.primary.authorizationError ?? "unknown"})`) : null],
          ]} />
        </SectionCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <SectionCard title={t("cloudflare")} description={t("cloudflareDesc")}>
          <InfoGrid rows={[
            [t("edgeReachable"), sys ? (sys.cloudflare.connected ? t("yes") : t("no")) : null],
            [t("edgeIp"), sys?.cloudflare.trace?.ip],
            [t("colo"), sys?.cloudflare.trace?.colo],
            [t("location"), sys?.cloudflare.trace?.loc],
            ["HTTP", sys?.cloudflare.trace?.http],
            ["TLS", sys?.cloudflare.trace?.tls],
            ["WARP", sys?.cloudflare.trace?.warp],
            ["Gateway", sys?.cloudflare.trace?.gateway],
          ]} />
          <p className="mt-2 text-[11px] text-mute">{t("cloudflareNote")}</p>
        </SectionCard>

        <SectionCard title={t("serverIpProvider")} description={t("serverIpProviderDesc")}>
          <InfoGrid rows={[
            [t("publicIp"), sys?.ip?.ip],
            [t("hostname"), sys?.ip?.hostname],
            [t("providerOrg"), sys?.ip?.org],
            [t("city"), sys?.ip?.city],
            [t("region"), sys?.ip?.region],
            [t("country"), sys?.ip?.country],
            [t("latLon"), sys?.ip?.loc],
            [t("postal"), sys?.ip?.postal],
            [t("timezone"), sys?.ip?.timezone],
          ]} />
        </SectionCard>
      </div>

      <SectionCard title={t("networkInterfaces")} description={t("networkInterfacesDesc")}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-line text-left text-[10px] font-extrabold uppercase tracking-[0.14em] text-mute">
              <th className="px-3 py-2">{t("iface")}</th><th className="px-3 py-2">{t("address")}</th><th className="px-3 py-2">{t("family")}</th><th className="px-3 py-2">{t("mac")}</th>
            </tr></thead>
            <tbody>
              {(sys?.network.interfaces ?? []).map((n, i) => (
                <tr key={`${n.iface}-${n.address}-${i}`} className="border-b border-line/60 last:border-0">
                  <td className="px-3 py-2 font-medium">{n.iface}</td>
                  <td className="px-3 py-2 font-mono text-xs">{n.address}</td>
                  <td className="px-3 py-2 text-mute">{n.family}</td>
                  <td className="px-3 py-2 font-mono text-xs text-mute">{n.mac}</td>
                </tr>
              ))}
              {!sys?.network.interfaces?.length ? <tr><td className="px-3 py-3 text-mute" colSpan={4}>{sys ? t("noInterfaceData") : t("checking")}</td></tr> : null}
            </tbody>
          </table>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 text-xs text-mute">
          <div>{t("totalRx")}: <span className="font-semibold text-ink">{sys ? formatBytes(sys.network.totalRxBytes) : "—"}</span></div>
          <div>{t("totalTx")}: <span className="font-semibold text-ink">{sys ? formatBytes(sys.network.totalTxBytes) : "—"}</span></div>
        </div>
      </SectionCard>

      <SectionCard title={t("accessAndPorts")} description={t("accessAndPortsDesc")}>
        <div className="mb-4 flex flex-wrap gap-2">
          {([
            { key: "visitors" as const, label: t("visitorsTab"), count: visitorsTotal },
            { key: "ports" as const, label: t("portsTab"), count: sys?.ports?.length ?? 0 },
            { key: "logs" as const, label: t("logTab"), count: logTotal },
          ]).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setAccessTab(tab.key)}
              className={cx(
                "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
                accessTab === tab.key ? "bg-brand text-white" : "bg-alt text-mute hover:text-ink",
              )}
            >
              {tab.label}
              <span className={cx("rounded-full px-1.5 py-0.5 text-[10px]", accessTab === tab.key ? "bg-white/20 text-white" : "bg-surface text-mute")}>{tab.count}</span>
            </button>
          ))}
        </div>

        {accessTab === "visitors" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line text-left text-[10px] font-extrabold uppercase tracking-[0.14em] text-mute">
                <th className="px-3 py-2">{t("time")}</th>
                <th className="px-3 py-2">{t("method")}</th>
                <th className="px-3 py-2">{t("urlPath")}</th>
                <th className="px-3 py-2">{t("status")}</th>
                <th className="px-3 py-2">IP</th>
                <th className="px-3 py-2">{t("user")}</th>
                <th className="px-3 py-2">{t("duration")}</th>
              </tr></thead>
              <tbody>
                {visitors.map((v, i) => (
                  <tr key={`${v.at}-${i}`} className="border-b border-line/60 last:border-0">
                    <td className="px-3 py-2 whitespace-nowrap text-xs text-mute">{new Date(v.at).toLocaleTimeString()}</td>
                    <td className="px-3 py-2"><span className="rounded bg-alt px-1.5 py-0.5 font-mono text-[11px] font-semibold">{v.method}</span></td>
                    <td className="px-3 py-2 font-mono text-[11px] max-w-[420px] truncate" title={v.path}>{v.path}</td>
                    <td className="px-3 py-2">
                      <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-bold", v.statusCode >= 500 ? "bg-red-500/10 text-red-600" : v.statusCode >= 400 ? "bg-amber-500/10 text-amber-600" : "bg-emerald-500/10 text-emerald-600")}>
                        {v.statusCode}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-mute">{v.ip ?? "—"}</td>
                    <td className="px-3 py-2 text-xs text-mute max-w-[180px] truncate" title={v.userName ?? v.role ?? ""}>{v.userName ? `${v.userName}${v.role ? ` (${v.role})` : ""}` : (v.role ?? "—")}</td>
                    <td className="px-3 py-2 text-xs text-mute whitespace-nowrap">{v.durationMs} ms</td>
                  </tr>
                ))}
                {!visitors.length ? <tr><td className="px-3 py-3 text-mute" colSpan={7}>{sys ? t("noVisitorsData") : t("checking")}</td></tr> : null}
              </tbody>
            </table>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-xs text-mute">{t("showingCount", { shown: visitors.length, total: visitorsTotal })}</p>
              {visitorsHasMore ? (
                <button type="button" onClick={() => setVisitorsShown((n) => n + 50)} className="rounded-lg border border-line bg-alt/40 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-alt">
                  {t("loadMore")}
                </button>
              ) : null}
            </div>
          </div>
        ) : accessTab === "ports" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line text-left text-[10px] font-extrabold uppercase tracking-[0.14em] text-mute">
                <th className="px-3 py-2">{t("proto")}</th><th className="px-3 py-2">{t("address")}</th><th className="px-3 py-2">{t("port")}</th><th className="px-3 py-2">{t("process")}</th>
              </tr></thead>
              <tbody>
                {(sys?.ports ?? []).slice(0, portsShown).map((p, i) => (
                  <tr key={`${p.proto}-${p.address}-${p.port}-${i}`} className="border-b border-line/60 last:border-0">
                    <td className="px-3 py-2 uppercase text-mute">{p.proto}</td>
                    <td className="px-3 py-2 font-mono text-xs">{p.address}</td>
                    <td className="px-3 py-2 font-mono text-xs font-semibold">{p.port}</td>
                    <td className="px-3 py-2">{p.process ?? <span className="text-mute">—</span>}</td>
                  </tr>
                ))}
                {!sys?.ports?.length ? <tr><td className="px-3 py-3 text-mute" colSpan={4}>{sys ? t("noPortsData") : t("checking")}</td></tr> : null}
              </tbody>
            </table>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-xs text-mute">{t("showingCount", { shown: Math.min(portsShown, (sys?.ports ?? []).length), total: (sys?.ports ?? []).length })}</p>
              {(sys?.ports?.length ?? 0) > portsShown ? (
                <button type="button" onClick={() => setPortsShown((n) => n + 50)} className="rounded-lg border border-line bg-alt/40 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-alt">
                  {t("loadMore")}
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <select
                value={logSource}
                onChange={(e) => setLogSource(e.target.value)}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink"
              >
                {logSources.length ? null : <option value="">{t("logNoSource")}</option>}
                {logSources.map((source) => (
                  <option key={source.id} value={source.id}>{source.name}</option>
                ))}
              </select>
              <select
                value={logLevel}
                onChange={(e) => setLogLevel(e.target.value)}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink"
              >
                <option value="all">{t("logLevelAll")}</option>
                <option value="error">error</option>
                <option value="warn">warn</option>
                <option value="info">info</option>
                <option value="debug">debug</option>
              </select>
              <input
                value={logQuery}
                onChange={(e) => setLogQuery(e.target.value)}
                placeholder={t("logSearch")}
                className="min-w-[180px] flex-1 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink"
              />
              <ActionButton
                icon="refresh"
                variant="outline"
                disabled={logLoading}
                onClick={() => setLogRefreshKey((key) => key + 1)}
              >
                {logLoading ? t("loadingMore") : t("logRefresh")}
              </ActionButton>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line text-left text-[10px] font-extrabold uppercase tracking-[0.14em] text-mute">
                  <th className="px-3 py-2">{t("time")}</th>
                  <th className="px-3 py-2">{t("logLevel")}</th>
                  <th className="px-3 py-2">{t("logMessage")}</th>
                </tr></thead>
                <tbody>
                  {logEntries.map((entry, i) => (
                    <tr key={`${entry.at ?? ""}-${i}`} className="border-b border-line/60 last:border-0 align-top">
                      <td className="px-3 py-2 whitespace-nowrap text-xs text-mute">{entry.at ? new Date(entry.at).toLocaleString() : "—"}</td>
                      <td className="px-3 py-2">
                        <span className={cx(
                          "rounded-full px-2 py-0.5 text-[11px] font-bold",
                          entry.level === "error" ? "bg-red-500/10 text-red-600" : entry.level === "warn" ? "bg-amber-500/10 text-amber-600" : "bg-alt text-mute",
                        )}>
                          {entry.level}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] max-w-[720px] break-words" title={entry.raw}>{entry.message}</td>
                    </tr>
                  ))}
                  {!logEntries.length ? (
                    <tr><td className="px-3 py-3 text-mute" colSpan={3}>{logError ? t("logLoadError") : logLoading ? t("checking") : t("logEmpty")}</td></tr>
                  ) : null}
                </tbody>
              </table>
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-xs text-mute">{t("showingCount", { shown: logEntries.length, total: logTotal })}</p>
                {logEntries.length < logTotal ? (
                  <button type="button" onClick={loadMoreLogs} disabled={logLoading} className="rounded-lg border border-line bg-alt/40 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-alt disabled:opacity-60">
                    {logLoading ? t("loadingMore") : t("loadMore")}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </SectionCard>

      <ReportDownloadModal open={!!report} report={report} onClose={() => setReport(null)} />
    </RoleDashboardPage>
  );
}

function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const parts = [] as string[];
  if (d) parts.push(`${d}d`);
  if (h || d) parts.push(`${h}h`);
  parts.push(`${m}m`);
  return parts.join(" ");
}

function pctTone(v: number | undefined | null): Tone {
  if (v == null) return "brand";
  if (v >= 90) return "red";
  if (v >= 75) return "sun";
  return "green";
}

function InfoGrid({ rows }: { rows: Array<[string, string | null | undefined]> }) {
  return (
    <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-3 border-b border-line/50 py-1.5 last:border-0">
          <span className="text-xs text-mute">{label}</span>
          <span className="text-right text-xs font-semibold text-ink break-all">{value ?? "—"}</span>
        </div>
      ))}
    </div>
  );
}

function MetricCard({ icon, label, value, caption, tone }: { icon: any; label: string; value: string; caption: string; tone: Tone }) {
  const toneClass: Record<Tone, string> = {
    brand: "text-brand bg-brand/10",
    green: "text-emerald-600 bg-emerald-500/10",
    sun: "text-amber-600 bg-amber-500/10",
    red: "text-red-600 bg-red-500/10",
    violet: "text-violet-600 bg-violet-500/10",
  };
  return (
    <div className="rounded-xl border border-line bg-alt/20 p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-mute">{label}</p>
        <span className={cx("inline-flex h-8 w-8 items-center justify-center rounded-lg", toneClass[tone])}>
          <Icon name={icon} className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-2xl font-extrabold tracking-tight text-ink">{value}</p>
      <p className="mt-1 text-[11px] text-mute">{caption}</p>
    </div>
  );
}

function RealtimeChart({
  title, subtitle, color, data, labels, max, unit, current, formatValue,
}: {
  title: string; subtitle: string; color: string; data: number[]; labels: string[];
  max: number; unit: string; current: number | null; formatValue?: (n: number) => string;
}) {
  const w = 600;
  const h = 160;
  const pad = { l: 8, r: 8, t: 10, b: 20 };
  const iw = w - pad.l - pad.r;
  const ih = h - pad.t - pad.b;
  const safeMax = Math.max(1, max);
  const points = data.length > 0 ? data : [0];
  const coords = points.map((v, i) => {
    const x = pad.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
    const y = pad.t + ih - (Math.min(v, safeMax) / safeMax) * ih;
    return { x, y, v };
  });
  const first = coords[0]!;
  const last = coords[coords.length - 1]!;
  const line = coords.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const area = `${line} L ${last.x.toFixed(1)} ${(pad.t + ih).toFixed(1)} L ${first.x.toFixed(1)} ${(pad.t + ih).toFixed(1)} Z`;
  const fmt = (n: number) => (formatValue ? formatValue(n) : `${n.toFixed(1)}${unit}`);
  const gridLines = [0, 0.25, 0.5, 0.75, 1];

  return (
    <SectionCard title={title} description={subtitle}
      action={<span className="rounded-full bg-alt px-2.5 py-1 text-xs font-bold" style={{ color }}>{current != null ? fmt(current) : "—"}</span>}
    >
      <div className="relative">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height: 180 }}>
          <defs>
            <linearGradient id={`grad-${title.replace(/[^a-z]/gi,'')}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {gridLines.map((g) => {
            const y = pad.t + ih - g * ih;
            return (
              <g key={g}>
                <line x1={pad.l} y1={y} x2={w - pad.r} y2={y} stroke="currentColor" strokeOpacity="0.08" strokeDasharray="4 4" />
                <text x={w - pad.r} y={y - 2} textAnchor="end" fontSize="8" fill="currentColor" fillOpacity="0.45">{formatValue ? formatBytes(safeMax * g) : `${(safeMax * g).toFixed(0)}${unit}`}</text>
              </g>
            );
          })}
          <path d={area} fill={`url(#grad-${title.replace(/[^a-z]/gi,'')})`} />
          <path d={line} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          {last ? (
            <g>
              <circle cx={last.x} cy={last.y} r="3.5" fill={color} />
              <circle cx={last.x} cy={last.y} r="7" fill={color} fillOpacity="0.15">
                <animate attributeName="r" values="5;9;5" dur="2s" repeatCount="indefinite" />
                <animate attributeName="fill-opacity" values="0.2;0.05;0.2" dur="2s" repeatCount="indefinite" />
              </circle>
            </g>
          ) : null}
        </svg>
        <div className="mt-1 flex justify-between text-[10px] text-mute">
          <span>{labels[0] ?? ""}</span>
          <span>{labels[labels.length - 1] ?? ""}</span>
        </div>
      </div>
    </SectionCard>
  );
}

/* ---------------- Settings ---------------- */
const SETTING_DEFAULTS: Record<string, string> = {
  // General
  platformName: "LerniaLMS",
  webUrl: "https://lernialms.com",
  supportEmail: "hello@lernialms.com",
  supportPhone: "",
  timezone: "Asia/Makassar",
  defaultLanguage: "id",
  // Maintenance
  maintenanceMode: "false",
  maintenanceMessage: "",
  maintenanceEta: "",
  // Notice bar
  noticeBannerEnabled: "true",
  noticeBannerTextId:
    "LerniaLMS masih dalam pengembangan dan belum menerima pengguna nyata. Ada pertanyaan?",
  noticeBannerTextEn:
    "LerniaLMS is still in development and not yet accepting real users. Have questions?",
  // Security
  enforceStrongPassword: "false",
  sessionTimeoutMinutes: "30",
  maxLoginAttempts: "5",
  apiRateLimit: "true",
  auditLog: "true",
  allowSelfRegistration: "true",
  // Email & notifications
  adminAlertEmail: "",
  emailSenderName: "LerniaLMS",
};

export function SysAdminSettingsPage() {
  const t = useTranslations("dashboard.settings");
  const router = useRouter();
  const { accessToken: token } = useAuth();
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    settingsApi
      .listPlatform(token)
      .then((res: any) => {
        const items = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
        const map: Record<string, string> = {};
        items.forEach((item: any) => {
          map[item.key] = item.value;
        });
        setValues(map);
      })
      .catch(() => setValues({}));
  }, [token]);

  const valueOf = (key: string) => values[key] ?? SETTING_DEFAULTS[key] ?? "";
  const setValue = (key: string, value: string) =>
    setValues((current) => ({ ...current, [key]: value }));
  const toggleWith = (key: string) => (checked: boolean) =>
    setValue(key, String(checked));

  async function save() {
    if (!token) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await Promise.all(
        Object.keys(SETTING_DEFAULTS)
          // Never overwrite a stored value with an empty optional field.
          .filter((key) => valueOf(key) !== "")
          .map((key) =>
            settingsApi.upsertPlatform(token, { key, value: valueOf(key) }),
          ),
      );
      // Apply the new branding/notice right away everywhere (this page's
      // notice bar included) and re-render the server output behind it.
      await refreshPlatformSettings();
      router.refresh();
      setNotice(t("settingsSaved"));
    } catch (e: any) {
      setError(e?.message ?? t("failedToSaveSettings"));
    } finally {
      setSaving(false);
    }
  }

  const maintenanceOn = valueOf("maintenanceMode") === "true";

  return (
    <RoleDashboardPage
      role={SYSADMIN_ROLE}
      title={t("platformSettings")}
      subtitle={t("lernialmsPlatformConfiguration")}
      actions={
        <ActionButton icon="check" disabled={saving} onClick={save}>
          {saving ? t("saving") : t("save")}
        </ActionButton>
      }
    >
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}

      <SectionCard title={t("general")} description={t("generalDescription")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label={t("platformName")}
            value={valueOf("platformName")}
            onChange={(e: any) => setValue("platformName", e.target.value)}
          />
          <FormField
            label={t("webUrl")}
            value={valueOf("webUrl")}
            onChange={(e: any) => setValue("webUrl", e.target.value)}
          />
          <FormField
            label={t("supportEmail")}
            type="email"
            value={valueOf("supportEmail")}
            onChange={(e: any) => setValue("supportEmail", e.target.value)}
          />
          <FormField
            label={t("supportPhone")}
            type="tel"
            placeholder="+62 8xx xxxx xxxx"
            value={valueOf("supportPhone")}
            onChange={(e: any) => setValue("supportPhone", e.target.value)}
          />
          <FormSelect
            label={t("timeZone")}
            options={[
              { value: "Asia/Makassar", label: "Asia/Makassar (WITA)" },
              { value: "Asia/Jakarta", label: "Asia/Jakarta (WIB)" },
              { value: "Asia/Jayapura", label: "Asia/Jayapura (WIT)" },
              { value: "UTC", label: "UTC" },
            ]}
            value={valueOf("timezone")}
            onChange={(e: any) => setValue("timezone", e.target.value)}
          />
          <FormSelect
            label={t("defaultLanguage")}
            options={[
              { value: "id", label: t("languageIndonesian") },
              { value: "en", label: t("languageEnglish") },
            ]}
            value={valueOf("defaultLanguage")}
            onChange={(e: any) => setValue("defaultLanguage", e.target.value)}
          />
        </div>
        <div className="mt-4">
          <ToggleRow
            label={t("allowSelfRegistration")}
            description={t("allowSelfRegistrationHint")}
            checked={valueOf("allowSelfRegistration") === "true"}
            onChange={toggleWith("allowSelfRegistration")}
          />
        </div>
      </SectionCard>

      <SectionCard
        title={t("maintenanceMode")}
        description={t("maintenanceModeDescription")}
        action={
          <span
            className={
              maintenanceOn
                ? "rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700"
                : "rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700"
            }
          >
            {maintenanceOn ? t("maintenanceEnabled") : t("maintenanceDisabled")}
          </span>
        }
      >
        <div className="grid gap-4">
          <ToggleRow
            label={t("maintenanceMode")}
            description={t("maintenanceModeHint")}
            checked={maintenanceOn}
            onChange={toggleWith("maintenanceMode")}
          />
          <FormTextarea
            label={t("maintenanceMessage")}
            hint={t("maintenanceMessageHint")}
            rows={3}
            value={valueOf("maintenanceMessage")}
            onChange={(e: any) => setValue("maintenanceMessage", e.target.value)}
          />
          <FormField
            label={t("maintenanceEta")}
            hint={t("maintenanceEtaHint")}
            placeholder="11 Dec 2026, 22:00 WITA"
            value={valueOf("maintenanceEta")}
            onChange={(e: any) => setValue("maintenanceEta", e.target.value)}
          />
        </div>
      </SectionCard>

      <SectionCard
        title={t("noticeBanner")}
        description={t("noticeBannerDescription")}
      >
        <div className="grid gap-4">
          <ToggleRow
            label={t("enableNoticeBanner")}
            description={t("enableNoticeBannerHint")}
            checked={valueOf("noticeBannerEnabled") === "true"}
            onChange={toggleWith("noticeBannerEnabled")}
          />
          <FormTextarea
            label={t("noticeBannerTextId")}
            hint={t("noticeBannerTextHint")}
            rows={2}
            value={valueOf("noticeBannerTextId")}
            onChange={(e: any) => setValue("noticeBannerTextId", e.target.value)}
          />
          <FormTextarea
            label={t("noticeBannerTextEn")}
            hint={t("noticeBannerTextHint")}
            rows={2}
            value={valueOf("noticeBannerTextEn")}
            onChange={(e: any) => setValue("noticeBannerTextEn", e.target.value)}
          />
          <p className="text-xs text-mute">{t("noticeBannerMaintenanceNote")}</p>
        </div>
      </SectionCard>

      <SectionCard title={t("security")} description={t("securityDescription")}>
        <div className="grid gap-4">
          <ToggleRow
            label={t("enforceStrongPassword")}
            description={t("enforceStrongPasswordHint")}
            checked={valueOf("enforceStrongPassword") === "true"}
            onChange={toggleWith("enforceStrongPassword")}
          />
          <ToggleRow
            label={t("apiRateLimit")}
            description={t("limitRequestsPerIp")}
            checked={valueOf("apiRateLimit") === "true"}
            onChange={toggleWith("apiRateLimit")}
          />
          <ToggleRow
            label={t("auditLog")}
            description={t("logAllAdminActions")}
            checked={valueOf("auditLog") === "true"}
            onChange={toggleWith("auditLog")}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={t("sessionTimeoutMinutes")}
              hint={t("sessionTimeoutMinutesHint")}
              type="number"
              min={5}
              max={480}
              value={valueOf("sessionTimeoutMinutes")}
              onChange={(e: any) => setValue("sessionTimeoutMinutes", e.target.value)}
            />
            <FormField
              label={t("maxLoginAttempts")}
              hint={t("maxLoginAttemptsHint")}
              type="number"
              min={3}
              max={20}
              value={valueOf("maxLoginAttempts")}
              onChange={(e: any) => setValue("maxLoginAttempts", e.target.value)}
            />
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title={t("emailNotifications")}
        description={t("emailNotificationsDescription")}
      >
        <div className="grid gap-4">
          <EmailDeliveryBanner />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={t("adminAlertEmail")}
              hint={t("adminAlertEmailHint")}
              type="email"
              value={valueOf("adminAlertEmail")}
              onChange={(e: any) => setValue("adminAlertEmail", e.target.value)}
            />
            <FormField
              label={t("emailSenderName")}
              hint={t("emailSenderNameHint")}
              value={valueOf("emailSenderName")}
              onChange={(e: any) => setValue("emailSenderName", e.target.value)}
            />
          </div>
        </div>
      </SectionCard>

    </RoleDashboardPage>
  );
}
