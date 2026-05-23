import { createReadStream, promises as fs } from "node:fs";
import path from "node:path";
import { env } from "@/lib/env";
import type { StorageAdapter } from "./types";

const ROOT = path.resolve(env.MEDIA_ROOT ?? "./media");

function resolveKey(key: string) {
  // Prevent path traversal: key must be a relative path with no "..".
  const normalized = path.posix.normalize(key);
  if (normalized.startsWith("..") || path.isAbsolute(normalized)) {
    throw new Error(`Invalid storage key: ${key}`);
  }
  return path.join(ROOT, normalized);
}

export const localAdapter: StorageAdapter = {
  driver: "local",

  async put(key, body, _contentType) {
    const abs = resolveKey(key);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, body);
    return key;
  },

  async getStream(key, range) {
    const abs = resolveKey(key);
    const stat = await fs.stat(abs);
    const start = range?.start ?? 0;
    const end = range?.end ?? stat.size - 1;
    const stream = createReadStream(abs, { start, end });
    return { stream, size: stat.size };
  },

  async remove(key) {
    const abs = resolveKey(key);
    await fs.rm(abs, { force: true });
  },

  async size(key) {
    try {
      const stat = await fs.stat(resolveKey(key));
      return stat.size;
    } catch {
      return null;
    }
  },

  async presignPut() {
    return null; // No presigned URLs for local FS — use /api/upload.
  },
};
