/**
 * Shared helpers for course material links.
 *
 * Instructors paste the link they copied from Canva, Google Drive, YouTube or
 * any other site. Those "share" links often cannot be rendered in an iframe as
 * they are, so every link is normalised here into:
 *
 * - `url`     the canonical link that is stored with the material,
 * - `embedUrl` the URL that can be rendered inside an iframe (or `null` when
 *              the link can only be opened in a new tab).
 *
 * The resolver is shared by the API (so stored materials are always canonical)
 * and by the web app (so the create form can preview the result immediately).
 */

export const MATERIAL_TYPES = [
  "PDF",
  "GOOGLE_DRIVE",
  "YOUTUBE",
  "CANVA",
  "LINK",
] as const;

export type MaterialType = (typeof MATERIAL_TYPES)[number];

export type EmbedProvider =
  | "pdf"
  | "google-drive"
  | "youtube"
  | "canva"
  | "link";

export type ResolvedMaterialLink = {
  provider: EmbedProvider;
  /** Link stored with the material. */
  url: string;
  /** Link that can be used in an iframe. `null` means open in a new tab. */
  embedUrl: string | null;
  /** `true` when the material is meant to be opened outside an iframe. */
  external: boolean;
  /** Non-blocking hints shown to the person creating the material. */
  warnings: string[];
  /** Blocking problem. When present the material should not be saved. */
  error?: string;
};

export const MATERIAL_TYPE_LABEL: Record<MaterialType, string> = {
  PDF: "PDF file",
  GOOGLE_DRIVE: "Google Drive",
  YOUTUBE: "YouTube",
  CANVA: "Canva",
  LINK: "Web link",
};

export const PROVIDER_LABEL: Record<EmbedProvider, string> = {
  pdf: "PDF",
  "google-drive": "Google Drive",
  youtube: "YouTube",
  canva: "Canva",
  link: "Web link",
};

/** Canva error shown whenever a link cannot be turned into an embed. */
const CANVA_HELP =
  "Open the design in Canva → Share → See all → Embed, copy the smart embed link (canva.com/design/…) and paste it here.";

const CANVA_TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "fbclid",
  "gclid",
  "si",
  "share",
  "ref",
]);

const CANVA_MODES = new Set([
  "view",
  "watch",
  "edit",
  "present",
  "embed",
  "play",
]);

/**
 * Guess the material type from a pasted URL. Returns `null` when the link is
 * from an unknown site, in which case the explicitly selected type is kept.
 */
export function detectMaterialType(url: string): MaterialType | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (isDataPdfUrl(trimmed)) return "PDF";

  const parsed = parseUrl(trimmed);
  if (!parsed) return null;

  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
  if (isCanvaHost(host)) return "CANVA";
  if (isYouTubeHost(host)) return "YOUTUBE";
  if (isGoogleDriveHost(host)) return "GOOGLE_DRIVE";
  return null;
}

/**
 * Normalise a course material link so it can be stored and rendered reliably.
 */
export function resolveMaterialLink(input: {
  url: string;
  type?: MaterialType;
}): ResolvedMaterialLink {
  const raw = input.url.trim();
  const declaredType = input.type ?? "LINK";

  if (!raw) {
    return failure(declaredType, raw, "Add a link or upload a file.");
  }

  if (isDataPdfUrl(raw)) {
    return {
      provider: "pdf",
      url: raw,
      embedUrl: raw,
      external: false,
      warnings: [],
    };
  }

  const parsed = parseUrl(raw);
  if (!parsed) {
    return failure(
      declaredType,
      raw,
      "Enter a full link starting with https:// (or upload a PDF).",
    );
  }

  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

  if (isCanvaHost(host)) return resolveCanva(raw, parsed);

  // A Canva share link that was copied as a "canva.link" short URL cannot be
  // resolved without opening it first, so point the user at the smart embed.
  if (host === "canva.link") {
    return failure(
      "CANVA",
      raw,
      `Short Canva links (canva.link/…) cannot be embedded. ${CANVA_HELP}`,
    );
  }

  if (declaredType === "CANVA" && !isCanvaHost(host)) {
    return failure(
      "CANVA",
      raw,
      `That is not a Canva design link. ${CANVA_HELP}`,
    );
  }

  if (isYouTubeHost(host)) return resolveYouTube(raw, parsed);
  if (isGoogleDriveHost(host)) return resolveGoogle(raw, parsed);

  // Direct PDF links are rendered inline by the browser, so they are safe to
  // embed as-is.
  const looksLikePdf =
    declaredType === "PDF" || /\.pdf($|[?#])/i.test(parsed.pathname + parsed.search);
  if (looksLikePdf) {
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return failure("PDF", raw, "Only http:// and https:// links are supported.");
    }
    return {
      provider: "pdf",
      url: parsed.toString(),
      embedUrl: parsed.toString(),
      external: false,
      warnings: [],
    };
  }

  if (declaredType === "YOUTUBE") {
    return failure("YOUTUBE", raw, "Enter a YouTube video link (youtube.com or youtu.be).");
  }
  if (declaredType === "GOOGLE_DRIVE") {
    return failure(
      "GOOGLE_DRIVE",
      raw,
      "Enter a Google Drive file or folder link (drive.google.com).",
    );
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return failure(declaredType, raw, "Only http:// and https:// links are supported.");
  }

  return {
    provider: "link",
    url: parsed.toString(),
    embedUrl: null,
    external: true,
    warnings: [
      "This site may block embedded previews, so the material opens in a new tab.",
    ],
  };
}

/** Convenience wrapper used by the API when saving a material. */
export function resolveMaterialEmbedUrl(url: string, type?: MaterialType): string | null {
  return resolveMaterialLink({ url, type }).embedUrl;
}

function resolveCanva(raw: string, parsed: URL): ResolvedMaterialLink {
  const segments = parsed.pathname.split("/").filter(Boolean);

  // Canva Sites (published websites) and template galleries cannot be framed.
  if (parsed.hostname.endsWith(".my.canva.site")) {
    return {
      provider: "canva",
      url: parsed.toString(),
      embedUrl: null,
      external: true,
      warnings: ["Canva Site pages open in a new tab because they cannot be embedded."],
    };
  }

  const designIndex = segments.indexOf("design");
  const designId = designIndex >= 0 ? segments[designIndex + 1] : undefined;

  if (!designId) {
    return failure(
      "CANVA",
      raw,
      `That Canva link is not a design or presentation. ${CANVA_HELP}`,
    );
  }

  const tail = segments.slice(designIndex + 2);
  const mode = tail.find((segment) => CANVA_MODES.has(segment.toLowerCase()));
  const shareToken = tail.find(
    (segment) => segment !== mode && !CANVA_MODES.has(segment.toLowerCase()),
  );

  // "/edit" and "/present" are editor/player links; "/view" (click through)
  // and "/watch" (autoplay slideshow) are the public presentation modes.
  const embedMode =
    mode?.toLowerCase() === "watch" ? "watch" : "view";

  const path = shareToken
    ? `https://www.canva.com/design/${designId}/${shareToken}/${embedMode}`
    : `https://www.canva.com/design/${designId}/${embedMode}`;

  const params: string[] = [];
  parsed.searchParams.forEach((value, key) => {
    if (key === "embed") return;
    if (CANVA_TRACKING_PARAMS.has(key.toLowerCase())) return;
    params.push(`${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  });

  const embedUrl = `${path}?${["embed", ...params].join("&")}`;

  const warnings: string[] = [];
  if (mode && ["edit", "present", "play"].includes(mode.toLowerCase())) {
    warnings.push("Editor links were converted to the public read-only view.");
  }
  warnings.push(
    "The design must be shared publicly (Share → Embed) or the embed stays blank.",
  );

  return {
    provider: "canva",
    url: path,
    embedUrl,
    external: false,
    warnings,
  };
}

function resolveYouTube(raw: string, parsed: URL): ResolvedMaterialLink {
  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
  const segments = parsed.pathname.split("/").filter(Boolean);

  let videoId = "";
  if (host === "youtu.be") {
    videoId = segments[0] ?? "";
  } else if (segments[0] === "watch") {
    videoId = parsed.searchParams.get("v") ?? "";
  } else if (["shorts", "embed", "live", "v"].includes(segments[0] ?? "")) {
    videoId = segments[1] ?? "";
  }

  const playlist = parsed.searchParams.get("list") ?? "";

  if (!videoId && playlist) {
    return {
      provider: "youtube",
      url: `https://www.youtube.com/playlist?list=${playlist}`,
      embedUrl: `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(playlist)}`,
      external: false,
      warnings: [],
    };
  }

  if (!/^[\w-]{6,}$/.test(videoId)) {
    return failure(
      "YOUTUBE",
      raw,
      "Enter a YouTube video link such as https://youtu.be/VIDEO_ID.",
    );
  }

  const start = parseTimeToSeconds(
    parsed.searchParams.get("t") ?? parsed.searchParams.get("start") ?? "",
  );

  const embedParams = new URLSearchParams({ rel: "0" });
  if (start > 0) embedParams.set("start", String(start));

  return {
    provider: "youtube",
    url: `https://www.youtube.com/watch?v=${videoId}`,
    embedUrl: `https://www.youtube.com/embed/${videoId}?${embedParams.toString()}`,
    external: false,
    warnings: [],
  };
}

function resolveGoogle(raw: string, parsed: URL): ResolvedMaterialLink {
  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
  const segments = parsed.pathname.split("/").filter(Boolean);
  const fileIdFromPath = (): string =>
    segments[segments.indexOf("d") + 1] ?? "";
  const folderId = (): string =>
    parsed.searchParams.get("id") ??
    segments[segments.indexOf("folders") + 1] ??
    "";

  if (host === "drive.google.com") {
    if (segments[0] === "drive" && segments[1] === "folders") {
      const id = folderId();
      if (!id) return failure("GOOGLE_DRIVE", raw, "This Drive folder link is missing its id.");
      return driveFolder(id);
    }
    if (segments[0] === "folders") {
      const id = folderId();
      if (!id) return failure("GOOGLE_DRIVE", raw, "This Drive folder link is missing its id.");
      return driveFolder(id);
    }

    const id = segments[0] === "file" ? fileIdFromPath() : (parsed.searchParams.get("id") ?? "");
    if (!id) {
      return failure(
        "GOOGLE_DRIVE",
        raw,
        "Use a Drive file link (drive.google.com/file/d/…) or a folder link.",
      );
    }
    return driveFile(id);
  }

  // docs.google.com — documents, spreadsheets, presentations and forms.
  const kind = segments[0];
  if (kind === "document" || kind === "spreadsheets") {
    const id = fileIdFromPath();
    if (!id) return failure("GOOGLE_DRIVE", raw, "This Google link is missing its file id.");
    return {
      provider: "google-drive",
      url: `https://docs.google.com/${kind}/d/${id}/preview`,
      embedUrl: `https://docs.google.com/${kind}/d/${id}/preview`,
      external: false,
      warnings: ["Set the file to “Anyone with the link can view” so learners can open it."],
    };
  }

  if (kind === "presentation") {
    const id = fileIdFromPath();
    if (!id) return failure("GOOGLE_DRIVE", raw, "This Google Slides link is missing its file id.");
    return {
      provider: "google-drive",
      url: `https://docs.google.com/presentation/d/${id}/embed`,
      embedUrl: `https://docs.google.com/presentation/d/${id}/embed?start=false&loop=false&delayms=3000`,
      external: false,
      warnings: ["Set the presentation to “Anyone with the link can view”."],
    };
  }

  if (kind === "forms") {
    const id = segments.indexOf("e") >= 0 ? "" : fileIdFromPath();
    const base = id
      ? `https://docs.google.com/forms/d/${id}/viewform`
      : parsed.origin + parsed.pathname;
    return {
      provider: "google-drive",
      url: base,
      embedUrl: `${base}?embedded=true`,
      external: false,
      warnings: [],
    };
  }

  return failure(
    "GOOGLE_DRIVE",
    raw,
    "Use a Google Drive, Docs, Slides, Sheets or Forms link.",
  );
}

function driveFile(id: string): ResolvedMaterialLink {
  const embedUrl = `https://drive.google.com/file/d/${id}/preview`;
  return {
    provider: "google-drive",
    url: embedUrl,
    embedUrl,
    external: false,
    warnings: ["Set sharing to “Anyone with the link can view” so learners can open it."],
  };
}

function driveFolder(id: string): ResolvedMaterialLink {
  const embedUrl = `https://drive.google.com/embeddedfolderview?id=${id}#grid`;
  return {
    provider: "google-drive",
    url: embedUrl,
    embedUrl,
    external: false,
    warnings: ["Set the folder to “Anyone with the link can view”."],
  };
}

function failure(
  type: MaterialType,
  raw: string,
  message: string,
): ResolvedMaterialLink {
  return {
    provider: providerForType(type),
    url: raw,
    embedUrl: null,
    external: false,
    warnings: [],
    error: message,
  };
}

function providerForType(type: MaterialType): EmbedProvider {
  if (type === "PDF") return "pdf";
  if (type === "GOOGLE_DRIVE") return "google-drive";
  if (type === "YOUTUBE") return "youtube";
  if (type === "CANVA") return "canva";
  return "link";
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function parseTimeToSeconds(value: string): number {
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value);
  const match = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (!match) return 0;
  const [, hours, minutes, seconds] = match;
  return (
    Number(hours ?? 0) * 3600 + Number(minutes ?? 0) * 60 + Number(seconds ?? 0)
  );
}

function isDataPdfUrl(value: string): boolean {
  return /^data:application\/pdf[;,]/.test(value);
}

function isCanvaHost(host: string): boolean {
  return host === "canva.com" || host.endsWith(".canva.com");
}

function isYouTubeHost(host: string): boolean {
  return (
    host === "youtube.com" ||
    host === "youtu.be" ||
    host === "youtube-nocookie.com" ||
    host.endsWith(".youtube.com") ||
    host.endsWith(".youtube-nocookie.com")
  );
}

function isGoogleDriveHost(host: string): boolean {
  return host === "drive.google.com" || host === "docs.google.com";
}
