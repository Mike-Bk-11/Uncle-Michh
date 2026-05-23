import Link from "next/link";
import { loadAuthorizedCapsule } from "@/server/authz";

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
  const { capsule } = await loadAuthorizedCapsule(slug);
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
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/api/media/${capsule.heroAssetId}?variant=thumb`}
          alt=""
          className="mt-8 max-h-96 w-full rounded-xl object-contain"
        />
      )}

      <nav className="mt-10 grid gap-4 sm:grid-cols-3">
        <CardLink href={`/c/${slug}/timeline`} title="Timeline" sub="Memories by year" />
        <CardLink href={`/c/${slug}/videos`} title="Videos" sub="Family recordings" />
        <CardLink href={`/c/${slug}/letters`} title="Open Later" sub="Locked messages" />
      </nav>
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
