// Goal math, ported from the prototype.
import { addDays, mondayOf } from "./dates";
import type { Checkin, Exercise, Food, Goal } from "./types";

export const TRACK: Record<Goal["track"], string> = {
  manual: "Check off myself",
  workouts: "Workouts logged",
  minutes: "Exercise minutes",
  meals: "Meals logged",
};

export type GoalData = { food: Food[]; exercise: Exercise[]; checkins: Checkin[] };

/** A daily check-off with no unit is done/not done; everything else has a numeric target. */
export const isToggle = (g: Goal) => g.track === "manual" && !g.unit && g.period === "daily";
export const targetOf = (g: Goal) => (isToggle(g) ? 1 : Math.max(1, Number(g.target) || 1));

export function dayValue(g: Goal, day: string, d: GoalData): number {
  const u = g.user_id;
  if (g.track === "workouts") return d.exercise.filter((e) => e.user_id === u && e.date === day).length;
  if (g.track === "minutes")
    return d.exercise.filter((e) => e.user_id === u && e.date === day).reduce((a, e) => a + (Number(e.minutes) || 0), 0);
  if (g.track === "meals") return d.food.filter((e) => e.user_id === u && e.date === day).length;
  const c = d.checkins.find((x) => x.goal_id === g.id && x.date === day);
  if (!c) return 0;
  return g.unit ? Number(c.value) || 0 : c.done ? 1 : 0;
}

export function progress(g: Goal, today: string, d: GoalData) {
  let v = 0;
  if (g.period === "daily") v = dayValue(g, today, d);
  else for (let day = mondayOf(today); day <= today; day = addDays(day, 1)) v += dayValue(g, day, d);
  const t = targetOf(g);
  return { v, t, pct: Math.min(1, v / t) };
}

export const activeNow = (g: Goal, today: string) =>
  g.status === "active" && (!g.start_date || g.start_date <= today) && (!g.end_date || g.end_date >= today);

export function unitLabel(g: Goal) {
  if (g.track === "workouts") return "workouts";
  if (g.track === "minutes") return "min";
  if (g.track === "meals") return "meals";
  return g.unit || (g.period === "daily" ? "" : "days");
}

/** Round to at most 2 decimals for display. */
export const fmtNum = (n: number) => String(Math.round(n * 100) / 100);
