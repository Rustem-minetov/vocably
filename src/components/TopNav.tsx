"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { LogOut } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/words", label: "Words" },
  { href: "/games", label: "Games" },
  { href: "/exam", label: "Exam" },
  { href: "/settings", label: "Settings" },
];

export function TopNav() {
  const pathname = usePathname();
  const { status } = useSession();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-bg/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[980px] items-center justify-between px-8">
        <div className="flex items-center gap-10">
          <Link
            href={status === "authenticated" ? "/dashboard" : "/"}
            className="font-serif text-[22px] font-semibold tracking-[-0.02em] text-text transition-opacity hover:opacity-80"
          >
            vocably
          </Link>

          {status === "authenticated" && (
            <nav className="flex items-center gap-1" aria-label="Main navigation">
              {NAV_LINKS.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-[8px] px-3 py-1.5 text-[14px] font-medium transition-colors duration-150 ${
                      active
                        ? "bg-surface text-text"
                        : "text-text-muted hover:text-text"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          {status === "authenticated" ? (
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/" })}
              aria-label="Sign out"
              title="Sign out"
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-border bg-surface-elevated px-3 text-[13px] font-medium text-text-muted transition-colors duration-150 hover:border-border-strong hover:text-text"
            >
              <LogOut className="h-3.5 w-3.5 stroke-[1.75]" />
              <span>Sign out</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-[10px] px-3.5 py-2 text-[14px] font-medium text-text-muted transition-colors hover:text-text"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="rounded-[10px] bg-accent px-4 py-2 text-[14px] font-medium text-accent-fg transition-opacity hover:opacity-90"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
