"use client";

import { EmailDeliveryBanner } from "./EmailDeliveryBanner";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { useAuth } from "@/lib/auth";
import {
  analyticsApi,
  healthApi,
  invoicesApi,
  plansApi,
  schoolsApi,
  settingsApi,
  usersApi,
  type SchoolDetail,
} from "@/lib/api";
import { useEffect, useState } from "react";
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
import { ReportDownloadModal } from "./ReportDownloadModal";
import type { ReportData } from "@/lib/reportExport";
import { useFormDraft } from "@/hooks/useFormDraft";
import type { Tone } from "@/data/dashboard";

const SYSADMIN_ROLE = "SUPERADMIN" as const;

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
      setError("Failed to load schools. Please refresh the page.");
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
      setDetailError("Your session is not available. Please sign in again.");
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
      title="Schools"
      subtitle="Manage schools registered on the platform."
      actions={
        <div className="rounded-xl border border-line bg-alt/60 px-4 py-2 text-xs text-mute">
          Schools sign up via the public registration page. Only edit or delete below.
        </div>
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
        title="School list"
        description={`${filtered.length} of ${schools.length} school${schools.length === 1 ? "" : "s"}`}
        bodyClassName="p-0"
      >
        <Toolbar
          placeholder="Search school, slug, or plan…"
          value={search}
          onChange={(e: any) => setSearch(e.target.value)}
        />

        {apiSchools === null ? (
          <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-48 animate-pulse rounded-2xl border border-line bg-alt/50"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="grid place-items-center px-5 py-14 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-alt text-mute">
              <Icon name="school" className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-semibold">No schools found</p>
            <p className="mt-1 text-xs text-mute">
              {search.trim()
                ? "Try a different school name, slug, or plan."
                : "Schools that register will appear here."}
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
                  type="button"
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
                        <Icon name="school" className="h-5 w-5" />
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
                      {s.planName ?? "No plan"}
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
                      <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-mute">
                        Users
                      </p>
                    </div>
                    <div className="rounded-xl bg-alt/60 px-3 py-2.5">
                      <p className="text-xs font-bold leading-none">
                        {formatDate(s.joinedAt)}
                      </p>
                      <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wide text-mute">
                        Joined
                      </p>
                    </div>
                  </div>
                </button>

                <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-mute">
                    <Icon name="eye" className="h-3.5 w-3.5" />
                    View details
                  </span>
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
        title={detail?.name ?? "School details"}
        description={
          detail
            ? `${detail.slug} · joined ${formatDate(detail.createdAt)}`
            : "Institution profile, active plan, and admin contacts."
        }
        onClose={() => {
          setDetailOpen(false);
          setDetail(null);
          setDetailError(null);
        }}
        size="xl"
        cancelLabel="Close"
      >
        {detailLoading ? (
          <p className="text-sm text-mute">Loading school details…</p>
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
                  <Icon name="school" className="h-7 w-7" />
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
                  {detail.profile.bio || "No institution description yet."}
                </p>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <SectionCard
                title="Institution profile"
                description="Profile information filled in by the school admin."
              >
                <dl className="grid gap-3 text-sm">
                  {[
                    ["Email", detail.profile.email],
                    ["Phone", detail.profile.phone],
                    ["Address", detail.profile.address],
                    ["City", detail.profile.city],
                    [
                      "Academic period",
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
                      </dd>
                    </div>
                  ))}
                </dl>
                {detail.profile.logoUrl ? (
                  <p className="mt-4 rounded-lg bg-alt px-3 py-2 text-[11px] text-mute">
                    School logo has been uploaded.
                  </p>
                ) : null}
              </SectionCard>

              <SectionCard
                title="Active plan"
                description={
                  detail.subscription
                    ? "Current subscription and plan limits."
                    : "This school has not subscribed to a plan."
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
                          "Monthly value",
                          rupiah(
                            detail.subscription.plan.pricePerStudent *
                              detail.subscription.plan.maxStudents,
                          ),
                        ],
                        [
                          "Cycle",
                          `${detail.subscription.plan.cycle} month${Number(detail.subscription.plan.cycle) === 1 ? "" : "s"}`,
                        ],
                        [
                          "Student limit",
                          String(detail.subscription.plan.maxStudents),
                        ],
                        [
                          "Teacher limit",
                          String(detail.subscription.plan.maxTeachers),
                        ],
                        [
                          "Admin limit",
                          String(detail.subscription.plan.maxAdmins),
                        ],
                        [
                          "Started",
                          detail.subscription.startedAt
                            ? formatDate(detail.subscription.startedAt)
                            : "—",
                        ],
                        [
                          "Renews",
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
                    No active plan. The school can subscribe from Plans &amp;
                    billing.
                  </p>
                )}
              </SectionCard>
            </div>

            <SectionCard
              title="School usage"
              description="Current records linked to this school."
              bodyClassName="p-5"
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "Students", value: detail.counts.students },
                  { label: "Teachers", value: detail.counts.teachers },
                  { label: "Classes", value: detail.counts.classes },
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
              title="School admins"
              description={`${detail.admins.length} admin account${detail.admins.length === 1 ? "" : "s"} linked to this school.`}
              bodyClassName="p-5"
            >
              {detail.admins.length === 0 ? (
                <p className="text-sm text-mute">
                  No admin account is linked to this school yet.
                </p>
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
                        <p className="text-xs text-mute">{admin.email}</p>
                        <p className="mt-0.5 text-[11px] text-mute">
                          {admin.phone || "No phone number"} · Last login:{" "}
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
        title="Rename school"
        description="Update the school's display name."
        onClose={() => setEditing(null)}
 size="lg"
        submitLabel="Save changes"
        submitting={saving}
        onSubmit={async () => {
          if (!token || !editing) return;
          setSaving(true);
          setError(null);
          try {
            await schoolsApi.update(token, editing.id, { name: editName.trim() });
            await refreshSchools();
            setEditing(null);
            setNotice("School updated.");
          } catch (e: any) {
            setError(e?.message ?? "Failed to update school");
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="grid gap-4">
          <FormField
            label="School name"
            value={editName}
            onChange={(e: any) => setEditName(e.target.value)}
          />
        </div>
        {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
        </FormModal>

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={`Delete ${deleteTarget?.name ?? "school"}?`}
        description={
          <>
            This will permanently remove{" "}
            <strong>{deleteTarget?.name ?? "the selected school"}</strong> and
            all of its data. This action cannot be undone.
          </>
        }
        confirmLabel="Delete school"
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
            setNotice("School deleted.");
            setDeleteTarget(null);
          } catch (e: any) {
            setError(e?.message ?? "Failed to delete school");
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
  const { accessToken: token } = useAuth();
  const [apiUsers, setApiUsers] = useState<any[] | null>(null);
  const [search, setSearch] = useState("");
  const [roleTab, setRoleTab] = useState<"ADMIN" | "TEACHER" | "STUDENT">(
    "ADMIN",
  );
  const [statusFilter, setStatusFilter] = useState("");
  const [editing, setEditing] = useState<any | null>(null);
  const [editName, setEditName] = useState("");
  const [editStatus, setEditStatus] = useState("ACTIVE");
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
            ? "Active"
            : u.status === "INVITED"
              ? "Invited"
              : "Suspended",
        statusKey: u.status,
      }))
    : [];

  const tabs = [
    { key: "ADMIN" as const, label: "Admin", icon: "school" as const },
    { key: "TEACHER" as const, label: "Teacher", icon: "cap" as const },
    { key: "STUDENT" as const, label: "Student", icon: "users" as const },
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

  function openEdit(u: (typeof users)[number]) {
    setEditing(u);
    setEditName(u.name);
    // Invited accounts become active on first sign-in, so only the two states
    // the API accepts are offered here.
    setEditStatus(u.statusKey === "SUSPENDED" ? "SUSPENDED" : "ACTIVE");
    setError(null);
    setNotice(null);
  }

  async function openUserDetail(u: (typeof users)[number]) {
    setUserDetailOpen(true);
    setUserDetail(null);
    setUserDetailError(null);
    setUserDetailLoading(true);
    if (!token) {
      setUserDetailError("Your session is not available. Please sign in again.");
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
      title="Platform users"
      subtitle="Manage all users across schools. School accounts are created by school admins; here you can edit or suspend them."
    >
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard stat={{ label: "Total users", value: String(users.length), caption: "all roles", icon: "users", tone: "brand" }} />
        <StatCard stat={{ label: "Superadmin", value: String(users.filter((u) => u.roleKey === "SUPERADMIN").length), caption: "platform", icon: "shield", tone: "green" }} />
        <StatCard stat={{ label: "School admin", value: String(users.filter((u) => u.roleKey === "ADMIN").length), caption: "active", icon: "school", tone: "violet" }} />
        <StatCard stat={{ label: "Teachers & students", value: String(users.filter((u) => u.roleKey === "TEACHER" || u.roleKey === "STUDENT").length), caption: "active", icon: "cap", tone: "sun" }} />
      </div>
      <SectionCard
        title="Platform user list"
        description="Browse platform accounts by role."
        bodyClassName="p-0"
      >
        <div className="flex flex-wrap items-center gap-1 border-b border-line px-4 pt-3 sm:px-5">
          {tabs.map((tab) => {
            const active = roleTab === tab.key;
            const count = users.filter((u) => u.roleKey === tab.key).length;
            return (
              <button type="button"
                key={tab.key}
                type="button"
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
            aria-label="Filter by status"
          >
            <option value="">All status</option>
            <option value="ACTIVE">Active</option>
            <option value="INVITED">Invited</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </Toolbar>

        <TableShell minWidth={680}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">Users</th>
              <th className="px-3 py-3 font-bold">School</th>
              <th className="px-3 py-3 font-bold">Status</th>
              <th className="px-5 py-3 text-right font-bold">Actions</th>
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
                        type="button"
                        onClick={() => void openUserDetail(u)}
                        className="block max-w-full truncate text-left font-semibold hover:text-brand hover:underline"
                        title={`View ${u.name} details`}
                      >
                        {u.name}
                      </button>
                      <p className="truncate text-[11px] text-mute">{u.email}</p>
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
        title={userDetail?.name ?? "User details"}
        description={
          userDetail
            ? `${ROLE_LABEL[userDetail.role] ?? userDetail.role} · ${userDetail.schoolName ?? "Platform"}`
            : "Account profile and contact details."
        }
        onClose={() => {
          setUserDetailOpen(false);
          setUserDetail(null);
          setUserDetailError(null);
        }}
        size="lg"
        cancelLabel="Close"
      >
        {userDetailLoading ? (
          <p className="text-sm text-mute">Loading user details…</p>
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
                <p className="mt-0.5 text-sm text-mute">{userDetail.email}</p>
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
              <SectionCard title="Account" description="Role and school information.">
                <dl className="grid gap-3 text-sm">
                  {[
                    ["Role", ROLE_LABEL[userDetail.role] ?? userDetail.role],
                    ["Status", userDetail.status],
                    ["School", userDetail.schoolName || "Platform"],
                    ["Class", userDetail.className],
                    ["Student code", userDetail.studentCode],
                    [
                      "Email verified",
                      userDetail.emailVerifiedAt
                        ? formatDate(userDetail.emailVerifiedAt)
                        : "Not verified",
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

              <SectionCard title="Contact & profile" description="Personal details on file.">
                <dl className="grid gap-3 text-sm">
                  {[
                    ["Phone", userDetail.phone],
                    ["Parent name", userDetail.parentName],
                    ["Previous school", userDetail.previousSchool],
                    ["Entry year", userDetail.entryYear],
                    ["Address", userDetail.address],
                    ["Bio", userDetail.bio],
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
        title="Edit user"
        description="Update the user's name or suspend/activate the account."
        onClose={() => setEditing(null)}
        size="lg"
        submitLabel="Save changes"
        submitting={saving}
        onSubmit={async () => {
          if (!token || !editing) return;
          setSaving(true);
          setError(null);
          try {
            await usersApi.update(token, editing.id, {
              name: editName.trim() || undefined,
              status: editStatus,
            });
            await refreshUsers();
            setEditing(null);
            setNotice("User updated.");
          } catch (e: any) {
            setError(e?.message ?? "Failed to update user");
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="grid gap-4">
          <FormField
            label="Full name"
            value={editName}
            onChange={(e: any) => setEditName(e.target.value)}
          />
          <FormSelect
            label="Status"
            options={[
              { label: "Active", value: "ACTIVE" },
              { label: "Suspended", value: "SUSPENDED" },
            ]}
            value={editStatus}
            onChange={(e: any) => setEditStatus(e.target.value)}
          />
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
            <strong>{deleteTarget?.name ?? "the selected user"}</strong> and revoke
            their sessions. This action cannot be undone.
          </>
        }
        confirmLabel="Delete user"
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
            setNotice("User deleted.");
            setDeleteTarget(null);
          } catch (e: any) {
            setError(e?.message ?? "Failed to delete user");
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}

/* ---------------- Plans ---------------- */
export function SysAdminPlansPage() {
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
  const customPlans = plans.filter((plan) => !plan.isPublic);
  const subscribedSchools = plans.reduce(
    (sum, plan) => sum + plan.schoolCount,
    0,
  );

  function renderPlanCard(plan: (typeof plans)[number]) {
    const features = plan.features
      .split(/\r?\n/)
      .map((feature: string) => feature.trim())
      .filter(Boolean);

    return (
      <article
        key={plan.id}
        className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface"
      >
        <div className="h-1 w-full bg-brand" />
        <div className="flex flex-1 flex-col p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate font-bold">{plan.name}</h3>
                {plan.recommended ? (
                  <Badge tone="brand">Recommended</Badge>
                ) : null}
              </div>
              <p className="mt-1 text-[11px] text-mute">
                {plan.isPublic
                  ? "Shown on homepage and /pricing"
                  : "Private plan for a custom agreement"}
              </p>
            </div>
            <Badge tone={plan.isPublic ? "brand" : "neutral"}>
              {plan.isPublic ? "Public" : "Custom"}
            </Badge>
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-x-1.5 gap-y-1">
            <span className="f text-2xl font-bold leading-none">
              {plan.price}
            </span>
            <span className="pb-0.5 text-[11px] text-mute">
              / student / month
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge tone="neutral">
              {plan.cycle} month{Number(plan.cycle) === 1 ? "" : "s"}
            </Badge>
            {plan.discount ? (
              <Badge tone="neutral">{plan.discount}% discount</Badge>
            ) : null}
            {plan.tax ? (
              <Badge tone="neutral">Tax {plan.tax}%</Badge>
            ) : null}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              { label: "Students", value: plan.students, icon: "users" as const },
              { label: "Teachers", value: plan.teachers, icon: "cap" as const },
              { label: "Admins", value: plan.admins, icon: "shield" as const },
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

          <div className="mt-4 flex-1 border-t border-line pt-3">
            <p className="text-[10px] font-bold uppercase tracking-wide text-mute">
              Included features
            </p>
            {features.length === 0 ? (
              <p className="mt-2 text-xs text-mute">No features listed yet.</p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {features.slice(0, 5).map((feature: string) => (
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
            {features.length > 5 ? (
              <p className="mt-1.5 text-[10px] font-semibold text-mute">
                +{features.length - 5} more feature
                {features.length - 5 === 1 ? "" : "s"}
              </p>
            ) : null}
          </div>

          <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-3">
            <div>
              <p className="text-sm font-bold leading-none">
                {plan.schoolCount}
              </p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-mute">
                School{plan.schoolCount === 1 ? "" : "s"} subscribed
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button"
                type="button"
                onClick={() => openEdit(plan)}
                className="btn btn-o px-2.5 py-1.5 text-xs"
                title={`Edit ${plan.name}`}
              >
                <Icon name="edit" className="h-3.5 w-3.5" />
                Edit
              </button>
              <button type="button"
                type="button"
                onClick={() => setDeleteTarget({ id: plan.id, name: plan.name })}
                className="btn btn-o px-2 py-1.5 text-xs text-mute hover:bg-alt hover:text-ink"
                title={`Delete ${plan.name}`}
              >
                <Icon name="trash" className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <RoleDashboardPage
      role={SYSADMIN_ROLE}
      title="Plans & billing"
      subtitle="Manage platform subscription plans with dynamic pricing."
      actions={
        <ActionButton
          icon="plus"
          onClick={() => (showForm ? setShowForm(false) : openCreate())}
        >
          {showForm ? "Close" : "Add plan"}
        </ActionButton>
      }
    >
      {notice ? <p className="text-sm text-brand">{notice}</p> : null}
      <FormModal
        open={showForm}
        title={editingId ? "Edit plan" : "Add plan"}
        description={
          editingId
            ? "Update this subscription plan and its dynamic pricing."
            : "Create a new subscription plan with dynamic pricing."
        }
        onClose={() => setShowForm(false)}
        size="lg"
        submitLabel={editingId ? "Save changes" : "Create plan"}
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
            setError("All required fields are required.");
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
            isPopular: form.recommended,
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
            setNotice(editingId ? "Plan updated." : "Plan created.");
          } catch (e: any) {
            setError(e?.message ?? "Failed to save plan");
          } finally {
            setSubmitting(false);
          }
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Plan name"
              value={form.name}
              onChange={(e: any) => setForm({ ...form, name: e.target.value })}
            />
            <FormField
              label="Price per student"
              value={form.pricePerStudent}
              onChange={(e: any) =>
                setForm({ ...form, pricePerStudent: e.target.value })
              }
            />
            <FormField
              label="Max students"
              value={form.maxStudents}
              onChange={(e: any) =>
                setForm({ ...form, maxStudents: e.target.value })
              }
            />
            <FormField
              label="Max teachers"
              value={form.maxTeachers}
              onChange={(e: any) =>
                setForm({ ...form, maxTeachers: e.target.value })
              }
            />
            <FormField
              label="Max admins"
              value={form.maxAdmins}
              onChange={(e: any) =>
                setForm({ ...form, maxAdmins: e.target.value })
              }
            />
            <FormField
              label="Cycle (months)"
              value={form.cycle}
              onChange={(e: any) => setForm({ ...form, cycle: e.target.value })}
            />
            <FormField
              label="Tax %"
              value={form.taxPercentage}
              onChange={(e: any) => setForm({ ...form, taxPercentage: e.target.value })}
            />
            <FormField
              label="Discount %"
              value={form.discountPercentage}
              onChange={(e: any) => setForm({ ...form, discountPercentage: e.target.value })}
            />
          </div>
          <div className="mt-4">
            <FormTextarea
              label="Features (one per line)"
              hint="Fill one feature per line, for example: Unlimited courses, Custom branding, Priority support. Empty lines will be ignored."
              value={form.features}
              onChange={(e: any) => setForm({ ...form, features: e.target.value })}
              rows={7}
            />
          </div>
          <div className="mt-4 grid gap-2">
            <ToggleRow
              label="Recommended"
              description="Show this plan with a black background as the most popular."
              checked={form.recommended}
              onChange={(e: any) => setForm({ ...form, recommended: e.target.checked })}
            />
            <ToggleRow
              label="Show discount"
              description="Show a discount ribbon with the percentage and crossed-out price."
              checked={form.showDiscount}
              onChange={(e: any) => setForm({ ...form, showDiscount: e.target.checked })}
            />
            <ToggleRow
              label="Public plan"
              description="Show this plan on the homepage and /pricing page. Disable for custom pricing plans."
              checked={form.isPublic}
              onChange={(e: any) => setForm({ ...form, isPublic: e.target.checked })}
            />
          </div>
          {error ? <p className="mt-3 text-sm text-red-500">{error}</p> : null}
        </FormModal>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: "Total plans",
            value: String(plans.length),
            caption: "configured on the platform",
            icon: "shield",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: "Public plans",
            value: String(publicPlans.length),
            caption: "visible on the pricing page",
            icon: "file",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: "Custom plans",
            value: String(customPlans.length),
            caption: "private negotiated pricing",
            icon: "chart",
            tone: "brand",
          }}
        />
        <StatCard
          stat={{
            label: "Subscribed schools",
            value: String(subscribedSchools),
            caption: "across all plans",
            icon: "school",
            tone: "brand",
          }}
        />
      </div>

      <section className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="f text-lg font-bold">Public plans</h2>
            <p className="mt-0.5 text-xs text-mute">
              Plans shown on the homepage and pricing page.
            </p>
          </div>
          <Badge tone="brand">
            {publicPlans.length} plan{publicPlans.length === 1 ? "" : "s"} live
          </Badge>
        </div>
        {publicPlans.length === 0 ? (
          <div className="grid place-items-center rounded-2xl border border-dashed border-line bg-alt/30 px-6 py-12 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand/10 text-brand">
              <Icon name="shield" className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-bold">No public plans yet</p>
            <p className="mt-1 max-w-sm text-xs text-mute">
              Create a plan to make it available on the public pricing page.
            </p>
            <ActionButton icon="plus" className="mt-4" onClick={openCreate}>
              Create public plan
            </ActionButton>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {publicPlans.map(renderPlanCard)}
          </div>
        )}
      </section>

      <section className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="f text-lg font-bold">Custom pricing plans</h2>
            <p className="mt-0.5 text-xs text-mute">
              Private plans created from approved custom pricing requests.
            </p>
          </div>
          <Badge tone="neutral">
            {customPlans.length} plan{customPlans.length === 1 ? "" : "s"}
          </Badge>
        </div>
        {customPlans.length === 0 ? (
          <div className="grid place-items-center rounded-2xl border border-dashed border-line bg-alt/30 px-6 py-12 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand/10 text-brand">
              <Icon name="chart" className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-bold">No custom plans yet</p>
            <p className="mt-1 max-w-sm text-xs text-mute">
              Approved custom pricing requests will appear here as private plans.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {customPlans.map(renderPlanCard)}
          </div>
        )}
      </section>

      <SectionCard
        title="Plan distribution"
        description="Schools subscribed to each plan."
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-line bg-alt/30 p-4">
            <div className="mb-4 flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-mute">
                Public plans
              </p>
              <Badge tone="brand">{publicPlans.length}</Badge>
            </div>
            {publicPlans.length === 0 ? (
              <p className="py-6 text-center text-xs text-mute">
                No public plans yet.
              </p>
            ) : (
              <BarChart
                bars={publicPlans.map((plan) => ({
                  label: plan.name,
                  value: plan.schoolCount,
                  display: String(plan.schoolCount),
                }))}
                tone="brand"
              />
            )}
          </div>
          <div className="rounded-xl border border-line bg-alt/30 p-4">
            <div className="mb-4 flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-mute">
                Custom plans
              </p>
              <Badge tone="neutral">{customPlans.length}</Badge>
            </div>
            {customPlans.length === 0 ? (
              <p className="py-6 text-center text-xs text-mute">
                No custom plans yet.
              </p>
            ) : (
              <BarChart
                bars={customPlans.map((plan) => ({
                  label: plan.name,
                  value: plan.schoolCount,
                  display: String(plan.schoolCount),
                }))}
                tone="brand"
              />
            )}
          </div>
        </div>
        <p className="mt-4 text-[11px] text-mute">
          Bar height represents the number of schools subscribed to each plan.
        </p>
      </SectionCard>

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={`Delete ${deleteTarget?.name ?? "plan"} plan?`}
        description={
          <>
            This will permanently remove the{" "}
            <strong>{deleteTarget?.name ?? "selected"}</strong> plan. Schools
            using it will lose access to this pricing option. This action cannot
            be undone.
          </>
        }
        confirmLabel="Delete plan"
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
            setNotice("Plan deleted.");
            setDeleteTarget(null);
          } catch (e: any) {
            setError(e?.message ?? "Failed to delete plan");
          } finally {
            setDeleting(false);
          }
        }}
      />
    </RoleDashboardPage>
  );
}

/* ---------------- Revenue ---------------- */
export function SysAdminRevenuePage() {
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
    (apiSchools ?? []).find((s: any) => s.id === schoolId)?.name ?? "School";

  const invoices = (apiInvoices ?? []).map((inv: any) => ({
    id: inv.id.slice(0, 10).toUpperCase(),
    school: schoolName(inv.schoolId),
    amount: rupiah(inv.amount ?? 0),
    date: formatDate(inv.issuedAt),
    status:
      inv.status === "PAID"
        ? "Paid"
        : inv.status === "PENDING"
          ? "Pending"
          : inv.status === "OVERDUE"
            ? "Overdue"
            : "Cancelled",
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
      title="Revenue"
      subtitle="Subscription revenue and billing history."
      actions={
        <ActionButton
          variant="outline"
          icon="download"
          onClick={() =>
            setReport({
              title: "Revenue Report",
              filename: "revenue-report",
              columns: ["Invoice", "Schools", "Amount", "Date", "Status"],
              rows: invoices.map((inv: any) => [inv.id, inv.school, inv.amount, inv.date, inv.status]),
              summaryLines: [
                ["MRR (paid)", rupiah(paidTotal)],
                ["Paying schools", String(payingSchools)],
                ["Invoices", String(invoices.length)],
                ["Overdue", String(invoices.filter((i: any) => i.status === "Overdue").length)],
              ],
            })
          }
        >
          Download report
        </ActionButton>
      }
    >
      <ReportDownloadModal open={!!report} onClose={() => setReport(null)} report={report} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard stat={{ label: "MRR", value: rupiah(paidTotal), caption: "total paid", icon: "chart", tone: "brand" }} />
        <StatCard stat={{ label: "Paying schools", value: String(payingSchools), caption: `of ${(apiSchools ?? []).length}`, icon: "school", tone: "violet" }} />
        <StatCard stat={{ label: "Invoices", value: String(invoices.length), caption: "issued", icon: "file", tone: "sun" }} />
        <StatCard stat={{ label: "Overdue", value: String(invoices.filter((i) => i.status === "Overdue").length), caption: "invoices", icon: "ok", tone: "green" }} />
      </div>
      <SectionCard title="Revenue trends" description="Last six months · million rupiah">
        <BarChart bars={bars} />
      </SectionCard>
      <SectionCard title="Invoice history" bodyClassName="p-0">
        <TableShell minWidth={620}>
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
              <th className="px-5 py-3 font-bold">Invoice</th>
              <th className="px-3 py-3 font-bold">Schools</th>
              <th className="px-3 py-3 font-bold">Amount</th>
              <th className="px-3 py-3 font-bold">Date</th>
              <th className="px-3 py-3 font-bold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {invoices.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-mute">
                  No invoices yet.
                </td>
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
export function SysAdminActivityPage() {
  const [report, setReport] = useState<ReportData | null>(null);
  const items: {
    title: string;
    detail: string;
    time: string;
    tone: Tone;
  }[] = [];
  return (
    <RoleDashboardPage
      role={SYSADMIN_ROLE}
      title="Activity"
      subtitle="Platform activity across all schools."
      actions={
        <ActionButton
          variant="outline"
          icon="download"
          onClick={() =>
            setReport({
              title: "Activity Log",
              filename: "activity-log",
              columns: ["Activity", "Detail", "Time"],
              rows: items.map((it: any) => [it.title, it.detail, it.time]),
              summaryLines: [["Total entries", String(items.length)]],
            })
          }
        >
          Download log
        </ActionButton>
      }
    >
      <ReportDownloadModal open={!!report} onClose={() => setReport(null)} report={report} />
      <SectionCard title="Activity log">
        <ol className="relative space-y-5">
          {items.length === 0 ? (
            <li className="text-sm text-mute">No activity recorded yet.</li>
          ) : null}
          {items.map((item, index) => (
            <li key={item.title} className="relative flex gap-3">
              {index < items.length - 1 ? (
                <span aria-hidden="true" className="absolute left-[19px] top-10 h-[calc(100%+4px)] w-px bg-line" />
              ) : null}
              <span className="relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-brand">
                <Icon name="mega" className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-snug">{item.title}</p>
                <p className="mt-0.5 truncate text-xs text-mute">{item.detail}</p>
                <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-mute/80">{item.time}</p>
              </div>
            </li>
          ))}
        </ol>
      </SectionCard>
    </RoleDashboardPage>
  );
}

/* ---------------- Health ---------------- */
export function SysAdminHealthPage() {
  const { accessToken: token } = useAuth();
  const [report, setReport] = useState<ReportData | null>(null);
  const [health, setHealth] = useState<any | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [email, setEmail] = useState<any | null>(null);

  useEffect(() => {
    let cancelled = false;
    healthApi
      .check()
      .then((result) => {
        if (!cancelled) {
          setHealth(result);
          setHealthError(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHealth(null);
          setHealthError(true);
        }
      });
    if (token) {
      usersApi
        .emailStatus(token)
        .then((result) => {
          if (!cancelled) setEmail(result);
        })
        .catch(() => {
          if (!cancelled) setEmail(null);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [token]);

  const services = [
    {
      name: "API & gateway",
      value: health
        ? `Operational · uptime ${Math.floor(Number(health.uptime ?? 0) / 60)}m`
        : healthError
          ? "Unreachable"
          : "Checking…",
      status: health ? ("ok" as const) : healthError ? ("warn" as const) : ("warn" as const),
    },
    {
      name: "PostgreSQL",
      value: health ? "Connected" : healthError ? "Connection check failed" : "Checking…",
      status: health ? ("ok" as const) : ("warn" as const),
    },
    {
      name: "Email delivery",
      value: email
        ? email.configured
          ? `Configured · ${email.provider ?? "provider"}`
          : "Not configured"
        : "Checking…",
      status: email?.configured ? ("ok" as const) : ("warn" as const),
    },
  ];
  return (
    <RoleDashboardPage
      role={SYSADMIN_ROLE}
      title="Platform health"
      subtitle="Service status and incidents."
      actions={
        <ActionButton
          variant="outline"
          icon="download"
          onClick={() =>
            setReport({
              title: "Platform Health Report",
              filename: "platform-health",
              columns: ["Service", "Value", "Status"],
              rows: services.map((sv: any) => [sv.name, sv.value, sv.status === "ok" ? "Normal" : "Warning"]),
              summaryLines: [["Generated", new Date().toLocaleString()]],
            })
          }
        >
          Download report
        </ActionButton>
      }
    >
      <ReportDownloadModal open={!!report} onClose={() => setReport(null)} report={report} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {services.map((s) => (
          <SectionCard key={s.name} title={s.name}>
            <div className="flex items-center justify-between">
              <p className="text-sm text-mute">{s.value}</p>
              <Badge tone={s.status === "ok" ? "green" : "sun"}>
                {s.status === "ok" ? "Normal" : "Warning"}
              </Badge>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-alt">
              <div className={cx("h-full rounded-full", s.status === "ok" ? "bg-emerald-500" : "bg-sun")} style={{ width: s.status === "ok" ? "100%" : "60%" }} />
            </div>
          </SectionCard>
        ))}
      </div>
      <EmptyHint>Advanced monitoring (uptime and latency per endpoint) will appear here once configured.</EmptyHint>
    </RoleDashboardPage>
  );
}

/* ---------------- Settings ---------------- */
const SETTING_DEFAULTS: Record<string, string> = {
  platformName: "LerniaLMS",
  webUrl: "https://lernialms.com",
  supportEmail: "support@lernialms.com",
  timezone: "Asia/Makassar",
  require2fa: "true",
  apiRateLimit: "true",
  auditLog: "true",
  transactionalEmail: "true",
  paymentNotifications: "true",
  newsletter: "false",
};

export function SysAdminSettingsPage() {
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

  async function save() {
    if (!token) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await Promise.all(
        Object.keys(SETTING_DEFAULTS).map((key) =>
          settingsApi.upsertPlatform(token, { key, value: valueOf(key) }),
        ),
      );
      setNotice("Settings saved.");
    } catch (e: any) {
      setError(e?.message ?? "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  return (
    <RoleDashboardPage
      role={SYSADMIN_ROLE}
      title="Platform settings"
      subtitle="LerniaLMS platform configuration."
      actions={
        <ActionButton icon="check" disabled={saving} onClick={save}>
          {saving ? "Saving..." : "Save"}
        </ActionButton>
      }
    >
      {notice ? <p className="text-sm text-emerald-600">{notice}</p> : null}
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
      <SectionCard title="General">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Platform name"
            value={valueOf("platformName")}
            onChange={(e: any) => setValue("platformName", e.target.value)}
          />
          <FormField
            label="Web URL"
            value={valueOf("webUrl")}
            onChange={(e: any) => setValue("webUrl", e.target.value)}
          />
          <FormField
            label="Support email"
            type="email"
            value={valueOf("supportEmail")}
            onChange={(e: any) => setValue("supportEmail", e.target.value)}
          />
          <FormSelect
            label="Time zone"
            options={[
              { value: "Asia/Makassar", label: "Asia/Makassar" },
              { value: "Asia/Jakarta", label: "Asia/Jakarta" },
              { value: "UTC", label: "UTC" },
            ]}
            value={valueOf("timezone")}
            onChange={(e: any) => setValue("timezone", e.target.value)}
          />
        </div>
      </SectionCard>
      <SectionCard title="Security">
        <ToggleRow
          label="Require 2FA for superadmin"
          description="Enable two-factor authentication."
          checked={valueOf("require2fa") === "true"}
          onChange={(e: any) => setValue("require2fa", String(e.target.checked))}
        />
        <ToggleRow
          label="API rate limit"
          description="Limit requests per IP."
          checked={valueOf("apiRateLimit") === "true"}
          onChange={(e: any) => setValue("apiRateLimit", String(e.target.checked))}
        />
        <ToggleRow
          label="Audit log"
          description="Log all admin actions."
          checked={valueOf("auditLog") === "true"}
          onChange={(e: any) => setValue("auditLog", String(e.target.checked))}
        />
      </SectionCard>
      <SectionCard title="Email & notifications">
        <EmailDeliveryBanner />
        <ToggleRow
          label="Transactional email (preference)"
          description="Saved preference for platform account emails. Actual delivery depends on the Brevo status shown above."
          checked={valueOf("transactionalEmail") === "true"}
          onChange={(e: any) =>
            setValue("transactionalEmail", String(e.target.checked))
          }
        />
        <ToggleRow
          label="Payment notifications"
          description="Send payment confirmation to the school."
          checked={valueOf("paymentNotifications") === "true"}
          onChange={(e: any) =>
            setValue("paymentNotifications", String(e.target.checked))
          }
        />
        <ToggleRow
          label="Newsletter"
          description="Send the monthly newsletter."
          checked={valueOf("newsletter") === "true"}
          onChange={(e: any) => setValue("newsletter", String(e.target.checked))}
        />
      </SectionCard>
    </RoleDashboardPage>
  );
}
