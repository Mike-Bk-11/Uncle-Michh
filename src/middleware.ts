import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { nextUrl } = req;
  const isAuthed = !!req.auth;
  const path = nextUrl.pathname;

  const isPublic =
    path === "/" ||
    path === "/login" ||
    path.startsWith("/api/auth") ||
    path.startsWith("/_next") ||
    path.startsWith("/favicon");

  if (isPublic) return;

  // Cron routes are protected separately via CRON_SECRET header check.
  if (path.startsWith("/api/cron")) return;

  if (!isAuthed) {
    const url = new URL("/login", nextUrl);
    url.searchParams.set("next", path);
    return Response.redirect(url);
  }

  // Admin gated to UNCLE.
  if (path.startsWith("/admin") && req.auth!.user.role !== "UNCLE") {
    return new Response("Forbidden", { status: 403 });
  }
});

export const config = {
  // Run middleware on everything except static assets.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
