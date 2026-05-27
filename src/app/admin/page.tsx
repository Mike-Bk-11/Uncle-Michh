import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireUncle } from "@/server/authz";
import { deleteCapsule } from "./actions";
import NewCapsuleForm from "./NewCapsuleForm";
import { Card } from "./_ui/Card";
import { ConfirmButton } from "./_ui/ConfirmButton";

export default async function Admin() {
  await requireUncle();
  const capsules = await prisma.capsule.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      heroAsset: true,
      members: {
        where: { role: "CHILD" },
        include: { user: { select: { email: true } } },
        take: 1,
      },
      _count: {
        select: { memories: true, letters: true, assets: true, members: true },
      },
    },
  });

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex items-baseline justify-between">
        <h1 className="text-3xl font-semibold text-stone-900">Capsules</h1>
        <span className="text-sm text-stone-500">{capsules.length} total</span>
      </div>

      {capsules.length === 0 ? (
        <Card className="text-sm text-stone-500">
          No capsules yet. Create one below.
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {capsules.map((c) => {
            const heroUrl = c.heroAsset
              ? `/api/media/${c.heroAsset.id}?variant=thumb`
              : null;
            return (
              <li key={c.id}>
                <Card className="flex h-full gap-3">
                  {heroUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={heroUrl}
                      alt=""
                      className="h-20 w-20 shrink-0 rounded object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded bg-stone-100 text-[10px] text-stone-500">
                      No hero
                    </div>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link
                      href={`/admin/capsule/${c.id}`}
                      className="truncate text-base font-semibold text-stone-900 hover:underline"
                    >
                      {c.childName}
                    </Link>
                    <p className="text-xs text-stone-500">
                      {c._count.memories} memories · {c._count.letters} letters ·{" "}
                      {c._count.assets} files
                    </p>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {c.members[0]?.user.email
                        ? `Child login: ${c.members[0].user.email}`
                        : "No child login yet"}
                      {c._count.members > 0 && (
                        <> · {c._count.members} member{c._count.members === 1 ? "" : "s"}</>
                      )}
                    </p>
                    <div className="mt-auto flex gap-2 pt-2">
                      <Link
                        href={`/admin/capsule/${c.id}`}
                        className="rounded border border-stone-300 bg-white px-2.5 py-1 text-sm hover:bg-stone-50"
                      >
                        Open
                      </Link>
                      <ConfirmButton
                        action={deleteCapsule}
                        hidden={{ id: c.id, confirmName: c.childName }}
                        confirmPhrase={c.childName}
                        successMessage="Capsule deleted"
                        label="Delete"
                      />
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <section className="mt-8">
        <NewCapsuleForm />
      </section>
    </main>
  );
}
