import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";

export default async function Home() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  if (session.user.role === "CHILD" && session.user.capsuleId) {
    const c = await prisma.capsule.findUnique({
      where: { id: session.user.capsuleId },
    });
    if (c) redirect(`/c/${c.slug}`);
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
