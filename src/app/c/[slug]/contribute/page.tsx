import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { loadAuthorizedCapsule } from "@/server/authz";
import MemoryForm, {
  type UploadedAsset,
} from "@/app/admin/capsule/[id]/MemoryForm";
import { ToastProvider } from "@/app/admin/_ui/Toast";

function thumbUrlFor(asset: { id: string; kind: string }): string {
  if (asset.kind === "IMAGE") return `/api/media/${asset.id}?variant=thumb`;
  return `/api/media/${asset.id}`;
}

export default async function ContributePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { user, capsule, membership } = await loadAuthorizedCapsule(slug);
  const canContribute =
    user.role === "UNCLE" || membership?.role === "PARENT";
  if (!canContribute) redirect(`/c/${slug}`);

  const libraryRows = await prisma.mediaAsset.findMany({
    where: { capsuleId: capsule.id },
    orderBy: { createdAt: "desc" },
  });
  const library: UploadedAsset[] = libraryRows.map((a) => ({
    id: a.id,
    name: a.storageKey.split("/").pop() ?? a.id,
    kind:
      a.kind === "IMAGE"
        ? "IMAGE"
        : a.kind === "VIDEO"
        ? "VIDEO"
        : a.kind === "AUDIO"
        ? "AUDIO"
        : "OTHER",
    previewUrl: thumbUrlFor(a),
  }));

  return (
    <ToastProvider>
      <main className="mx-auto max-w-3xl p-8">
        <Link
          href={`/c/${slug}`}
          className="text-sm text-stone-600 hover:text-stone-900"
        >
          ← Back to {capsule.childName}
        </Link>
        <h1 className="mt-3 text-3xl font-semibold text-stone-900">
          Add a memory
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          Share a moment with {capsule.childName}. Upload photos, videos, or
          recordings, and add a short note.
        </p>

        <section className="mt-8 rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <MemoryForm capsuleId={capsule.id} library={library} />
        </section>
      </main>
    </ToastProvider>
  );
}
