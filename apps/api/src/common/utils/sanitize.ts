import DOMPurify from "isomorphic-dompurify";

/**
 * Sanitize HTML content to prevent XSS attacks.
 * Allows safe HTML tags for rich text content.
 */
export function sanitizeHtml(dirty: string | null | undefined): string | null {
  if (!dirty) return null;

  const trimmed = dirty.trim();
  if (!trimmed) return null;

  return DOMPurify.sanitize(trimmed, {
    ALLOWED_TAGS: [
      "p",
      "br",
      "strong",
      "em",
      "u",
      "b",
      "i",
      "ul",
      "ol",
      "li",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "blockquote",
      "code",
      "pre",
      "a",
      "span",
      "div",
    ],
    ALLOWED_ATTR: ["href", "title", "target", "rel", "class"],
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):)/i,
    ALLOW_DATA_ATTR: false,
  });
}

/**
 * Sanitize plain text content (no HTML allowed).
 * Use for titles, short descriptions, etc.
 */
export function sanitizePlainText(
  dirty: string | null | undefined,
): string | null {
  if (!dirty) return null;

  const trimmed = dirty.trim();
  if (!trimmed) return null;

  // Strip all HTML tags
  return DOMPurify.sanitize(trimmed, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
  });
}

const HTML_ENTITIES: Record<string, string> = {
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&amp;": "&",
};

/**
 * Sanitize a plain-text field that is rendered as text (not as HTML).
 * Strips tags and inline handlers, then restores the few entities DOMPurify
 * escapes so ordinary text such as "5 < 10" is stored exactly as typed.
 */
export function sanitizeUserText(
  dirty: string | null | undefined,
): string | null {
  if (!dirty) return null;

  const trimmed = dirty.trim();
  if (!trimmed) return null;

  const stripped = DOMPurify.sanitize(trimmed, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
  });

  return stripped.replace(/&(?:lt|gt|quot|#39|amp);/g, (entity) => {
    return HTML_ENTITIES[entity] ?? entity;
  });
}

/**
 * Sanitize content that may contain code snippets.
 * Allows code blocks but prevents script execution.
 */
export function sanitizeCodeContent(
  dirty: string | null | undefined,
): string | null {
  if (!dirty) return null;

  const trimmed = dirty.trim();
  if (!trimmed) return null;

  return DOMPurify.sanitize(trimmed, {
    ALLOWED_TAGS: [
      "p",
      "br",
      "strong",
      "em",
      "code",
      "pre",
      "ul",
      "ol",
      "li",
      "h1",
      "h2",
      "h3",
    ],
    ALLOWED_ATTR: ["class"],
    ALLOW_DATA_ATTR: false,
  });
}
