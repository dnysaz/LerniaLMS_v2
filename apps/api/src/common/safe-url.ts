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

/**
 * Avatar values may be an http(s) URL or an inline base64 raster image.
 * SVG is intentionally rejected because it can carry script content.
 */
export const SAFE_AVATAR_URL_PATTERN =
  /^(?:https?:\/\/[^\s"'<>]+|data:image\/(?:png|jpe?g|webp|gif);base64,[a-z0-9+/=]+)$/i;

export function isSafeAvatarUrl(value: string): boolean {
  return SAFE_AVATAR_URL_PATTERN.test(value);
}

export function normalizeAvatarUrl(
  value: string | null | undefined,
): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (!isSafeAvatarUrl(trimmed)) {
    throw new BadRequestException(
      "Avatar must be an http(s) URL or a PNG, JPEG, WebP or GIF data URL",
    );
  }
  return trimmed;
}
