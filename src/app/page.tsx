import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";

export default async function Home() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  if (session.user.role !== "UNCLE") {
    // For PARENT/CHILD members: if they belong to exactly one capsule, jump there.
    const memberships = await prisma.capsuleMember.findMany({
      where: { userId: session.user.id },
      include: { capsule: { select: { slug: true } } },
      orderBy: { createdAt: "asc" },
    });
    if (memberships.length === 1) {
      redirect(`/c/${memberships[0].capsule.slug}`);
    }
    const capsules = memberships.map((m) => m.capsule);
    return (
      <main className="mx-auto max-w-3xl p-8">
        <h1 className="text-3xl font-semibold">Your capsules</h1>
        <ul className="mt-6 space-y-3">
          {capsules.map((c) => (
            <li key={c.slug} className="rounded-lg border bg-white p-4 shadow-sm">
              <Link href={`/c/${c.slug}`} className="text-lg font-medium">
                Open
              </Link>
            </li>
          ))}
          {capsules.length === 0 && (
            <li className="text-stone-500">
              You don&apos;t have access to any capsules yet.
            </li>
          )}
        </ul>
      </main>
    );
  }

  const capsules = await prisma.capsule.findMany({ orderBy: { createdAt: "asc" } });
  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-3xl font-semibold">Time Capsules</h1>
      <ul className="mt-6 space-y-3">
        {capsules.map((c) => (
          <li key={c.id} className="rounded-lg border bg-white p-4 shadow-sm">
            <Link href={`/c/${c.slug}`} className="text-lg font-medium">
              For {c.childName}, when you grow up
            </Link>
          </li>
        ))}
      </ul>
      {session.user.role === "UNCLE" && (
        <p className="mt-8">
          <Link href="/admin">Go to admin →</Link>
        </p>
      )}
    </main>
  );
}
