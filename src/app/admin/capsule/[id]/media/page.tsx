import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUncle } from "@/server/authz";
import MediaLibrary, { type LibraryAsset } from "./MediaLibrary";

export default async function MediaLibraryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUncle();
  const { id } = await params;

  const capsule = await prisma.capsule.findUnique({
    where: { id },
    select: { id: true, childName: true, slug: true, heroAssetId: true },
  });
  if (!capsule) notFound();

  const rows = await prisma.mediaAsset.findMany({
    where: { capsuleId: id },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { memories: true } } },
  });

  const assets: LibraryAsset[] = rows.map((a) => ({
    id: a.id,
    kind: a.kind,
    mime: a.mime,
    bytes: a.bytes,
    width: a.width,
    height: a.height,
    takenAt: a.takenAt ? a.takenAt.toISOString() : null,
    createdAt: a.createdAt.toISOString(),
    memoryCount: a._count.memories,
    isHero: capsule.heroAssetId === a.id,
    storageKey: a.storageKey,
  }));

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
        >
          <span aria-hidden>←</span> All capsules
        </Link>
        <Link
          href={`/admin/capsule/${capsule.id}`}
          className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
        >
          <span aria-hidden>←</span> {capsule.childName}
        </Link>
      </div>
      <h1 className="mt-2 text-2xl font-semibold text-stone-900">
        Media library
      </h1>
      <p className="text-sm text-stone-500">
        Every photo, video, and audio file uploaded to {capsule.childName}&apos;s
        capsule.
      </p>
      <div className="mt-6">
        <MediaLibrary capsuleId={capsule.id} assets={assets} />
      </div>
    </main>
  );
}
