"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase/client";
import { deviceTimezone, todayIn } from "@/lib/dates";
import type { Profile } from "@/lib/constants";

type Status = "loading" | "ready" | "not_member" | "error";

type AppState = {
  supabase: SupabaseClient;
  status: Status;
  meId: string | null;
  me: Profile | null;
  /** Both people, signed-in user first. */
  people: Profile[];
  today: string;
  updateMe: (patch: Partial<Pick<Profile, "display_name" | "color" | "timezone">>) => Promise<string | null>;
  reload: () => void;
};

const Ctx = createContext<AppState | null>(null);

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside AppProvider");
  return v;
}

export default function AppProvider({ children }: { children: ReactNode }) {
  const supabase = supabaseBrowser();
  const [status, setStatus] = useState<Status>("loading");
  const [meId, setMeId] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (cancelled) return;
      if (userErr || !userData.user) {
        location.replace("/login");
        return;
      }
      const uid = userData.user.id;
      setMeId(uid);
      const { data, error } = await supabase.from("profiles").select("*").order("created_at");
      if (cancelled) return;
      if (error) return setStatus("error");
      const list = (data ?? []) as Profile[];
      const mine = list.find((p) => p.id === uid);
      if (!mine) return setStatus("not_member");
      // First visit on this account: remember the device's timezone.
      if (!mine.timezone) {
        const tz = deviceTimezone();
        mine.timezone = tz;
        supabase.from("profiles").update({ timezone: tz }).eq("id", uid).then(() => {});
      }
      setProfiles(list);
      setStatus("ready");
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, tick]);

  const me = profiles.find((p) => p.id === meId) ?? null;
  const people = useMemo(
    () => [...profiles].sort((a, b) => (a.id === meId ? -1 : b.id === meId ? 1 : 0)),
    [profiles, meId],
  );

  const updateMe = useCallback<AppState["updateMe"]>(
    async (patch) => {
      if (!meId) return "Not signed in.";
      const prev = profiles;
      setProfiles((ps) => ps.map((p) => (p.id === meId ? { ...p, ...patch } : p)));
      const { error } = await supabase.from("profiles").update(patch).eq("id", meId);
      if (error) {
        setProfiles(prev);
        return "Couldn’t save that. Try again.";
      }
      return null;
    },
    [meId, profiles, supabase],
  );

  // Recompute "today" when the app comes back to the foreground (e.g. after midnight).
  const [now, setNow] = useState(0);
  useEffect(() => {
    const onVis = () => document.visibilityState === "visible" && setNow(Date.now());
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const today = useMemo(() => (status === "ready" ? todayIn(me?.timezone) : ""), [status, me?.timezone, now]);

  const value: AppState = {
    supabase,
    status,
    meId,
    me,
    people,
    today,
    updateMe,
    reload: () => setTick((t) => t + 1),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
