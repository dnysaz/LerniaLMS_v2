"use client";

import { Icon, type IconName } from "@/components/ui/Icon";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type React from "react";

export interface ActionButtonProps {
  icon: IconName;
  onClick: () => void;
  variant?: "outline" | "default";
  disabled?: boolean;
  title?: string;
  className?: string;
  children?: React.ReactNode;
}

export function ActionButton({
  icon,
  onClick,
  variant = "default",
  disabled = false,
  title,
  className = "",
  children,
}: ActionButtonProps) {
  const variantClass = variant === "outline" ? "btn-o" : "btn-p";
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`btn ${variantClass} inline-flex items-center gap-2 px-4 py-2.5 text-sm disabled:opacity-60 ${className}`}
      disabled={disabled}
    >
      <Icon name={icon} className="h-4 w-4" />
      {children}
    </button>
  );
}

/**
 * info: neutral information, warning: something needs attention, danger: the
 * action is blocked (for example a full quota) or the state is an error.
 */
export type HintTone = "info" | "warning" | "danger";

const HINT_TONES: Record<
  HintTone,
  { box: string; icon: string; name: "inbox" | "alert" }
> = {
  info: {
    box: "border-blue-500/20 bg-blue-500/5",
    icon: "text-blue-600 dark:text-blue-400",
    name: "inbox",
  },
  warning: {
    box: "border-amber-500/30 bg-amber-500/10",
    icon: "text-amber-600 dark:text-amber-400",
    name: "alert",
  },
  danger: {
    box: "border-red-500/30 bg-red-500/10",
    icon: "text-red-600 dark:text-red-400",
    name: "alert",
  },
};

export function EmptyHint({
  children,
  tone = "info",
}: {
  children?: React.ReactNode;
  tone?: HintTone;
}) {
  if (!children) return null;
  const style = HINT_TONES[tone];

  return (
    <div
      role={tone === "info" ? "note" : "alert"}
      className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm text-foreground/90 ${style.box}`}
    >
      <Icon
        name={style.name}
        className={`mt-0.5 h-4 w-4 shrink-0 ${style.icon}`}
      />
      <p className="leading-5">{children}</p>
    </div>
  );
}

export interface FormFieldProps {
  label: string;
  value?: string;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  type?: string;
  hint?: string;
  className?: string;
  children?: React.ReactNode;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  name?: string;
  min?: string | number;
  max?: string | number;
  step?: string | number;
}

export function FormField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  hint,
  className = "",
  children,
  disabled,
  readOnly,
  required,
  name,
  min,
  max,
  step,
}: FormFieldProps) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-2.5 block text-sm font-medium">{label}{required ? " *" : ""}</span>
      {children ?? (
        <input
          type={type}
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          required={required}
          min={min}
          max={max}
          step={step}
          className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-60"
        />
      )}
      {hint ? <span className="mt-2 block text-xs leading-relaxed text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

export interface PasswordFieldProps {
  label: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  hint?: string;
  autoComplete?: string;
  disabled?: boolean;
  children?: ReactNode;
}

export function PasswordField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  autoComplete = "current-password",
  disabled,
  children,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const t = useTranslations("common");

  return (
    <label className="block">
      <span className="mb-2.5 block text-sm font-medium">{label}</span>
      <div className="relative">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          className="h-12 w-full rounded-xl border border-line bg-surface px-4 pr-12 text-sm outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-60"
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          disabled={disabled}
          aria-label={visible ? t("hidePassword") : t("showPassword")}
          title={visible ? t("hidePassword") : t("showPassword")}
          className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-mute transition hover:bg-alt hover:text-ink disabled:opacity-60"
        >
          <Icon name={visible ? "eyeOff" : "eye"} className="h-4 w-4" />
        </button>
      </div>
      {children}
      {hint ? (
        <span className="mt-2 block text-xs leading-relaxed text-muted-foreground">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

export interface FormSelectOption {
  value: string;
  label: string;
}

export interface FormSelectProps {
  label: string;
  options: FormSelectOption[];
  value?: string;
  onChange?: (event: React.ChangeEvent<HTMLSelectElement>) => void;
  hint?: string;
  className?: string;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  children?: React.ReactNode;
}

export function FormSelect({
  label,
  options,
  value,
  onChange,
  hint,
  className = "",
  disabled,
  required,
  name,
  children,
}: FormSelectProps) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-2.5 block text-sm font-medium">{label}{required ? " *" : ""}</span>
      {children ?? (
        <select
          name={name}
          value={value}
          onChange={onChange}
          disabled={disabled}
          required={required}
          className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-60"
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      )}
      {hint ? <span className="mt-2 block text-xs leading-relaxed text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

export interface FormTextareaProps {
  label: string;
  value?: string;
  onChange?: (event: React.ChangeEvent<HTMLTextAreaElement>) => void;
  hint?: string;
  placeholder?: string;
  rows?: number;
  className?: string;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  name?: string;
  children?: React.ReactNode;
}

export function FormTextarea({
  label,
  value,
  onChange,
  hint,
  placeholder,
  rows = 4,
  className = "",
  disabled,
  readOnly,
  required,
  name,
  children,
}: FormTextareaProps) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-2 block text-sm font-medium">{label}{required ? " *" : ""}</span>
      {children ?? (
        <textarea
          name={name}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          rows={rows}
          disabled={disabled}
          readOnly={readOnly}
          required={required}
          className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-60"
        />
      )}
      {hint ? (
        <span className="mt-2 block rounded-lg bg-alt/60 px-3 py-2 text-[11px] leading-relaxed text-mute">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

export interface ToolbarProps {
  placeholder?: string;
  value?: string;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  children?: React.ReactNode;
  className?: string;
}

export function Toolbar({ placeholder, value, onChange, children, className = "" }: ToolbarProps) {
  return (
    <div className={`flex flex-wrap items-center gap-2 border-b border-line px-5 py-3 ${className}`}>
      {onChange !== undefined || placeholder !== undefined ? (
        <input
          type="search"
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          className="h-9 min-w-[220px] flex-1 rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:ring-2 focus:ring-brand/30"
        />
      ) : null}
      {children}
    </div>
  );
}

export interface RowActionsProps {
  onEdit?: boolean;
  onDelete?: boolean;
  onReset?: boolean;
  onEditClick?: () => void | Promise<void>;
  onDeleteClick?: () => void | Promise<void>;
  onResetClick?: () => void | Promise<void>;
  editLabel?: string;
  deleteLabel?: string;
  resetLabel?: string;
  extraActions?: React.ReactNode;
}

export function RowActions({
  onEdit,
  onDelete,
  onReset,
  onEditClick,
  onDeleteClick,
  onResetClick,
  editLabel,
  deleteLabel,
  resetLabel,
  extraActions,
}: RowActionsProps) {
  const showReset = onResetClick && onReset !== false;
  const showEdit = onEditClick && onEdit !== false;
  const showDelete = onDeleteClick && onDelete !== false;
  return (
    <div className="flex items-center justify-end gap-1.5">
      {extraActions}
      {showReset ? (
        <button type="button" className="btn btn-o px-2 py-1.5 text-xs" title={resetLabel} onClick={onResetClick}>
          <Icon name="shield" className="h-3.5 w-3.5" />
        </button>
      ) : null}
      {showEdit ? (
        <button type="button" className="btn btn-o px-2 py-1.5 text-xs" title={editLabel} onClick={onEditClick}>
          <Icon name="edit" className="h-3.5 w-3.5" />
        </button>
      ) : null}
      {showDelete ? (
        <button type="button" className="btn btn-o px-2 py-1.5 text-xs text-red-500" title={deleteLabel} onClick={onDeleteClick}>
          <Icon name="trash" className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}

export function Pager({ range }: { range?: string }) {
  const t = useTranslations("common");

  return <div className="px-5 py-3 text-xs text-muted-foreground">{range ?? t("noResults")}</div>;
}

export function TableShell({ children, minWidth }: { children: React.ReactNode; minWidth?: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm" style={minWidth ? { minWidth } : undefined}>
        {children}
      </table>
    </div>
  );
}

export function Tabs({ defaultValue: _defaultValue, children }: { defaultValue?: string; children?: React.ReactNode }) {
  return <div>{children}</div>;
}

export function ToggleRow({
  label,
  checked,
  onChange,
  hint,
  description,
}: {
  label: string;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  hint?: string;
  description?: string;
}) {
  const supportingText = description ?? hint;

  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-line bg-surface px-4 py-3 transition-colors hover:bg-alt/40">
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        {supportingText ? (
          <span className="mt-0.5 block text-xs leading-relaxed text-mute">
            {supportingText}
          </span>
        ) : null}
      </span>
      <span className="relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange?.(event.target.checked)}
          className="peer sr-only"
        />
        <span className="absolute inset-0 rounded-full bg-line transition-colors peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-brand/30 peer-focus-visible:ring-offset-2" />
        <span className="absolute left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}
