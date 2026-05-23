import Link from "next/link";
import { prisma } from "@/lib/db";
import { loadAuthorizedCapsule } from "@/server/authz";
import { effectiveUnlockDate, isUnlocked } from "@/server/locks";

export default async function Letters({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { capsule, user } = await loadAuthorizedCapsule(slug);
  const letters = await prisma.letter.findMany({
    where: { capsuleId: capsule.id },
    orderBy: [{ unlockAtAge: "asc" }, { unlockAt: "asc" }],
  });

  const now = new Date();

  return (
    <main className="mx-auto max-w-3xl p-8">
      <Link href={`/c/${slug}`} className="text-sm">← Home</Link>
      <h1 className="mt-2 text-3xl font-semibold">Open Later</h1>
      <p className="text-stone-600">Messages that unlock when you&apos;re old enough.</p>
      <ul className="mt-6 space-y-3">
        {letters.map((l) => {
          const eff = effectiveUnlockDate(l, capsule);
          const unlocked = isUnlocked(l, capsule, now) || user.role === "UNCLE";
          return (
            <li key={l.id} className="rounded-lg border bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium">{l.title}</h3>
                <span className={unlocked ? "text-green-700" : "text-stone-500"}>
                  {unlocked ? "Unlocked" : "Locked"}
                </span>
              </div>
              <div className="mt-1 text-sm text-stone-500">
                {l.unlockAtAge != null && <>At age {l.unlockAtAge}</>}
                {l.unlockAtAge != null && l.unlockAt && " · "}
                {l.unlockAt && <>On {l.unlockAt.toISOString().slice(0, 10)}</>}
                {eff && <> · effective {eff.toISOString().slice(0, 10)}</>}
              </div>
              {unlocked && (
                <p className="mt-3">
                  <Link href={`/c/${slug}/letters/${l.id}`}>Read →</Link>
                </p>
              )}
            </li>
          );
        })}
        {letters.length === 0 && (
          <li className="text-stone-500">No letters yet.</li>
        )}
      </ul>
    </main>
  );
}
