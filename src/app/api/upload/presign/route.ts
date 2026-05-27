import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { requireCapsuleContributor } from "@/server/authz";
import { storage } from "@/server/storage";
import { extensionForMime, kindForMime } from "@/server/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  capsuleId: z.string().min(1),
  mime: z.string().min(1),
  bytes: z.number().int().positive(),
  filename: z.string().min(1).max(500),
  hasThumb: z.boolean().optional(),
  thumbMime: z.string().optional(),
  thumbBytes: z.number().int().positive().optional(),
});

/**
 * Step 1 of direct-to-storage upload.
 * Returns one (or two, for images) URLs the browser PUTs to, plus a draft
 * MediaAsset row whose storageKey is filled in by /api/upload/finalize.
 *
 * Works for s3 (presigned PUT) and gdrive (resumable session). For local,
 * the client must fall back to multipart /api/upload.
 */
export async function POST(req: NextRequest) {
  const body = schema.parse(await req.json());
  try {
    await requireCapsuleContributor(body.capsuleId);
  } catch (e) {
    if (e instanceof Response) return e;
    throw e;
  }

  const capsule = await prisma.capsule.findUnique({ where: { id: body.capsuleId } });
  if (!capsule) return NextResponse.json({ error: "No such capsule" }, { status: 404 });

  const kind = kindForMime(body.mime);
  const id = randomUUID();
  const ext = extensionForMime(body.mime);
  const safeName = body.filename.replace(/[^\w.\- ]+/g, "_").slice(0, 200);

  let uploadUrl: string;
  let sessionToken: string;
  let storageKey = "";
  let thumbUploadUrl: string | null = null;
  let thumbSessionToken: string | null = null;
  let thumbKey: string | null = null;

  if (env.STORAGE_DRIVER === "gdrive") {
    if (!storage.createUploadSession) {
      return NextResponse.json(
        { error: "Drive adapter missing createUploadSession" },
        { status: 500 },
      );
    }
    // Derive the browser's origin from the request so Drive's resumable
    // session URL allows the PUT cross-origin. Falls back to env in the
    // adapter if absent.
    const reqOrigin =
      req.headers.get("origin") ??
      (req.headers.get("host")
        ? `${req.headers.get("x-forwarded-proto") ?? "https"}://${req.headers.get("host")}`
        : undefined);
    const sess = await storage.createUploadSession({
      capsuleId: capsule.id,
      filename: `${id}-${safeName}`,
      contentType: body.mime,
      bytes: body.bytes,
      origin: reqOrigin,
    });
    uploadUrl = sess.uploadUrl;
    sessionToken = sess.sessionToken;
    // storageKey filled by finalize (Drive returns the fileId after PUT).
    if (body.hasThumb && body.thumbBytes) {
      const tsess = await storage.createUploadSession({
        capsuleId: capsule.id,
        filename: `${id}-thumb.webp`,
        contentType: body.thumbMime ?? "image/webp",
        bytes: body.thumbBytes,
        origin: reqOrigin,
      });
      thumbUploadUrl = tsess.uploadUrl;
      thumbSessionToken = tsess.sessionToken;
    }
  } else if (env.STORAGE_DRIVER === "s3") {
    storageKey = `${capsule.id}/${id}.${ext}`;
    const presigned = await storage.presignPut(storageKey, body.mime);
    if (!presigned) {
      return NextResponse.json({ error: "Presign failed" }, { status: 500 });
    }
    uploadUrl = presigned;
    sessionToken = storageKey;
    if (body.hasThumb) {
      thumbKey = `${capsule.id}/thumbs/${id}.webp`;
      const t = await storage.presignPut(thumbKey, body.thumbMime ?? "image/webp");
      if (!t) {
        return NextResponse.json({ error: "Thumb presign failed" }, { status: 500 });
      }
      thumbUploadUrl = t;
      thumbSessionToken = thumbKey;
    }
  } else {
    return NextResponse.json(
      { error: "Local storage does not support presigned uploads. Use /api/upload (multipart)." },
      { status: 400 },
    );
  }

  const asset = await prisma.mediaAsset.create({
    data: {
      capsuleId: capsule.id,
      kind,
      storageKey, // "" until finalize for gdrive
      thumbKey, // null for gdrive (set in finalize)
      mime: body.mime,
      bytes: body.bytes,
    },
  });

  return NextResponse.json({
    assetId: asset.id,
    uploadUrl,
    sessionToken,
    thumbUploadUrl,
    thumbSessionToken,
    driver: env.STORAGE_DRIVER,
  });
}
