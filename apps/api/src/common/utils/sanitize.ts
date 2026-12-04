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
