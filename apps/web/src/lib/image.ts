/**
 * Client-side image compression.
 *
 * Uploads accept at most 512 KB. Before the file is sent to storage (R2) it is
 * decoded, scaled down and re-encoded as WebP until the result is at most
 * 96 KB. The returned `dataUrl` can be used directly for previews or sent to
 * the API, while `blob`/`file` are ready for a multipart R2 upload.
 */

export const MAX_UPLOAD_BYTES = 512 * 1024;
export const MAX_COMPRESSED_BYTES = 96 * 1024;

const DEFAULT_MAX_DIMENSION = 1024;
const DEFAULT_QUALITY = 0.9;
const MIN_QUALITY = 0.55;

export class ImageCompressionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageCompressionError";
  }
}

export type CompressImageOptions = {
  /** Hard limit for the source file. Defaults to 512 KB. */
  maxInputBytes?: number;
  /** Hard limit for the compressed WebP output. Defaults to 96 KB. */
  maxBytes?: number;
  /** Longest edge of the rendered canvas. Defaults to 1024px. */
  maxDimension?: number;
  /** Starting WebP quality between 0 and 1. Defaults to 0.9. */
  quality?: number;
};

export type CompressedImage = {
  blob: Blob;
  file: File;
  dataUrl: string;
  width: number;
  height: number;
  size: number;
  type: "image/webp";
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isSupportedImage(file: File): boolean {
  return file.type.startsWith("image/");
}

/**
 * Compress an image file to WebP. Throws `ImageCompressionError` with a
 * user-friendly message when the file is invalid or cannot be compressed.
 */
export async function compressImageToWebp(
  file: File,
  options: CompressImageOptions = {},
): Promise<CompressedImage> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new ImageCompressionError(
      "Image compression is only available in the browser.",
    );
  }

  const maxInputBytes = options.maxInputBytes ?? MAX_UPLOAD_BYTES;
  const maxBytes = options.maxBytes ?? MAX_COMPRESSED_BYTES;
  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;

  if (!isSupportedImage(file)) {
    throw new ImageCompressionError(
      "Please choose a PNG, JPG or WebP image.",
    );
  }

  if (file.size > maxInputBytes) {
    throw new ImageCompressionError(
      `Image must be ${formatBytes(maxInputBytes)} or smaller.`,
    );
  }

  const decoded = await decodeImage(file);

  try {
    const longestEdge = Math.max(decoded.width, decoded.height);
    let scale = Math.min(1, maxDimension / longestEdge);
    let quality = options.quality ?? DEFAULT_QUALITY;
    let lastBlob: Blob | null = null;
    let lastWidth = decoded.width;
    let lastHeight = decoded.height;

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    if (!context) {
      throw new ImageCompressionError(
        "This browser cannot process images right now.",
      );
    }

    // Each pass lowers quality first, then dimensions. Ten passes are enough
    // to bring even a detailed photo comfortably under the byte budget.
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const width = Math.max(1, Math.round(decoded.width * scale));
      const height = Math.max(1, Math.round(decoded.height * scale));

      canvas.width = width;
      canvas.height = height;
      context.clearRect(0, 0, width, height);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(decoded.source, 0, 0, width, height);

      const blob = await canvasToBlob(canvas, quality);

      if (!blob) {
        throw new ImageCompressionError(
          "This image could not be converted to WebP.",
        );
      }

      lastBlob = blob;
      lastWidth = width;
      lastHeight = height;

      if (blob.size <= maxBytes) {
        break;
      }

      if (quality > MIN_QUALITY) {
        quality = Math.max(MIN_QUALITY, quality - 0.1);
      } else {
        scale *= 0.82;
      }
    }

    if (!lastBlob || lastBlob.size > maxBytes) {
      throw new ImageCompressionError(
        `Could not compress this image below ${formatBytes(maxBytes)}. Please choose a smaller or simpler image.`,
      );
    }

    const dataUrl = await blobToDataUrl(lastBlob);
    const extension = "webp";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";

    return {
      blob: lastBlob,
      file: new File([lastBlob], `${baseName}.${extension}`, {
        type: "image/webp",
        lastModified: Date.now(),
      }),
      dataUrl,
      width: lastWidth,
      height: lastHeight,
      size: lastBlob.size,
      type: "image/webp",
    };
  } finally {
    decoded.dispose();
  }
}

type DecodedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  dispose: () => void;
};

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });

      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        dispose: () => bitmap.close(),
      };
    } catch {
      // Fall through to the <img> decoder for browsers that cannot decode
      // this format with createImageBitmap (for example some SVG/HEIC files).
    }
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await loadImageElement(objectUrl);

    if (!image.naturalWidth || !image.naturalHeight) {
      throw new ImageCompressionError(
        "This image could not be read. Please choose another file.",
      );
    }

    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      dispose: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);

    if (error instanceof ImageCompressionError) {
      throw error;
    }

    throw new ImageCompressionError(
      "This image could not be read. Please choose another file.",
    );
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Image failed to load"));
    image.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/webp", quality);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read image"));
    reader.readAsDataURL(blob);
  });
}
