import type { Readable } from "node:stream";

export type StorageDriver = "s3" | "local" | "gdrive";

/**
 * Returned by createUploadSession — the browser PUTs to uploadUrl directly
 * (no traffic through our server), then sends sessionToken back to
 * /api/upload/finalize so we can capture the final storage key + size.
 */
export interface UploadSession {
  uploadUrl: string;
  sessionToken: string;
}

export interface CreateUploadSessionOpts {
  capsuleId: string;
  filename: string;
  contentType: string;
  bytes: number;
  /** Browser origin (scheme + host[:port]) that will issue the PUT. Used for CORS on resumable uploads. */
  origin?: string;
}

/**
 * Abstract storage so the same code works on Vercel (R2/S3/Drive) and self-host
 * (local FS). Keys are app-controlled strings like "<capsuleId>/<uuid>.<ext>"
 * for s3/local, or Drive file ids for gdrive.
 */
export interface StorageAdapter {
  driver: StorageDriver;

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
   * For local / gdrive: returns null — caller must use createUploadSession or /api/upload.
   */
  presignPut(
    key: string,
    contentType: string,
    expiresSeconds?: number,
  ): Promise<string | null>;

  /**
   * Create a resumable / signed upload session. Used by adapters (gdrive)
   * where the browser uploads directly to a session URL and the final key is
   * only known after the upload completes.
   */
  createUploadSession?(opts: CreateUploadSessionOpts): Promise<UploadSession>;

  /**
   * Finalize a session created via createUploadSession. `extra` carries any
   * adapter-specific completion info (e.g. Drive returns its fileId from the
   * resumable PUT response and the client passes it back here).
   */
  finalizeUploadSession?(
    sessionToken: string,
    extra?: string,
  ): Promise<{ storageKey: string; bytes: number }>;
}
