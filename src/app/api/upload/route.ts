import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { requireUncle } from "@/server/authz";
import { storage } from "@/server/storage";
import {
  extensionForMime,
  kindForMime,
  processImage,
} from "@/server/media";

export const runtime = "nodejs";

/**
 * Multipart upload path (works for both adapters; required for local).
 * For large files on S3/R2 prefer /api/upload/presign + finalize.
 */
export async function POST(req: NextRequest) {
  try {
    await requireUncle();
  } catch (e) {
    if (e instanceof Response) return e;
    throw e;
  }

  const form = await req.formData();
  const file = form.get("file");
  const capsuleId = String(form.get("capsuleId") ?? "");
  if (!(file instanceof File) || !capsuleId) {
    return NextResponse.json({ error: "Missing file or capsuleId" }, { status: 400 });
  }

  const capsule = await prisma.capsule.findUnique({ where: { id: capsuleId } });
  if (!capsule) return NextResponse.json({ error: "No such capsule" }, { status: 404 });

  const mime = file.type || "application/octet-stream";
  const kind = kindForMime(mime);
  const ext = extensionForMime(mime);
  const id = randomUUID();
  const key = `${capsule.id}/${id}.${ext}`;

  const bytes = Buffer.from(await file.arrayBuffer());
  await storage.put(key, bytes, mime);

  let thumbKey: string | null = null;
  let width: number | null = null;
  let height: number | null = null;
  let takenAt: Date | null = null;

  if (kind === "IMAGE") {
    const processed = await processImage(bytes);
    thumbKey = `${capsule.id}/thumbs/${id}.webp`;
    await storage.put(thumbKey, processed.thumb, "image/webp");
    width = processed.width;
    height = processed.height;
    takenAt = processed.takenAt;
  }

  const asset = await prisma.mediaAsset.create({
    data: {
      capsuleId: capsule.id,
      kind,
      storageKey: key,
      thumbKey,
      mime,
      bytes: bytes.length,
      width,
      height,
      takenAt,
    },
  });

  return NextResponse.json({ id: asset.id });
}
