import { env } from "@/lib/env";
import { gdriveAdapter } from "./gdrive";
import { localAdapter } from "./local";
import { s3Adapter } from "./s3";
import type { StorageAdapter } from "./types";

function pick(): StorageAdapter {
  switch (env.STORAGE_DRIVER) {
    case "s3":
      return s3Adapter;
    case "gdrive":
      return gdriveAdapter;
    case "local":
    default:
      return localAdapter;
  }
}

export const storage: StorageAdapter = pick();

export type { StorageAdapter };
