"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApplyTheme, useDueCount } from "@/lib/hooks";
import { useEffectiveSettings } from "@/lib/settings";

export function AppHeader() {
  const pathname = usePathname();
  const due = useDueCount();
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
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-serif text-lg font-semibold tracking-tight">
          <img src="/icon.svg" alt="" className="size-7" />
          Readixy
        </Link>
        <nav className="flex items-center gap-1" aria-label="Chính">
          {link("/", "Thư viện")}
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
        </nav>
      </div>
    </header>
  );
}
