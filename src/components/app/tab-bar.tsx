"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Utensils, Dumbbell, TrendingUp, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

const TABS = [
  { href: "/home", label: "Home", icon: Home },
  { href: "/nutrition", label: "Nutrition", icon: Utensils },
  { href: "/workout", label: "Workout", icon: Dumbbell },
  { href: "/progress", label: "Progress", icon: TrendingUp },
  { href: "/more", label: "More", icon: LayoutGrid },
];

export function TabBar() {
  const pathname = usePathname();
  return (
    <nav className="glass fixed inset-x-0 bottom-0 z-40 border-t border-line/60" style={{ paddingBottom: "var(--sab)" }} aria-label="Primary">
      <div className="mx-auto flex h-[var(--tabbar-h)] max-w-lg items-stretch justify-around px-2">
        {TABS.map((t) => {
          const active = pathname === t.href || pathname.startsWith(t.href + "/");
          const Icon = t.icon;
          return (
            <Link
              key={t.href}
              href={t.href}
              onClick={() => haptic("selection")}
              className={cn("flex w-16 flex-col items-center justify-center gap-1 rounded-xl transition-colors", active ? "text-accent" : "text-muted")}
              aria-current={active ? "page" : undefined}
            >
              <Icon className={cn("size-6 transition-transform", active && "scale-105")} strokeWidth={active ? 2.4 : 2} />
              <span className="text-[10.5px] font-semibold">{t.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
