import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { loadAuthorizedCapsule } from "@/server/authz";
import { isUnlocked } from "@/server/locks";
import ReactMarkdown from "react-markdown";

export default async function LetterPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const { capsule, user } = await loadAuthorizedCapsule(slug);
  const letter = await prisma.letter.findUnique({ where: { id } });
  if (!letter || letter.capsuleId !== capsule.id) notFound();

  const unlocked = isUnlocked(letter, capsule);
  const canRead = unlocked || user.role === "UNCLE";

  return (
    <main className="mx-auto max-w-2xl p-8">
      <Link href={`/c/${slug}/letters`} className="text-sm">← Open Later</Link>
      <h1 className="mt-2 text-3xl font-semibold">{letter.title}</h1>
      {!canRead ? (
        <p className="mt-6 text-stone-600">
          This letter is still locked. Come back later.
        </p>
      ) : (
        <article className="mt-6 max-w-none space-y-4 leading-relaxed text-stone-800">
          {!unlocked && (
            <p className="text-sm text-amber-700">
              (Uncle preview — child sees this as locked.)
            </p>
          )}
          <ReactMarkdown>{letter.bodyMd}</ReactMarkdown>
        </article>
      )}
    </main>
  );
}
