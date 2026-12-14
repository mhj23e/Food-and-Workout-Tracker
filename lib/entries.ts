import type { Entry, Exercise, Food } from "./types";

export const sortKey = (e: { date: string; time: string | null; created_at: string }) =>
  `${e.date}${(e.time ?? "").slice(0, 5)}${e.created_at}`;
export const byTimeAsc = <T extends { date: string; time: string | null; created_at: string }>(a: T, b: T) =>
  sortKey(a) < sortKey(b) ? -1 : 1;

export const asFood = (f: Food): Entry => ({ kind: "food", ...f });
export const asExercise = (x: Exercise): Entry => ({ kind: "exercise", ...x });
