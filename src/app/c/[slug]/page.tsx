import Link from "next/link";
import { loadAuthorizedCapsule } from "@/server/authz";
import ImageLightbox from "./ImageLightbox";

function formatAge(dob: Date, at: Date): string {
  let years = at.getUTCFullYear() - dob.getUTCFullYear();
  let months = at.getUTCMonth() - dob.getUTCMonth();
  let days = at.getUTCDate() - dob.getUTCDate();
  if (days < 0) {
    months -= 1;
    // borrow days from previous month
    const prev = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), 0));
    days += prev.getUTCDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  const parts: string[] = [];
  if (years > 0) parts.push(`${years} year${years === 1 ? "" : "s"}`);
  if (months > 0) parts.push(`${months} month${months === 1 ? "" : "s"}`);
  if (days > 0 || parts.length === 0) {
    parts.push(`${days} day${days === 1 ? "" : "s"}`);
  }
  return `${parts.join(", ")} old`;
}

export default async function CapsuleHome({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { user, capsule, membership } = await loadAuthorizedCapsule(slug);
  const canContribute =
    user.role === "UNCLE" || membership?.role === "PARENT";
  const now = new Date();
  const ageText = formatAge(capsule.dob, now);

  return (
    <main className="mx-auto max-w-3xl p-8">
      <p className="text-sm uppercase tracking-wide text-stone-500">A time capsule</p>
      <h1 className="mt-2 text-4xl font-semibold leading-tight">
        For {capsule.childName},
        <br />
        when you grow up
      </h1>
      <p className="mt-4 text-stone-600">
        You&apos;re {ageText} today ({now.toISOString().slice(0, 10)}).
      </p>
      {capsule.heroAssetId && (
        <ImageLightbox
          thumbSrc={`/api/media/${capsule.heroAssetId}?variant=thumb`}
          fullSrc={`/api/media/${capsule.heroAssetId}`}
          className="mt-8 max-h-96 w-full rounded-xl object-contain"
        />
      )}

      <nav className="mt-10 grid gap-4 sm:grid-cols-3">
        <CardLink href={`/c/${slug}/timeline`} title="Timeline" sub="Memories by year" />
        <CardLink href={`/c/${slug}/videos`} title="Videos" sub="Family recordings" />
        <CardLink href={`/c/${slug}/letters`} title="Open Later" sub="Locked messages" />
      </nav>
      {canContribute && (
        <div className="mt-6">
          <Link
            href={`/c/${slug}/contribute`}
            className="inline-flex items-center rounded bg-amber-700 px-4 py-2 text-sm font-medium text-white hover:bg-amber-800"
          >
            + Add a memory
          </Link>
        </div>
      )}
    </main>
  );
}

function CardLink({ href, title, sub }: { href: string; title: string; sub: string }) {
  return (
    <Link
      href={href}
      className="block rounded-lg border bg-white p-4 shadow-sm hover:shadow"
    >
      <div className="text-lg font-medium">{title}</div>
      <div className="text-sm text-stone-500">{sub}</div>
    </Link>
  );
}
