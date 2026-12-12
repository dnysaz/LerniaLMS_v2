"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

type CopyValueButtonProps = {
  value?: string | null;
  className?: string;
};

export function CopyValueButton({
  value,
  className = "",
}: CopyValueButtonProps) {
  const t = useTranslations("common");
  const [copied, setCopied] = useState(false);

  if (!value) return null;

  const copy = async () => {
    try {
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        navigator.clipboard.writeText
      ) {
        await navigator.clipboard.writeText(value);
      } else {
        const el = document.createElement("textarea");
        el.value = value;
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable; silently ignore.
    }
  };

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className={`inline-flex shrink-0 items-center rounded-lg border border-line bg-alt px-2 py-0.5 text-[11px] font-semibold text-muted hover:bg-line ${className}`}
      aria-label={t("copy")}
      title={t("copy")}
    >
      {copied ? t("copied") : t("copy")}
    </button>
  );
}
