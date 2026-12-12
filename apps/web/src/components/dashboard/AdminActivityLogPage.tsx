"use client";

import { CopyEmailButton } from "@/components/ui/CopyEmailButton";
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

function prettify(term: string): string {
  return term
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());
}

function isScalar(value: unknown): boolean {
  return value === null || ["string", "number", "boolean"].includes(typeof value);
}

function isSkippedKey(key: string): boolean {
  return key === "id" || key.endsWith("Id") || /url/i.test(key);
}

function fmtValue(value: unknown, locale: string, emptyLabel: string): string {
  if (value === null || value === undefined) return emptyLabel;
  if (typeof value === "number") {
    return value.toLocaleString(locale === "en" ? "en-US" : "id-ID");
  }
  if (typeof value === "boolean") return String(value);
  if (typeof value === "string") {
    if (value.trim().length === 0) return emptyLabel;
    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) {
        return date.toLocaleDateString(locale === "en" ? "en-US" : "id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });
      }
    }
    return value.length > 48 ? `${value.slice(0, 47)}…` : value;
  }
  return emptyLabel;
}

type Change = { field: string; from: string; to: string };
type DetailLine = { field: string; value: string };

function diffChanges(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  locale: string,
  emptyLabel: string,
): Change[] {
  // Diffs only make sense for updates; creates/deletes use detail lines instead.
  if (Object.keys(before).length === 0 || Object.keys(after).length === 0) return [];
  const changes: Change[] = [];
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (isSkippedKey(key)) continue;
    const from = before[key] ?? null;
    const to = after[key] ?? null;
    if (!isScalar(from) || !isScalar(to)) continue;
    const fromText = fmtValue(from, locale, emptyLabel);
    const toText = fmtValue(to, locale, emptyLabel);
    if (fromText === toText) continue;
    changes.push({ field: prettify(key), from: fromText, to: toText });
  }
  return changes;
}

function detailLines(
  source: Record<string, unknown>,
  label: string,
  locale: string,
  emptyLabel: string,
): DetailLine[] {
  const lines: DetailLine[] = [];
  for (const [key, value] of Object.entries(source)) {
    if (isSkippedKey(key) || !isScalar(value)) continue;
    const text = fmtValue(value, locale, emptyLabel);
    if (text === emptyLabel || text === label) continue;
    lines.push({ field: prettify(key), value: text });
    if (lines.length >= 3) break;
  }
  return lines;
}

function describe(item: AuditLogItem, locale: string, emptyLabel: string) {
  const meta = (item.metadata ?? {}) as Record<string, unknown>;
  const after = (item.after ?? {}) as Record<string, unknown>;
  const before = (item.before ?? {}) as Record<string, unknown>;
  const keyLabel = str(after.key) ?? str(before.key);
  const label =
    str(after.title) ??
    str(before.title) ??
    str(after.name) ??
    str(before.name) ??
    str(after.topic) ??
    str(before.topic) ??
    str(after.planName) ??
    str(before.planName) ??
    str(after.className) ??
    str(after.courseTitle) ??
    str(after.code) ??
    str(before.code) ??
    str(after.institution) ??
    str(after.email) ??
    str(after.targetEmail) ??
    str(before.targetEmail) ??
    (keyLabel ? prettify(keyLabel) : null) ??
    str(after.orderId) ??
    str(before.orderId) ??
    str(meta.title) ??
    str(meta.courseTitle) ??
    (item.entityId ? item.entityId.slice(0, 8) : null) ??
    "—";
  const actorName = item.actor?.name ?? str(meta.actorName) ?? "—";
  const actorEmail = item.actor?.email ?? str(meta.actorEmail) ?? "";
  const changes = diffChanges(before, after, locale, emptyLabel);
  const details =
    changes.length > 0
      ? []
      : detailLines(
          Object.keys(after).length > 0 ? after : before,
          label,
          locale,
          emptyLabel,
        );
  return { label, changes, details, actorName, actorEmail };
}

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean).slice(0, 2);
  const value = parts.map((part) => part[0]?.toUpperCase()).join("");
  return value || "—";
}

function hueFor(name: string): number {
  let hue = 0;
  for (const ch of name) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
  return hue;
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
        const res = await auditApi.list(accessToken, { limit: 50 });
        if (!cancelled) setItems(Array.isArray(res.items) ? res.items : []);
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

  const tt = t as unknown as ((key: string) => string) & {
    has?: (key: string) => boolean;
  };
  const entityLabel = (entity: string) => {
    const key = `entity_${entity}`;
    return tt.has?.(key) ? tt(key) : prettify(entity);
  };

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
                const info = describe(item, locale, t("activityLogEmptyValue"));
                return (
                  <tr key={item.id} className="align-top">
                    <td className="whitespace-nowrap px-5 py-3 text-sm text-mute">{formatWhen(item.createdAt, locale)}</td>
                    <td className="px-3 py-3 text-sm">
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                          style={{
                            backgroundColor: `hsl(${hueFor(info.actorName)} 65% 88%)`,
                            color: `hsl(${hueFor(info.actorName)} 55% 32%)`,
                          }}
                        >
                          {initials(info.actorName)}
                        </span>
                        <span>
                          <span className="block font-semibold text-ink">{info.actorName}</span>
                          <span className="block text-xs text-mute">{info.actorEmail}</span>
                          <CopyEmailButton email={info.actorEmail || undefined} />
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-sm font-semibold">{actionLabel(item.action, t)}</td>
                    <td className="px-3 py-3 text-sm text-mute">{entityLabel(item.entity)}</td>
                    <td className="px-5 py-3 text-sm">
                      <span className="font-medium text-ink">{info.label}</span>
                      {info.changes.length > 0 && (
                        <ul className="mt-1 space-y-0.5">
                          {info.changes.slice(0, 4).map((change) => (
                            <li key={change.field} className="text-xs text-mute">
                              <span className="font-semibold text-ink/70">{change.field}:</span>{" "}
                              {change.from} → {change.to}
                            </li>
                          ))}
                          {info.changes.length > 4 && (
                            <li className="text-xs text-mute">
                              {t("activityLogMore", { count: info.changes.length - 4 })}
                            </li>
                          )}
                        </ul>
                      )}
                      {info.changes.length === 0 && info.details.length > 0 && (
                        <ul className="mt-1 space-y-0.5">
                          {info.details.map((detail) => (
                            <li key={detail.field} className="text-xs text-mute">
                              <span className="font-semibold text-ink/70">{detail.field}:</span>{" "}
                              {detail.value}
                            </li>
                          ))}
                        </ul>
                      )}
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
