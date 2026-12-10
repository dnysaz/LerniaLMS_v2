"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { Icon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  ApiError,
  notificationsApi,
  type NotificationSummary,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";

import { Badge, SectionCard, cx } from "./Primitives";
import { RoleDashboardPage } from "./RoleDashboardPage";

const PAGE_SIZE = 20;

function formatDateTime(value: string): string {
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

function typeLabel(type: string): string {
  return type
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function NotificationsPage() {
  const t = useTranslations("shell.notifications");
  const { user, accessToken: token, ready } = useAuth();
  const [items, setItems] = useState<NotificationSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPage = useCallback(
    async (nextPage: number, append: boolean) => {
      if (!token) {
        setLoading(false);
        return;
      }
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const result = await notificationsApi.list(token, {
          page: nextPage,
          limit: PAGE_SIZE,
        });
        setTotal(result.total);
        setPage(result.page);
        setItems((previous) => {
          if (!append) return result.items;
          const seen = new Set(previous.map((item) => item.id));
          return [
            ...previous,
            ...result.items.filter((item) => !seen.has(item.id)),
          ];
        });
      } catch (caught) {
        setError(
          caught instanceof ApiError
            ? caught.message
            : t("loadFailed"),
        );
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void loadPage(1, false);
  }, [loadPage]);

  async function markOpened(item: NotificationSummary) {
    if (!token || item.readAt) return;
    try {
      await notificationsApi.markRead(token, item.id);
      setItems((previous) =>
        previous.map((row) =>
          row.id === item.id
            ? { ...row, readAt: new Date().toISOString() }
            : row,
        ),
      );
    } catch {
      /* Opening the link should still work if marking read fails. */
    }
  }

  if (!ready || !user) {
    return (
      <div className="grid min-h-dvh place-items-center bg-alt p-6">
        <div className="w-full max-w-sm space-y-3" aria-busy="true">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-64" />
          <Skeleton className="h-3 w-52" />
        </div>
      </div>
    );
  }

  const hasMore = items.length < total;

  return (
    <RoleDashboardPage
      role={user.role}
      title={t("pageTitle")}
      subtitle={t("pageSubtitle")}
    >
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400"
        >
          <Icon name="shield" className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error}</p>
        </div>
      ) : null}

      <SectionCard
        title={t("allTitle")}
        description={
          total > 0
            ? t("total", { total, shown: items.length })
            : t("history")
        }
      >
        {loading ? (
          <div className="space-y-4">
            {[0, 1, 2].map((index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-3 w-48" />
                <Skeleton className="h-3 w-full max-w-2xl" />
                <Skeleton className="h-3 w-32" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="grid place-items-center py-10 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-alt text-mute">
              <Icon name="bell" className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-bold">{t("noneTitle")}</p>
            <p className="mt-1 max-w-sm text-xs text-mute">{t("noneBody")}</p>
          </div>
        ) : (
          <ul className="space-y-1">
            {items.map((item) => {
              const rowClass = cx(
                "flex w-full gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-alt/60",
                !item.readAt && "bg-brand/5",
              );
              const content = (
                <>
                  <span
                    aria-hidden="true"
                    className={cx(
                      "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                      item.readAt ? "bg-line" : "bg-brand",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">{item.title}</span>
                      {item.readAt ? null : <Badge tone="brand">{t("new")}</Badge>}
                    </span>
                    {item.body ? (
                      <span className="mt-1 block whitespace-pre-wrap text-sm leading-6 text-mute">
                        {item.body}
                      </span>
                    ) : null}
                    <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-mute">
                      <span className="font-semibold uppercase tracking-wide">
                        {typeLabel(item.type)}
                      </span>
                      {item.actorName ? (
                        <span>{t("from", { name: item.actorName })}</span>
                      ) : null}
                      <time dateTime={item.createdAt}>
                        {formatDateTime(item.createdAt)}
                      </time>
                      <span>{item.readAt ? t("read") : t("unread")}</span>
                    </span>
                  </span>
                </>
              );

              return (
                <li key={item.id}>
                  {item.link ? (
                    <Link
                      href={item.link}
                      onClick={() => void markOpened(item)}
                      className={rowClass}
                    >
                      {content}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void markOpened(item)}
                      className={rowClass}
                    >
                      {content}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {hasMore && !loading ? (
          <div className="mt-4 flex justify-center border-t border-line pt-4">
            <button
              type="button"
              onClick={() => void loadPage(page + 1, true)}
              disabled={loadingMore}
              className="btn btn-o px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loadingMore ? t("loadingMore") : t("loadMore")}
            </button>
          </div>
        ) : null}
      </SectionCard>
    </RoleDashboardPage>
  );
}
