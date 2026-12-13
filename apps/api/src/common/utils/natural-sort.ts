/**
 * Natural text order: "Demo 2" comes before "Demo 10".
 *
 * A plain text order (database `ORDER BY name`, or `localeCompare` without
 * options) compares the digits as letters, so "Demo 10" lands between
 * "Demo 1" and "Demo 2". Every list that sorts by a name, title, or code
 * must use this order instead.
 */
const naturalCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

export function compareNaturally(a: string, b: string): number {
  return naturalCollator.compare(a, b);
}

export function sortNaturallyBy<T>(
  items: readonly T[],
  getText: (item: T) => string | null | undefined,
): T[] {
  return [...items].sort((a, b) =>
    compareNaturally(getText(a) ?? "", getText(b) ?? ""),
  );
}
