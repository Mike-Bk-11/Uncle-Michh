"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { requireUncle } from "@/server/authz";

type Role = "UNCLE" | "PARENT" | "CHILD";

function normalizeEmail(s: string) {
  return s.trim().toLowerCase();
}

async function ensureNotLastUncle(targetUserId: string) {
  const uncleCount = await prisma.user.count({ where: { role: "UNCLE" } });
  if (uncleCount > 1) return;
  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { role: true },
  });
  if (target?.role === "UNCLE") {
    throw new Error("Cannot remove the last admin (UNCLE).");
  }
}

export async function createUser(formData: FormData) {
  await requireUncle();
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const roleRaw = String(formData.get("role") ?? "");
  if (!email || !password) throw new Error("Email and password are required");
  if (password.length < 8) throw new Error("Password must be at least 8 characters");
  if (roleRaw !== "UNCLE" && roleRaw !== "PARENT" && roleRaw !== "CHILD") {
    throw new Error("Role must be UNCLE, PARENT, or CHILD");
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    throw new Error("Invalid email");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new Error("A user with that email already exists");

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({
    data: { email, passwordHash, role: roleRaw as Role },
  });

  revalidatePath("/admin/users");
}

export async function resetUserPassword(formData: FormData) {
  await requireUncle();
  const id = String(formData.get("id") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  if (!id || !newPassword) throw new Error("Missing fields");
  if (newPassword.length < 8) throw new Error("Password must be at least 8 characters");
  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({ where: { id }, data: { passwordHash } });
  revalidatePath("/admin/users");
}

export async function setUserRole(formData: FormData) {
  const me = await requireUncle();
  const id = String(formData.get("id") ?? "");
  const roleRaw = String(formData.get("role") ?? "");
  if (!id || !roleRaw) throw new Error("Missing fields");
  if (roleRaw !== "UNCLE" && roleRaw !== "PARENT" && roleRaw !== "CHILD") {
    throw new Error("Invalid role");
  }
  if (id === me.id && roleRaw !== "UNCLE") {
    throw new Error("You cannot demote yourself");
  }
  const target = await prisma.user.findUnique({
    where: { id },
    select: { role: true },
  });
  if (!target) throw new Error("User not found");
  if (target.role === "UNCLE" && roleRaw !== "UNCLE") {
    await ensureNotLastUncle(id);
  }
  // Changing role away from PARENT/CHILD wipes memberships that no longer match.
  await prisma.$transaction([
    prisma.user.update({ where: { id }, data: { role: roleRaw as Role } }),
    prisma.capsuleMember.deleteMany({
      where: {
        userId: id,
        role: { not: roleRaw as Role },
      },
    }),
  ]);
  revalidatePath("/admin/users");
}

export async function deleteUser(formData: FormData) {
  const me = await requireUncle();
  const id = String(formData.get("id") ?? "");
  if (!id) throw new Error("Missing id");
  if (id === me.id) throw new Error("You cannot delete yourself");
  await ensureNotLastUncle(id);
  await prisma.user.delete({ where: { id } });
  revalidatePath("/admin/users");
}
