"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { COLORS } from "@/lib/constants";

export default function MePage() {
  const { me, updateMe } = useApp();
  const [name, setName] = useState(me?.display_name ?? "");
  const [msg, setMsg] = useState("");
  const zones = useMemo(() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return [] as string[];
    }
  }, []);
  if (!me) return null;

  const save = async (patch: Parameters<typeof updateMe>[0]) => {
    const err = await updateMe(patch);
    setMsg(err ?? "");
  };
  const tzList = me.timezone && !zones.includes(me.timezone) ? [me.timezone, ...zones] : zones;

  return (
    <section className="view" style={{ maxWidth: 640 }}>
      <p className="gl">Your Color</p>
      <div className="grp">
        <div className="swatches">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className={`sw ${c === me.color ? "on" : ""}`}
              style={{ background: c, color: c }}
              aria-label={`Color ${c}`}
              aria-pressed={c === me.color}
              onClick={() => save({ color: c })}
            />
          ))}
        </div>
      </div>

      <p className="gl">Profile</p>
      <div className="grp">
        <label className="fr">
          <span>Name</span>
          <input
            className="field"
            value={name}
            maxLength={60}
            autoComplete="name"
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() !== me.display_name && save({ display_name: name.trim() })}
          />
        </label>
        <label className="fr">
          <span>Time Zone</span>
          <select value={me.timezone ?? ""} onChange={(e) => save({ timezone: e.target.value })}>
            {tzList.map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
          </select>
        </label>
      </div>
      <p className="gf">Used for “today” and for weeks, which start on Monday.</p>
      <p className="err">{msg}</p>

      <p className="gl">Account</p>
      <div className="grp">
        <div className="fr"><span>Signed in as</span><span className="muted" style={{ flex: "0 1 auto", overflow: "hidden", textOverflow: "ellipsis" }}>{me.email}</span></div>
      </div>
      <form action="/auth/signout" method="post">
        <button type="submit" className="signout">Sign Out</button>
      </form>

      <p className="gl">Coming Next</p>
      <div className="grp">
        <div className="row"><div className="rt"><b>Food and workout logging</b><span>Photos, meals, workouts, edit and delete.</span></div></div>
        <div className="row"><div className="rt"><b>Goals, feed and notifications</b><span>Rings and streaks, reactions and comments, nudges as push notifications.</span></div></div>
      </div>
    </section>
  );
}
