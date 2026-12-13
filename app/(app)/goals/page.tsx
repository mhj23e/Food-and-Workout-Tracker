"use client";

import { useState } from "react";
import { useApp } from "@/components/AppProvider";
import Avatar, { firstName } from "@/components/Avatar";

const FILTERS = [["active", "Active"], ["completed", "Completed"], ["archived", "Archived"]] as const;

export default function GoalsPage() {
  const { people, meId } = useApp();
  const [f, setF] = useState<(typeof FILTERS)[number][0]>("active");
  return (
    <section className="view">
      <div className="tools">
        <div className="seg">
          {FILTERS.map(([k, l]) => (
            <button key={k} type="button" className={f === k ? "on" : ""} aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>
          ))}
        </div>
      </div>
      <div className="cols">
        {people.map((p) => (
          <div key={p.id}>
            <p className="gh"><Avatar p={p} small />{p.id === meId ? "Your" : `${firstName(p)}’s`} Goals</p>
            <div className="grp"><p className="empty">No {f} goals.</p></div>
          </div>
        ))}
      </div>
    </section>
  );
}
