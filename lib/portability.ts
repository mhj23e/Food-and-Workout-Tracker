"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { MEALS } from "./constants";
import { isDay } from "./dates";
import { EX_COLS, FOOD_COLS } from "./queries";
import type { Exercise, Food, Goal } from "./types";

// ── Export ─────────────────────────────────────────────────────────────

export async function exportMine(supabase: SupabaseClient, uid: string) {
  const [f, x, g, c, cm] = await Promise.all([
    supabase.from("food_entries").select(FOOD_COLS).eq("user_id", uid).order("date"),
    supabase.from("exercise_entries").select(EX_COLS).eq("user_id", uid).order("date"),
    supabase.from("goals").select("*").eq("user_id", uid).order("created_at"),
    supabase.from("goal_checkins").select("goal_id,date,value,done").eq("user_id", uid).order("date"),
    supabase.from("comments").select("target_type,target_id,body,created_at").eq("user_id", uid).order("created_at"),
  ]);
  const err = f.error || x.error || g.error || c.error || cm.error;
  if (err) throw new Error("Couldn’t load your data. Check your connection.");
  return {
    food: (f.data ?? []) as Food[],
    exercise: (x.data ?? []) as Exercise[],
    goals: (g.data ?? []) as Goal[],
    checkins: c.data ?? [],
    comments: cm.data ?? [],
  };
}

/** Quote a CSV cell; neutralize spreadsheet formulas. */
function cell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function entriesCsv(food: Food[], exercise: Exercise[]): string {
  const head = ["kind", "date", "time", "meal_or_type", "title", "minutes", "intensity", "distance", "unit", "sets", "calories", "protein", "note", "has_photo"];
  const rows = [
    ...food.map((e) => ["food", e.date, (e.time ?? "").slice(0, 5), e.meal, e.title, "", "", "", "", "", e.calories, e.protein, e.note, e.photo_path ? "yes" : "no"]),
    ...exercise.map((e) => ["workout", e.date, (e.time ?? "").slice(0, 5), e.type, "", e.minutes, e.intensity, e.distance, e.dist_unit, e.sets, "", "", e.note, e.photo_path ? "yes" : "no"]),
  ].sort((a, b) => (`${a[1]}${a[2]}` < `${b[1]}${b[2]}` ? -1 : 1));
  return [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

/** Save a file: the share sheet in the installed iPhone app (where downloads don't work), a download elsewhere. */
export async function deliverFile(name: string, type: string, text: string) {
  const file = new File([text], name, { type });
  const standalone =
    matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
  if (standalone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// ── Import from the prototype's "Copy My Data" ────────────────────────

type ProtoEntry = Record<string, unknown> & { kind?: string };
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown, lo: number, hi: number, int = true): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < lo || n > hi) return null;
  return int ? Math.round(n) : Math.round(n * 100) / 100;
};
const time = (v: unknown) => (typeof v === "string" && /^\d{2}:\d{2}$/.test(v) ? v : null);
const stamp = (v: unknown) => (typeof v === "number" && v > 1e12 && v < 4e12 ? new Date(v).toISOString() : undefined);
const oneOf = <T extends string>(v: unknown, list: readonly T[], dflt: T): T => (list.includes(v as T) ? (v as T) : dflt);

export type ImportPlan = {
  food: Partial<Food>[];
  exercise: Partial<Exercise>[];
  goals: Partial<Goal>[];
  skipped: number;
  photos: number;
};

export function parsePrototype(text: string): { entries: ProtoEntry[]; goals: ProtoEntry[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That isn’t valid JSON. Paste exactly what “Copy My Data” copied.");
  }
  const d = data as { entries?: unknown; goals?: unknown };
  if (!d || typeof d !== "object" || (!Array.isArray(d.entries) && !Array.isArray(d.goals))) {
    throw new Error("This doesn’t look like data from the prototype’s “Copy My Data”.");
  }
  return {
    entries: (Array.isArray(d.entries) ? d.entries : []).filter((e) => e && typeof e === "object") as ProtoEntry[],
    goals: (Array.isArray(d.goals) ? d.goals : []).filter((g) => g && typeof g === "object") as ProtoEntry[],
  };
}

const foodKey = (e: Partial<Food>) => `${e.date}|${(e.time ?? "").slice(0, 5)}|${e.meal}|${e.title}`;
const exKey = (e: Partial<Exercise>) => `${e.date}|${(e.time ?? "").slice(0, 5)}|${e.type}|${e.minutes ?? ""}`;
const goalKey = (g: Partial<Goal>) => `${g.title}|${g.start_date}`;

/** Map prototype rows to table rows, dropping invalid ones and anything already imported. */
export function planImport(
  src: { entries: ProtoEntry[]; goals: ProtoEntry[] },
  existing: { food: Food[]; exercise: Exercise[]; goals: Goal[] },
): ImportPlan {
  const plan: ImportPlan = { food: [], exercise: [], goals: [], skipped: 0, photos: 0 };
  const seenF = new Set(existing.food.map(foodKey));
  const seenX = new Set(existing.exercise.map(exKey));
  const seenG = new Set(existing.goals.map(goalKey));

  for (const e of src.entries) {
    const date = typeof e.date === "string" && isDay(e.date) ? e.date : null;
    if (!date) { plan.skipped++; continue; }
    if (e.photoId) plan.photos++;
    if (e.kind === "food") {
      const row: Partial<Food> = {
        date,
        time: time(e.time),
        meal: oneOf(e.meal, MEALS, "Snack"),
        title: str(e.title, 200),
        note: str(e.note, 2000),
        calories: num(e.calories, 0, 20000),
        protein: num(e.protein, 0, 2000),
        ...(stamp(e.createdAt) ? { created_at: stamp(e.createdAt) } : {}),
      };
      const k = foodKey(row);
      if (seenF.has(k)) { plan.skipped++; continue; }
      seenF.add(k);
      plan.food.push(row);
    } else if (e.kind === "exercise") {
      const row: Partial<Exercise> = {
        date,
        time: time(e.time),
        type: str(e.type, 40) || "Other",
        minutes: num(e.minutes, 0, 1440),
        intensity: oneOf(e.intensity, ["", "Easy", "Moderate", "Hard"] as const, ""),
        distance: num(e.distance, 0, 100000, false),
        dist_unit: oneOf(e.distUnit, ["mi", "km"] as const, "mi"),
        sets: str(e.sets, 200),
        note: str(e.note, 2000),
        ...(stamp(e.createdAt) ? { created_at: stamp(e.createdAt) } : {}),
      };
      const k = exKey(row);
      if (seenX.has(k)) { plan.skipped++; continue; }
      seenX.add(k);
      plan.exercise.push(row);
    } else plan.skipped++;
  }

  for (const g of src.goals) {
    const title = str(g.title, 200);
    if (!title) { plan.skipped++; continue; }
    const track = oneOf(g.track, ["manual", "workouts", "minutes", "meals"] as const, "manual");
    const start = typeof g.startDate === "string" && isDay(g.startDate) ? g.startDate : undefined;
    const row: Partial<Goal> = {
      title,
      description: str(g.description, 2000),
      category: oneOf(g.category, ["food", "exercise", "habit"] as const, "habit"),
      period: oneOf(g.period, ["daily", "weekly"] as const, "daily"),
      track,
      target: num(g.target, 0.01, 1e6, false),
      unit: track === "manual" ? str(g.unit, 40) : "",
      ...(start ? { start_date: start } : {}),
      end_date: typeof g.endDate === "string" && isDay(g.endDate) ? g.endDate : null,
      status: oneOf(g.status, ["active", "completed", "archived"] as const, "active"),
      ...(stamp(g.createdAt) ? { created_at: stamp(g.createdAt) } : {}),
    };
    const k = goalKey({ ...row, start_date: start });
    if (start && seenG.has(k)) { plan.skipped++; continue; }
    seenG.add(k);
    plan.goals.push(row);
  }
  return plan;
}

export async function runImport(supabase: SupabaseClient, plan: ImportPlan) {
  const batches = <T,>(a: T[]) => Array.from({ length: Math.ceil(a.length / 200) }, (_, i) => a.slice(i * 200, i * 200 + 200));
  for (const [table, rows] of [["food_entries", plan.food], ["exercise_entries", plan.exercise], ["goals", plan.goals]] as const) {
    for (const b of batches(rows as object[])) {
      const { error } = await supabase.from(table).insert(b);
      if (error) throw new Error("The import stopped partway. Try again; anything already imported will be skipped.");
    }
  }
}
