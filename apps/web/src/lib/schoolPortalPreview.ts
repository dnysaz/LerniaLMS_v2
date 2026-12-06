export type SchoolPortalPreviewDraft = {
  name: string;
  slug: string;
  title: string;
  description: string;
  logoUrl: string | null;
  heroBgUrl: string | null;
  themeColor: string;
  heroText: string;
  footerText: string;
  email: string;
  phone: string;
  address: string;
  savedAt: number;
};

const DRAFT_KEY = "lernia.schoolPortalPreview";

export function writeSchoolPortalPreview(
  draft: Omit<SchoolPortalPreviewDraft, "savedAt">,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ ...draft, savedAt: Date.now() }),
    );
  } catch {
    // localStorage may be blocked or full; the preview page handles missing drafts.
  }
}

export function readSchoolPortalPreview(): SchoolPortalPreviewDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SchoolPortalPreviewDraft> | null;
    if (!parsed || typeof parsed !== "object") return null;

    const stringOrNull = (value: unknown) => {
      const text = typeof value === "string" ? value : "";
      return text.length > 0 ? text : null;
    };
    const stringOrEmpty = (value: unknown) =>
      typeof value === "string" ? value : "";

    return {
      name: stringOrEmpty(parsed.name),
      slug: stringOrEmpty(parsed.slug),
      title: stringOrEmpty(parsed.title),
      description: stringOrEmpty(parsed.description),
      logoUrl: stringOrNull(parsed.logoUrl),
      heroBgUrl: stringOrNull(parsed.heroBgUrl),
      themeColor: stringOrEmpty(parsed.themeColor) || "#2548f5",
      heroText: stringOrEmpty(parsed.heroText),
      footerText: stringOrEmpty(parsed.footerText),
      email: stringOrEmpty(parsed.email),
      phone: stringOrEmpty(parsed.phone),
      address: stringOrEmpty(parsed.address),
      savedAt: typeof parsed.savedAt === "number" ? parsed.savedAt : 0,
    };
  } catch {
    return null;
  }
}
