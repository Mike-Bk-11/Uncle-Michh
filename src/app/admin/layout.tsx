import Link from "next/link";
import { ToastProvider } from "./_ui/Toast";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <div className="min-h-screen bg-stone-50">
        <header className="border-b border-stone-200 bg-white">
          <nav className="mx-auto flex max-w-5xl items-center justify-between p-4">
            <Link href="/admin" className="font-semibold text-stone-900">
              Uncle&apos;s Admin
            </Link>
            <div className="flex items-center gap-4 text-sm">
              <Link href="/admin" className="text-stone-600 hover:text-stone-900">
                Capsules
              </Link>
              <Link href="/admin/users" className="text-stone-600 hover:text-stone-900">
                Users
              </Link>
              <form action="/api/auth/signout" method="post">
                <button
                  type="submit"
                  className="text-stone-600 hover:text-stone-900"
                >
                  Log out
                </button>
              </form>
            </div>
          </nav>
        </header>
        {children}
      </div>
    </ToastProvider>
  );
}
