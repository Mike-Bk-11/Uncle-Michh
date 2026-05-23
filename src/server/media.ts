import sharp from "sharp";

export interface ProcessedImage {
  thumb: Buffer;
  width: number;
  height: number;
  takenAt: Date | null;
}

/**
 * Strip EXIF (including GPS), produce a webp thumbnail (max 800px), and
 * extract takenAt from EXIF DateTimeOriginal if present.
 */
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  const img = sharp(input, { failOn: "none" });
  const meta = await img.metadata();
  const thumb = await img
    .clone()
    .rotate() // honor orientation, then drop EXIF
    .resize({ width: 800, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();

  let takenAt: Date | null = null;
  const dto =
    (meta.exif && parseExifDate(meta.exif)) ||
    null;
  if (dto) takenAt = dto;

  return {
    thumb,
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    takenAt,
  };
}

function parseExifDate(buf: Buffer): Date | null {
  // Minimal best-effort: look for "YYYY:MM:DD HH:MM:SS" pattern.
  const s = buf.toString("latin1");
  const m = s.match(/(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const [, y, mo, d, h, mi, se] = m;
  const t = Date.UTC(+y, +mo - 1, +d, +h, +mi, +se);
  return isNaN(t) ? null : new Date(t);
}

export function extensionForMime(mime: string): string {
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/heic": "heic",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov",
    "audio/webm": "webm",
    "audio/mp4": "m4a",
    "audio/mpeg": "mp3",
    "audio/wav": "wav",
  };
  return map[mime] ?? "bin";
}

export function kindForMime(mime: string): "IMAGE" | "VIDEO" | "AUDIO" {
  if (mime.startsWith("image/")) return "IMAGE";
  if (mime.startsWith("video/")) return "VIDEO";
  if (mime.startsWith("audio/")) return "AUDIO";
  throw new Error(`Unsupported mime: ${mime}`);
}
