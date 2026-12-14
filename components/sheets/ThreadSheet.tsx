"use client";

import { useEffect, useMemo, useState } from "react";
import { useApp } from "../AppProvider";
import { firstName } from "../Avatar";
import { useData } from "../DataProvider";
import EntryCard from "../EntryCard";
import GoalRow from "../GoalRow";
import { Sheet, useSheets } from "../Sheets";
import { ReactionBar, useSocial } from "../social";
import { ExerciseSheet, FoodSheet } from "./EntrySheets";
import { asExercise, asFood } from "@/lib/entries";
import { EX_COLS, FOOD_COLS } from "@/lib/queries";
import type { Comment, Entry, Exercise, Food, Goal, Target } from "@/lib/types";


type Props = { entry: Entry; goal?: never } | { goal: Goal; entry?: never };

/** Comments sheet for an entry or a goal: the item, its reactions, a chat thread and a composer. */
export function ThreadSheet(props: Props) {
  const { supabase, meId, people } = useApp();
  const { version, goals, touch } = useData();
  const { open, confirm } = useSheets();
  const target: Target = props.entry ? { type: props.entry.kind, id: props.entry.id } : { type: "goal", id: props.goal!.id };
  const targets = useMemo(() => [target], [target.type, target.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const social = useSocial(targets);
  const [entry, setEntry] = useState<Entry | null | undefined>(props.entry);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");

  // Keep the entry itself fresh (it may be edited or deleted on the other phone).
  useEffect(() => {
    if (!props.entry || version === 0) return;
    let live = true;
    const table = props.entry.kind === "food" ? "food_entries" : "exercise_entries";
    supabase
      .from(table)
      .select(props.entry.kind === "food" ? FOOD_COLS : EX_COLS)
      .eq("id", props.entry.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!live || error) return;
        setEntry(data ? (props.entry!.kind === "food" ? asFood(data as unknown as Food) : asExercise(data as unknown as Exercise)) : null);
      });
    return () => {
      live = false;
    };
  }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let live = true;
    supabase
      .from("comments")
      .select("id,target_type,target_id,user_id,body,created_at")
      .eq("target_type", target.type)
      .eq("target_id", target.id)
      .order("created_at")
      .then(({ data, error }) => {
        if (!live || error) return;
        setComments((data ?? []) as Comment[]);
        setLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [supabase, target.type, target.id, version]);

  const send = async () => {
    const body = text.trim().slice(0, 1000);
    if (!body) return;
    setErr("");
    const { data, error } = await supabase
      .from("comments")
      .insert({ target_type: target.type, target_id: target.id, body })
      .select("id,target_type,target_id,user_id,body,created_at")
      .single();
    if (error) throw new Error("Couldn’t send. Try again.");
    setComments((cs) => (cs.some((c) => c.id === data.id) ? cs : [...cs, data as Comment]));
    setText("");
    touch();
  };

  const remove = async (c: Comment) => {
    if (!(await confirm("Delete this comment?", "It’s removed for both of you."))) return;
    setComments((cs) => cs.filter((x) => x.id !== c.id));
    const { error } = await supabase.from("comments").delete().eq("id", c.id);
    if (error) {
      setErr("Couldn’t delete that comment.");
      setComments((cs) => [...cs, c].sort((a, b) => (a.created_at < b.created_at ? -1 : 1)));
    } else touch();
  };

  const nameOf = (id: string) => {
    const p = people.find((x) => x.id === id);
    return p ? firstName(p) : "";
  };
  const goal = props.goal ? (goals.find((g) => g.id === props.goal!.id) ?? null) : undefined;
  const edit = () => entry && open(entry.kind === "food" ? <FoodSheet entry={entry} /> : <ExerciseSheet entry={entry} />);

  let last: string | null = null;
  return (
    <Sheet title="Comments" saveLabel={null} cancelLabel="Done" onSave={send} keepOpen>
      <div style={{ marginTop: 12 }}>
        {props.entry ? (
          entry ? (
            <EntryCard entry={entry} onEdit={edit} footer={<ReactionBar type={target.type} id={target.id} social={social} />} />
          ) : (
            <div className="card"><p className="empty">This entry was deleted.</p></div>
          )
        ) : goal ? (
          <div className="card">
            <GoalRow goal={goal} noTap />
            <ReactionBar type="goal" id={goal.id} social={social} />
          </div>
        ) : (
          <div className="card"><p className="empty">This goal was deleted.</p></div>
        )}
      </div>
      <div className="bub">
        {comments.length ? (
          comments.map((c) => {
            const mine = c.user_id === meId;
            const label = !mine && c.user_id !== last ? <span className="bn">{nameOf(c.user_id)}</span> : null;
            last = c.user_id;
            return (
              <div key={c.id} style={{ display: "contents" }}>
                {label}
                <div className={`bb ${mine ? "me" : ""}`}>
                  {c.body}
                  {mine && (
                    <button type="button" aria-label="Delete comment" onClick={() => remove(c)}>×</button>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <p className="gf" style={{ textAlign: "center", marginTop: 8 }}>{loaded ? "No comments yet." : "Loading…"}</p>
        )}
      </div>
      <div className="comp">
        <input
          placeholder="Add a comment"
          aria-label="Add a comment"
          autoComplete="off"
          maxLength={1000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          enterKeyHint="send"
        />
        <button type="submit" className="send" aria-label="Send" disabled={!text.trim()}>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 13V3M3.5 7.5L8 3l4.5 4.5" />
          </svg>
        </button>
      </div>
      {err && <p className="err">{err}</p>}
    </Sheet>
  );
}
