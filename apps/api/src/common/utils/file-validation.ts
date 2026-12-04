/**
 * Validate file type by checking magic bytes (file signature)
 * This prevents spoofing via content-type or file extension
 */
export function validateFileType(
  buffer: Buffer,
  allowedTypes: {
    mime: string;
    signatures: string[][];
  }[],
): { mime: string; isValid: boolean } {
  // Check magic bytes against allowed types
  for (const type of allowedTypes) {
    for (const signature of type.signatures) {
      const matches = signature.every((byte, index) => {
        if (index >= buffer.length) return false;
        return buffer[index] === parseInt(byte, 16);
      });

      if (matches) {
        return { mime: type.mime, isValid: true };
      }
    }
  }

  return { mime: "", isValid: false };
}

/**
 * Allowed image types with their magic byte signatures
 */
export const ALLOWED_IMAGE_TYPES = [
  {
    mime: "image/jpeg",
    signatures: [
      ["FF", "D8", "FF", "E0"],
      ["FF", "D8", "FF", "E1"],
      ["FF", "D8", "FF", "E2"],
      ["FF", "D8", "FF", "E3"],
      ["FF", "D8", "FF", "E8"],
    ],
  },
  {
    mime: "image/png",
    signatures: [["89", "50", "4E", "47", "0D", "0A", "1A", "0A"]],
  },
  {
    mime: "image/gif",
    signatures: [
      ["47", "49", "46", "38", "37", "61"],
      ["47", "49", "46", "38", "39", "61"],
    ],
  },
  {
    mime: "image/webp",
    signatures: [["52", "49", "46", "46"]], // RIFF, needs additional WebP check
  },
];

/**
 * Allowed document types with their magic byte signatures
 */
export const ALLOWED_DOCUMENT_TYPES = [
  {
    mime: "application/pdf",
    signatures: [["25", "50", "44", "46", "2D"]], // %PDF-
  },
];

/**
 * Validate uploaded file key/path to prevent directory traversal
 */
export function validateFileKey(key: string): boolean {
  // Whitelist pattern: folder/filename.ext
  const SAFE_KEY_PATTERN = /^(images|documents|avatar|logo|cover|curriculum|misc)\/[a-zA-Z0-9_-]+\.[a-z]{2,4}$/;

  // Check for path traversal attempts
  if (key.includes("..") || key.includes("//") || key.startsWith("/")) {
    return false;
  }

  return SAFE_KEY_PATTERN.test(key);
}
