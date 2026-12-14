"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useApp } from "./AppProvider";
import { mondayOf } from "@/lib/dates";
import { EX_COLS, FOOD_COLS } from "@/lib/queries";
import { deletePhoto } from "@/lib/photos";
import type { Checkin, Exercise, Food, Goal } from "@/lib/types";


type Data = {
  loaded: boolean;
  error: string;
  /** Entries from Monday of this week through today, for both people. */
  food: Food[];
  exercise: Exercise[];
  goals: Goal[];
  checkins: Checkin[];
  streaks: Record<string, number>;
  /** Bumps whenever anything changes in the database (Supabase Realtime), so views can refetch. */
  version: number;
  /** Mark that this phone changed something, so open views refetch without waiting for Realtime. */
  touch: () => void;
  refresh: () => Promise<void>;
  saveFood: (row: Partial<Food>, id?: string) => Promise<void>;
  saveExercise: (row: Partial<Exercise>, id?: string) => Promise<void>;
  deleteEntry: (kind: "food" | "exercise", e: Food | Exercise) => Promise<void>;
  saveGoal: (row: Partial<Goal>, id?: string) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  setCheckin: (goalId: string, date: string, value: number) => Promise<void>;
};

const Ctx = createContext<Data | null>(null);
export function useData() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useData must be used inside DataProvider");
  return v;
}

const fail = (e: { message: string } | null, msg = "Couldn’t save. Try again.") => {
  if (e) throw new Error(/network|fetch/i.test(e.message) ? "You seem to be offline. Try again." : msg);
};

export default function DataProvider({ children }: { children: ReactNode }) {
  const { supabase, today, meId, reload: reloadProfiles } = useApp();
  const [version, setVersion] = useState(0);
  const [food, setFood] = useState<Food[]>([]);
  const [exercise, setExercise] = useState<Exercise[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [checkins, setCheckins] = useState<Checkin[]>([]);
  const [streaks, setStreaks] = useState<Record<string, number>>({});
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const seq = useRef(0);

  const refresh = useCallback(async () => {
    if (!today) return;
    const n = ++seq.current;
    const from = mondayOf(today);
    const [f, x, g, c, s] = await Promise.all([
      supabase.from("food_entries").select(FOOD_COLS).gte("date", from).lte("date", today),
      supabase.from("exercise_entries").select(EX_COLS).gte("date", from).lte("date", today),
      supabase.from("goals").select("*").order("created_at"),
      supabase.from("goal_checkins").select("goal_id,user_id,date,value,done").gte("date", from).lte("date", today),
      supabase.rpc("goal_streaks"),
    ]);
    if (n !== seq.current) return;
    const err = f.error || x.error || g.error || c.error || s.error;
    if (err) {
      setError("Couldn’t reach your data right now. Pull down or reopen the app to retry.");
      return;
    }
    setError("");
    setFood((f.data ?? []) as Food[]);
    setExercise((x.data ?? []) as Exercise[]);
    setGoals((g.data ?? []) as Goal[]);
    setCheckins((c.data ?? []) as Checkin[]);
    setStreaks(Object.fromEntries(((s.data ?? []) as { goal_id: string; streak: number }[]).map((r) => [r.goal_id, r.streak])));
    setLoaded(true);
  }, [supabase, today]);

  useEffect(() => {
    refresh();
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("online", refresh);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("online", refresh);
    };
  }, [refresh]);

  // Realtime: any change by either person refreshes this week's data and bumps `version`.
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const reloadRef = useRef(reloadProfiles);
  reloadRef.current = reloadProfiles;
  useEffect(() => {
    if (!meId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let profilesChanged = false;
    const bump = (table: string) => {
      if (table === "profiles") profilesChanged = true;
      clearTimeout(timer);
      timer = setTimeout(() => {
        refreshRef.current();
        if (profilesChanged) reloadRef.current();
        profilesChanged = false;
        setVersion((v) => v + 1);
      }, 250);
    };
    const tables = ["food_entries", "exercise_entries", "goals", "goal_checkins", "reactions", "comments", "profiles", "nudges"];
    let ch = supabase.channel(`db-${meId}`);
    for (const table of tables) {
      ch = ch.on("postgres_changes", { event: "*", schema: "public", table }, () => bump(table));
    }
    ch.subscribe((status) => {
      // After a reconnect, catch up on anything missed while offline.
      if (status === "SUBSCRIBED") bump("");
    });
    return () => {
      clearTimeout(timer);
      supabase.removeChannel(ch);
    };
  }, [supabase, meId]);

  const touch = useCallback(() => setVersion((v) => v + 1), []);

  const saveFood = useCallback<Data["saveFood"]>(
    async (row, id) => {
      const q = id ? supabase.from("food_entries").update(row).eq("id", id) : supabase.from("food_entries").insert(row);
      const { error } = await q;
      fail(error);
      await refresh();
    },
    [supabase, refresh],
  );

  const saveExercise = useCallback<Data["saveExercise"]>(
    async (row, id) => {
      const q = id
        ? supabase.from("exercise_entries").update(row).eq("id", id)
        : supabase.from("exercise_entries").insert(row);
      const { error } = await q;
      fail(error);
      await refresh();
    },
    [supabase, refresh],
  );

  const deleteEntry = useCallback<Data["deleteEntry"]>(
    async (kind, e) => {
      const { error } = await supabase.from(kind === "food" ? "food_entries" : "exercise_entries").delete().eq("id", e.id);
      fail(error, "Couldn’t delete. Try again.");
      deletePhoto(e.photo_path).catch(() => {});
      await refresh();
    },
    [supabase, refresh],
  );

  const saveGoal = useCallback<Data["saveGoal"]>(
    async (row, id) => {
      const q = id ? supabase.from("goals").update(row).eq("id", id) : supabase.from("goals").insert(row);
      const { error } = await q;
      fail(error);
      await refresh();
    },
    [supabase, refresh],
  );

  const deleteGoal = useCallback<Data["deleteGoal"]>(
    async (id) => {
      const { error } = await supabase.from("goals").delete().eq("id", id);
      fail(error, "Couldn’t delete. Try again.");
      await refresh();
    },
    [supabase, refresh],
  );

  const setCheckin = useCallback<Data["setCheckin"]>(
    async (goalId, date, value) => {
      // Optimistic: update the ring right away.
      setCheckins((cs) => {
        const rest = cs.filter((c) => !(c.goal_id === goalId && c.date === date));
        return value > 0 ? [...rest, { goal_id: goalId, user_id: meId!, date, value, done: true }] : rest;
      });
      const { error } =
        value > 0
          ? await supabase
              .from("goal_checkins")
              .upsert({ goal_id: goalId, date, value, done: true }, { onConflict: "goal_id,date" })
          : await supabase.from("goal_checkins").delete().eq("goal_id", goalId).eq("date", date);
      if (error) await refresh();
      fail(error);
      // Streaks come from the server.
      const { data } = await supabase.rpc("goal_streaks");
      if (data) setStreaks(Object.fromEntries((data as { goal_id: string; streak: number }[]).map((r) => [r.goal_id, r.streak])));
    },
    [supabase, refresh, meId],
  );

  const value = useMemo<Data>(
    () => ({ loaded, error, food, exercise, goals, checkins, streaks, version, touch, refresh, saveFood, saveExercise, deleteEntry, saveGoal, deleteGoal, setCheckin }),
    [loaded, error, food, exercise, goals, checkins, streaks, version, touch, refresh, saveFood, saveExercise, deleteEntry, saveGoal, deleteGoal, setCheckin],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
