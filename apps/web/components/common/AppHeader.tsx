"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApplyTheme, useDueCount } from "@/lib/hooks";
import { useEffectiveSettings } from "@/lib/settings";
import { logoutUser, useAuthUser } from "@/lib/sync";

export function AppHeader() {
  const pathname = usePathname();
  const due = useDueCount();
  const user = useAuthUser();
  useApplyTheme(useEffectiveSettings().theme);

  const link = (href: string, label: React.ReactNode) => (
    <Link
      href={href}
      className={`rounded-full px-3 py-1.5 text-sm transition-colors ${
        pathname === href ? "bg-fg text-bg" : "text-muted hover:text-fg"
      }`}
    >
      {label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4">
        <Link href="/" className="flex items-center gap-2 font-serif text-lg font-semibold tracking-tight">
          <img src="/icon.svg" alt="" className="size-7" />
          Readixy
        </Link>
        <nav className="flex items-center gap-1" aria-label="Chính">
          {link("/", "Thư viện")}
          {link("/my", "Tủ sách")}
          {link(
            "/review",
            <span className="flex items-center gap-1.5">
              Ôn tập
              {!!due && (
                <span className="min-w-5 rounded-full bg-accent px-1.5 text-center text-xs leading-5 text-accent-fg" aria-label={`${due} thẻ đến hạn`}>
                  {due}
                </span>
              )}
            </span>,
          )}
          {user === null && (
            <a
              href={`/api/auth/google?next=${encodeURIComponent(pathname || "/my")}`}
              className="ml-1 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-fg transition-colors hover:bg-border/40"
            >
              Đăng nhập
            </a>
          )}
          {user && (
            <div className="ml-1 flex items-center gap-1.5">
              <Link href="/my" title={user.email} className="flex items-center">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name ?? user.email} className="size-7 rounded-full border border-border" />
                ) : (
                  <span className="flex size-7 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-fg">
                    {(user.name ?? user.email)[0]?.toUpperCase()}
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={() => void logoutUser()}
                className="rounded-full px-2 py-1 text-xs text-muted hover:text-fg"
                title="Đăng xuất"
              >
                Thoát
              </button>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
