import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { requireCapsuleContributor } from "@/server/authz";
import { storage } from "@/server/storage";
import {
  extensionForMime,
  kindForMime,
  processImage,
} from "@/server/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Multipart upload path (local + s3). For gdrive, the browser must use the
 * presign + finalize flow (Vercel body-size limits make multipart inviable).
 */
export async function POST(req: NextRequest) {
  if (env.STORAGE_DRIVER === "gdrive") {
    return NextResponse.json(
      { error: "Multipart upload is disabled when STORAGE_DRIVER=gdrive. Use /api/upload/presign + /api/upload/finalize." },
      { status: 400 },
    );
  }
  const form = await req.formData();
  const file = form.get("file");
  const capsuleId = String(form.get("capsuleId") ?? "");
  if (!(file instanceof File) || !capsuleId) {
    return NextResponse.json({ error: "Missing file or capsuleId" }, { status: 400 });
  }

  try {
    await requireCapsuleContributor(capsuleId);
  } catch (e) {
    if (e instanceof Response) return e;
    throw e;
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
