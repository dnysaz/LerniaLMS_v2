"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { createPortal } from "react-dom";

export type FormModalSize = "md" | "lg" | "xl";

const SIZE_CLASS: Record<FormModalSize, string> = {
  md: "max-w-2xl",
  lg: "max-w-4xl",
  xl: "max-w-6xl",
};

type FormModalProps = {
  open: boolean;
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  size?: FormModalSize;
  cancelLabel?: string;
  submitLabel?: string;
  submitting?: boolean;
  onSubmit?: () => void | Promise<void>;
  draftSavedLabel?: string;
  inline?: boolean;
  extraActions?: ReactNode;
};

export function FormModal({
  open,
  title,
  description,
  onClose,
  children,
  size = "lg",
  cancelLabel,
  submitLabel,
  submitting = false,
  onSubmit,
  draftSavedLabel,
  inline = false,
  extraActions,
}: FormModalProps) {
  const t = useTranslations("common");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open || inline) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open, inline]);

  if (!open) {
    return null;
  }

  if (!inline && !mounted) {
    return null;
  }

  const panel = (
    <div
      role={inline ? undefined : "dialog"}
      aria-modal={inline ? undefined : "true"}
      aria-labelledby="form-modal-title"
      className={
        inline
          ? "relative flex w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface"
          : `relative z-10 flex w-full ${SIZE_CLASS[size]} max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-xl ring-1 ring-black/5`
      }
    >
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
        <div className="min-w-0">
          <h2 id="form-modal-title" className="text-lg font-bold">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 text-sm text-mute">{description}</p>
          ) : null}
        </div>
        <button
          type="button"
          aria-label={inline ? t("back") : t("close")}
          onClick={onClose}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-line text-mute transition-colors hover:border-brand hover:text-brand"
        >
          <span className="text-lg leading-none">×</span>
        </button>
      </div>

      <div
        className={
          inline
            ? "px-6 py-6"
            : "flex-1 overflow-y-auto px-6 py-6"
        }
      >
        {children}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-6 py-4">
        <p className="text-xs text-mute">{draftSavedLabel ?? ""}</p>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {extraActions}
          <button
            type="button"
            onClick={onClose}
            className="btn btn-o px-4 py-2.5 text-sm"
          >
            {cancelLabel ?? t("cancel")}
          </button>
          {onSubmit ? (
            <button
              type="button"
              onClick={() => void onSubmit()}
              disabled={submitting}
              className="btn btn-p px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? t("saving") : (submitLabel ?? t("save"))}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );

  if (inline) {
    return <div className="w-full">{panel}</div>;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
      role="presentation"
    >
      <div aria-hidden="true" className="fixed inset-0 bg-[#0d1220]/45" />
      {panel}
    </div>,
    document.body,
  );
}
