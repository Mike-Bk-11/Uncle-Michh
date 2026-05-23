import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireUncle } from "@/server/authz";
import { storage } from "@/server/storage";
import { extensionForMime, kindForMime } from "@/server/media";

export const runtime = "nodejs";

const schema = z.object({
  capsuleId: z.string().min(1),
  mime: z.string().min(1),
  bytes: z.number().int().positive(),
  // Optional: client-generated thumbnail for video poster frames.
  hasThumb: z.boolean().optional(),
});

/**
 * Step 1 of S3 upload flow: returns a presigned PUT URL plus a draft asset row.
 * Client PUTs the file directly to S3/R2, then calls /api/upload/finalize.
 */
export async function POST(req: NextRequest) {
  try {
    await requireUncle();
  } catch (e) {
    if (e instanceof Response) return e;
    throw e;
  }

  const body = schema.parse(await req.json());
  const capsule = await prisma.capsule.findUnique({ where: { id: body.capsuleId } });
  if (!capsule) return NextResponse.json({ error: "No such capsule" }, { status: 404 });

  const ext = extensionForMime(body.mime);
  const id = randomUUID();
  const key = `${capsule.id}/${id}.${ext}`;
  const thumbKey = body.hasThumb ? `${capsule.id}/thumbs/${id}.webp` : null;

  const url = await storage.presignPut(key, body.mime);
  const thumbUrl = thumbKey ? await storage.presignPut(thumbKey, "image/webp") : null;

  if (!url) {
    return NextResponse.json(
      { error: "Storage adapter does not support presigned uploads. Use /api/upload." },
      { status: 400 },
    );
  }

  const asset = await prisma.mediaAsset.create({
    data: {
      capsuleId: capsule.id,
      kind: kindForMime(body.mime),
      storageKey: key,
      thumbKey,
      mime: body.mime,
      bytes: body.bytes,
    },
  });

  return NextResponse.json({ assetId: asset.id, url, thumbUrl });
}
