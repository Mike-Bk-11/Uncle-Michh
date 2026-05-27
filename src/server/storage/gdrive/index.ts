import { Readable } from "node:stream";
import { env } from "@/lib/env";
import type { StorageAdapter, UploadSession } from "../types";
import { driveFetch } from "./client";
import { ensureCapsuleFolder } from "./folders";

const FILES_API = "https://www.googleapis.com/drive/v3/files";
const UPLOAD_API = "https://www.googleapis.com/upload/drive/v3/files";

/**
 * On Drive, `storageKey` holds the Drive file id (an opaque string). For
 * createUploadSession the caller passes capsuleId/filename/mime, and we use
 * the returned uploadUrl itself as the session token (we do not persist any
 * server-side session state — the client tells us the resulting fileId on
 * finalize, and we round-trip a HEAD/metadata call to verify size).
 */
export const gdriveAdapter: StorageAdapter = {
  driver: "gdrive",

  async put(_key, body, contentType) {
    // Used as a server-side fallback (not the primary upload path).
    // _key is ignored — Drive assigns the id; we return it as the storage key.
    const boundary = `boundary-${Math.random().toString(36).slice(2)}`;
    const metadata = { name: `server-upload-${Date.now()}`, mimeType: contentType };
    const bodyBuf = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
          metadata,
        )}\r\n--${boundary}\r\nContent-Type: ${contentType}\r\n\r\n`,
      ),
      Buffer.from(body),
      Buffer.from(`\r\n--${boundary}--`),
    ]);
    const res = await driveFetch(
      `${UPLOAD_API}?uploadType=multipart&fields=id`,
      {
        method: "POST",
        headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
        body: bodyBuf,
      },
    );
    if (!res.ok) {
      throw new Error(`Drive put failed: ${res.status} ${await res.text()}`);
    }
    const json = (await res.json()) as { id: string };
    return json.id;
  },

  async getStream(key, range) {
    const headers: Record<string, string> = {};
    if (range) {
      headers["Range"] = `bytes=${range.start}-${range.end ?? ""}`;
    }
    const res = await driveFetch(
      `${FILES_API}/${encodeURIComponent(key)}?alt=media`,
      { headers },
    );
    if (!res.ok && res.status !== 206) {
      throw new Error(`Drive getStream failed: ${res.status} ${await res.text()}`);
    }
    if (!res.body) {
      throw new Error("Drive getStream returned empty body");
    }
    // Convert Web ReadableStream -> Node Readable for downstream consumers.
    const stream = Readable.fromWeb(res.body as unknown as Parameters<typeof Readable.fromWeb>[0]);

    // Total size: if Range, Content-Range carries the total after "/"; else Content-Length.
    let size = 0;
    const contentRange = res.headers.get("content-range");
    if (contentRange) {
      const m = contentRange.match(/\/(\d+)$/);
      if (m) size = parseInt(m[1], 10);
    } else {
      size = parseInt(res.headers.get("content-length") ?? "0", 10);
    }
    return {
      stream,
      size,
      contentType: res.headers.get("content-type") ?? undefined,
    };
  },

  async remove(key) {
    const res = await driveFetch(`${FILES_API}/${encodeURIComponent(key)}`, {
      method: "DELETE",
    });
    if (!res.ok && res.status !== 404) {
      throw new Error(`Drive remove failed: ${res.status} ${await res.text()}`);
    }
  },

  async size(key) {
    const res = await driveFetch(
      `${FILES_API}/${encodeURIComponent(key)}?fields=size`,
    );
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`Drive size failed: ${res.status} ${await res.text()}`);
    }
    const json = (await res.json()) as { size?: string };
    return json.size ? parseInt(json.size, 10) : 0;
  },

  async presignPut() {
    // Drive doesn't use the simple presigned PUT pattern; use
    // createUploadSession (resumable) instead.
    return null;
  },

  async createUploadSession(opts): Promise<UploadSession> {
    const folderId = await ensureCapsuleFolder(opts.capsuleId);
    // Pass Origin so Drive returns a session URL that allows cross-origin PUT
    // from the browser. Without this, the browser sees the response as a CORS
    // failure even though the bytes reach Drive. Prefer the live request
    // origin (always correct on Vercel) and fall back to APP_BASE_URL.
    const origin = (opts.origin ?? env.APP_BASE_URL).replace(/\/+$/, "");
    const res = await driveFetch(
      `${UPLOAD_API}?uploadType=resumable&fields=id`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Type": opts.contentType,
          "X-Upload-Content-Length": String(opts.bytes),
          Origin: origin,
        },
        body: JSON.stringify({
          name: opts.filename,
          mimeType: opts.contentType,
          parents: [folderId],
        }),
      },
    );
    if (!res.ok) {
      throw new Error(
        `Drive createUploadSession failed: ${res.status} ${await res.text()}`,
      );
    }
    const uploadUrl = res.headers.get("location");
    if (!uploadUrl) {
      throw new Error("Drive resumable session did not return a Location header");
    }
    // Session token == uploadUrl. The client PUTs to it directly and reports
    // back the Drive fileId on finalize.
    return { uploadUrl, sessionToken: uploadUrl };
  },

  async finalizeUploadSession(_sessionToken, fileId) {
    if (!fileId) {
      throw new Error("Drive finalize requires the client to report the Drive fileId");
    }
    const res = await driveFetch(
      `${FILES_API}/${encodeURIComponent(fileId)}?fields=id,size`,
    );
    if (!res.ok) {
      throw new Error(`Drive finalize lookup failed: ${res.status} ${await res.text()}`);
    }
    const json = (await res.json()) as { id: string; size?: string };
    return {
      storageKey: json.id,
      bytes: json.size ? parseInt(json.size, 10) : 0,
    };
  },
};
