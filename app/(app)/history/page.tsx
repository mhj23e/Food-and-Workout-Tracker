"use client";

import { useState } from "react";
import { useApp } from "@/components/AppProvider";
import Avatar, { firstName } from "@/components/Avatar";
import Stats from "@/components/Stats";
import { addDays, addMonths, dayString, longDay, monthOf, parseDay, shortDay } from "@/lib/dates";

export default function HistoryPage() {
  const { people, meId, today } = useApp();
  const [ym, setYm] = useState(monthOf(today));
  const [sel, setSel] = useState<string | null>(null);

  const start = ym + "-01";
  const sd = parseDay(start);
  const end = dayString(new Date(sd.getFullYear(), sd.getMonth() + 1, 0));
  const offset = (sd.getDay() + 6) % 7;
  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const day = sel && monthOf(sel) === ym ? sel : null;

  return (
    <section className="view">
      <div className="calc" style={{ marginTop: 8 }}>
        <div className="mnav">
          <button type="button" aria-label="Previous month" onClick={() => { setYm(addMonths(ym, -1)); setSel(null); }}>‹</button>
          <b>{sd.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</b>
          <button type="button" aria-label="Next month" disabled={ym >= monthOf(today)} onClick={() => { setYm(addMonths(ym, 1)); setSel(null); }}>›</button>
        </div>
        <div className="cal">
          {["M", "T", "W", "T", "F", "S", "S"].map((w, i) => <div className="wd" key={i}>{w}</div>)}
          {Array.from({ length: offset }, (_, i) => <div className="day out" key={"o" + i} />)}
          {days.map((d) => (
            <button
              key={d}
              type="button"
              className={`day ${d === today ? "today" : ""} ${day === d ? "sel" : ""}`}
              disabled={d > today}
              aria-label={shortDay(d)}
              onClick={() => setSel(d)}
            >
              <b>{parseDay(d).getDate()}</b>
              <span className="pd" />
            </button>
          ))}
        </div>
      </div>

      <div className="sh"><h2>{day ? longDay(day) : "Pick a Day"}</h2></div>
      <div className="feed">
        <div className="card">
          <p className="empty">{day ? "Nothing logged that day." : "Tap a day to see both of your meals and workouts."}</p>
        </div>
      </div>

      <div className="sh"><h2>Month Totals</h2></div>
      <div className="cols">
        {people.map((p) => (
          <div className="card" key={p.id}>
            <div className="chd"><Avatar p={p} /><div className="who"><b>{p.id === meId ? "You" : firstName(p)}</b></div></div>
            <Stats items={[[0, "days logged", "var(--acc)"], [0, "workouts", "#ff375f"], [0, "active min", "var(--green)"], [0, "meals", "#ff9f0a"]]} />
          </div>
        ))}
      </div>
    </section>
  );
}
