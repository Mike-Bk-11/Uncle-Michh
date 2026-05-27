import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUncle } from "@/server/authz";
import MemoryForm, { type UploadedAsset } from "./MemoryForm";
import LetterForm from "./LetterForm";
import CapsuleProfileForm from "./CapsuleProfileForm";
import { MemoryRow, MemoriesEmpty } from "./MemoryRow";
import { LetterRow } from "./LetterRow";
import { Card, CardHeader, CardTitle } from "../../_ui/Card";
import { PeopleForm } from "./PeopleForm";
import { ConfirmButton } from "../../_ui/ConfirmButton";
import { removeCapsuleMember } from "../../actions";

function dateInput(d: Date | string): string {
  const iso = typeof d === "string" ? d : d.toISOString();
  return iso.slice(0, 10);
}

function thumbUrlFor(asset: { id: string; kind: string }): string {
  if (asset.kind === "IMAGE") return `/api/media/${asset.id}?variant=thumb`;
  return `/api/media/${asset.id}`;
}

export default async function CapsuleAdmin({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUncle();
  const { id } = await params;
  const capsule = await prisma.capsule.findUnique({
    where: { id },
    include: {
      heroAsset: true,
      memories: {
        orderBy: { occurredOn: "desc" },
        include: {
          assets: {
            orderBy: { order: "asc" },
            include: { asset: true },
          },
        },
      },
      letters: { orderBy: { createdAt: "desc" } },
      members: {
        orderBy: { createdAt: "asc" },
        include: { user: { select: { id: true, email: true } } },
      },
    },
  });
  if (!capsule) notFound();

  const memberUserIds = new Set(capsule.members.map((m) => m.userId));
  const eligibleUsers = await prisma.user.findMany({
    where: { role: { in: ["PARENT", "CHILD"] }, id: { notIn: [...memberUserIds] } },
    select: { id: true, email: true, role: true },
    orderBy: { email: "asc" },
  });
  const eligible = eligibleUsers.map((u) => ({
    id: u.id,
    email: u.email,
    role: u.role as "PARENT" | "CHILD",
  }));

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
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
      >
        <span aria-hidden>←</span> All capsules
      </Link>

      <Card className="mt-3">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          {capsule.heroAsset ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thumbUrlFor(capsule.heroAsset)}
              alt=""
              className="h-24 w-24 shrink-0 rounded-lg object-cover sm:h-28 sm:w-28"
            />
          ) : (
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-xs text-stone-500 sm:h-28 sm:w-28">
              No hero
            </div>
          )}
          <div className="min-w-0 flex-1">
            <CapsuleProfileForm
              capsule={{
                id: capsule.id,
                slug: capsule.slug,
                childName: capsule.childName,
                dob: dateInput(capsule.dob),
              }}
            />
            <div className="mt-3 flex flex-wrap gap-3 text-sm">
              <Link
                href={`/c/${capsule.slug}`}
                className="text-amber-700 hover:underline"
              >
                View capsule →
              </Link>
              <Link
                href={`/admin/capsule/${capsule.id}/media`}
                className="text-amber-700 hover:underline"
              >
                Media library →
              </Link>
              <a
                href={`/api/export/${capsule.id}`}
                className="text-amber-700 hover:underline"
              >
                Download ZIP backup
              </a>
            </div>
          </div>
        </div>
      </Card>

      <section className="mt-8">
        <Card>
          <CardHeader>
            <CardTitle>People ({capsule.members.length})</CardTitle>
          </CardHeader>
          {capsule.members.length === 0 ? (
            <p className="text-sm text-stone-500">
              No parents or children added yet.
            </p>
          ) : (
            <ul className="mb-4 grid gap-2">
              {capsule.members.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between rounded border border-stone-200 px-3 py-2"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-stone-900">
                      {m.user.email}
                    </span>
                    <span
                      className={`ml-2 rounded px-1.5 text-xs font-semibold ${
                        m.role === "PARENT"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {m.role}
                    </span>
                  </div>
                  <ConfirmButton
                    action={removeCapsuleMember}
                    hidden={{ id: m.id, capsuleId: capsule.id }}
                    confirmMessage={`Remove ${m.user.email} from this capsule?`}
                    successMessage="Removed"
                    label="Remove"
                  />
                </li>
              ))}
            </ul>
          )}
          <PeopleForm capsuleId={capsule.id} eligible={eligible} />
        </Card>
      </section>

      <section id="new-memory" className="mt-8">
        <Card>
          <CardHeader>
            <CardTitle>New memory</CardTitle>
          </CardHeader>
          <MemoryForm capsuleId={capsule.id} library={library} />
        </Card>
      </section>

      <section className="mt-8">
        <Card>
          <CardHeader>
            <CardTitle>New Open Later letter</CardTitle>
          </CardHeader>
          <LetterForm capsuleId={capsule.id} />
        </Card>
      </section>

      <section className="mt-10">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-xl font-semibold text-stone-900">
            Memories ({capsule.memories.length})
          </h2>
        </div>
        <div className="grid gap-3">
          {capsule.memories.length === 0 && <MemoriesEmpty />}
          {capsule.memories.map((m) => {
            const assets: UploadedAsset[] = m.assets.map((ma) => ({
              id: ma.asset.id,
              name: ma.asset.storageKey.split("/").pop() ?? ma.asset.id,
              kind:
                ma.asset.kind === "IMAGE"
                  ? "IMAGE"
                  : ma.asset.kind === "VIDEO"
                  ? "VIDEO"
                  : "AUDIO",
              previewUrl: thumbUrlFor(ma.asset),
            }));
            return (
              <MemoryRow
                key={m.id}
                capsuleId={capsule.id}
                library={library}
                memory={{
                  id: m.id,
                  title: m.title,
                  occurredOn: m.occurredOn.toISOString(),
                  bodyMd: m.bodyMd,
                  assets,
                }}
              />
            );
          })}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-xl font-semibold text-stone-900">
          Letters ({capsule.letters.length})
        </h2>
        <div className="grid gap-3">
          {capsule.letters.length === 0 && (
            <Card className="text-sm text-stone-500">No letters yet.</Card>
          )}
          {capsule.letters.map((l) => (
            <LetterRow
              key={l.id}
              capsuleId={capsule.id}
              letter={{
                id: l.id,
                title: l.title,
                bodyMd: l.bodyMd,
                unlockAt: l.unlockAt ? l.unlockAt.toISOString() : null,
                unlockAtAge: l.unlockAtAge,
              }}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
