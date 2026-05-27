import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUncle } from "@/server/authz";
import { NewUserForm } from "./NewUserForm";
import { UserRow } from "./UserRow";

export default async function UsersAdmin() {
  const me = await requireUncle();
  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    include: {
      memberships: {
        include: { capsule: { select: { slug: true, childName: true } } },
      },
    },
  });

  type Role = "UNCLE" | "PARENT" | "CHILD";
  const shaped = users.map((u) => ({
    id: u.id,
    email: u.email,
    role: u.role as Role,
    createdAt: u.createdAt.toISOString(),
    memberships: u.memberships.map((m) => ({
      capsuleSlug: m.capsule.slug,
      capsuleName: m.capsule.childName,
      role: m.role as Role,
    })),
  }));

  const admins = shaped.filter((u) => u.role === "UNCLE");
  const others = shaped.filter((u) => u.role !== "UNCLE");

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        href="/admin"
        className="text-sm text-stone-600 hover:text-stone-900"
      >
        ← Capsules
      </Link>
      <h1 className="mt-3 text-2xl font-semibold text-stone-900">Users</h1>
      <p className="mt-1 text-sm text-stone-500">
        Admins (UNCLE) see and edit every capsule. Parents and children only see
        capsules they&apos;re added to.
      </p>

      <div className="mt-6">
        <NewUserForm />
      </div>

      <section className="mt-2">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">
          Admins ({admins.length})
        </h2>
        <ul className="grid gap-2">
          {admins.map((u) => (
            <UserRow key={u.id} user={u} selfId={me.id} />
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">
          Parents &amp; children ({others.length})
        </h2>
        {others.length === 0 ? (
          <p className="text-sm text-stone-500">No parent or child users yet.</p>
        ) : (
          <ul className="grid gap-2">
            {others.map((u) => (
              <UserRow key={u.id} user={u} selfId={me.id} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
