"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

import { idCodesApi, type IdCodeRole } from "@/lib/api";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { FormModal } from "@/components/ui/FormModal";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { EmptyHint } from "./PageKit";

export type IdPartKind = "seq" | "year" | "class" | "text" | "join";

export type IdPart = {
  id: string;
  kind: IdPartKind;
  text: string;
  width: number;
};

let partCounter = 0;

function makePart(kind: IdPartKind, text = ""): IdPart {
  partCounter += 1;
  return {
    id: "part-" + partCounter,
    kind,
    text: kind === "text" && !text ? "AB" : text,
    width: 3,
  };
}

const JOIN_CHARS = ["-", ".", "/", " ", "_"];

/** Splits a saved pattern into parts the builder can edit. */
export function parsePatternToParts(pattern: string): IdPart[] {
  const value = (pattern || "").trim();
  if (!value) return [];

  const parts: IdPart[] = [];
  const tokenPattern = /\{(seq(?::(\d{1,2}))?|year|class)\}/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  const pushLiteral = (literal: string) => {
    if (!literal) return;
    if (/^[\s\-./_]+$/.test(literal)) {
      for (const ch of literal) parts.push(makePart("join", ch));
    } else {
      parts.push(makePart("text", literal));
    }
  };

  while ((match = tokenPattern.exec(value)) !== null) {
    pushLiteral(value.slice(cursor, match.index));
    const token = match[1] ?? "";
    if (token.startsWith("seq")) {
      const part = makePart("seq");
      part.width = match[2] ? Number(match[2]) : 3;
      parts.push(part);
    } else if (token === "year") {
      parts.push(makePart("year"));
    } else {
      parts.push(makePart("class"));
    }
    cursor = match.index + match[0].length;
  }
  pushLiteral(value.slice(cursor));

  return parts;
}

export function patternFromParts(parts: IdPart[]): string {
  return parts
    .map((part) => {
      if (part.kind === "seq") {
        return part.width === 3 ? "{seq}" : "{seq:" + part.width + "}";
      }
      if (part.kind === "year") return "{year}";
      if (part.kind === "class") return "{class}";
      return part.text;
    })
    .join("");
}

export function previewIdPattern(pattern: string): string | null {
  const value = (pattern || "").trim();
  if (!value) return null;
  return value
    .replace(/\{class\}/g, "7A")
    .replace(/\{year\}/g, String(new Date().getFullYear()))
    .replace(/\{seq(?::(\d{1,2}))?\}/g, (_match, width?: string) =>
      String(1).padStart(Number(width ?? 3), "0"),
    );
}

function countSeq(parts: IdPart[]): number {
  return parts.filter((part) => part.kind === "seq").length;
}

type IdPatternBuilderModalProps = {
  open: boolean;
  token: string | null;
  studentPattern: string;
  teacherPattern: string;
  onClose: () => void;
  onSaved: (student: string, teacher: string) => void;
};

export function IdPatternBuilderModal({
  open,
  token,
  studentPattern,
  teacherPattern,
  onClose,
  onSaved,
}: IdPatternBuilderModalProps) {
  const t = useTranslations("dashboard.profile");
  const toast = useToast();
  const [tab, setTab] = useState<IdCodeRole>("student");
  const [studentParts, setStudentParts] = useState<IdPart[]>([]);
  const [teacherParts, setTeacherParts] = useState<IdPart[]>([]);
  const [builderError, setBuilderError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab("student");
    setStudentParts(parsePatternToParts(studentPattern));
    setTeacherParts(parsePatternToParts(teacherPattern));
    setBuilderError("");
    setConfirmOpen(false);
  }, [open, studentPattern, teacherPattern]);

  const activeParts = tab === "student" ? studentParts : teacherParts;
  const hasSeq = countSeq(activeParts) > 0;
  const activePattern = patternFromParts(activeParts);
  const busy = saving || applying;

  function setActiveParts(next: IdPart[]) {
    if (tab === "student") setStudentParts(next);
    else setTeacherParts(next);
  }

  function partLabel(kind: IdPartKind): string {
    switch (kind) {
      case "seq":
        return t("partNumber");
      case "year":
        return t("partYear");
      case "class":
        return t("partClass");
      case "join":
        return t("partSeparator");
      default:
        return t("partText");
    }
  }

  function addPart(kind: IdPartKind, text = "") {
    if (kind === "seq" && hasSeq) return;
    setActiveParts([...activeParts, makePart(kind, text)]);
    setBuilderError("");
  }

  function updatePart(id: string, patch: Partial<IdPart>) {
    setActiveParts(
      activeParts.map((part) => (part.id === id ? { ...part, ...patch } : part)),
    );
  }

  function removePart(id: string) {
    setActiveParts(activeParts.filter((part) => part.id !== id));
  }

  function movePart(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= activeParts.length) return;
    const next = [...activeParts];
    const current = next[index];
    const targetPart = next[target];
    if (!current || !targetPart) return;
    next[index] = targetPart;
    next[target] = current;
    setActiveParts(next);
  }

  function validateDrafts(): boolean {
    const pairs: Array<[IdPart[], string]> = [
      [studentParts, patternFromParts(studentParts)],
      [teacherParts, patternFromParts(teacherParts)],
    ];
    for (const [parts, pattern] of pairs) {
      if (pattern && countSeq(parts) !== 1) {
        setBuilderError(t("seqRequired"));
        return false;
      }
    }
    return true;
  }

  async function persist(): Promise<void> {
    if (!token) throw new Error(t("failedToSaveProfile"));
    const student = patternFromParts(studentParts);
    const teacher = patternFromParts(teacherParts);
    await idCodesApi.savePattern(token, "student", student || null);
    await idCodesApi.savePattern(token, "teacher", teacher || null);
    onSaved(student, teacher);
  }

  async function handleSave() {
    if (!token || busy) return;
    if (!validateDrafts()) return;
    setSaving(true);
    setBuilderError("");
    try {
      await persist();
      toast.success(t("idBuilderSaved"));
      onClose();
    } catch (e: any) {
      setBuilderError(e?.message ?? t("failedToSaveProfile"));
    } finally {
      setSaving(false);
    }
  }

  function openConfirm() {
    if (busy) return;
    if (!validateDrafts()) return;
    if (!activePattern) {
      setBuilderError(t("seqRequired"));
      return;
    }
    setConfirmOpen(true);
  }

  async function handleSaveAndApply() {
    if (!token || applying) return;
    setApplying(true);
    setBuilderError("");
    try {
      await persist();
      const count = await idCodesApi.apply(token, tab);
      toast.success(t("idPatternApplied", { count }));
      setConfirmOpen(false);
      onClose();
    } catch (e: any) {
      setBuilderError(e?.message ?? t("failedToSaveProfile"));
      setConfirmOpen(false);
    } finally {
      setApplying(false);
    }
  }

  const pillClass =
    "btn btn-o px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50";
  const inputClass =
    "h-10 rounded-lg border border-line bg-surface px-3 text-sm outline-none focus:ring-2 focus:ring-brand/30";

  return (
    <>
      <FormModal
        open={open}
        title={t("idBuilderTitle")}
        description={t("idBuilderDescription")}
        onClose={() => {
          if (!busy) onClose();
        }}
        submitLabel={t("saveIdPattern")}
        submitting={saving}
        onSubmit={handleSave}
        extraActions={
          <button
            type="button"
            className="btn btn-o px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
            onClick={openConfirm}
            disabled={busy || !activePattern}
          >
            {t("saveAndApply")}
          </button>
        }
      >
        <div className="grid gap-5">
          <div role="tablist" aria-label={t("idBuilderTitle")} className="flex gap-2">
            {(
              [
                { value: "student", label: t("idBuilderStudentTab") },
                { value: "teacher", label: t("idBuilderTeacherTab") },
              ] as const
            ).map((option) => {
              const active = tab === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTab(option.value);
                    setBuilderError("");
                  }}
                  className={
                    active
                      ? "rounded-xl border border-brand bg-brand/10 px-4 py-2.5 text-sm font-semibold text-brand"
                      : "rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-mute hover:bg-alt hover:text-ink"
                  }
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3">
            <p className="text-sm font-medium">{t("addPart")}</p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={pillClass}
                onClick={() => addPart("seq")}
                disabled={hasSeq}
                title={hasSeq ? t("seqRequired") : undefined}
              >
                + {t("partNumber")}
              </button>
              <button type="button" className={pillClass} onClick={() => addPart("year")}>
                + {t("partYear")}
              </button>
              <button
                type="button"
                className={pillClass}
                onClick={() => addPart("class")}
                disabled={tab === "teacher"}
                title={tab === "teacher" ? t("partClass") : undefined}
              >
                + {t("partClass")}
              </button>
              <button type="button" className={pillClass} onClick={() => addPart("text")}>
                + {t("partText")}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-mute">{t("separator")}:</span>
              {JOIN_CHARS.map((ch) => (
                <button
                  key={ch === " " ? "space" : ch}
                  type="button"
                  className={pillClass}
                  onClick={() => addPart("join", ch)}
                >
                  + {ch === " " ? "␣" : ch}
                </button>
              ))}
            </div>
          </div>

          {activeParts.length === 0 ? (
            <EmptyHint tone="info">{t("noPatternYet")}</EmptyHint>
          ) : (
            <div className="grid gap-2">
              {activeParts.map((part, index) => (
                <div
                  key={part.id}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-line px-3 py-2"
                >
                  <span className="min-w-28 text-sm font-semibold">
                    {partLabel(part.kind)}
                  </span>
                  {part.kind === "seq" ? (
                    <label className="flex items-center gap-2 text-xs text-mute">
                      {t("digits")}
                      <select
                        aria-label={t("digits")}
                        value={String(part.width)}
                        onChange={(e) =>
                          updatePart(part.id, { width: Number(e.target.value) })
                        }
                        className={inputClass}
                      >
                        {[1, 2, 3, 4, 5, 6].map((width) => (
                          <option key={width} value={width}>
                            {width}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  {part.kind === "text" || part.kind === "join" ? (
                    <input
                      aria-label={part.kind === "text" ? t("fixedText") : t("separator")}
                      value={part.text}
                      onChange={(e) => updatePart(part.id, { text: e.target.value })}
                      className={inputClass + " w-36"}
                    />
                  ) : null}
                  <span className="ml-auto flex items-center gap-1">
                    <button
                      type="button"
                      className="btn btn-o px-2 py-1.5 text-xs disabled:opacity-50"
                      onClick={() => movePart(index, -1)}
                      disabled={index === 0}
                      aria-label={t("movePartLeft")}
                      title={t("movePartLeft")}
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      className="btn btn-o px-2 py-1.5 text-xs disabled:opacity-50"
                      onClick={() => movePart(index, 1)}
                      disabled={index === activeParts.length - 1}
                      aria-label={t("movePartRight")}
                      title={t("movePartRight")}
                    >
                      ›
                    </button>
                    <button
                      type="button"
                      className="btn btn-o px-2 py-1.5 text-xs text-red-500"
                      onClick={() => removePart(part.id)}
                      aria-label={t("removePart")}
                      title={t("removePart")}
                    >
                      <Icon name="trash" className="h-4 w-4" />
                    </button>
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeParts.length > 0 && !hasSeq ? (
            <EmptyHint tone="warning">{t("seqRequired")}</EmptyHint>
          ) : null}

          <div className="grid gap-1 rounded-xl bg-alt px-4 py-3 text-xs text-mute">
            <span>{t("builtPattern")}</span>
            <code className="text-sm font-semibold text-ink">
              {activePattern || t("idPatternEmptyHint")}
            </code>
            <span className="mt-1">
              {t("idPatternPreview")}:{" "}
              <code className="font-semibold text-ink">
                {previewIdPattern(activePattern) || "—"}
              </code>
            </span>
          </div>

          {builderError ? (
            <p role="alert" className="text-sm text-red-500">
              {builderError}
            </p>
          ) : null}
        </div>
      </FormModal>

      {confirmOpen ? (
        <ConfirmModal
          open
          variant="warning"
          title={t("applyPatternTitle")}
          description={t("saveAndApplyDescription")}
          confirmLabel={t("applyNowConfirm")}
          loading={applying}
          onClose={() => {
            if (!applying) setConfirmOpen(false);
          }}
          onConfirm={handleSaveAndApply}
        />
      ) : null}
    </>
  );
}
