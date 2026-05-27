import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessCapsuleId } from "@/server/authz";
import { storage } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const { searchParams } = new URL(req.url);
  const variant = searchParams.get("variant") === "thumb" ? "thumb" : "original";

  const asset = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!asset) return new Response("Not found", { status: 404 });

  try {
    await canAccessCapsuleId(asset.capsuleId);
  } catch (e) {
    if (e instanceof Response) return e;
    throw e;
  }

  const key =
    variant === "thumb" && asset.thumbKey ? asset.thumbKey : asset.storageKey;
  const contentType =
    variant === "thumb" && asset.thumbKey ? "image/webp" : asset.mime;

  // Orphan / incomplete upload: storageKey was never written by /api/upload/finalize.
  if (!key) {
    return new Response("Not yet uploaded", { status: 404 });
  }

  // Parse Range header for video scrubbing.
  const rangeHeader = req.headers.get("range");
  let range: { start: number; end?: number } | undefined;
  if (rangeHeader) {
    const m = rangeHeader.match(/bytes=(\d+)-(\d*)/);
    if (m) {
      range = { start: parseInt(m[1], 10) };
      if (m[2]) range.end = parseInt(m[2], 10);
    }
  }

  const { stream, size } = await storage.getStream(key, range);

  const headers = new Headers({
    "Content-Type": contentType,
    "Cache-Control": "private, max-age=3600",
    "Accept-Ranges": "bytes",
  });

  if (range) {
    const end = range.end ?? size - 1;
    headers.set("Content-Range", `bytes ${range.start}-${end}/${size}`);
    headers.set("Content-Length", String(end - range.start + 1));
    // @ts-expect-error Node stream → web stream
    return new Response(stream, { status: 206, headers });
  }

  headers.set("Content-Length", String(size));
  // @ts-expect-error Node stream → web stream
  return new Response(stream, { status: 200, headers });
}
