import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { authConfig } from "@/auth.config";

const credSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  events: {
    async signIn({ user }) {
      // Surfaces in Vercel function logs.
      console.log(
        `[auth] sign-in id=${user.id ?? "?"} email=${user.email ?? "?"} role=${(user as { role?: string }).role ?? "?"}`,
      );
    },
    async signOut(message) {
      const token = "token" in message ? message.token : null;
      console.log(
        `[auth] sign-out id=${token?.id ?? "?"} email=${(token as { email?: string } | null)?.email ?? "?"}`,
      );
    },
  },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credSchema.safeParse(raw);
        if (!parsed.success) return null;
        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
        });
        if (!user) {
          console.log(`[auth] failed sign-in (no such user) email=${parsed.data.email}`);
          return null;
        }
        const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!ok) {
          console.log(`[auth] failed sign-in (bad password) email=${user.email}`);
          return null;
        }
        return {
          id: user.id,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
});
