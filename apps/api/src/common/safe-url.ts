import { BadRequestException } from "@nestjs/common";

export function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function normalizeHttpUrl(
  value: string | null | undefined,
): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (!isHttpUrl(trimmed)) {
    throw new BadRequestException(
      "Only http:// and https:// links are supported",
    );
  }
  return trimmed;
}
