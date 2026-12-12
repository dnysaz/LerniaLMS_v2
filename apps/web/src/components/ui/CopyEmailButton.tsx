"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

type CopyEmailButtonProps = {
  email?: string | null;
  className?: string;
};

export function CopyEmailButton({
  email,
  className = "",
}: CopyEmailButtonProps) {
  const t = useTranslations("common");
  const [copied, setCopied] = useState(false);

  if (!email) return null;

  const copy = async () => {
    try {
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        navigator.clipboard.writeText
      ) {
        await navigator.clipboard.writeText(email);
      } else {
        const el = document.createElement("textarea");
        el.value = email;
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
      aria-label={t("copyEmail")}
      title={t("copyEmail")}
    >
      {copied ? t("copied") : t("copy")}
    </button>
  );
}
