import type { Readable } from "node:stream";

/**
 * Abstract storage so the same code works on Vercel (R2/S3) and self-host (local FS).
 * Keys are app-controlled strings like "<capsuleId>/<uuid>.<ext>".
 */
export interface StorageAdapter {
  driver: "s3" | "local";

  /** Write bytes at `key`. Returns the canonical key. */
  put(key: string, body: Buffer | Uint8Array, contentType: string): Promise<string>;

  /** Stream the object out (with optional HTTP Range support). */
  getStream(
    key: string,
    range?: { start: number; end?: number },
  ): Promise<{ stream: Readable; size: number; contentType?: string }>;

  /** Delete the object (no-op if missing). */
  remove(key: string): Promise<void>;

  /** Object size in bytes (or null if missing). */
  size(key: string): Promise<number | null>;

  /**
   * For S3: a presigned PUT URL the browser can upload directly to.
   * For local: returns null — caller must fall back to /api/upload.
   */
  presignPut(
    key: string,
    contentType: string,
    expiresSeconds?: number,
  ): Promise<string | null>;
}
