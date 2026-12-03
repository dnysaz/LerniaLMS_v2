"use client";

import { useCallback, useEffect, useState } from "react";

import { boardApi, type BoardNote } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

import { Badge, SectionCard } from "./Primitives";

function formatWhen(value: string): string {
  return new Date(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function linkify(text: string) {
  const parts = text.split(/(https?:\/\/[^\s]+|www\.[^\s]+)/g);

  return parts.map((part, index) => {
    if (/^https?:\/\//.test(part) || /^www\./.test(part)) {
      const href = part.startsWith("www.") ? `https://${part}` : part;
      return (
        <a
          key={index}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-brand underline underline-offset-2 break-words"
        >
          {part}
        </a>
      );
    }

    return part;
  });
}

type ClassBoardProps = {
  classId: string;
  canEdit: boolean;
};

export function ClassBoard({ classId, canEdit }: ClassBoardProps) {
  const { accessToken: token } = useAuth();
  const [notes, setNotes] = useState<BoardNote[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [posting, setPosting] = useState(false);
  const [editing, setEditing] = useState<{ id: string; content: string } | null>(
    null,
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<BoardNote | null>(null);

  const load = useCallback(async () => {
    if (!token || !classId) return;
    try {
      const result = await boardApi.list(token, classId);
      setNotes(result.items);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Failed to load the board.",
      );
      setNotes([]);
    }
  }, [classId, token]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!notes) return;
    const hash = window.location.hash;
    if (!hash.startsWith("#note-")) return;
    const element = document.getElementById(hash.slice(1));
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [notes]);

  const postNote = async () => {
    if (!token || !content.trim()) return;
    setPosting(true);
    setError(null);
    setNotice(null);
    try {
      await boardApi.create(token, {
        classId,
        content: content.trim(),
      });
      setContent("");
      setNotice("Note posted. Every student in this class was notified.");
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Failed to post the note.",
      );
    } finally {
      setPosting(false);
    }
  };

  const saveEdit = async () => {
    if (!token || !editing || !editing.content.trim()) return;
    setBusyId(editing.id);
    setError(null);
    try {
      await boardApi.update(token, editing.id, {
        content: editing.content.trim(),
      });
      setEditing(null);
      setNotice("Note updated.");
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Failed to update the note.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const togglePin = async (note: BoardNote) => {
    if (!token) return;
    setBusyId(note.id);
    setError(null);
    try {
      await boardApi.update(token, note.id, { pinned: !note.pinned });
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Failed to pin the note.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const removeNote = async (note: BoardNote) => {
    if (!token) return;
    setBusyId(note.id);
    setError(null);
    try {
      await boardApi.remove(token, note.id);
      setNotice("Note deleted.");
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Failed to delete the note.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const copyLink = async (note: BoardNote) => {
    const url = `${window.location.origin}/student/classes/${classId}#note-${note.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(note.id);
      setNotice("Share link copied.");
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setError("Could not copy the link. Copy it from your browser instead.");
    }
  };

  return (
    <>
    <SectionCard
      title="Digital board"
      description={
        canEdit
          ? "Write anything for this class. Students see it and get a notification."
          : "Notes from your teacher. New notes also appear in your notifications."
      }
    >
      {error ? (
        <p
          role="alert"
          className="mb-3 rounded-xl border border-red-500/25 bg-red-500/8 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="mb-3 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
        >
          {notice}
        </p>
      ) : null}

      {canEdit ? (
        <div className="mb-5 rounded-2xl border border-line bg-surface p-4">
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            rows={7}
            placeholder="Write a note, reminder, link, or anything the class should see…"
            className="board-input min-h-40 w-full resize-y border-0 bg-transparent text-sm leading-6 outline-none placeholder:text-mute"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            <p className="text-[11px] text-mute">
              Everyone in this class can read it.
            </p>
            <button
              type="button"
              onClick={() => void postNote()}
              disabled={posting || !content.trim()}
              className="btn btn-p px-4 py-2 text-xs disabled:opacity-50"
            >
              {posting ? "Posting…" : "Post note"}
            </button>
          </div>
        </div>
      ) : null}

      {notes === null ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-32 animate-pulse rounded-2xl bg-alt" />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line px-4 py-10 text-center">
          <p className="text-sm font-bold">The board is empty</p>
          <p className="mt-1 text-xs text-mute">
            {canEdit
              ? "Write the first note above."
              : "Your teacher has not posted anything yet."}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {notes.map((note) => {
            const isEditing = editing?.id === note.id;
            return (
              <article
                key={note.id}
                id={`note-${note.id}`}
                className={`flex scroll-mt-28 flex-col rounded-2xl border border-line bg-surface p-4 ${
                  busyId === note.id ? "opacity-70" : ""
                }`}
              >
                {isEditing && editing ? (
                  <div className="space-y-2">
                    <textarea
                      value={editing.content}
                      onChange={(event) =>
                        setEditing({ ...editing, content: event.target.value })
                      }
                      rows={6}
                      className="board-input min-h-32 w-full resize-y rounded-lg border border-line bg-bg px-2 py-1.5 text-xs leading-5 outline-none"
                    />
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void saveEdit()}
                        disabled={busyId === note.id || !editing.content.trim()}
                        className="btn btn-p px-3 py-1.5 text-[11px] disabled:opacity-50"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(null)}
                        className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-mute hover:bg-alt"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {note.pinned ? (
                      <div className="mb-2">
                        <Badge tone="brand">Pinned</Badge>
                      </div>
                    ) : null}

                    <p className="flex-1 whitespace-pre-wrap break-words text-sm leading-6">
                      {linkify(note.content)}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-[11px] text-mute">
                      <span className="truncate">
                        {note.authorName ?? "Teacher"} · {formatWhen(note.createdAt)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void copyLink(note)}
                          className="rounded-md px-1.5 py-1 font-bold hover:bg-alt"
                        >
                          {copiedId === note.id ? "Copied" : "Share"}
                        </button>
                        {canEdit ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void togglePin(note)}
                              className="rounded-md px-1.5 py-1 font-bold hover:bg-alt"
                            >
                              {note.pinned ? "Unpin" : "Pin"}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEditing({
                                  id: note.id,
                                  content: note.content,
                                })
                              }
                              className="rounded-md px-1.5 py-1 font-bold hover:bg-alt"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirming(note)}
                              className="rounded-md px-1.5 py-1 font-bold text-red-600 hover:bg-alt dark:text-red-400"
                            >
                              Delete
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </SectionCard>

      <ConfirmModal
        open={confirming !== null}
        variant="danger"
        title="Delete this note?"
        description="This note will be removed from the class board for everyone in the class and cannot be restored."
        confirmLabel="Delete note"
        loading={confirming !== null && busyId === confirming.id}
        onClose={() => {
          if (!confirming || busyId !== confirming.id) setConfirming(null);
        }}
        onConfirm={async () => {
          if (!confirming) return;
          await removeNote(confirming);
          setConfirming(null);
        }}
      />
    </>
  );
}
