import { NextRequest } from "next/server";
import archiver from "archiver";
import { PassThrough } from "node:stream";
import { prisma } from "@/lib/db";
import { requireUncle } from "@/server/authz";
import { storage } from "@/server/storage";
import { renderTimelinePdf } from "@/server/pdf/timeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Allow up to 5 min on Vercel Pro / Fluid; ignored elsewhere.
export const maxDuration = 300;

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ capsuleId: string }> },
) {
  try {
    await requireUncle();
  } catch (e) {
    if (e instanceof Response) return e;
    throw e;
  }
  const { capsuleId } = await ctx.params;
  const capsule = await prisma.capsule.findUnique({
    where: { id: capsuleId },
    include: {
      memories: {
        include: { assets: { include: { asset: true } } },
        orderBy: { occurredOn: "asc" },
      },
      letters: true,
      assets: true,
      people: true,
    },
  });
  if (!capsule) return new Response("Not found", { status: 404 });

  const manifest = {
    exportedAt: new Date().toISOString(),
    capsule: {
      id: capsule.id,
      slug: capsule.slug,
      childName: capsule.childName,
      dob: capsule.dob.toISOString(),
    },
    memories: capsule.memories.map((m) => ({
      id: m.id,
      occurredOn: m.occurredOn.toISOString(),
      title: m.title,
      bodyMd: m.bodyMd,
      assetIds: m.assets.sort((a, b) => a.order - b.order).map((a) => a.assetId),
    })),
    letters: capsule.letters.map((l) => ({
      id: l.id,
      title: l.title,
      bodyMd: l.bodyMd,
      unlockAt: l.unlockAt?.toISOString() ?? null,
      unlockAtAge: l.unlockAtAge,
    })),
    assets: capsule.assets.map((a) => ({
      id: a.id,
      kind: a.kind,
      mime: a.mime,
      bytes: a.bytes,
      width: a.width,
      height: a.height,
      durationMs: a.durationMs,
      takenAt: a.takenAt?.toISOString() ?? null,
      file: `media/originals/${a.id}`,
      thumb: a.thumbKey ? `media/thumbs/${a.id}` : null,
    })),
    people: capsule.people.map((p) => ({ id: p.id, name: p.name })),
  };

  const archive = archiver("zip", { zlib: { level: 6 } });
  const pass = new PassThrough();
  archive.pipe(pass);

  archive.append(JSON.stringify(manifest, null, 2), { name: "manifest.json" });
  archive.append(
    "Uncle-Michh capsule export.\n" +
      "Open manifest.json for the index. Media is under media/.\n" +
      "timeline.pdf is a printable view.\n",
    { name: "README.txt" },
  );

  const pdf = await renderTimelinePdf(capsule);
  archive.append(pdf, { name: "timeline.pdf" });

  for (const asset of capsule.assets) {
    const { stream } = await storage.getStream(asset.storageKey);
    archive.append(stream, { name: `media/originals/${asset.id}` });
    if (asset.thumbKey) {
      const { stream: t } = await storage.getStream(asset.thumbKey);
      archive.append(t, { name: `media/thumbs/${asset.id}` });
    }
  }

  archive.finalize().catch((e) => pass.destroy(e));

  return new Response(pass as unknown as ReadableStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${capsule.slug}-export.zip"`,
    },
  });
}
