"use client";

import { useApp } from "./AppProvider";
import Avatar, { firstName } from "./Avatar";
import { fmtTime, shortDay } from "@/lib/dates";
import { usePhotoUrl } from "@/lib/photos";
import type { Entry, Exercise } from "@/lib/types";

export function exSummary(e: Pick<Exercise, "minutes" | "distance" | "dist_unit" | "sets">) {
  return [e.minutes ? `${e.minutes} min` : "", e.distance ? `${Number(e.distance)} ${e.dist_unit || "mi"}` : "", e.sets || ""]
    .filter(Boolean)
    .join(" · ");
}

export const entryTitle = (e: Entry) => (e.kind === "food" ? e.title || e.meal || "Food" : e.type || "Workout");

export default function EntryCard({
  entry: e,
  onEdit,
  footer,
}: {
  entry: Entry;
  onEdit?: () => void;
  footer?: React.ReactNode;
}) {
  const { people, meId } = useApp();
  const who = people.find((p) => p.id === e.user_id);
  const photo = usePhotoUrl(e.photo_path);
  const food = e.kind === "food";
  const title = entryTitle(e);
  const sub = food ? "" : exSummary(e);
  const tags = food
    ? [e.calories != null ? `${e.calories} cal` : "", e.protein != null ? `${e.protein} g protein` : ""].filter(Boolean)
    : [e.intensity].filter(Boolean);

  return (
    <article className="card">
      <div className="chd">
        {who && <Avatar p={who} />}
        <div className="who">
          <b>{who ? firstName(who) : ""}</b>
          <span className="muted">
            {food ? e.meal || "Food" : "Workout"} · {shortDay(e.date)}
            {e.time ? `, ${fmtTime(e.time)}` : ""}
          </span>
        </div>
        {onEdit && e.user_id === meId && (
          <button type="button" className="link" onClick={onEdit}>Edit</button>
        )}
      </div>
      {e.photo_path &&
        (photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="pic" src={photo} alt={title} loading="lazy" />
        ) : (
          <div className="pic" style={{ aspectRatio: "4 / 3" }} />
        ))}
      <div className="bd" style={{ paddingBottom: footer ? 4 : 14 }}>
        <h3>{title}</h3>
        {sub && <p className="muted">{sub}</p>}
        {tags.length > 0 && (
          <div className="tags">
            {tags.map((t) => <span className="tag" key={t}>{t}</span>)}
          </div>
        )}
        {e.note && <p style={{ whiteSpace: "pre-wrap" }}>{e.note}</p>}
      </div>
      {footer}
    </article>
  );
}
