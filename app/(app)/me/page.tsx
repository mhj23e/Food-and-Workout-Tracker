"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { useSheets } from "@/components/Sheets";
import { ImportSheet } from "@/components/sheets/ImportSheet";
import { COLORS } from "@/lib/constants";
import { deliverFile, entriesCsv, exportMine } from "@/lib/portability";

export default function MePage() {
  const { me, meId, supabase, today, updateMe } = useApp();
  const { open } = useSheets();
  const [dataMsg, setDataMsg] = useState("");
  const [busy, setBusy] = useState("");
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
  const download = async (kind: "json" | "csv") => {
    setBusy(kind);
    setDataMsg("");
    try {
      const d = await exportMine(supabase, meId!);
      if (kind === "json") {
        const out = { exported: today, app: "Food & Fitness", profile: { name: me.display_name, email: me.email, timezone: me.timezone }, ...d };
        await deliverFile(`food-fitness-${today}.json`, "application/json", JSON.stringify(out, null, 2));
      } else {
        await deliverFile(`food-fitness-entries-${today}.csv`, "text/csv", entriesCsv(d.food, d.exercise));
      }
    } catch (e) {
      setDataMsg(e instanceof Error ? e.message : "Couldn’t export. Try again.");
    } finally {
      setBusy("");
    }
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

      <p className="gl">Your Data</p>
      <div className="grp">
        <button type="button" className="lrow" style={{ color: "var(--acc)" }} disabled={!!busy} onClick={() => download("json")}>
          <span className="lt">{busy === "json" ? "Preparing…" : "Export All My Data (JSON)"}</span>
        </button>
        <button type="button" className="lrow" style={{ color: "var(--acc)" }} disabled={!!busy} onClick={() => download("csv")}>
          <span className="lt">{busy === "csv" ? "Preparing…" : "Export My Log (CSV)"}</span>
        </button>
        <button type="button" className="lrow" style={{ color: "var(--acc)" }} onClick={() => open(<ImportSheet onDone={setDataMsg} />)}>
          <span className="lt">Import from Prototype</span>
        </button>
      </div>
      <p className="gf">{dataMsg || "Your meals, workouts, goals, check-ins and comments. The CSV opens in Numbers or Excel."}</p>

      <p className="gl">Account</p>
      <div className="grp">
        <div className="fr"><span>Signed in as</span><span className="muted" style={{ flex: "0 1 auto", overflow: "hidden", textOverflow: "ellipsis" }}>{me.email}</span></div>
      </div>
      <form action="/auth/signout" method="post">
        <button type="submit" className="signout">Sign Out</button>
      </form>

      <p className="gl">Coming Next</p>
      <div className="grp">
        <div className="row"><div className="rt"><b>Notifications</b><span>Nudges and reminders as push notifications on your phone, plus the proper app icon.</span></div></div>
      </div>
    </section>
  );
}
