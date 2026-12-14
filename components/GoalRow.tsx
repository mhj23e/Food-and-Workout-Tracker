"use client";

import { useState } from "react";
import { useApp } from "./AppProvider";
import { useData } from "./DataProvider";
import Ring from "./Ring";
import { useSheets } from "./Sheets";
import { AmountSheet, GoalSheet } from "./sheets/GoalSheets";
import { TRACK, activeNow, dayValue, fmtNum, isToggle, progress, unitLabel } from "@/lib/goals";
import { shortDay } from "@/lib/dates";
import type { Goal } from "@/lib/types";

/** One goal with its ring. `controls` = Today tab (check-off buttons); otherwise Goals tab (details + Edit). */
export default function GoalRow({ goal: g, controls }: { goal: Goal; controls?: boolean }) {
  const { meId, today, people } = useApp();
  const data = useData();
  const { open } = useSheets();
  const [busy, setBusy] = useState(false);
  const own = g.user_id === meId;
  const color = people.find((p) => p.id === g.user_id)?.color ?? "var(--acc)";
  const p = progress(g, today, data);
  const streak = data.streaks[g.id] ?? 0;

  const val = isToggle(g)
    ? p.v ? "Done today" : "Not done yet"
    : `${fmtNum(p.v)} of ${fmtNum(p.t)} ${unitLabel(g)} ${g.period === "daily" ? "today" : "this week"}`.replace(/\s+/g, " ");
  const streakEl = streak > 1 && <> · <span className="streak">{streak}-day streak</span></>;

  let button = null;
  if (controls && own && g.track === "manual" && activeNow(g, today)) {
    if (g.unit) {
      button = <button type="button" className="tbtn" onClick={() => open(<AmountSheet goal={g} />)}>Log</button>;
    } else {
      const done = dayValue(g, today, data) > 0;
      button = (
        <button
          type="button"
          className={`tbtn ${done ? "done" : ""}`}
          aria-pressed={done}
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await data.setCheckin(g.id, today, done ? 0 : 1);
            } catch {
              /* refresh already restored the true state */
            } finally {
              setBusy(false);
            }
          }}
        >
          {done ? "Done" : "Mark Done"}
        </button>
      );
    }
  }
  if (!controls && own) button = <button type="button" className="link" onClick={() => open(<GoalSheet goal={g} />)}>Edit</button>;

  return (
    <div className="row">
      <Ring pct={p.pct} color={color} />
      <div className="rt">
        <b>{g.title}</b>
        {controls ? (
          <span>{val}{streakEl}</span>
        ) : (
          <span>
            {g.period === "daily" ? "Daily" : "Weekly"} · {TRACK[g.track]}
            <br />
            {val}
            {streakEl}
            {g.end_date ? ` · ends ${shortDay(g.end_date)}` : ""}
          </span>
        )}
        {!controls && g.description && <span className="desc">{g.description}</span>}
      </div>
      {button}
    </div>
  );
}
