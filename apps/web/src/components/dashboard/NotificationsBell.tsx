"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/lib/auth";
import { notificationsApi, type NotificationSummary } from "@/lib/api";

const POLL_MS = 30_000;

export function NotificationsBell() {
  const t = useTranslations("shell.notifications");
  const { accessToken: token } = useAuth();
  const [items, setItems] = useState<NotificationSummary[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const [listRes, countRes] = await Promise.all([
        notificationsApi.list(token, { limit: 10 }),
        notificationsApi.unreadCount(token),
      ]);
      if (Array.isArray((listRes as any)?.items)) {
        setItems((listRes as any).items);
      }
      setUnread((countRes as any)?.count ?? 0);
    } catch {
      /* silent: polling should not break the page */
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      void load();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  async function handleMarkRead(id: string, link?: string | null) {
    if (!token) return;
    try {
      await notificationsApi.markRead(token, id);
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)),
      );
      setUnread((prev) => Math.max(0, prev - 1));
    } catch {
      /* ignore */
    }
    setOpen(false);
    if (link) {
      window.location.href = link;
    }
  }

  async function handleMarkAllRead() {
    if (!token) return;
    try {
      await notificationsApi.markAllRead(token);
      setItems((prev) =>
        prev.map((n) => ({ ...n, readAt: new Date().toISOString() })),
      );
      setUnread(0);
    } catch {
      /* ignore */
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        className="relative grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-mute hover:text-ink"
        aria-label={t("aria")}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name="bell" className="h-[18px] w-[18px]" />
        {unread > 0 ? (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-sun px-1 text-[11px] font-bold text-[#0D1220] ring-2 ring-bg">
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <>
          <button
            type="button"
            aria-label={t("close")}
            className="fixed inset-0 z-40 bg-[#0d1220]/30 sm:hidden"
            onClick={() => setOpen(false)}
          />
          <div className="fixed inset-x-3 top-[4.5rem] z-50 overflow-hidden rounded-2xl border border-line bg-surface shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[min(24rem,90vw)]">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <p className="text-sm font-bold">
                {t("title")} {unread > 0 ? t("unreadCount", { count: unread }) : ""}
              </p>
              <div className="flex items-center gap-3">
                {unread > 0 ? (
                  <button
                    type="button"
                    onClick={() => void handleMarkAllRead()}
                    className="text-xs font-bold text-brand hover:underline"
                  >
                    {t("markAllRead")}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="grid h-8 w-8 place-items-center rounded-lg border border-line text-mute hover:text-ink sm:hidden"
                  aria-label={t("close")}
                >
                  <span className="text-lg leading-none">×</span>
                </button>
              </div>
            </div>

            <div className="max-h-[min(60vh,28rem)] overflow-y-auto overscroll-contain">
              {items.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-mute">
                  {t("empty")}
                </p>
              ) : (
                <ul className="divide-y divide-line">
                  {items.map((n) => (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => void handleMarkRead(n.id, n.link)}
                        className={`flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-alt ${
                          n.readAt ? "" : "bg-brand/5"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                            n.readAt ? "bg-line" : "bg-brand"
                          }`}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-sm font-bold">
                              {n.title}
                            </span>
                            {n.actorName ? (
                              <span className="truncate text-xs text-mute">
                                from {n.actorName}
                              </span>
                            ) : null}
                          </span>
                          {n.body ? (
                            <span className="mt-0.5 block line-clamp-2 text-xs text-mute">
                              {n.body}
                            </span>
                          ) : null}
                          <span className="mt-0.5 block text-[11px] text-mute">
                            {new Date(n.createdAt).toLocaleString()}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5">
              <span className="text-[11px] text-mute">
                {items.length > 0 ? t("showingLatest", { count: items.length }) : ""}
              </span>
              <Link
                href="/notifications"
                onClick={() => setOpen(false)}
                className="text-xs font-bold text-brand hover:underline"
              >
                {t("showAll")}
              </Link>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
