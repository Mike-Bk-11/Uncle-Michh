import type { NextAuthConfig, DefaultSession } from "next-auth";
// Side-effect import so the `next-auth/jwt` module is loaded for augmentation.
import type {} from "next-auth/jwt";

type AppRole = "UNCLE" | "PARENT" | "CHILD";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: AppRole;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: AppRole;
  }
}

// Edge-safe config: no Prisma, no bcrypt. Providers are added in `src/auth.ts`.
export const authConfig = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = (user as { id: string }).id;
        token.role = (user as { role: AppRole }).role;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      return session;
    },
  },
} satisfies NextAuthConfig;

