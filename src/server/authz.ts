import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";

export async function requireUser() {
  const session = await auth();
  if (!session?.user) throw new Response("Unauthorized", { status: 401 });
  return session.user;
}

export async function requireUncle() {
  const user = await requireUser();
  if (user.role !== "UNCLE") throw new Response("Forbidden", { status: 403 });
  return user;
}

async function findMembership(userId: string, capsuleId: string) {
  return prisma.capsuleMember.findUnique({
    where: { userId_capsuleId: { userId, capsuleId } },
    select: { role: true },
  });
}

/**
 * Load a capsule by slug and ensure the current session is allowed to read it.
 * UNCLE can read any capsule; PARENT/CHILD only those they're a member of.
 */
export async function loadAuthorizedCapsule(slug: string) {
  const user = await requireUser();
  const capsule = await prisma.capsule.findUnique({ where: { slug } });
  if (!capsule) notFound();
  if (user.role === "UNCLE") {
    return { user, capsule, membership: null as { role: "UNCLE" } | null };
  }
  const membership = await findMembership(user.id, capsule.id);
  if (!membership) throw new Response("Forbidden", { status: 403 });
  return { user, capsule, membership };
}

export async function canAccessCapsuleId(capsuleId: string) {
  const user = await requireUser();
  if (user.role === "UNCLE") return user;
  const membership = await findMembership(user.id, capsuleId);
  if (!membership) throw new Response("Forbidden", { status: 403 });
  return user;
}

/**
 * Allowed to contribute to a capsule: UNCLE, or PARENT member.
 * CHILD members are read-only and are rejected.
 */
export async function requireCapsuleContributor(capsuleId: string) {
  const user = await requireUser();
  if (user.role === "UNCLE") return user;
  const membership = await findMembership(user.id, capsuleId);
  if (!membership || membership.role !== "PARENT") {
    throw new Response("Forbidden", { status: 403 });
  }
  return user;
}

/**
 * Allowed to administer a capsule (delete, edit profile, manage letters/hero):
 * UNCLE only. The capsuleId argument is accepted for API symmetry / future
 * per-capsule admin role support.
 */
export async function requireCapsuleAdmin(_capsuleId: string) {
  return requireUncle();
}

