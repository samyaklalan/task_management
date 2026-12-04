"use client";

import { Menu, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

import { Sidebar } from "./sidebar";

/** Sidebar on wide screens; a top bar with a slide-out menu on phones and tablets. */
export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  // Close the phone menu whenever the page changes (e.g. browser back).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenuOpen(false);
  }

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-zinc-200 bg-white/95 px-4 py-2.5 backdrop-blur lg:hidden">
        <Button variant="ghost" size="icon" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
          <Menu className="size-5" aria-hidden="true" />
        </Button>
        <Logo />
      </header>

      {/* Phone menu */}
      <div className={cn("fixed inset-0 z-40 lg:hidden", menuOpen ? "" : "pointer-events-none")} aria-hidden={!menuOpen}>
        <div className={cn("absolute inset-0 bg-zinc-900/40 transition-opacity", menuOpen ? "opacity-100" : "opacity-0")} onClick={() => setMenuOpen(false)} />
        <div
          className={cn(
            "absolute inset-y-0 left-0 w-[280px] max-w-[85%] overflow-y-auto border-r border-zinc-200 bg-zinc-50 shadow-xl transition-transform",
            menuOpen ? "translate-x-0" : "-translate-x-full",
          )}
          inert={!menuOpen}
        >
          <div className="flex justify-end px-3 pt-3">
            <Button variant="ghost" size="icon-sm" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
              <X className="size-4" aria-hidden="true" />
            </Button>
          </div>
          <Sidebar onNavigate={() => setMenuOpen(false)} />
        </div>
      </div>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[240px] shrink-0 overflow-y-auto border-r border-zinc-200 bg-zinc-50 lg:block">
        <Sidebar />
      </aside>

      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
