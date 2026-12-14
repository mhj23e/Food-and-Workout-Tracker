import type { SupabaseClient } from "@supabase/supabase-js";
import { asExercise, asFood, sortKey } from "./entries";
import type { Entry, Exercise, Food } from "./types";

export const FOOD_COLS = "id,user_id,date,time,meal,title,note,calories,protein,photo_path,ai_status,ai,created_at";
export const EX_COLS = "id,user_id,date,time,type,minutes,intensity,distance,dist_unit,sets,note,photo_path,created_at";

export const newestFirst = (a: Entry, b: Entry) => (sortKey(a) < sortKey(b) ? 1 : -1);

/** The newest `n` entries across food and workouts. `more` is false once everything is loaded. */
export async function latestEntries(supabase: SupabaseClient, n: number): Promise<{ items: Entry[]; more: boolean }> {
  const [f, x] = await Promise.all([
    supabase
      .from("food_entries")
      .select(FOOD_COLS)
      .order("date", { ascending: false })
      .order("time", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(n + 1),
    supabase
      .from("exercise_entries")
      .select(EX_COLS)
      .order("date", { ascending: false })
      .order("time", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(n + 1),
  ]);
  if (f.error || x.error) throw new Error("load");
  const all = [...(f.data as Food[]).map(asFood), ...(x.data as Exercise[]).map(asExercise)].sort(newestFirst);
  return { items: all.slice(0, n), more: all.length > n };
}

/** Every entry between two dates (inclusive), for both people. */
export async function entriesBetween(supabase: SupabaseClient, from: string, to: string): Promise<Entry[]> {
  const [f, x] = await Promise.all([
    supabase.from("food_entries").select(FOOD_COLS).gte("date", from).lte("date", to),
    supabase.from("exercise_entries").select(EX_COLS).gte("date", from).lte("date", to),
  ]);
  if (f.error || x.error) throw new Error("load");
  return [...(f.data as Food[]).map(asFood), ...(x.data as Exercise[]).map(asExercise)].sort(newestFirst);
}
