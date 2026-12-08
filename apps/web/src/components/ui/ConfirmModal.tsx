"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { createPortal } from "react-dom";

import { Icon, type IconName } from "@/components/ui/Icon";

export type ConfirmModalVariant = "danger" | "warning" | "info" | "success";

type ConfirmModalProps = {
  open: boolean;
  title: string;
  description?: ReactNode;
  variant?: ConfirmModalVariant;
  confirmLabel?: string;
  cancelLabel?: string | null;
  onConfirm?: () => void | Promise<void>;
  onClose: () => void;
  loading?: boolean;
  children?: ReactNode;
};

const VARIANTS: Record<
  ConfirmModalVariant,
  { icon: IconName; iconClass: string; confirmClass: string }
> = {
  danger: {
    icon: "trash",
    iconClass: "bg-red-500/10 text-red-500",
    confirmClass:
      "bg-red-500 text-white hover:bg-red-600 disabled:hover:bg-red-500",
  },
  warning: {
    icon: "shield",
    iconClass: "bg-sun/15 text-sun",
    confirmClass:
      "bg-sun text-[#1b1b1b] hover:brightness-95 disabled:hover:brightness-100",
  },
  info: {
    icon: "bell",
    iconClass: "bg-brand/10 text-brand",
    confirmClass:
      "bg-brand text-onb hover:brightness-95 disabled:hover:brightness-100",
  },
  success: {
    icon: "ok",
    iconClass: "bg-emerald-500/10 text-emerald-600",
    confirmClass:
      "bg-emerald-500 text-white hover:bg-emerald-600 disabled:hover:bg-emerald-500",
  },
};

export function ConfirmModal({
  open,
  title,
  description,
  variant = "info",
  confirmLabel,
  cancelLabel,
  onConfirm,
  onClose,
  loading = false,
  children,
}: ConfirmModalProps) {
  const t = useTranslations("common");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !loading) {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, loading, onClose]);

  if (!mounted || !open) {
    return null;
  }

  const style = VARIANTS[variant];

  async function handleConfirm() {
    if (loading) return;
    await onConfirm?.();
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="presentation"
    >
      <button
        type="button"
        aria-label={t("closeDialog")}
        tabIndex={-1}
        onClick={() => {
          if (!loading) onClose();
        }}
        className="absolute inset-0 bg-[#0d1220]/50 backdrop-blur-sm"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="relative w-full max-w-md rounded-2xl border border-line bg-surface p-6 text-left  shadow"
      >
        <div className="flex items-start gap-4">
          <span
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${style.iconClass}`}
          >
            <Icon name={style.icon} className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="confirm-modal-title" className="text-base font-bold">
              {title}
            </h2>
            {description ? (
              <div className="mt-1.5 text-sm leading-relaxed text-mute">
                {description}
              </div>
            ) : null}
            {children ? <div className="mt-3">{children}</div> : null}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          {cancelLabel !== null ? (
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="btn btn-o px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              {cancelLabel ?? t("cancel")}
            </button>
          ) : null}
          <button
            type="button"
            onClick={handleConfirm}
            disabled={loading}
            className={`btn px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60 ${style.confirmClass}`}
          >
            {loading ? (
              <>
                <span
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                />
                {t("processing")}
              </>
            ) : (
              (confirmLabel ?? t("confirm"))
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
