"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { Icon } from "@/components/ui/Icon";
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
            : "Failed to load notifications.",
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
        <p className="text-sm text-mute">Loading notifications…</p>
      </div>
    );
  }

  const hasMore = items.length < total;

  return (
    <RoleDashboardPage
      role={user.role}
      title="Notifications"
      subtitle="Every notification for your account, newest first. Notifications are kept permanently and cannot be deleted."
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
        title="All notifications"
        description={
          total > 0
            ? `${total} notification${total === 1 ? "" : "s"} in total. Showing ${items.length}.`
            : "Your notification history."
        }
      >
        {loading ? (
          <div className="space-y-4">
            {[0, 1, 2].map((index) => (
              <div key={index} className="space-y-2">
                <div className="h-3 w-48 animate-pulse rounded bg-alt" />
                <div className="h-3 w-full max-w-2xl animate-pulse rounded bg-alt" />
                <div className="h-3 w-32 animate-pulse rounded bg-alt" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="grid place-items-center py-10 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-alt text-mute">
              <Icon name="bell" className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-bold">No notifications yet</p>
            <p className="mt-1 max-w-sm text-xs text-mute">
              Activity on your account will appear here and stay in this list.
            </p>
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
                      {item.readAt ? null : <Badge tone="brand">New</Badge>}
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
                        <span>from {item.actorName}</span>
                      ) : null}
                      <time dateTime={item.createdAt}>
                        {formatDateTime(item.createdAt)}
                      </time>
                      <span>{item.readAt ? "Read" : "Unread"}</span>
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
              {loadingMore ? "Loading…" : "Load more"}
            </button>
          </div>
        ) : null}
      </SectionCard>
    </RoleDashboardPage>
  );
}
