"use client";

import { useState } from "react";
import { useApp } from "../AppProvider";
import { useData } from "../DataProvider";
import { FullRow, Group, Sheet } from "../Sheets";
import { exportMine, parsePrototype, planImport, runImport } from "@/lib/portability";

export function ImportSheet({ onDone }: { onDone: (msg: string) => void }) {
  const { supabase, meId } = useApp();
  const { refresh } = useData();
  const [text, setText] = useState("");

  const run = async () => {
    if (!text.trim()) throw new Error("Paste the data from the prototype first.");
    const src = parsePrototype(text);
    const existing = await exportMine(supabase, meId!);
    const plan = planImport(src, existing);
    const total = plan.food.length + plan.exercise.length + plan.goals.length;
    if (!total) throw new Error("Nothing new to import. It may already be here.");
    await runImport(supabase, plan);
    await refresh();
    const parts = [
      plan.food.length && `${plan.food.length} meal${plan.food.length === 1 ? "" : "s"}`,
      plan.exercise.length && `${plan.exercise.length} workout${plan.exercise.length === 1 ? "" : "s"}`,
      plan.goals.length && `${plan.goals.length} goal${plan.goals.length === 1 ? "" : "s"}`,
    ].filter(Boolean);
    onDone(
      `Imported ${parts.join(", ")}.` +
        (plan.skipped ? ` Skipped ${plan.skipped} already here or unreadable.` : "") +
        (plan.photos ? " Photos from the prototype can’t be carried over." : ""),
    );
  };

  return (
    <Sheet title="Import" saveLabel="Import" savingLabel="Importing…" onSave={run}>
      <p className="gf" style={{ marginTop: 12 }}>
        In the prototype, open Me and tap “Copy My Data as JSON”. Then paste it here. Meals, workouts and goals come
        across; photos can’t. Importing twice won’t create duplicates.
      </p>
      <Group>
        <FullRow>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder='{"exported": …, "entries": […], "goals": […]}'
            aria-label="Prototype data"
            style={{ minHeight: 160, fontSize: 16 }}
          />
        </FullRow>
      </Group>
    </Sheet>
  );
}
