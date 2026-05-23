import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Readable } from "node:stream";
import { env } from "@/lib/env";
import type { StorageAdapter } from "./types";

function client() {
  if (!env.S3_ENDPOINT || !env.S3_REGION || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) {
    throw new Error("S3 storage selected but S3_* env vars are not configured");
  }
  return new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
    forcePathStyle: true, // works for R2 and most non-AWS S3
  });
}

function bucket() {
  if (!env.S3_BUCKET) throw new Error("S3_BUCKET not set");
  return env.S3_BUCKET;
}

export const s3Adapter: StorageAdapter = {
  driver: "s3",

  async put(key, body, contentType) {
    await client().send(
      new PutObjectCommand({
        Bucket: bucket(),
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
    return key;
  },

  async getStream(key, range) {
    const Range = range
      ? `bytes=${range.start}-${range.end ?? ""}`
      : undefined;
    const res = await client().send(
      new GetObjectCommand({ Bucket: bucket(), Key: key, Range }),
    );
    const body = res.Body as Readable;
    return {
      stream: body,
      size: Number(res.ContentLength ?? 0),
      contentType: res.ContentType,
    };
  },

  async remove(key) {
    await client().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
  },

  async size(key) {
    try {
      const res = await client().send(
        new HeadObjectCommand({ Bucket: bucket(), Key: key }),
      );
      return Number(res.ContentLength ?? 0);
    } catch {
      return null;
    }
  },

  async presignPut(key, contentType, expiresSeconds = 600) {
    const cmd = new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      ContentType: contentType,
    });
    return getSignedUrl(client(), cmd, { expiresIn: expiresSeconds });
  },
};
