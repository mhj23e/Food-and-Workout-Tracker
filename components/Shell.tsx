"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useApp } from "./AppProvider";
import Avatar from "./Avatar";
import { FeedIcon, GoalsIcon, HistoryIcon, MeIcon, RingIcon } from "./icons";
import { TITLES } from "@/lib/constants";
import { longDay } from "@/lib/dates";

const TABS = [
  { href: "/", label: "Today", icon: <RingIcon /> },
  { href: "/feed", label: "Feed", icon: <FeedIcon /> },
  { href: "/goals", label: "Goals", icon: <GoalsIcon /> },
  { href: "/history", label: "History", icon: <HistoryIcon /> },
  { href: "/me", label: "Me", icon: <MeIcon /> },
];

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { status, people, today } = useApp();

  return (
    <>
      <header className="hd">
        <div className="wrap hrow">
          <div>
            <p className="cap">{today ? longDay(today) : " "}</p>
            <h1>{TITLES[path] ?? "Today"}</h1>
          </div>
          <div className="avs">
            <span className="stack">
              {people.map((p) => (
                <Avatar key={p.id} p={p} />
              ))}
            </span>
          </div>
        </div>
      </header>

      <main className="wrap">
        {status === "loading" && <div className="note"><span>Connecting…</span></div>}
        {status === "error" && (
          <div className="note">
            <span>Couldn’t reach your data right now. Check your connection and try again.</span>
          </div>
        )}
        {status === "not_member" && (
          <div className="note">
            <span>This account isn’t on the invite list. Sign out and use the email Mark added.</span>
            <form action="/auth/signout" method="post">
              <button className="pill" type="submit">Sign Out</button>
            </form>
          </div>
        )}
        {status === "ready" && children}
      </main>

      <nav className="tabbar" aria-label="Sections">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} aria-current={path === t.href ? "page" : undefined}>
            {t.icon}
            {t.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
