"use client";

import { useState } from "react";
import { useApp } from "../AppProvider";
import { useData } from "../DataProvider";
import EntryCard from "../EntryCard";
import PhotoBox from "../PhotoBox";
import { FullRow, Group, Row, Sheet, useSheets } from "../Sheets";
import { MEALS, WORKOUTS } from "@/lib/constants";
import { isDay, nowTimeIn } from "@/lib/dates";
import { deletePhoto, uploadPhoto } from "@/lib/photos";
import type { Entry, Exercise, Food } from "@/lib/types";

function defaultMeal(time: string) {
  const h = Number(time.slice(0, 2));
  return h < 11 ? "Breakfast" : h < 15 ? "Lunch" : h < 17 ? "Snack" : h < 22 ? "Dinner" : "Snack";
}

/** "" -> null; otherwise a non-negative number (rounded when int). */
function numOrNull(v: string, label: string, int = true, max = 1e6): number | null {
  if (v.trim() === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > max) throw new Error(`Check the ${label}.`);
  return int ? Math.round(n) : Math.round(n * 100) / 100;
}

const NumInput = ({ value, onChange, step = "1", ph = "0" }: { value: string; onChange: (v: string) => void; step?: string; ph?: string }) => (
  <input type="number" inputMode="decimal" min="0" step={step} placeholder={ph} value={value} onChange={(e) => onChange(e.target.value)} />
);

function DateTime({ date, time, setDate, setTime, max }: { date: string; time: string; setDate: (v: string) => void; setTime: (v: string) => void; max: string }) {
  return (
    <>
      <Row label="Date"><input type="date" value={date} max={max} onChange={(e) => setDate(e.target.value)} /></Row>
      <Row label="Time"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Row>
    </>
  );
}

/** Upload a new photo (if any), save the row, and clean up whichever photo is no longer used. */
async function withPhoto(meId: string, file: File | null, oldPath: string | null | undefined, save: (path: string | undefined) => Promise<void>) {
  const path = file ? await uploadPhoto(meId, file) : undefined;
  try {
    await save(path);
  } catch (e) {
    if (path) deletePhoto(path).catch(() => {});
    throw e;
  }
  if (path && oldPath) deletePhoto(oldPath).catch(() => {});
}

function DeleteButton({ label, onConfirm }: { label: string; onConfirm: () => Promise<void> }) {
  const { confirm, close } = useSheets();
  const [err, setErr] = useState("");
  return (
    <>
      <button
        type="button"
        className="delbtn"
        onClick={async () => {
          if (!(await confirm("Delete this entry?", "Its photo, reactions and comments go too, for both of you."))) return;
          try {
            await onConfirm();
            close();
          } catch (e) {
            setErr(e instanceof Error ? e.message : "Couldn’t delete. Try again.");
          }
        }}
      >
        {label}
      </button>
      <p className="err">{err}</p>
    </>
  );
}

export function FoodSheet({ entry }: { entry?: Food }) {
  const { me, meId, today } = useApp();
  const { saveFood, deleteEntry } = useData();
  const now = nowTimeIn(me?.timezone);
  const [title, setTitle] = useState(entry?.title ?? "");
  const [meal, setMeal] = useState(entry?.meal ?? defaultMeal(now));
  const [date, setDate] = useState(entry?.date ?? today);
  const [time, setTime] = useState(entry ? (entry.time ?? "").slice(0, 5) : now);
  const [note, setNote] = useState(entry?.note ?? "");
  const [cal, setCal] = useState(entry?.calories?.toString() ?? "");
  const [pro, setPro] = useState(entry?.protein?.toString() ?? "");
  const [file, setFile] = useState<File | null>(null);

  const save = async () => {
    if (!isDay(date)) throw new Error("Pick a date.");
    if (date > today) throw new Error("That date is in the future.");
    const row: Partial<Food> = {
      title: title.trim(),
      meal,
      date,
      time: time || null,
      note: note.trim(),
      calories: numOrNull(cal, "calories", true, 20000),
      protein: numOrNull(pro, "protein", true, 2000),
    };
    await withPhoto(meId!, file, entry?.photo_path, (path) => saveFood(path ? { ...row, photo_path: path } : row, entry?.id));
  };

  return (
    <Sheet title={entry ? "Edit Food" : "Add Food"} onSave={save} savingLabel={file ? "Uploading…" : "Saving…"}>
      <PhotoBox path={entry?.photo_path} onFile={setFile} />
      <Group>
        <FullRow>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What was it?" aria-label="What was it?" autoComplete="off" maxLength={200} />
        </FullRow>
        <Row label="Meal">
          <select value={meal} onChange={(e) => setMeal(e.target.value)}>
            {MEALS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Row>
        <DateTime date={date} time={time} setDate={setDate} setTime={setTime} max={today} />
      </Group>
      <Group>
        <FullRow>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Notes" aria-label="Notes" maxLength={2000} />
        </FullRow>
      </Group>
      <p className="gl">Nutrition (Optional)</p>
      <Group>
        <Row label="Calories"><NumInput value={cal} onChange={setCal} /></Row>
        <Row label="Protein (g)"><NumInput value={pro} onChange={setPro} /></Row>
      </Group>
      {entry && <DeleteButton label="Delete Entry" onConfirm={() => deleteEntry("food", entry)} />}
    </Sheet>
  );
}

export function ExerciseSheet({ entry }: { entry?: Exercise }) {
  const { me, meId, today } = useApp();
  const { saveExercise, deleteEntry } = useData();
  const [type, setType] = useState(entry?.type ?? "Run");
  const [minutes, setMinutes] = useState(entry?.minutes?.toString() ?? "");
  const [intensity, setIntensity] = useState(entry?.intensity ?? "");
  const [distance, setDistance] = useState(entry?.distance != null ? String(Number(entry.distance)) : "");
  const [unit, setUnit] = useState<"mi" | "km">(entry?.dist_unit ?? "mi");
  const [sets, setSets] = useState(entry?.sets ?? "");
  const [date, setDate] = useState(entry?.date ?? today);
  const [time, setTime] = useState(entry ? (entry.time ?? "").slice(0, 5) : nowTimeIn(me?.timezone));
  const [note, setNote] = useState(entry?.note ?? "");
  const [file, setFile] = useState<File | null>(null);
  const types = (WORKOUTS as readonly string[]).includes(type) ? WORKOUTS : [type, ...WORKOUTS];

  const save = async () => {
    if (!isDay(date)) throw new Error("Pick a date.");
    if (date > today) throw new Error("That date is in the future.");
    const row: Partial<Exercise> = {
      type,
      minutes: numOrNull(minutes, "minutes", true, 1440),
      intensity,
      distance: numOrNull(distance, "distance", false, 100000),
      dist_unit: unit,
      sets: sets.trim(),
      date,
      time: time || null,
      note: note.trim(),
    };
    await withPhoto(meId!, file, entry?.photo_path, (path) => saveExercise(path ? { ...row, photo_path: path } : row, entry?.id));
  };

  return (
    <Sheet title={entry ? "Edit Workout" : "Log Workout"} onSave={save} savingLabel={file ? "Uploading…" : "Saving…"}>
      <Group>
        <Row label="Type">
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {types.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Row>
        <Row label="Minutes"><NumInput value={minutes} onChange={setMinutes} /></Row>
        <Row label="Intensity">
          <select value={intensity} onChange={(e) => setIntensity(e.target.value)}>
            {["", "Easy", "Moderate", "Hard"].map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Row>
      </Group>
      <Group>
        <Row label="Distance"><NumInput value={distance} onChange={setDistance} step="0.01" /></Row>
        <Row label="Unit">
          <select value={unit} onChange={(e) => setUnit(e.target.value as "mi" | "km")}>
            <option>mi</option>
            <option>km</option>
          </select>
        </Row>
        <Row label="Sets / Reps">
          <input value={sets} onChange={(e) => setSets(e.target.value)} placeholder="5×5 squats" autoComplete="off" maxLength={200} />
        </Row>
      </Group>
      <Group>
        <DateTime date={date} time={time} setDate={setDate} setTime={setTime} max={today} />
      </Group>
      <Group>
        <FullRow>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Notes" aria-label="Notes" maxLength={2000} />
        </FullRow>
      </Group>
      <p className="gl">Photo or Screenshot (Optional)</p>
      <PhotoBox path={entry?.photo_path} onFile={setFile} />
      {entry && <DeleteButton label="Delete Workout" onConfirm={() => deleteEntry("exercise", entry)} />}
    </Sheet>
  );
}

/** Read-only view of an entry (comments join it in milestone 4). */
export function EntrySheet({ entry }: { entry: Entry }) {
  const { open } = useSheets();
  const edit = () => open(entry.kind === "food" ? <FoodSheet entry={entry} /> : <ExerciseSheet entry={entry} />);
  return (
    <Sheet title={entry.kind === "food" ? entry.meal || "Food" : "Workout"} saveLabel={null} cancelLabel="Done">
      <div style={{ marginTop: 12 }}>
        <EntryCard entry={entry} onEdit={edit} />
      </div>
    </Sheet>
  );
}
