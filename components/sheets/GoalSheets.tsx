"use client";

import { useState } from "react";
import { useApp } from "../AppProvider";
import { useData } from "../DataProvider";
import { FullRow, Group, Row, Sheet, useSheets } from "../Sheets";
import { TRACK, fmtNum, targetOf } from "@/lib/goals";
import { isDay } from "@/lib/dates";
import type { Goal } from "@/lib/types";

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function GoalSheet({ goal }: { goal?: Goal }) {
  const { today } = useApp();
  const { saveGoal, deleteGoal } = useData();
  const { confirm, close } = useSheets();
  const [title, setTitle] = useState(goal?.title ?? "");
  const [desc, setDesc] = useState(goal?.description ?? "");
  const [category, setCategory] = useState<Goal["category"]>(goal?.category ?? "habit");
  const [period, setPeriod] = useState<Goal["period"]>(goal?.period ?? "daily");
  const [track, setTrack] = useState<Goal["track"]>(goal?.track ?? "manual");
  const [target, setTarget] = useState(goal?.target != null ? fmtNum(Number(goal.target)) : "");
  const [unit, setUnit] = useState(goal?.unit ?? "");
  const [start, setStart] = useState(goal?.start_date ?? today);
  const [end, setEnd] = useState(goal?.end_date ?? "");
  const [status, setStatus] = useState<Goal["status"]>(goal?.status ?? "active");
  const [delErr, setDelErr] = useState("");

  const save = async () => {
    const t = title.trim();
    if (!t) throw new Error("Give your goal a name.");
    const tv = target.trim() === "" ? null : Number(target);
    if (tv !== null && (!Number.isFinite(tv) || tv <= 0)) throw new Error("The target needs to be more than 0.");
    const s = isDay(start) ? start : today;
    if (end && isDay(end) && end < s) throw new Error("The end date is before the start date.");
    await saveGoal(
      {
        title: t,
        description: desc.trim(),
        category,
        period,
        track,
        target: tv,
        unit: track === "manual" ? unit.trim() : "",
        start_date: s,
        end_date: end && isDay(end) ? end : null,
        status: goal ? status : "active",
      },
      goal?.id,
    );
  };

  return (
    <Sheet title={goal ? "Edit Goal" : "New Goal"} saveLabel={goal ? "Save" : "Add"} onSave={save}>
      <Group>
        <FullRow>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Goal, e.g. Cook dinner at home" aria-label="Goal" autoComplete="off" maxLength={200} />
        </FullRow>
        <FullRow>
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Why it matters (optional)" aria-label="Why it matters" maxLength={2000} />
        </FullRow>
      </Group>
      <Group>
        <Row label="Category">
          <select value={category} onChange={(e) => setCategory(e.target.value as Goal["category"])}>
            {(["food", "exercise", "habit"] as const).map((c) => <option key={c} value={c}>{cap(c)}</option>)}
          </select>
        </Row>
        <Row label="Repeats">
          <select value={period} onChange={(e) => setPeriod(e.target.value as Goal["period"])}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
        </Row>
        <Row label="Track by">
          <select value={track} onChange={(e) => setTrack(e.target.value as Goal["track"])}>
            {(Object.keys(TRACK) as Goal["track"][]).map((k) => <option key={k} value={k}>{TRACK[k]}</option>)}
          </select>
        </Row>
      </Group>
      <p className="gf">Workouts, minutes and meals count automatically from what you log.</p>
      <Group>
        <Row label="Target">
          <input type="number" inputMode="decimal" min="0" step="any" placeholder="1" value={target} onChange={(e) => setTarget(e.target.value)} />
        </Row>
        <Row label="Unit">
          <input
            value={track === "manual" ? unit : ""}
            onChange={(e) => setUnit(e.target.value)}
            placeholder={track === "manual" ? "glasses, steps…" : "counted automatically"}
            disabled={track !== "manual"}
            autoComplete="off"
            maxLength={40}
          />
        </Row>
      </Group>
      <p className="gf">Unit is for check-off goals. Leave it blank to just tick it off; a weekly target then counts days.</p>
      <Group>
        <Row label="Starts"><input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Row>
        <Row label="Ends"><input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></Row>
        {goal && (
          <Row label="Status">
            <select value={status} onChange={(e) => setStatus(e.target.value as Goal["status"])}>
              {(["active", "completed", "archived"] as const).map((s) => <option key={s} value={s}>{cap(s)}</option>)}
            </select>
          </Row>
        )}
      </Group>
      {goal && (
        <>
          <button
            type="button"
            className="delbtn"
            onClick={async () => {
              if (!(await confirm("Delete this goal?", "To keep its history, set it to Archived instead."))) return;
              try {
                await deleteGoal(goal.id);
                close();
              } catch (e) {
                setDelErr(e instanceof Error ? e.message : "Couldn’t delete. Try again.");
              }
            }}
          >
            Delete Goal
          </button>
          <p className="err">{delErr}</p>
        </>
      )}
    </Sheet>
  );
}

/** −/+ stepper for check-off goals with a unit. */
export function AmountSheet({ goal }: { goal: Goal }) {
  const { today } = useApp();
  const { checkins, setCheckin } = useData();
  const cur = checkins.find((c) => c.goal_id === goal.id && c.date === today);
  const [val, setVal] = useState(cur ? fmtNum(Number(cur.value)) : "0");
  const step = (d: number) => setVal((v) => fmtNum(Math.max(0, (Number(v) || 0) + d)));
  return (
    <Sheet
      title={goal.title}
      onSave={async () => {
        const v = Number(val);
        if (!Number.isFinite(v) || v < 0) throw new Error("Enter an amount.");
        await setCheckin(goal.id, today, v);
      }}
    >
      <div className="stepper">
        <button type="button" className="stp" aria-label="Less" onClick={() => step(-1)}>−</button>
        <input type="number" inputMode="decimal" min="0" step="any" className="num" aria-label="Amount" value={val} onChange={(e) => setVal(e.target.value)} />
        <button type="button" className="stp" aria-label="More" onClick={() => step(1)}>+</button>
      </div>
      <p className="gf" style={{ textAlign: "center", fontSize: 15 }}>
        {goal.unit} today · target {fmtNum(targetOf(goal))}
      </p>
    </Sheet>
  );
}
