"use client";

import { useMemo } from "react";
import EntryCard from "./EntryCard";
import { useSheets } from "./Sheets";
import { ExerciseSheet, FoodSheet } from "./sheets/EntrySheets";
import { ThreadSheet } from "./sheets/ThreadSheet";
import { ReactionBar, useSocial } from "./social";
import type { Entry } from "@/lib/types";

/** A list of entry cards with reactions and a Comments button. */
export default function EntryFeed({ entries }: { entries: Entry[] }) {
  const { open } = useSheets();
  const targets = useMemo(() => entries.map((e) => ({ type: e.kind, id: e.id })), [entries]);
  const social = useSocial(targets);
  return (
    <>
      {entries.map((e) => (
        <EntryCard
          key={`${e.kind}:${e.id}`}
          entry={e}
          onEdit={() => open(e.kind === "food" ? <FoodSheet entry={e} /> : <ExerciseSheet entry={e} />)}
          footer={<ReactionBar type={e.kind} id={e.id} social={social} onComments={() => open(<ThreadSheet entry={e} />)} />}
        />
      ))}
    </>
  );
}
