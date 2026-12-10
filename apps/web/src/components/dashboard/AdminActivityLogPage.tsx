"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import { auditApi, type AuditLogItem } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { SectionCard } from "./Primitives";
import { TableShell } from "./PageKit";

const ADMIN_ROLE = "ADMIN" as const;

function formatWhen(value: string, locale: string) {
  return new Date(value).toLocaleString(locale === "en" ? "en-US" : "id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function actionLabel(action: AuditLogItem["action"], t: ReturnType<typeof useTranslations>) {
  const map: Record<string, string> = {
    CREATE: t("actionCreate"),
    UPDATE: t("actionUpdate"),
    DELETE: t("actionDelete"),
    RESTORE: t("actionRestore"),
  };
  return map[action] ?? action;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function describe(item: AuditLogItem) {
  const meta = (item.metadata ?? {}) as Record<string, unknown>;
  const source = str(meta.source) ?? item.entity;
  const after = (item.after ?? {}) as Record<string, unknown>;
  const before = (item.before ?? {}) as Record<string, unknown>;
  const label =
    str(after.title) ??
    str(before.title) ??
    str(after.name) ??
    str(before.name) ??
    str(after.topic) ??
    str(before.topic) ??
    str(after.code) ??
    str(before.code) ??
    str(after.key) ??
    str(before.key) ??
    str(after.institution) ??
    str(after.email) ??
    str(after.targetEmail) ??
    str(before.targetEmail) ??
    str(meta.title) ??
    str(meta.courseTitle) ??
    (item.entityId ? item.entityId.slice(0, 8) : null) ??
    "—";
  const actorName = item.actor?.name ?? str(meta.actorName) ?? "—";
  const actorEmail = item.actor?.email ?? str(meta.actorEmail) ?? "";
  const entityLabel = item.entity
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
  return { source, label, actorName, actorEmail, entityLabel };
}

export function AdminActivityLogPage() {
  const t = useTranslations("dashboard.audit");
  const locale = useLocale();
  const { accessToken } = useAuth();
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await auditApi.list(accessToken);
        if (!cancelled) setItems(Array.isArray(res) ? res : []);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  return (
    <RoleDashboardPage role={ADMIN_ROLE} title={t("activityLog")} subtitle={t("activityLogDesc")}>
      <SectionCard title={t("activityLog")} description={t("activityLogDesc")}>
        {loading ? (
          <PageLoadingSkeleton cards={1} />
        ) : items.length === 0 ? (
          <p className="text-sm text-mute">{t("activityLogEmpty")}</p>
        ) : (
          <TableShell minWidth={860}>
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-mute">
                <th className="px-5 py-3 font-bold">{t("activityLogTime")}</th>
                <th className="px-3 py-3 font-bold">{t("activityLogActor")}</th>
                <th className="px-3 py-3 font-bold">{t("activityLogAction")}</th>
                <th className="px-3 py-3 font-bold">{t("activityLogTarget")}</th>
                <th className="px-5 py-3 font-bold">{t("activityLogDetails")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((item) => {
                const info = describe(item);
                return (
                  <tr key={item.id} className="align-top">
                    <td className="whitespace-nowrap px-5 py-3 text-sm text-mute">{formatWhen(item.createdAt, locale)}</td>
                    <td className="px-3 py-3 text-sm">
                      <p className="font-semibold text-ink">{info.actorName}</p>
                      <p className="text-xs text-mute">{info.actorEmail}</p>
                    </td>
                    <td className="px-3 py-3 text-sm font-semibold">{actionLabel(item.action, t)}</td>
                    <td className="px-3 py-3 text-sm text-mute">{info.entityLabel}</td>
                    <td className="px-5 py-3 text-sm text-mute">
                      <span className="font-medium text-ink">{info.label}</span>
                      <span className="ml-2 text-xs text-mute">({info.source})</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        )}
      </SectionCard>
    </RoleDashboardPage>
  );
}
