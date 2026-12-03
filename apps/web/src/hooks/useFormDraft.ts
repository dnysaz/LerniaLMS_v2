"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type UseFormDraftOptions<T> = {
  enabled?: boolean;
  onRestore?: (value: T) => void;
};

export function useFormDraft<T extends Record<string, unknown>>(
  key: string | null,
  value: T,
  setValue: (value: T) => void,
  options: UseFormDraftOptions<T> = {},
) {
  const { enabled = true, onRestore } = options;
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const restoredKey = useRef<string | null>(null);
  const restored = useRef(false);
  const currentValue = useRef(value);
  currentValue.current = value;

  useEffect(() => {
    if (!key || !enabled || key === restoredKey.current) return;
    restored.current = true;
    restoredKey.current = key;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const parsed = JSON.parse(raw) as T;
      if (parsed && typeof parsed === "object") {
        // Merge over the current defaults so drafts saved by an older version
        // of the form (before a field existed) never leave keys undefined.
        const restoredValue = Object.assign({}, currentValue.current, parsed) as T;
        setValue(restoredValue);
        onRestore?.(restoredValue);
      }
    } catch {
      /* ignore malformed drafts */
    }
  }, [key, enabled, setValue, onRestore]);

  const clearDraft = useCallback(() => {
    if (!key) return;
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
    setDraftSavedAt(null);
  }, [key]);

  useEffect(() => {
    if (!key || !enabled) return;
    if (!restored.current) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        setDraftSavedAt(new Date().toLocaleTimeString());
      } catch {
        /* ignore storage errors */
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [key, enabled, value]);

  const draftSavedLabel = draftSavedAt
    ? `Draft saved locally at ${draftSavedAt}`
    : undefined;

  return { clearDraft, draftSavedLabel };
}
