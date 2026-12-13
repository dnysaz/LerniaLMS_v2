"use client";

// Page help button: one floating (i) button per dashboard page.
//
// Rules (keep in sync with src/help-docs/helpDocs.md):
// - The slug comes only from the pathname (or an explicit slug prop for
//   pages outside the dashboard shell, e.g. /notifications). Never from a
//   translated page title.
// - The route map in @/lib/helpDocs sends every known route to one
//   { area, page } pair. Detail pages reuse their parent page
//   (e.g. /app/students/123 -> students, /app/curriculum/1/edit ->
//   curriculum), so their help article is the parent article.
// - If the pathname is not in the map, the button is not rendered at all.
// - If the route is mapped but no .md file exists yet for the active
//   locale (en is tried next), the modal shows the "not written yet"
//   message instead of an article. So a mapped page always shows the
//   button; only unmapped routes hide it.
// - Help text lives in src/help-docs/{locale}/{area}/{page}.md and is
//   served by /api/help/[area]/[...page] (login required, read from disk
//   on each request). Files are never placed in public/.
// - Articles link to other pages with paths, for example
//   [Classes](/app/classes). MarkdownText marks those links with
//   data-help-link, and a click closes the modal and routes inside the
//   app, so the reader can continue on the target page.
// - To add help for a new page: add the .md files and one map entry,
//   then rebuild the web app. Editing an existing .md needs no rebuild.

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";

import { Icon } from "@/components/ui/Icon";
import { FormModal } from "@/components/ui/FormModal";
import { MarkdownText } from "@/components/ui/MarkdownText";
import { useAuth } from "@/lib/auth";
import { resolveHelpDoc } from "@/lib/helpDocs";

type PageHelpButtonProps = {
  /** Modal heading. Defaults are not taken from titles; slug is from the path. */
  title: string;
  /** Explicit slug for pages outside the dashboard shell (e.g. "notifications"). */
  slug?: string;
};

type LoadState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "loaded"; markdown: string }
  | { status: "missing" }
  | { status: "failed" };

export function PageHelpButton({ title, slug }: PageHelpButtonProps) {
  const t = useTranslations("shell");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { accessToken } = useAuth();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<LoadState>({ status: "idle" });
  const loadedForRef = useRef<string | null>(null);

  const resolved = resolveHelpDoc(slug ?? pathname ?? "");

  // Reset the cached article when the page (or language) changes, so the
  // modal never shows the previous page's text.
  useEffect(() => {
    loadedForRef.current = null;
    setState({ status: "idle" });
    setOpen(false);
  }, [resolved?.area, resolved?.page, locale]);
  if (!resolved) {
    return null;
  }

  async function handleOpen() {
    setOpen(true);
    const key = `${resolved!.area}/${resolved!.page}:${locale}`;
    if (loadedForRef.current === key && state.status === "loaded") return;
    setState({ status: "loading" });
    try {
      const res = await fetch(
        `/api/help/${resolved!.area}/${resolved!.page}?locale=${encodeURIComponent(locale)}`,
        {
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
          cache: "no-store",
        },
      );
      if (res.status === 404) {
        loadedForRef.current = key;
        setState({ status: "missing" });
        return;
      }
      if (!res.ok) {
        setState({ status: "failed" });
        return;
      }
      loadedForRef.current = key;
      setState({ status: "loaded", markdown: await res.text() });
    } catch {
      setState({ status: "failed" });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleOpen()}
        aria-label={t("help.buttonLabel")}
        title={t("help.buttonLabel")}
        className="fixed bottom-5 right-5 z-[90] grid h-12 w-12 place-items-center rounded-full bg-brand text-onb shadow-lg ring-1 ring-black/10 transition-transform hover:scale-105"
      >
        <Icon name="info" className="h-6 w-6" />
      </button>

      <FormModal
        open={open}
        title={title}
        description={t("help.modalDescription")}
        onClose={() => setOpen(false)}
        cancelLabel={t("help.close")}
        size="lg"
      >
        {state.status === "loading" || state.status === "idle" ? (
          <p className="text-sm text-mute">{t("help.loading")}</p>
        ) : state.status === "failed" ? (
          <p className="text-sm text-danger">{t("help.failed")}</p>
        ) : state.status === "missing" ? (
          <p className="text-sm text-mute">{t("help.notYet")}</p>
        ) : (
          // A link to another page in the guide closes the modal and opens
          // that page, so the reader can continue there.
          <div
            onClickCapture={(event) => {
              const anchor = (event.target as HTMLElement).closest(
                "a[data-help-link]",
              );
              if (!anchor) return;
              event.preventDefault();
              setOpen(false);
              router.push(anchor.getAttribute("href") ?? "/");
            }}
          >
            <MarkdownText markdown={state.markdown} />
          </div>
        )}
      </FormModal>
    </>
  );
}
