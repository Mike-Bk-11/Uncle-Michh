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

/**
 * Load a capsule by slug and ensure the current session is allowed to read it.
 * UNCLE can read any capsule; CHILD only their own.
 */
export async function loadAuthorizedCapsule(slug: string) {
  const user = await requireUser();
  const capsule = await prisma.capsule.findUnique({ where: { slug } });
  if (!capsule) notFound();
  if (user.role === "CHILD" && user.capsuleId !== capsule.id) {
    throw new Response("Forbidden", { status: 403 });
  }
  return { user, capsule };
}

export async function canAccessCapsuleId(capsuleId: string) {
  const user = await requireUser();
  if (user.role === "UNCLE") return user;
  if (user.capsuleId !== capsuleId) {
    throw new Response("Forbidden", { status: 403 });
  }
  return user;
}
