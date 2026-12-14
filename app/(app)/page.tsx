"use client";

import { useApp } from "@/components/AppProvider";
import Avatar, { firstName } from "@/components/Avatar";
import { useData } from "@/components/DataProvider";
import { exSummary } from "@/components/EntryCard";
import GoalRow from "@/components/GoalRow";
import { useSheets } from "@/components/Sheets";
import Stats from "@/components/Stats";
import { CameraIcon, RunnerIcon } from "@/components/icons";
import { ExerciseSheet, FoodSheet } from "@/components/sheets/EntrySheets";
import { ThreadSheet } from "@/components/sheets/ThreadSheet";
import { useSocial } from "@/components/social";
import { useMemo } from "react";
import { GoalSheet } from "@/components/sheets/GoalSheets";
import { fmtTime, mondayOf } from "@/lib/dates";
import { asExercise, asFood, byTimeAsc } from "@/lib/entries";
import { activeNow, progress } from "@/lib/goals";
import { usePhotoUrl } from "@/lib/photos";
import type { Food } from "@/lib/types";

const CHEV = (
  <svg className="chev" viewBox="0 0 8 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M1 1l6 6-6 6" />
  </svg>
);

function Thumb({ f, onOpen }: { f: Food; onOpen: () => void }) {
  const url = usePhotoUrl(f.photo_path);
  const label = f.title || f.meal;
  return (
    <button type="button" className={`thumb ${f.photo_path ? "" : "txt"}`} onClick={onOpen} aria-label={label}>
      {f.photo_path ? url ? <img src={url} alt={label} loading="lazy" /> : null : label}
      <span>{f.meal}</span>
    </button>
  );
}

export default function TodayPage() {
  const { people, meId, today } = useApp();
  const data = useData();
  const { open } = useSheets();
  const whose = (id: string, name: string) => (id === meId ? "Your" : `${name}’s`);
  const ws = mondayOf(today);
  const goalTargets = useMemo(() => data.goals.map((g) => ({ type: "goal" as const, id: g.id })), [data.goals]);
  const social = useSocial(goalTargets);

  return (
    <section className="view">
      {data.error && <div className="note"><span>{data.error}</span></div>}
      <div className="quick">
        <button className="qt" onClick={() => open(<FoodSheet />)}>
          <span className="ic" style={{ background: "#ff9f0a" }}><CameraIcon /></span>
          <b>Add Food</b>
          <small>Snap a photo of your meal</small>
        </button>
        <button className="qt" onClick={() => open(<ExerciseSheet />)}>
          <span className="ic" style={{ background: "#30d158" }}><RunnerIcon /></span>
          <b>Log Workout</b>
          <small>Run, lift, walk, sport</small>
        </button>
      </div>

      <div className="sh">
        <h2>Goals</h2>
        <button className="link" onClick={() => open(<GoalSheet />)}>New Goal</button>
      </div>
      <div className="cols">
        {people.map((p) => {
          const gs = data.goals.filter((g) => g.user_id === p.id && activeNow(g, today));
          return (
            <div key={p.id}>
              <p className="gh"><Avatar p={p} small />{whose(p.id, firstName(p))} Goals</p>
              <div className="grp">
                {gs.length ? (
                  gs.map((g) => <GoalRow key={g.id} goal={g} controls social={social} />)
                ) : (
                  <p className="empty">
                    {!data.loaded ? "Loading…" : p.id === meId ? "No goals yet. Tap New Goal to write your first one." : "No goals yet."}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="sh"><h2>Today’s Log</h2></div>
      <div className="cols">
        {people.map((p) => {
          const f = data.food.filter((e) => e.user_id === p.id && e.date === today).sort(byTimeAsc);
          const x = data.exercise.filter((e) => e.user_id === p.id && e.date === today).sort(byTimeAsc);
          return (
            <div className="card" key={p.id}>
              <div className="chd">
                <Avatar p={p} />
                <div className="who">
                  <b>{p.id === meId ? "You" : firstName(p)}</b>
                  <span className="muted">
                    {f.length} meal{f.length === 1 ? "" : "s"} · {x.length} workout{x.length === 1 ? "" : "s"}
                  </span>
                </div>
              </div>
              {f.length > 0 && (
                <div className="thumbs">
                  {f.map((e) => <Thumb key={e.id} f={e} onOpen={() => open(<ThreadSheet entry={asFood(e)} />)} />)}
                </div>
              )}
              {x.length > 0 && (
                <div style={{ paddingBottom: 6 }}>
                  {x.map((e) => (
                    <button key={e.id} type="button" className="lrow" onClick={() => open(<ThreadSheet entry={asExercise(e)} />)}>
                      <span className="ic" style={{ background: "#30d158", width: 32, height: 32, borderRadius: 9 }}><RunnerIcon /></span>
                      <span className="lt">
                        <b style={{ fontWeight: 500 }}>{e.type || "Workout"}</b>
                        <small>{exSummary(e) || " "}</small>
                      </span>
                      <span className="muted" style={{ fontSize: 15 }}>{fmtTime(e.time)}</span>
                      {CHEV}
                    </button>
                  ))}
                </div>
              )}
              {!f.length && !x.length && (
                <p className="empty" style={{ paddingTop: 0 }}>{data.loaded ? "Nothing logged yet today." : "Loading…"}</p>
              )}
            </div>
          );
        })}
      </div>

      <div className="sh"><h2>This Week</h2><span className="muted" style={{ fontSize: 15 }}>Since Monday</span></div>
      <div className="cols">
        {people.map((p) => {
          const x = data.exercise.filter((e) => e.user_id === p.id && e.date >= ws && e.date <= today);
          const f = data.food.filter((e) => e.user_id === p.id && e.date >= ws && e.date <= today);
          const gs = data.goals.filter((g) => g.user_id === p.id && activeNow(g, today));
          const met = gs.filter((g) => progress(g, today, data).pct >= 1).length;
          return (
            <div className="card" key={p.id}>
              <div className="chd"><Avatar p={p} /><div className="who"><b>{p.id === meId ? "You" : firstName(p)}</b></div></div>
              <Stats
                items={[
                  [x.length, "workouts", "#ff375f"],
                  [x.reduce((a, e) => a + (Number(e.minutes) || 0), 0), "active min", "var(--green)"],
                  [f.length, "meals", "#ff9f0a"],
                  [gs.length ? `${met}/${gs.length}` : "–", "goals met", "var(--acc)"],
                ]}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
