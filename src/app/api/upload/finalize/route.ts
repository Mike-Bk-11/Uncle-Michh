import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import { requireCapsuleContributor } from "@/server/authz";
import { storage } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  assetId: z.string().min(1),
  sessionToken: z.string().min(1),
  driveFileId: z.string().optional(),
  thumbSessionToken: z.string().optional(),
  thumbDriveFileId: z.string().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  takenAt: z.string().nullable().optional(), // ISO 8601
  bytes: z.number().int().positive().optional(),
});

/**
 * Step 2 of direct-to-storage upload. The client tells us:
 *   - that the PUT to uploadUrl succeeded
 *   - for gdrive: the resulting Drive fileId(s) (from the PUT response JSON)
 *   - any image metadata it computed in the browser (width/height/takenAt)
 *
 * We then patch the draft MediaAsset row created by /api/upload/presign.
 */
export async function POST(req: NextRequest) {
  const body = schema.parse(await req.json());

  const asset = await prisma.mediaAsset.findUnique({ where: { id: body.assetId } });
  if (!asset) return NextResponse.json({ error: "No such asset" }, { status: 404 });

  try {
    await requireCapsuleContributor(asset.capsuleId);
  } catch (e) {
    if (e instanceof Response) return e;
    throw e;
  }

  let storageKey = asset.storageKey;
  let thumbKey = asset.thumbKey;
  let bytes = asset.bytes;

  if (env.STORAGE_DRIVER === "gdrive") {
    if (!storage.finalizeUploadSession) {
      return NextResponse.json(
        { error: "Drive adapter missing finalizeUploadSession" },
        { status: 500 },
      );
    }
    const fin = await storage.finalizeUploadSession(body.sessionToken, body.driveFileId);
    storageKey = fin.storageKey;
    if (fin.bytes) bytes = fin.bytes;
    if (body.thumbSessionToken) {
      const tfin = await storage.finalizeUploadSession(
        body.thumbSessionToken,
        body.thumbDriveFileId,
      );
      thumbKey = tfin.storageKey;
    }
  }
  // For s3 the storageKey was already correct (it == sessionToken from presign).

  const updated = await prisma.mediaAsset.update({
    where: { id: asset.id },
    data: {
      storageKey,
      thumbKey,
      bytes: body.bytes ?? bytes,
      width: body.width ?? asset.width,
      height: body.height ?? asset.height,
      takenAt: body.takenAt ? new Date(body.takenAt) : asset.takenAt,
    },
  });

  return NextResponse.json({ id: updated.id });
}
