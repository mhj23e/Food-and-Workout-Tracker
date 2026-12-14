"use client";

import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import Avatar, { firstName } from "@/components/Avatar";
import { useData } from "@/components/DataProvider";
import EntryFeed from "@/components/EntryFeed";
import Stats from "@/components/Stats";
import { addDays, addMonths, dayString, longDay, monthOf, parseDay, shortDay } from "@/lib/dates";
import { entriesBetween } from "@/lib/queries";
import type { Entry } from "@/lib/types";

export default function HistoryPage() {
  const { supabase, people, meId, today } = useApp();
  const { version } = useData();
  const [ym, setYm] = useState(monthOf(today));
  const [sel, setSel] = useState<string | null>(null);
  const [month, setMonth] = useState<{ ym: string; items: Entry[] } | null>(null);
  const [failed, setFailed] = useState(false);

  const start = ym + "-01";
  const sd = parseDay(start);
  const end = dayString(new Date(sd.getFullYear(), sd.getMonth() + 1, 0));

  useEffect(() => {
    let live = true;
    entriesBetween(supabase, start, end)
      .then((items) => {
        if (!live) return;
        setMonth({ ym, items });
        setFailed(false);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [supabase, ym, start, end, version]);

  const items = useMemo(() => (month?.ym === ym ? month.items : []), [month, ym]);
  const offset = (sd.getDay() + 6) % 7;
  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const day = sel && monthOf(sel) === ym ? sel : null;
  const dayItems = useMemo(() => (day ? items.filter((e) => e.date === day) : []), [items, day]);

  return (
    <section className="view">
      {failed && <div className="note"><span>Couldn’t load this month. Check your connection.</span></div>}
      <div className="calc" style={{ marginTop: 8 }}>
        <div className="mnav">
          <button type="button" aria-label="Previous month" onClick={() => { setYm(addMonths(ym, -1)); setSel(null); }}>‹</button>
          <b>{sd.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</b>
          <button type="button" aria-label="Next month" disabled={ym >= monthOf(today)} onClick={() => { setYm(addMonths(ym, 1)); setSel(null); }}>›</button>
        </div>
        <div className="cal">
          {["M", "T", "W", "T", "F", "S", "S"].map((w, i) => <div className="wd" key={i}>{w}</div>)}
          {Array.from({ length: offset }, (_, i) => <div className="day out" key={"o" + i} />)}
          {days.map((d) => {
            const active = people.filter((p) => items.some((e) => e.date === d && e.user_id === p.id));
            return (
              <button
                key={d}
                type="button"
                className={`day ${d === today ? "today" : ""} ${day === d ? "sel" : ""}`}
                disabled={d > today}
                aria-label={`${shortDay(d)}${active.length ? `, ${active.map(firstName).join(" and ")} logged` : ""}`}
                onClick={() => setSel(d)}
              >
                <b>{parseDay(d).getDate()}</b>
                <span className="pd">
                  {active.map((p) => <i key={p.id} style={{ background: p.color }} />)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="sh"><h2>{day ? longDay(day) : "Pick a Day"}</h2></div>
      <div className="feed">
        {day ? (
          dayItems.length ? <EntryFeed entries={dayItems} /> : <div className="card"><p className="empty">Nothing logged that day.</p></div>
        ) : (
          <div className="card"><p className="empty">Tap a day to see both of your meals and workouts.</p></div>
        )}
      </div>

      <div className="sh"><h2>Month Totals</h2></div>
      <div className="cols">
        {people.map((p) => {
          const mine = items.filter((e) => e.user_id === p.id);
          const x = mine.filter((e) => e.kind === "exercise");
          const daysLogged = new Set(mine.map((e) => e.date)).size;
          return (
            <div className="card" key={p.id}>
              <div className="chd"><Avatar p={p} /><div className="who"><b>{p.id === meId ? "You" : firstName(p)}</b></div></div>
              <Stats
                items={[
                  [daysLogged, "days logged", "var(--acc)"],
                  [x.length, "workouts", "#ff375f"],
                  [x.reduce((a, e) => a + (e.kind === "exercise" ? Number(e.minutes) || 0 : 0), 0), "active min", "var(--green)"],
                  [mine.length - x.length, "meals", "#ff9f0a"],
                ]}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
