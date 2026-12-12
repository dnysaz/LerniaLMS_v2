/**
 * A school can build its own student and teacher ID from tokens, for example
 * `{year}{seq:4}` or `{seq:3}.01.001.{year}`. `{class}` reads the class code,
 * `{year}` the four digit year, and `{seq}` a running number (3 digits unless
 * a width is given, as in `{seq:4}`).
 */
const TOKEN_PATTERN = /\{(class|year|seq(?::(\d{1,2}))?)\}/g;
const ALLOWED_TOKEN_PATTERN = /^\{(class|year|seq(?::(\d{1,2}))?)\}$/;

export type IdPatternValues = {
  classCode?: string | null;
  year: number;
  seq: number;
};

export function validateIdPattern(pattern: string): string | null {
  const value = pattern.trim();
  if (!value) return "ID pattern is required";
  if (value.length > 40) return "ID pattern must be 40 characters or fewer";
  if (!/\{seq(?::\d{1,2})?\}/.test(value)) {
    return "ID pattern must include {seq}, the running number";
  }

  const tokens = value.match(/\{[^}]*\}?/g) ?? [];
  for (const token of tokens) {
    if (!ALLOWED_TOKEN_PATTERN.test(token)) {
      return `Unknown token ${token}. Use {class}, {year} or {seq}`;
    }
  }

  const seqWidth = value.match(/\{seq:(\d{1,2})\}/)?.[1];
  if (seqWidth !== undefined) {
    const width = Number(seqWidth);
    if (width < 1 || width > 6) {
      return "Sequence width must be between 1 and 6";
    }
  }

  if (!/[a-z0-9]/i.test(value.replace(TOKEN_PATTERN, ""))) {
    return "ID pattern needs text or a token besides the separator";
  }

  return null;
}

/** Fills the tokens with real values. Returns null when `{class}` is used but no class is known. */
export function formatIdPattern(
  pattern: string,
  values: IdPatternValues,
): string | null {
  if (pattern.includes("{class}") && !values.classCode) return null;

  return pattern.replace(TOKEN_PATTERN, (_full, token: string, width?: string) => {
    if (token === "class") return values.classCode ?? "";
    if (token === "year") return String(values.year);
    return String(values.seq).padStart(Number(width ?? 3), "0");
  });
}

/**
 * Builds a matcher for the pattern so the next number can be read from the
 * IDs that already exist. The `{seq}` token becomes the only capture group.
 */
function patternToRegExp(
  pattern: string,
  values: Omit<IdPatternValues, "seq">,
): RegExp | null {
  if (pattern.includes("{class}") && !values.classCode) return null;

  let source = "^";
  let cursor = 0;
  TOKEN_PATTERN.lastIndex = 0;

  for (const match of pattern.matchAll(TOKEN_PATTERN)) {
    const index = match.index ?? 0;
    source += escapeRegExp(pattern.slice(cursor, index));
    const token = match[1];
    if (token === "class") source += escapeRegExp(values.classCode ?? "");
    else if (token === "year") source += escapeRegExp(String(values.year));
    else source += "(\\d+)";
    cursor = index + match[0].length;
  }

  source += escapeRegExp(pattern.slice(cursor));
  source += "$";
  return new RegExp(source);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Highest sequence already used for the same pattern values, plus one. */
export function nextIdSequence(
  pattern: string,
  existingCodes: Array<string | null | undefined>,
  values: Omit<IdPatternValues, "seq">,
): number {
  const matcher = patternToRegExp(pattern, values);
  if (!matcher) return 1;

  let highest = 0;
  for (const code of existingCodes) {
    if (!code) continue;
    const found = code.match(matcher);
    if (!found) continue;
    const value = Number.parseInt(found[1], 10);
    if (Number.isFinite(value) && value > highest) highest = value;
  }

  return highest + 1;
}
