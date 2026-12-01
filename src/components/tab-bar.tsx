"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BookmarkIcon, BrowseIcon, HomeIcon, PeopleIcon, SparkIcon } from "@/components/icons";
import { NavCount } from "@/components/nav-count";
import { site } from "@/config/site";
import { useWatchlist } from "@/hooks/use-watchlist";

/**
 * The phone's navigation: five places in a bar along the bottom, within thumb reach. The top nav
 * takes over from `md` up. Search stays in the header.
 */
export function TabBar({ roomsCount }: { roomsCount?: ReactNode }) {
  const { ready, items } = useWatchlist();
  const tabs = [
    { href: "/", label: "Home", icon: <HomeIcon /> },
    { href: "/browse", label: "Browse", icon: <BrowseIcon /> },
    { href: "/pick", label: "Pick", icon: <SparkIcon /> },
    {
      href: site.watchlist.href,
      label: site.watchlist.nav,
      icon: <BookmarkIcon />,
      count: ready && items.length > 0 ? <NavCount count={items.length} label="saved" /> : null,
    },
    { href: site.rooms.href, label: "Rooms", icon: <PeopleIcon />, count: roomsCount },
  ];

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {tabs.map((tab) => (
          <li key={tab.href}>
            <TabLink href={tab.href} label={tab.label} icon={tab.icon} count={tab.count} />
          </li>
        ))}
      </ul>
    </nav>
  );
}

function TabLink({ href, label, icon, count }: { href: string; label: string; icon: ReactNode; count?: ReactNode }) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      transitionTypes={["page"]}
      aria-current={active ? "page" : undefined}
      className={`relative flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors duration-300 ${
        active ? "text-accent" : "text-muted hover:text-fg"
      }`}
    >
      <span className="relative">
        {icon}
        {count && <span className="absolute -top-1.5 left-4 scale-90">{count}</span>}
      </span>
      {label}
    </Link>
  );
}
