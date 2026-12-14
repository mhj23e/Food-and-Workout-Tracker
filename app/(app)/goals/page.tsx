"use client";

import { useMemo, useState } from "react";
import { useSocial } from "@/components/social";
import { useApp } from "@/components/AppProvider";
import Avatar, { firstName } from "@/components/Avatar";
import { useData } from "@/components/DataProvider";
import GoalRow from "@/components/GoalRow";
import { useSheets } from "@/components/Sheets";
import { GoalSheet } from "@/components/sheets/GoalSheets";

const FILTERS = [["active", "Active"], ["completed", "Completed"], ["archived", "Archived"]] as const;

export default function GoalsPage() {
  const { people, meId } = useApp();
  const { goals, loaded, error } = useData();
  const { open } = useSheets();
  const targets = useMemo(() => goals.map((g) => ({ type: "goal" as const, id: g.id })), [goals]);
  const social = useSocial(targets);
  const [f, setF] = useState<(typeof FILTERS)[number][0]>("active");
  return (
    <section className="view">
      {error && <div className="note"><span>{error}</span></div>}
      <div className="tools">
        <div className="seg">
          {FILTERS.map(([k, l]) => (
            <button key={k} type="button" className={f === k ? "on" : ""} aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>
          ))}
        </div>
        <button className="link strong" onClick={() => open(<GoalSheet />)}>New Goal</button>
      </div>
      <div className="cols">
        {people.map((p) => {
          const gs = goals.filter((g) => g.user_id === p.id && g.status === f);
          return (
            <div key={p.id}>
              <p className="gh"><Avatar p={p} small />{p.id === meId ? "Your" : `${firstName(p)}’s`} Goals</p>
              <div className="grp">
                {gs.length ? gs.map((g) => <GoalRow key={g.id} goal={g} social={social} />) : <p className="empty">{loaded ? `No ${f} goals.` : "Loading…"}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
