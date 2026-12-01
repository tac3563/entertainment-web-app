"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { LogoMark } from "@/components/icons";
import { PendingOverlay } from "@/components/link-pending";
import { NavCount } from "@/components/nav-count";
import { SearchBox, SearchBoxSkeleton } from "@/components/search-box";
import { site } from "@/config/site";
import { useWatchlist } from "@/hooks/use-watchlist";

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      transitionTypes={["page"]}
      aria-current={active ? "page" : undefined}
      className={`relative flex items-center gap-2 rounded-full px-3.5 py-2 font-medium transition-colors duration-300 ${
        active ? "bg-raised text-fg" : "text-muted hover:text-fg"
      }`}
    >
      {children}
      <PendingOverlay className={`rounded-full text-fg ${active ? "bg-raised" : "bg-bg"}`} />
    </Link>
  );
}

type SiteHeaderProps = {
  /** How many services are saved, rendered on the server (see `ServicesCount`). */
  servicesCount?: ReactNode;
  /** How many open rooms you're in, rendered on the server (see `RoomsCount`). */
  roomsCount?: ReactNode;
};

export function SiteHeader({ servicesCount, roomsCount }: SiteHeaderProps) {
  const { ready, items } = useWatchlist();

  return (
    <header className="flex flex-wrap items-center gap-x-8 gap-y-4">
      <Link href="/" transitionTypes={["page"]} className="flex items-center gap-2.5 text-fg">
        <LogoMark className="text-accent" />
        <span className="font-display text-[26px] font-extrabold tracking-[-0.04em]">{site.name}</span>
      </Link>

      {/* Phones get the bottom tab bar instead; My services, which isn't in it, stays up here. */}
      <Link
        href={site.services.href}
        className="ml-auto flex items-center gap-2 text-sm font-medium text-muted hover:text-fg md:hidden"
      >
        {site.services.nav}
        {servicesCount}
      </Link>

      <nav aria-label="Main" className="hidden flex-wrap gap-1 md:flex">
        {site.nav.map((link) => (
          <NavLink key={link.href} href={link.href}>
            {link.label}
          </NavLink>
        ))}
        <NavLink href={site.watchlist.href}>
          {site.watchlist.nav}
          {ready && items.length > 0 && <NavCount count={items.length} label="saved" />}
        </NavLink>
        <NavLink href={site.services.href}>
          {site.services.nav}
          {servicesCount}
        </NavLink>
        <NavLink href={site.rooms.href}>
          {site.rooms.nav}
          {roomsCount}
        </NavLink>
      </nav>

      <div className="w-full md:ml-auto md:w-auto md:max-w-[380px] md:flex-[1_1_260px]">
        <Suspense fallback={<SearchBoxSkeleton />}>
          <SearchBox />
        </Suspense>
      </div>
    </header>
  );
}
