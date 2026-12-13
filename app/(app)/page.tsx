"use client";

import { useApp } from "@/components/AppProvider";
import Avatar, { firstName } from "@/components/Avatar";
import ComingSoon from "@/components/ComingSoon";
import Stats from "@/components/Stats";
import { CameraIcon, RunnerIcon } from "@/components/icons";

export default function TodayPage() {
  const { people, meId } = useApp();
  const whose = (id: string, name: string) => (id === meId ? "Your" : `${name}’s`);

  return (
    <section className="view">
      <ComingSoon what="You’re signed in. Logging meals and workouts arrives in the next update." />
      <div className="quick">
        <button className="qt" disabled>
          <span className="ic" style={{ background: "#ff9f0a" }}><CameraIcon /></span>
          <b>Add Food</b>
          <small>Snap a photo of your meal</small>
        </button>
        <button className="qt" disabled>
          <span className="ic" style={{ background: "#30d158" }}><RunnerIcon /></span>
          <b>Log Workout</b>
          <small>Run, lift, walk, sport</small>
        </button>
      </div>

      <div className="sh"><h2>Goals</h2></div>
      <div className="cols">
        {people.map((p) => (
          <div key={p.id}>
            <p className="gh"><Avatar p={p} small />{whose(p.id, firstName(p))} Goals</p>
            <div className="grp">
              <p className="empty">{p.id === meId ? "No goals yet. Goals arrive in a later update." : "No goals yet."}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="sh"><h2>Today’s Log</h2></div>
      <div className="cols">
        {people.map((p) => (
          <div className="card" key={p.id}>
            <div className="chd">
              <Avatar p={p} />
              <div className="who">
                <b>{p.id === meId ? "You" : firstName(p)}</b>
                <span className="muted">0 meals · 0 workouts</span>
              </div>
            </div>
            <p className="empty" style={{ paddingTop: 0 }}>Nothing logged yet today.</p>
          </div>
        ))}
      </div>

      <div className="sh"><h2>This Week</h2><span className="muted" style={{ fontSize: 15 }}>Since Monday</span></div>
      <div className="cols">
        {people.map((p) => (
          <div className="card" key={p.id}>
            <div className="chd"><Avatar p={p} /><div className="who"><b>{p.id === meId ? "You" : firstName(p)}</b></div></div>
            <Stats items={[[0, "workouts", "#ff375f"], [0, "active min", "var(--green)"], [0, "meals", "#ff9f0a"], ["–", "goals met", "var(--acc)"]]} />
          </div>
        ))}
      </div>
    </section>
  );
}
