"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/lib/auth";
import { searchApi, type SearchResultItem, type SearchResults } from "@/lib/api";

type SearchModalProps = {
  open: boolean;
  onClose: () => void;
};

const GROUP_LABELS: Array<{ key: keyof SearchResults; label: string; icon: "user" | "users" | "school" | "book" | "video" | "quiz" | "file" | "mega" | "shield" }> = [
  { key: "users", label: "People", icon: "users" },
  { key: "schools", label: "Schools", icon: "school" },
  { key: "classes", label: "Classes", icon: "school" },
  { key: "courses", label: "Courses", icon: "book" },
  { key: "lessons", label: "Materials", icon: "video" },
  { key: "quizzes", label: "Quizzes", icon: "quiz" },
  { key: "assignments", label: "Assignments", icon: "file" },
  { key: "announcements", label: "Announcements", icon: "mega" },
  { key: "plans", label: "Plans", icon: "shield" },
];

export function SearchModal({ open, onClose }: SearchModalProps) {
  const { accessToken: token } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setQ("");
    setResults(null);
    setError(null);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => inputRef.current?.focus(), 50);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(t);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !token) return;
    const trimmed = q.trim();
    if (trimmed.length < 3) {
      setResults(null);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    const timer = window.setTimeout(() => {
      searchApi
        .search(token, trimmed)
        .then((res) => setResults(res))
        .catch((e: unknown) => {
          setError(e instanceof Error ? e.message : "Search failed");
          setResults(null);
        })
        .finally(() => setLoading(false));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [open, token, q]);

  if (!mounted || !open) {
    return null;
  }

  const groups = GROUP_LABELS.filter(
    (g) => results && (results[g.key] as SearchResultItem[]).length > 0,
  );
  const total =
    results ?
      (Object.values(results) as SearchResultItem[][]).reduce(
        (sum, arr) => sum + arr.length,
        0,
      )
    : 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center p-4 pt-[8vh] sm:pt-[10vh]"
      role="presentation"
    >
      <button
        type="button"
        aria-label="Close search"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-[#0d1220]/50 backdrop-blur-sm"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="relative flex w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-surface  shadow"
      >
        <div className="flex items-center gap-3 border-b border-line px-6 py-5">
          <Icon name="search" className="h-5 w-5 shrink-0 text-mute" />
          <input
            ref={inputRef}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search users, courses, materials, quizzes, assignments…"
            className="search-input w-full bg-transparent text-lg outline-none placeholder:text-mute"
            aria-label="Search"
          />
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line text-mute transition-colors hover:bg-alt hover:text-ink"
          >
            <span className="text-xl leading-none">×</span>
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto">
          {q.trim().length < 3 ? (
            <div className="px-6 py-14 text-center">
              <Icon name="search" className="mx-auto h-10 w-10 text-mute" />
              <p className="mt-4 text-base font-semibold">Type at least 3 letters to search</p>
              <p className="mt-1 text-sm text-mute">
                Results are filtered by your role — users, courses, materials, quizzes, assignments,
                announcements, and more.
              </p>
            </div>
          ) : loading ? (
            <p className="px-6 py-14 text-center text-sm text-mute">Searching…</p>
          ) : error ? (
            <p className="px-6 py-14 text-center text-sm text-red-500">{error}</p>
          ) : results ? (
            total === 0 ? (
              <p className="px-6 py-14 text-center text-sm text-mute">
                No results for "{q.trim()}".
              </p>
            ) : (
              <div className="divide-y divide-line">
                {groups.map((g) => (
                  <div key={g.key} className="px-6 py-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-mute">
                      {g.label}
                    </p>
                    <ul className="mt-2 divide-y divide-line/60">
                      {(results[g.key] as SearchResultItem[]).map((item) => (
                        <li key={`${g.key}-${item.id}`}>
                          <Link
                            href={item.link}
                            onClick={onClose}
                            className="flex items-center gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-alt"
                          >
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line text-mute">
                              <Icon name={g.icon} className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-bold">
                                {item.title}
                              </span>
                              {item.subtitle ? (
                                <span className="block truncate text-xs text-mute">
                                  {item.subtitle}
                                </span>
                              ) : null}
                            </span>
                            <Icon name="arrow" className="h-4 w-4 shrink-0 text-mute" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )
          ) : null}
        </div>

        <div className="border-t border-line px-6 py-4 text-xs text-mute">
          Live search · Type at least 3 letters · Press ESC to close
        </div>
      </div>
    </div>,
    document.body,
  );
}
