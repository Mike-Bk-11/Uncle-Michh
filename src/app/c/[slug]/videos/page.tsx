import Link from "next/link";
import { prisma } from "@/lib/db";
import { loadAuthorizedCapsule } from "@/server/authz";

export default async function Videos({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { capsule } = await loadAuthorizedCapsule(slug);
  const videos = await prisma.mediaAsset.findMany({
    where: { capsuleId: capsule.id, kind: "VIDEO" },
    orderBy: [{ takenAt: "asc" }, { createdAt: "asc" }],
  });

  return (
    <main className="mx-auto max-w-5xl p-8">
      <Link href={`/c/${slug}`} className="text-sm">← Home</Link>
      <h1 className="mt-2 text-3xl font-semibold">Videos</h1>
      {videos.length === 0 && (
        <p className="mt-6 text-stone-500">No videos yet.</p>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((v) => (
          <video
            key={v.id}
            controls
            preload="metadata"
            poster={v.thumbKey ? `/api/media/${v.id}?variant=thumb` : undefined}
            className="aspect-video w-full rounded bg-black"
          >
            <source src={`/api/media/${v.id}`} type={v.mime} />
          </video>
        ))}
      </div>
    </main>
  );
}
