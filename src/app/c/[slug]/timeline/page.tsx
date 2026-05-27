import Link from "next/link";
import { prisma } from "@/lib/db";
import { loadAuthorizedCapsule } from "@/server/authz";
import ReactMarkdown from "react-markdown";
import ImageLightbox from "../ImageLightbox";

export default async function Timeline({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { capsule } = await loadAuthorizedCapsule(slug);
  const memories = await prisma.memory.findMany({
    where: { capsuleId: capsule.id },
    orderBy: { occurredOn: "asc" },
    include: { assets: { include: { asset: true }, orderBy: { order: "asc" } } },
  });

  const byYear = new Map<number, typeof memories>();
  for (const m of memories) {
    const y = m.occurredOn.getUTCFullYear();
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y)!.push(m);
  }
  const years = [...byYear.keys()].sort();

  return (
    <main className="mx-auto max-w-3xl p-8">
      <Link href={`/c/${slug}`} className="text-sm">← Home</Link>
      <h1 className="mt-2 text-3xl font-semibold">Timeline</h1>
      {years.length === 0 && (
        <p className="mt-6 text-stone-500">No memories yet.</p>
      )}
      {years.map((y) => (
        <section key={y} className="mt-10">
          <h2 className="text-2xl font-semibold text-amber-800">{y}</h2>
          <ul className="mt-4 space-y-6">
            {byYear.get(y)!.map((m) => (
              <li key={m.id} className="rounded-lg border bg-white p-4 shadow-sm">
                <div className="text-sm text-stone-500">
                  {m.occurredOn.toISOString().slice(0, 10)}
                </div>
                <h3 className="mt-1 text-lg font-medium">{m.title}</h3>
                <div className="mt-2 max-w-none text-sm leading-relaxed text-stone-700">
                  <ReactMarkdown>{m.bodyMd}</ReactMarkdown>
                </div>
                {m.assets.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {m.assets.map((a) => (
                      <ImageLightbox
                        key={a.assetId}
                        thumbSrc={`/api/media/${a.assetId}?variant=thumb`}
                        fullSrc={`/api/media/${a.assetId}`}
                        className="aspect-square w-full rounded object-cover"
                      />
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
