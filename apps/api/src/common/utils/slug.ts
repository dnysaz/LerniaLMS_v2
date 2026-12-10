/**
 * School subdomain slugs. A school's slug is its public address
 * (`{slug}.{SCHOOL_PORTAL_DOMAIN}`), so it must be unique (school *names*
 * may repeat freely) and must never collide with platform hostnames or
 * well-known paths.
 */
export const RESERVED_SCHOOL_SLUGS = new Set([
  "www",
  "api",
  "app",
  "admin",
  "sys-admin",
  "login",
  "register",
  "teacher",
  "student",
  "dashboard",
  "auth",
  "accounts",
  "billing",
  "static",
  "assets",
  "cdn",
  "media",
  "mail",
  "email",
  "support",
  "help",
  "blog",
  "docs",
  "public",
  "go",
  "legal",
  "about",
  "pricing",
  "contact",
  "status",
]);

/** Lowercase, ASCII-folded, hyphenated slug from a school name. */
export function slugifySchoolName(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "school"
  );
}

/**
 * Candidate slugs in preference order: the base itself, then numeric
 * suffixes (`name-2`, `name-3`, …) so generated subdomains stay readable.
 * A caller that exhausts the numeric range should fall back to randomness.
 */
export function slugCandidates(base: string, count = 99): string[] {
  const candidates = [base];
  for (let attempt = 2; attempt <= count; attempt += 1) {
    candidates.push(`${base}-${attempt}`);
  }
  return candidates;
}
