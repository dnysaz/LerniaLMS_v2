"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { FormModal } from "@/components/ui/FormModal";
import { TextField } from "@/components/auth/Fields";
import { Icon, type IconName } from "@/components/ui/Icon";
import {
  ApiError,
  customPricingApi,
  type CustomPricingRequestSummary,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Tone } from "@/data/dashboard";
import {
  Badge,
  SectionCard,
  StatCard,
  cx,
} from "./Primitives";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { PageLoadingSkeleton, Skeleton } from "@/components/ui/Skeleton";

const SYSADMIN_ROLE = "SUPERADMIN" as const;

type StatusMeta = { label: string; tone: Tone; icon: IconName; hint: string };

const DEFAULT_STATUS: StatusMeta = {
  label: "statusPendingReview",
  tone: "sun",
  icon: "clock",
  hint: "statusPendingReviewHint",
};

const STATUS_META: Record<string, StatusMeta> = {
  PENDING: DEFAULT_STATUS,
  COUNTERED: {
    label: "statusOfferSent",
    tone: "violet",
    icon: "sliders",
    hint: "statusOfferSentHint",
  },
  ACCEPTED: {
    label: "statusOfferAccepted",
    tone: "brand",
    icon: "ok",
    hint: "statusOfferAcceptedHint",
  },
  APPROVED: {
    label: "statusApproved",
    tone: "green",
    icon: "shield",
    hint: "statusApprovedHint",
  },
  REDEEMED: {
    label: "statusRedeemed",
    tone: "brand",
    icon: "check",
    hint: "statusRedeemedHint",
  },
  REJECTED: {
    label: "statusDeclined",
    tone: "red",
    icon: "flag",
    hint: "statusDeclinedHint",
  },
};

const FILTERS = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "COUNTERED", label: "Offered" },
  { key: "ACCEPTED", label: "Accepted" },
  { key: "APPROVED", label: "statusApproved" },
  { key: "REDEEMED", label: "statusRedeemed" },
  { key: "REJECTED", label: "statusDeclined" },
] as const;

function rupiah(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `Rp${Math.round(value).toLocaleString("id-ID")}`;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusOf(request: CustomPricingRequestSummary): StatusMeta {
  return STATUS_META[request.status] ?? DEFAULT_STATUS;
}

function displayPrice(request: CustomPricingRequestSummary) {
  if (request.status === "APPROVED" || request.status === "REDEEMED") {
    return {
      label: "finalPrice",
      value: netPrice(
        request.finalPrice ?? request.planPrice ?? null,
        request.taxPercentage,
        request.discountPercentage,
      ),
    };
  }
  if (request.status === "COUNTERED") {
    return { label: "yourOffer", value: request.counterPrice };
  }
  return { label: "requestedPrice", value: request.proposedPrice };
}

function estimatedTotal(
  request: CustomPricingRequestSummary,
  price: number | null | undefined,
): number | null {
  if (price == null || !Number.isFinite(price)) return null;
  const months = Number(request.cycle);
  if (!Number.isFinite(months) || months < 1) return null;
  return price * request.students * months;
}

/** Price per student once the plan's tax and discount are applied. */
function netPrice(
  value: number | null | undefined,
  tax: number | null | undefined,
  discount: number | null | undefined,
): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  return Math.round(
    value * (1 - (discount ?? 0) / 100) * (1 + (tax ?? 0) / 100),
  );
}

function requestIsActive(request: CustomPricingRequestSummary) {
  return ["PENDING", "COUNTERED", "ACCEPTED"].includes(request.status);
}

export function SysAdminCustomPricingPage() {
  const t = useTranslations("dashboard.customPricing.customPricingPage");
  const { accessToken: token } = useAuth();
  const [requests, setRequests] = useState<CustomPricingRequestSummary[] | null>(
    null,
  );
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("ALL");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] =
    useState<CustomPricingRequestSummary | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [deleteTarget, setDeleteTarget] =
    useState<CustomPricingRequestSummary | null>(null);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const rows = await customPricingApi.list(token);
      setRequests(rows);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Failed to load custom pricing requests.",
      );
      setRequests([]);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = requests ?? [];
  const counts = useMemo(
    () => ({
      ALL: rows.length,
      PENDING: rows.filter((row) => row.status === "PENDING").length,
      COUNTERED: rows.filter((row) => row.status === "COUNTERED").length,
      ACCEPTED: rows.filter((row) => row.status === "ACCEPTED").length,
      APPROVED: rows.filter((row) => row.status === "APPROVED").length,
      REDEEMED: rows.filter((row) => row.status === "REDEEMED").length,
      REJECTED: rows.filter((row) => row.status === "REJECTED").length,
    }),
    [rows],
  );
  const visibleRows =
    filter === "ALL" ? rows : rows.filter((row) => row.status === filter);

  async function rejectRequest() {
    if (!token || !rejectTarget) return;
    setWorking(true);
    setError(null);
    try {
      await customPricingApi.reject(
        token,
        rejectTarget.id,
        rejectReason.trim() || undefined,
      );
      await load();
      setNotice(
        t("requestDeclinedNotice", { code: rejectTarget.code }),
      );
      setRejectTarget(null);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Failed to decline the request.",
      );
    } finally {
      setWorking(false);
    }
  }

  async function deleteRequest() {
    if (!token || !deleteTarget) return;
    setWorking(true);
    setError(null);
    try {
      await customPricingApi.remove(token, deleteTarget.id);
      await load();
      setNotice(t("requestDeletedNotice", { code: deleteTarget.code }));
      setDeleteTarget(null);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Failed to delete the request.",
      );
    } finally {
      setWorking(false);
    }
  }

  return (
    <RoleDashboardPage
      role={SYSADMIN_ROLE}
      title={t("customPricing")}
      subtitle={t("inspectWhatEachSchoolAskedFor")}
    >
      {notice ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/8 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400"
        >
          <Icon name="ok" className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{notice}</p>
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
        >
          <Icon name="shield" className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          stat={{
            label: t("statusPendingReview"),
            value: String(counts.PENDING),
            caption: t("waitingForYourReply"),
            icon: "clock",
            tone: "sun",
          }}
        />
        <StatCard
          stat={{
            label: "Offers sent",
            value: String(counts.COUNTERED),
            caption: "waiting for school",
            icon: "sliders",
            tone: "violet",
          }}
        />
        <StatCard
          stat={{
            label: "statusApproved",
            value: String(counts.APPROVED),
            caption: "ready to redeem",
            icon: "ok",
            tone: "green",
          }}
        />
        <StatCard
          stat={{
            label: "statusRedeemed",
            value: String(counts.REDEEMED),
            caption: "active custom plans",
            icon: "shield",
            tone: "brand",
          }}
        />
      </div>

      <section className="panel overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-4 border-b border-line px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold">{t("requests")}</h2>
            <p className="mt-0.5 text-xs text-mute">
              {rows.length} request{rows.length === 1 ? "" : "s"} total. Open a
              request to see its requirements and negotiation process.
            </p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl bg-alt/70 p-1">
            {FILTERS.map((item) => {
              const active = filter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setFilter(item.key)}
                  className={cx(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors",
                    active
                      ? "bg-surface text-ink"
                      : "text-mute hover:text-ink",
                  )}
                >
                  {item.label}
                  <span
                    className={cx(
                      "rounded-full px-1.5 py-0.5 text-[10px]",
                      active ? "bg-brand/10 text-brand" : "bg-surface/70",
                    )}
                  >
                    {counts[item.key]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {requests === null ? (
          <div className="grid gap-0 divide-y divide-line">
            {[0, 1, 2].map((index) => (
              <div key={index} className="flex items-center gap-4 px-5 py-5">
                <Skeleton className="h-11 w-11 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="block h-3 w-40" />
                  <Skeleton className="block h-3 w-64" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="grid place-items-center px-6 py-14 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-alt text-mute">
              <Icon name="inbox" className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-bold">{t("noRequestsInThisView")}</p>
            <p className="mt-1 text-xs text-mute">{t("newCustomPricingRequestsFromSchool")}</p>
          </div>
        ) : (
          <div className="divide-y divide-line">
            {visibleRows.map((request) => {
              const meta = statusOf(request);
              const price = displayPrice(request);
              const total = estimatedTotal(request, price.value);
              return (
                <article
                  key={request.id}
                  className="grid gap-4 px-5 py-5 transition-colors hover:bg-alt/25 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.15fr)_auto] lg:items-center"
                >
                  <div className="flex min-w-0 gap-3.5">
                    <span
                      className={cx(
                        "grid h-11 w-11 shrink-0 place-items-center rounded-xl",
                        meta.tone === "sun" && "bg-sun/10 text-sun",
                        meta.tone === "violet" &&
                          "bg-violet-500/10 text-violet-600 dark:text-violet-400",
                        meta.tone === "green" &&
                          "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                        meta.tone === "red" &&
                          "bg-red-500/10 text-red-600 dark:text-red-400",
                        meta.tone === "brand" && "bg-brand/10 text-brand",
                      )}
                    >
                      <Icon name={meta.icon} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/sys-admin/custom-pricing/${request.id}`}
                          className="font-bold tracking-[0.18em] hover:text-brand"
                        >
                          {request.code}
                        </Link>
                        <Badge tone={meta.tone}>{t(meta.label)}</Badge>
                      </div>
                      <p className="mt-1 truncate text-sm font-bold">
                        {request.institution}
                      </p>
                      <p className="truncate text-xs text-mute">
                        {request.contactName} · {request.contactEmail}
                      </p>
                      <p className="mt-1 text-[11px] text-mute">
                        Submitted {formatDate(request.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-alt px-2.5 py-1 text-[11px] font-bold text-mute">
                        {request.students} students
                      </span>
                      <span className="rounded-full bg-alt px-2.5 py-1 text-[11px] font-bold text-mute">
                        {request.teachers} teachers
                      </span>
                      <span className="rounded-full bg-alt px-2.5 py-1 text-[11px] font-bold text-mute">
                        {request.cycle} months
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-end gap-x-5 gap-y-2">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wide text-mute">
                          {t(price.label)}
                        </p>
                        <p className="text-sm font-bold">
                          {price.value == null
                            ? t("notSet")
                            : t("pricePerStudent", {
                                price: rupiah(price.value),
                              })}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("estTotal")}</p>
                        <p className="text-sm font-bold text-mute">
                          {total == null ? "—" : rupiah(total)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 lg:flex-col lg:items-end">
                    <Link
                      href={`/sys-admin/custom-pricing/${request.id}`}
                      className="btn btn-o inline-flex items-center gap-1.5 px-3 py-2 text-xs"
                    >{t("review")}<Icon name="arrow" className="h-3.5 w-3.5" />
                    </Link>
                    <div className="flex items-center gap-3">
                      {requestIsActive(request) ? (
                        <button
                          type="button"
                          onClick={() => setRejectTarget(request)}
                          className="text-xs font-bold text-mute transition-colors hover:text-red-500"
                        >{t("decline")}</button>
                      ) : null}
                      <button
                        type="button"
                        aria-label={t("deleteRequestNamed", {
                          code: request.code,
                        })}
                        title={t("deleteRequest")}
                        onClick={() => setDeleteTarget(request)}
                        className="grid h-7 w-7 place-items-center rounded-lg text-mute transition-colors hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Icon name="trash" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <FormModal
        open={rejectTarget !== null}
        title={`Decline ${rejectTarget?.code ?? "request"}?`}
        description={t("theSchoolAdminWillBeNotified")}
        cancelLabel={t("cancel")}
        submitLabel={t("declineRequest")}
        submitting={working}
        onClose={() => {
          if (!working) setRejectTarget(null);
        }}
        onSubmit={() => {
          void rejectRequest();
        }}
      >
        <TextField
          id="rejectReason"
          label={t("rejectReasonLabel")}
          value={rejectReason}
          onChange={(event) => setRejectReason(event.target.value)}
          placeholder={t("rejectReasonPlaceholder")}
        />
      </FormModal>

      <ConfirmModal
        open={deleteTarget !== null}
        variant="danger"
        title={`Delete ${deleteTarget?.code ?? "request"}?`}
        description={t("thisPermanentlyRemovesTheRequestAnd")}
        confirmLabel={t("deleteRequest")}
        loading={working}
        onClose={() => {
          if (!working) setDeleteTarget(null);
        }}
        onConfirm={deleteRequest}
      />
    </RoleDashboardPage>
  );
}

export function SysAdminCustomPricingDetailPage({ id }: { id: string }) {
  const t = useTranslations("dashboard.customPricing.customPricingDetailPage");
  const { accessToken: token } = useAuth();
  const [request, setRequest] = useState<CustomPricingRequestSummary | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<"approve" | "counter" | "edit" | null>(null);
  const [offerPrice, setOfferPrice] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [editMode, setEditMode] = useState<"terms" | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editTax, setEditTax] = useState("");
  const [editDiscount, setEditDiscount] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const row = await customPricingApi.get(token, id);
      setRequest(row);
      setError(null);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Failed to load this custom pricing request.",
      );
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!request) return;
    setOfferPrice(
      String(
        request.counterPrice ??
          request.proposedPrice ??
          request.finalPrice ??
          "",
      ),
    );
    setEditMode(null);
    setEditError(null);
    setEditPrice(String(request.finalPrice ?? request.planPrice ?? ""));
    setEditTax(String(request.taxPercentage ?? 0));
    setEditDiscount(String(request.discountPercentage ?? 0));
  }, [request?.id]);

  async function approve(price: number | null | undefined) {
    if (!token || !request) return;
    if (price == null || !Number.isFinite(price) || price <= 0) {
      setError(t("enterAValidFinalPricePer"));
      return;
    }
    const tax = Number(editTax);
    const discount = Number(editDiscount);
    if (!Number.isFinite(tax) || tax < 0 || tax > 100 || !Number.isFinite(discount) || discount < 0 || discount > 100) {
      setError(t("taxAndDiscountRange"));
      return;
    }
    setWorking("approve");
    setError(null);
    setNotice(null);
    try {
      const updated = await customPricingApi.approve(token, request.id, {
        price: Math.round(price),
        taxPercentage: Math.round(tax),
        discountPercentage: Math.round(discount),
      });
      setRequest(updated);
      setNotice(t("requestApprovedNotice"));
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t("failedToApproveRequest"),
      );
    } finally {
      setWorking(null);
    }
  }

  async function sendCounterOffer() {
    if (!token || !request) return;
    const value = Number(offerPrice);
    if (!Number.isFinite(value) || value <= 0) {
      setError(t("enterAValidCounterOfferPrice"));
      return;
    }
    setWorking("counter");
    setError(null);
    setNotice(null);
    try {
      const updated = await customPricingApi.counter(token, request.id, {
        counterPrice: value,
      });
      setRequest(updated);
      setNotice(
        t("counterOfferSentNotice"),
      );
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Failed to send the counter-offer.",
      );
    } finally {
      setWorking(null);
    }
  }

  async function rejectRequest() {
    if (!token || !request) return;
    setWorking(null);
    setError(null);
    setNotice(null);
    try {
      const updated = await customPricingApi.reject(
        token,
        request.id,
        rejectReason.trim() || undefined,
      );
      setRequest(updated);
      setNotice(t("requestDeclinedTheSchoolAdminHas"));
      setRejectOpen(false);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Failed to decline this request.",
      );
      setRejectOpen(false);
    }
  }

  if (loading && !request) {
    return (
      <RoleDashboardPage
        role={SYSADMIN_ROLE}
        title={t("customPricingRequest")}
        subtitle={t("loadingRequestDetails")}
        actions={
          <Link
            href="/sys-admin/custom-pricing"
            className="btn btn-o px-4 py-2 text-sm"
          >{t("allRequests")}</Link>
        }
      >
        <PageLoadingSkeleton cards={1} />
      </RoleDashboardPage>
    );
  }

  if (!request) {
    return (
      <RoleDashboardPage
        role={SYSADMIN_ROLE}
        title={t("customPricingRequest")}
        subtitle={t("theRequestCouldNotBeLoaded")}
        actions={
          <Link
            href="/sys-admin/custom-pricing"
            className="btn btn-o px-4 py-2 text-sm"
          >{t("allRequests")}</Link>
        }
      >
        {error ? (
          <div className="panel rounded-2xl p-6 text-sm text-red-600">
            {error}
          </div>
        ) : null}
      </RoleDashboardPage>
    );
  }

  const meta = statusOf(request);
  const requestedPrice = request.proposedPrice;
  const offeredPrice = request.counterPrice;
  const finalPrice = request.finalPrice ?? request.planPrice;
  const total = estimatedTotal(
    request,
    finalPrice ?? offeredPrice ?? requestedPrice,
  );
  const taxPct = request.taxPercentage ?? 0;
  const discountPct = request.discountPercentage ?? 0;
  const hasTerms = taxPct > 0 || discountPct > 0;
  const netFinalPrice = netPrice(finalPrice, taxPct, discountPct);
  const netRequestedPrice = netPrice(requestedPrice, taxPct, discountPct);
  const netOfferedPrice = netPrice(offeredPrice, taxPct, discountPct);

  const canApproveNow =
    request.status === "ACCEPTED" ||
    (request.status === "PENDING" && requestedPrice != null);
  const approvePrice = request.status === "ACCEPTED"
    ? (request.finalPrice ?? request.counterPrice ?? requestedPrice ?? 0)
    : requestedPrice ?? 0;
  const canCounter = ["PENDING", "COUNTERED", "ACCEPTED"].includes(
    request.status,
  );

  const termStudents = request.students;
  const termMonths = Number(request.cycle);

  function netUnitPrice(
    price: number | null,
    tax: number,
    discount: number,
  ): number | null {
    return netPrice(price, tax, discount);
  }

  function totalWithTerms(
    price: number | null,
    tax: number,
    discount: number,
  ): number | null {
    const unit = netUnitPrice(price, tax, discount);
    if (unit == null) return null;
    if (!Number.isFinite(termMonths) || termMonths < 1) return null;
    return unit * termStudents * termMonths;
  }

  const netFinalTotal = totalWithTerms(finalPrice, taxPct, discountPct);

  async function saveEdit() {
    if (!token || !request) return;
    const price = Number(editPrice);
    const tax = Number(editTax);
    const discount = Number(editDiscount);
    if (!Number.isFinite(price) || price <= 0) {
      setEditError(t("enterValidFinalPrice"));
      return;
    }
    if (
      !Number.isFinite(tax) ||
      tax < 0 ||
      tax > 100 ||
      !Number.isFinite(discount) ||
      discount < 0 ||
      discount > 100
    ) {
      setEditError(t("taxAndDiscountRange"));
      return;
    }
    setWorking("edit");
    setEditError(null);
    setError(null);
    setNotice(null);
    try {
      const updated = await customPricingApi.approve(token, request.id, {
        price: Math.round(price),
        taxPercentage: Math.round(tax),
        discountPercentage: Math.round(discount),
      });
      setRequest(updated);
      setEditPrice(String(updated.finalPrice ?? updated.planPrice ?? ""));
      setEditTax(String(updated.taxPercentage ?? 0));
      setEditDiscount(String(updated.discountPercentage ?? 0));
      setEditMode(null);
      setNotice(t("planUpdatedTheFinalPriceTax"));
    } catch (caught) {
      setEditError(
        caught instanceof ApiError
          ? caught.message
          : "Failed to update the plan terms.",
      );
    } finally {
      setWorking(null);
    }
  }

  const timeline = [
    {
      title: t("timelineRequestSubmitted"),
      detail: request.proposedPrice
        ? t("timelineSchoolProposed", {
            price: rupiah(request.proposedPrice),
          })
        : t("timelineNoProposedPrice"),
      date: formatDateTime(request.createdAt),
      active: request.status === "PENDING",
      done: true,
    },
    ...(offeredPrice != null
      ? [
          {
            title: t("timelineCounterOfferSent"),
            detail: t("timelineSuperadminOffered", {
              price: rupiah(offeredPrice),
            }),
            date: t("timelinePriceUpdate"),
            active: request.status === "COUNTERED",
            done: true,
          },
        ]
      : []),
    ...(request.status === "ACCEPTED"
      ? [
          {
            title: t("timelineOfferAccepted"),
            detail: t("timelineReadyToFinalize", {
              price: rupiah(offeredPrice),
            }),
            date: t("timelineCurrentStage"),
            active: true,
            done: true,
          },
        ]
      : []),
    ...(request.approvedAt
      ? [
          {
            title: "statusApproved",
            detail: t("timelineFinalPrice", {
              price: rupiah(netFinalPrice ?? finalPrice),
            }),
            date: formatDateTime(request.approvedAt),
            active: request.status === "APPROVED",
            done: true,
          },
        ]
      : []),
    ...(request.redeemedAt
      ? [
          {
            title: "Code redeemed",
            detail: "The custom package is active for this school.",
            date: formatDateTime(request.redeemedAt),
            active: request.status === "REDEEMED",
            done: true,
          },
        ]
      : []),
    ...(request.status === "REJECTED"
      ? [
          {
            title: t("requestDeclined"),
            detail: "The school admin was notified that this request was not approved.",
            date: "Current stage",
            active: true,
            done: true,
          },
        ]
      : []),
  ];

  return (
    <RoleDashboardPage
      role={SYSADMIN_ROLE}
      title={`Request ${request.code}`}
      subtitle={`${request.institution} · submitted ${formatDate(request.createdAt)}`}
      actions={
        <Link
          href="/sys-admin/custom-pricing"
          className="btn btn-o inline-flex items-center gap-2 px-4 py-2 text-sm"
        >
          <span aria-hidden="true">←</span>{t("allRequests")}</Link>
      }
    >
      {notice ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/8 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400"
        >
          <Icon name="ok" className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{notice}</p>
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
        >
          <Icon name="shield" className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      ) : null}

      <section className="panel overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-line px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold tracking-[0.22em] text-mute">
                {request.code}
              </span>
              <Badge tone={meta.tone}>{t(meta.label)}</Badge>
            </div>
            <h2 className="mt-2 text-xl font-bold">{request.institution}</h2>
            <p className="mt-1 text-sm text-mute">{t(meta.hint)}</p>
          </div>            <div className="rounded-xl bg-alt/60 px-4 py-3 sm:text-right">
              <p className="text-[10px] font-bold uppercase tracking-wide text-mute">
                {request.status === "APPROVED" || request.status === "REDEEMED"
                  ? t("finalPrice")
                  : "Current price"}
              </p>
              <p className="mt-0.5 text-lg font-bold">
                {rupiah(
                  request.status === "APPROVED" ||
                    request.status === "REDEEMED"
                    ? netFinalPrice
                    : finalPrice ??
                        (request.status === "COUNTERED"
                          ? offeredPrice
                          : requestedPrice),
                )}
                <span className="text-xs font-semibold text-mute">
                  {" "}
                  / student
                </span>
              </p>
              {hasTerms &&
              (request.status === "APPROVED" ||
                request.status === "REDEEMED") ? (
                <p className="mt-0.5 text-[10px] font-semibold text-mute">
                  {t("afterTaxDiscounted")} · {t("basePrice")}{" "}
                  {rupiah(finalPrice)}
                </p>
              ) : null}
            </div>
        </div>
        <div className="grid divide-y divide-line sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          <div className="px-5 py-4">
            <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("students")}</p>
            <p className="mt-1 text-lg font-bold">{request.students}</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("teachers")}</p>
            <p className="mt-1 text-lg font-bold">{request.teachers}</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("billingCycle")}</p>
            <p className="mt-1 text-lg font-bold">{request.cycle} months</p>
          </div>
          <div className="px-5 py-4">
            <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("estimatedTotal")}</p>
            <p className="mt-1 text-lg font-bold">
              {rupiah(netFinalTotal ?? total)}
            </p>
            {hasTerms ? (
              <p className="text-[10px] font-semibold text-mute">
                {t("afterTaxDiscounted")}
              </p>
            ) : null}
          </div>
        </div>
      </section>
      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={() => setReviewOpen(true)}
          className="btn btn-o px-4 py-2.5 text-sm"
        >
          {t("reviewDetails")}
        </button>
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.55fr)]">
        <div className="space-y-5">
          <SectionCard title={t("whatTheSchoolRequested")}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("institution")}</p>
                <p className="mt-1 text-sm font-bold">{request.institution}</p>
                {request.schoolName ? (
                  <p className="text-xs text-mute">{request.schoolName}</p>
                ) : null}
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("requestedPackage")}</p>
                <p className="mt-1 text-sm font-bold">
                  {request.students} students · {request.teachers} teachers
                </p>
                <p className="text-xs text-mute">{request.cycle} month cycle</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("requestedPrice")}</p>
                <p className="mt-1 text-sm font-bold">
                  {requestedPrice == null
                    ? t("notSet")
                    : t("pricePerStudent", {
                        price: rupiah(requestedPrice),
                      })}
                </p>
                <p className="text-xs text-mute">
                  {estimatedTotal(request, requestedPrice) == null
                    ? t("noEstimate")
                    : `Est. ${rupiah(
                        estimatedTotal(request, requestedPrice),
                      )} per cycle`}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("submitted")}</p>
                <p className="mt-1 text-sm font-bold">
                  {formatDateTime(request.createdAt)}
                </p>
                <p className="text-xs text-mute">By {request.contactName}</p>
              </div>
            </div>
            {request.needs ? (
              <div className="mt-5 rounded-xl border border-line bg-alt/40 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("theirNotes")}</p>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6">
                  {request.needs}
                </p>
              </div>
            ) : null}
          </SectionCard>

          {(request.status === "APPROVED" || request.status === "REDEEMED") &&
          request.planId != null ? (
            <SectionCard title={t("planTerms")}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-line p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("plan")}</p>
                  <p className="mt-1 text-base font-bold tracking-wide">
                    {request.planName ?? "—"}
                  </p>
                  <p className="text-[11px] text-mute">
                    {request.students} students · {request.teachers} teachers ·{" "}
                    {request.cycle} months
                  </p>
                </div>
                <div className="rounded-xl border border-line p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("finalPrice")}</p>
                  <p className="mt-1 text-base font-bold">
                    {rupiah(finalPrice)}
                    <span className="text-[11px] text-mute">{t("student")}</span>
                  </p>
                  <p className="text-[11px] text-mute">
                    {t("afterTaxDiscountLabel")}{" "}
                    <strong className="text-ink">
                      {rupiah(
                        netUnitPrice(
                          finalPrice,
                          request.taxPercentage ?? 0,
                          request.discountPercentage ?? 0,
                        ),
                      )}
                    </strong>{" "}
                    / student
                  </p>
                  <p className="text-[11px] text-mute">
                    Estimated total:{" "}
                    {rupiah(
                      totalWithTerms(
                        finalPrice,
                        request.taxPercentage ?? 0,
                        request.discountPercentage ?? 0,
                      ),
                    )}
                  </p>
                </div>
              </div>

              {editMode === "terms" ? (
                <div className="mt-4 space-y-3 border-t border-line pt-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="text-xs font-bold">{t("finalPriceStudent")}<input
                        type="number"
                        min={1}
                        inputMode="numeric"
                        value={editPrice}
                        onChange={(event) => setEditPrice(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm font-semibold outline-none focus:border-brand"
                      />
                    </label>
                    <label className="text-xs font-bold">{t("tax")}<input
                        type="number"
                        min={0}
                        max={100}
                        inputMode="numeric"
                        value={editTax}
                        onChange={(event) => setEditTax(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm font-semibold outline-none focus:border-brand"
                      />
                    </label>
                    <label className="text-xs font-bold">{t("discount")}<input
                        type="number"
                        min={0}
                        max={100}
                        inputMode="numeric"
                        value={editDiscount}
                        onChange={(event) => setEditDiscount(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm font-semibold outline-none focus:border-brand"
                      />
                    </label>
                  </div>
                  <p className="text-[11px] text-mute">
                    {t("pricePerStudentAfterTaxLabel")}{" "}
                    <strong className="text-ink">
                      {rupiah(
                        netUnitPrice(
                          Number(editPrice) || null,
                          Number(editTax) || 0,
                          Number(editDiscount) || 0,
                        ),
                      )}
                    </strong>
                    {" · "}
                    Total per cycle:{" "}
                    <strong className="text-ink">
                      {rupiah(
                        totalWithTerms(
                          Number(editPrice) || null,
                          Number(editTax) || 0,
                          Number(editDiscount) || 0,
                        ),
                      )}
                    </strong>
                  </p>
                  {editError ? (
                    <p className="text-xs font-semibold text-red-600">
                      {editError}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={working !== null}
                      onClick={() => void saveEdit()}
                      className="btn btn-p px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {working === "edit" ? "Saving…" : "Save changes"}
                    </button>
                    <button
                      type="button"
                      disabled={working !== null}
                      onClick={() => {
                        setEditMode(null);
                        setEditError(null);
                        setEditPrice(
                          String(request.finalPrice ?? request.planPrice ?? ""),
                        );
                        setEditTax(String(request.taxPercentage ?? 0));
                        setEditDiscount(String(request.discountPercentage ?? 0));
                      }}
                      className="btn btn-o px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                    >{t("cancel")}</button>
                  </div>
                </div>
              ) : (
                <dl className="mt-4 space-y-2.5 border-t border-line pt-4 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">{t("tax2")}</dt>
                    <dd className="font-bold">{request.taxPercentage ?? 0}%</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">{t("discount2")}</dt>
                    <dd className="font-bold">
                      {request.discountPercentage ?? 0}%
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">{t("finalPriceStudent")}</dt>
                    <dd className="font-bold">{rupiah(finalPrice)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">{t("priceStudentAfterTaxAmpDiscount")}</dt>
                    <dd className="font-bold">
                      {rupiah(
                        netUnitPrice(
                          finalPrice,
                          request.taxPercentage ?? 0,
                          request.discountPercentage ?? 0,
                        ),
                      )}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-mute">{t("totalPerCycleAfterDiscountAnd")}</dt>
                    <dd className="font-bold">
                      {rupiah(
                        totalWithTerms(
                          finalPrice,
                          request.taxPercentage ?? 0,
                          request.discountPercentage ?? 0,
                        ),
                      )}
                    </dd>
                  </div>
                  {request.status === "APPROVED" ? (
                    <button
                      type="button"
                      onClick={() => setEditMode("terms")}
                      className="btn btn-o mt-1 w-full px-4 py-2 text-sm"
                    >{t("editPriceTaxAmpDiscount")}</button>
                  ) : null}
                </dl>
              )}
            </SectionCard>
          ) : null}

          <SectionCard title={t("pricingSummary")}>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-line p-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("schoolProposed")}</p>
                <p className="mt-1 text-base font-bold">
                  {rupiah(netRequestedPrice)}
                </p>
                <p className="text-[11px] text-mute">
                  per student
                  {hasTerms ? ` · base ${rupiah(requestedPrice)}` : ""}
                </p>
              </div>
              <div className="rounded-xl border border-line p-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("yourOffer")}</p>
                <p className="mt-1 text-base font-bold">
                  {rupiah(netOfferedPrice ?? offeredPrice)}
                </p>
                <p className="text-[11px] text-mute">
                  per student
                  {hasTerms && offeredPrice != null
                    ? ` · base ${rupiah(offeredPrice)}`
                    : ""}
                </p>
              </div>
              <div className="rounded-xl border border-line p-4">
                <p className="text-[10px] font-bold uppercase tracking-wide text-mute">{t("finalPrice")}</p>
                <p className="mt-1 text-base font-bold">
                  {rupiah(netFinalPrice ?? finalPrice)}
                </p>
                <p className="text-[11px] text-mute">
                  per student
                  {hasTerms ? ` · base ${rupiah(finalPrice)}` : ""}
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs text-mute">
              Estimated total for {request.students} students ×{" "}
              {request.cycle} months{hasTerms ? " after tax & discount" : ""}:{" "}
              <strong className="text-ink">
                {rupiah(netFinalTotal ?? total)}
              </strong>
            </p>
          </SectionCard>

          <SectionCard
            title={t("process")}
            description={t("aRecordOfHowThisRequest")}
          >
            <ol className="space-y-0">
              {timeline.map((item, index) => (
                <li key={`${item.title}-${index}`} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={cx(
                        "mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border text-[10px] font-bold",
                        item.active
                          ? "border-brand bg-brand text-onb"
                          : "border-line bg-alt text-mute",
                      )}
                    >
                      {item.done ? <Icon name="check" className="h-3.5 w-3.5" /> : index + 1}
                    </span>
                    {index < timeline.length - 1 ? (
                      <span className="my-1 w-px flex-1 bg-line" />
                    ) : null}
                  </div>
                  <div className="min-w-0 pb-5">
                    <p className="text-sm font-bold">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-5 text-mute">
                      {item.detail}
                    </p>
                    <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-mute">
                      {item.date}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard title={t("yourResponse")}>
            {request.status === "PENDING" ? (
              <div className="space-y-5">
                <div>
                  <p className="text-xs text-mute">{t("theSchoolProposed")}</p>
                  <p className="mt-1 text-2xl font-bold">
                    {rupiah(requestedPrice)}
                    <span className="text-xs font-semibold text-mute">
                      {" "}
                      / student
                    </span>
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <label className="text-xs font-bold">{t("tax")}
                      <input
                        type="number"
                        min={0}
                        max={100}
                        inputMode="numeric"
                        value={editTax}
                        onChange={(event) => setEditTax(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm font-semibold outline-none focus:border-brand"
                        placeholder="0"
                      />
                    </label>
                    <label className="text-xs font-bold">{t("discount")}
                      <input
                        type="number"
                        min={0}
                        max={100}
                        inputMode="numeric"
                        value={editDiscount}
                        onChange={(event) => setEditDiscount(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm font-semibold outline-none focus:border-brand"
                        placeholder="0"
                      />
                    </label>
                  </div>
                  <p className="mt-2 text-[11px] text-mute">
                    {t("pricePerStudentAfterTaxLabel")}{" "}
                    <strong className="text-ink">{rupiah(netUnitPrice(requestedPrice, Number(editTax) || 0, Number(editDiscount) || 0))}</strong>
                    {" · "}{t("estimatedTotal")}: <strong className="text-ink">{rupiah(totalWithTerms(requestedPrice, Number(editTax) || 0, Number(editDiscount) || 0))}</strong>
                  </p>
                  <button
                    type="button"
                    disabled={requestedPrice == null || working !== null}
                    onClick={() => void approve(requestedPrice)}
                    className="btn btn-p mt-3 w-full px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {working === "approve"
                      ? t("approving")
                      : t("acceptThisPrice")}
                  </button>
                  <p className="mt-2 text-[11px] text-mute">{t("approvingGeneratesTheCodeAndNotifies")}</p>
                </div>

                <div className="border-t border-line pt-5">
                  <label
                    htmlFor="counter-price"
                    className="text-xs font-bold"
                  >{t("orOfferADifferentPrice")}</label>
                  <div className="mt-2 flex items-stretch overflow-hidden rounded-xl border border-line bg-bg focus-within:border-brand">
                    <span className="grid place-items-center border-r border-line px-3 text-xs font-bold text-mute">
                      Rp
                    </span>
                    <input
                      id="counter-price"
                      type="number"
                      min={1}
                      inputMode="numeric"
                      value={offerPrice}
                      onChange={(event) => setOfferPrice(event.target.value)}
                      className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm font-semibold outline-none"
                      placeholder={t("pricePerStudent")}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-mute">
                    Estimated total:{" "}
                    <strong className="text-ink">
                      {rupiah(
                        estimatedTotal(request, Number(offerPrice) || null),
                      )}
                    </strong>
                  </p>
                  <button
                    type="button"
                    disabled={working !== null}
                    onClick={() => void sendCounterOffer()}
                    className="btn btn-o mt-3 w-full px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {working === "counter"
                      ? t("sending")
                      : "Send counter-offer"}
                  </button>
                  <p className="mt-2 text-[11px] text-mute">{t("theSchoolAdminCanAcceptIt")}</p>
                </div>
              </div>
            ) : null}

            {request.status === "COUNTERED" ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-mute">{t("yourCurrentOffer")}</p>
                  <p className="mt-1 text-2xl font-bold">
                    {rupiah(offeredPrice)}
                    <span className="text-xs font-semibold text-mute">
                      {" "}
                      / student
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-mute">{t("waitingForTheSchoolAdminTo")}</p>
                </div>
                <div className="border-t border-line pt-4">
                  <label
                    htmlFor="revised-counter-price"
                    className="text-xs font-bold"
                  >{t("reviseYourOffer")}</label>
                  <input
                    id="revised-counter-price"
                    type="number"
                    min={1}
                    inputMode="numeric"
                    value={offerPrice}
                    onChange={(event) => setOfferPrice(event.target.value)}
                    className="mt-2 w-full rounded-xl border border-line bg-bg px-3 py-3 text-sm font-semibold outline-none focus:border-brand"
                    placeholder={t("pricePerStudent")}
                  />
                  <button
                    type="button"
                    disabled={working !== null}
                    onClick={() => void sendCounterOffer()}
                    className="btn btn-p mt-3 w-full px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {working === "counter" ? "Sending…" : "Update offer"}
                  </button>
                </div>
              </div>
            ) : null}

            {request.status === "ACCEPTED" ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
                  <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">{t("schoolAcceptedYourOffer")}</p>
                  <p className="mt-1 text-2xl font-bold">
                    {rupiah(approvePrice)}
                    <span className="text-xs font-semibold text-mute">
                      {" "}
                      / student
                    </span>
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-bold">{t("tax")}
                    <input type="number" min={0} max={100} inputMode="numeric" value={editTax} onChange={(event) => setEditTax(event.target.value)} className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm font-semibold outline-none focus:border-brand" placeholder="0" />
                  </label>
                  <label className="text-xs font-bold">{t("discount")}
                    <input type="number" min={0} max={100} inputMode="numeric" value={editDiscount} onChange={(event) => setEditDiscount(event.target.value)} className="mt-1 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm font-semibold outline-none focus:border-brand" placeholder="0" />
                  </label>
                </div>
                <p className="text-[11px] text-mute">
                  {t("pricePerStudentAfterTaxLabel")} <strong className="text-ink">{rupiah(netUnitPrice(approvePrice, Number(editTax) || 0, Number(editDiscount) || 0))}</strong>
                  {" · "}{t("estimatedTotal")}: <strong className="text-ink">{rupiah(totalWithTerms(approvePrice, Number(editTax) || 0, Number(editDiscount) || 0))}</strong>
                </p>
                <button
                  type="button"
                  disabled={working !== null}
                  onClick={() => void approve(approvePrice)}
                  className="btn btn-p w-full px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {working === "approve"
                    ? t("approving")
                    : t("agreeAndActivate")}
                </button>
                <p className="text-[11px] text-mute">{t("thisFinalizesThePackageAndSends")}</p>
              </div>
            ) : null}

            {request.status === "APPROVED" ? (
              <div className="space-y-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-500/10 text-emerald-600">
                  <Icon name="ok" className="h-5 w-5" />
                </span>
                <p className="text-sm font-bold">{t("approvedAndReady")}</p>
                <p className="text-xs leading-5 text-mute">
                  The school admin has been notified. They can redeem code{" "}
                  <strong className="text-ink">{request.code}</strong>{t("inPlansAmpBilling")}</p>
              </div>
            ) : null}

            {request.status === "REDEEMED" ? (
              <div className="space-y-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand/10 text-brand">
                  <Icon name="shield" className="h-5 w-5" />
                </span>
                <p className="text-sm font-bold">{t("packageActivated")}</p>
                <p className="text-xs leading-5 text-mute">
                  The school redeemed this code on{" "}
                  {formatDateTime(request.redeemedAt)}. No further action is
                  needed.
                </p>
              </div>
            ) : null}

            {request.status === "REJECTED" ? (
              <div className="space-y-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-red-500/10 text-red-500">
                  <Icon name="flag" className="h-5 w-5" />
                </span>
                <p className="text-sm font-bold">{t("requestDeclined")}</p>
                <p className="text-xs leading-5 text-mute">{t("theSchoolAdminHasBeenNotified")}</p>
                {request.rejectedReason ? (
                  <p className="text-xs leading-5 text-mute">{request.rejectedReason}</p>
                ) : null}
              </div>
            ) : null}

            {canCounter ? (
              <button
                type="button"
                onClick={() => setRejectOpen(true)}
                className="mt-5 w-full rounded-xl border border-line px-4 py-2.5 text-sm font-bold text-mute transition-colors hover:border-red-500/40 hover:text-red-500"
              >{t("declineRequest")}</button>
            ) : null}
          </SectionCard>

          <SectionCard title={t("requester")}>
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand/10 text-sm font-bold text-brand">
                {request.contactName
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0]?.toUpperCase())
                  .join("") || <Icon name="user" className="h-4 w-4" />}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">
                  {request.contactName}
                </p>
                <p className="truncate text-xs text-mute">
                  {request.contactEmail}
                </p>
                {request.phone ? (
                  <p className="mt-1 text-xs text-mute">{request.phone}</p>
                ) : null}
              </div>
            </div>
            <dl className="mt-4 space-y-3 border-t border-line pt-4 text-sm">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-mute">{t("school")}</dt>
                <dd className="text-right font-semibold">
                  {request.schoolName ?? "—"}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-mute">{t("requestCode")}</dt>
                <dd className="font-semibold tracking-[0.16em]">
                  {request.code}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-mute">{t("plan")}</dt>
                <dd className="text-right font-semibold">
                  {request.planName ?? t("notCreatedYet")}
                </dd>
              </div>
            </dl>
          </SectionCard>
        </div>
      </div>          <FormModal
        open={rejectOpen}
        title={`Decline ${request.code}?`}
        description={t("theSchoolAdminWillBeNotified")}
        cancelLabel={t("cancel")}
        submitLabel={t("declineRequest")}
        submitting={working !== null}
        onClose={() => {
          if (working === null) setRejectOpen(false);
        }}
        onSubmit={() => {
          void rejectRequest();
        }}
      >
        <TextField
          id="rejectReason"
          label={t("rejectReasonLabel")}
          value={rejectReason}
          onChange={(event) => setRejectReason(event.target.value)}
          placeholder={t("rejectReasonPlaceholder")}
        />
      </FormModal>
          <FormModal
            open={reviewOpen}
            title={t("reviewDetails")}
            description={t("reviewDetails")}
            cancelLabel={t("cancel")}
            onClose={() => setReviewOpen(false)}
          >
            <dl className="space-y-2 text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-mute">{t("institution")}</dt>
                <dd className="max-w-[70%] text-right font-semibold">
                  {request.institution}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-mute">{t("school")}</dt>
                <dd className="max-w-[70%] text-right font-semibold">
                  {request.schoolName ?? "—"}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-mute">{t("students")}</dt>
                <dd className="max-w-[70%] text-right font-semibold">
                  {request.students}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-mute">{t("teachers")}</dt>
                <dd className="max-w-[70%] text-right font-semibold">
                  {request.teachers}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-mute">{t("billingCycle")}</dt>
                <dd className="max-w-[70%] text-right font-semibold">
                  {request.cycle} months
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-mute">{t("needs")}</dt>
                <dd className="max-w-[70%] text-right font-semibold">
                  {request.needs ?? t("notSet")}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-mute">{t("requestedPrice")}</dt>
                <dd className="max-w-[70%] text-right font-semibold">
                  {rupiah(requestedPrice)}
                  {" / student"}
                  {hasTerms && requestedPrice != null
                    ? ` · base ${rupiah(requestedPrice)}`
                    : ""}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-mute">{t("yourOffer")}</dt>
                <dd className="max-w-[70%] text-right font-semibold">
                  {rupiah(offeredPrice)}
                  {" / student"}
                  {hasTerms && offeredPrice != null
                    ? ` · base ${rupiah(offeredPrice)}`
                    : ""}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-mute">{t("finalPrice")}</dt>
                <dd className="max-w-[70%] text-right font-semibold">
                  {rupiah(finalPrice)}
                  {" / student"}
                  {hasTerms && finalPrice != null
                    ? ` · base ${rupiah(finalPrice)}`
                    : ""}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-mute">{t("tax")}</dt>
                <dd className="max-w-[70%] text-right font-semibold">
                  {taxPct}%
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-mute">{t("discount")}</dt>
                <dd className="max-w-[70%] text-right font-semibold">
                  {discountPct}%
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-mute">{t("pricePerStudentAfterTaxAmpDiscount")}</dt>
                <dd className="max-w-[70%] text-right font-semibold">
                  {rupiah(netFinalPrice)}
                  {hasTerms ? ` · base ${rupiah(finalPrice)}` : ""}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-mute">{t("estimatedTotal")}</dt>
                <dd className="max-w-[70%] text-right font-semibold">
                  {rupiah(netFinalTotal ?? total)}
                </dd>
              </div>
            </dl>
          </FormModal>
    </RoleDashboardPage>
  );
}
