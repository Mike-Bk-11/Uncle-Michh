import { env } from "@/lib/env";
import { localAdapter } from "./local";
import { s3Adapter } from "./s3";
import type { StorageAdapter } from "./types";

export const storage: StorageAdapter =
  env.STORAGE_DRIVER === "s3" ? s3Adapter : localAdapter;

export type { StorageAdapter };
