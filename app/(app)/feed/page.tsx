"use client";

import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { useData } from "@/components/DataProvider";
import EntryFeed from "@/components/EntryFeed";
import { latestEntries } from "@/lib/queries";
import type { Entry } from "@/lib/types";

const PAGE = 20;

export default function FeedPage() {
  const { supabase } = useApp();
  const { version } = useData();
  const [n, setN] = useState(PAGE);
  const [items, setItems] = useState<Entry[]>([]);
  const [more, setMore] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const sentinel = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  // Refetch the first n on scroll-for-more and whenever anything changes (Realtime).
  useEffect(() => {
    let live = true;
    busy.current = true;
    latestEntries(supabase, n)
      .then((r) => {
        if (!live) return;
        setItems(r.items);
        setMore(r.more);
        setState("ready");
      })
      .catch(() => live && setState((s) => (s === "loading" ? "error" : s)))
      .finally(() => {
        busy.current = false;
      });
    return () => {
      live = false;
    };
  }, [supabase, n, version]);

  // Infinite scroll.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more) return;
    const io = new IntersectionObserver((es) => {
      if (es[0].isIntersecting && !busy.current) setN((x) => x + PAGE);
    }, { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, items.length]);

  return (
    <section className="view">
      <p className="muted" style={{ margin: "6px 4px 14px", fontSize: 15 }}>Everything you both logged, newest first.</p>
      <div className="feed">
        {state === "error" && <div className="card"><p className="empty">Couldn’t load the feed. Check your connection.</p></div>}
        {state === "loading" && <div className="card"><p className="empty">Loading…</p></div>}
        {state === "ready" &&
          (items.length ? (
            <EntryFeed entries={items} />
          ) : (
            <div className="card">
              <p className="empty">Nothing here yet. Meal photos and workouts from both of you show up here, ready for reactions and comments.</p>
            </div>
          ))}
      </div>
      {more && (
        <div className="more" ref={sentinel}>
          <button className="pill" onClick={() => setN((x) => x + PAGE)}>Show More</button>
        </div>
      )}
    </section>
  );
}
