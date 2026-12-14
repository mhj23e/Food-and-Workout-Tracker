"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "./AppProvider";
import { useData } from "./DataProvider";
import { EMOJI } from "@/lib/constants";
import type { Reaction, Target, TargetType } from "@/lib/types";

const k = (type: TargetType, id: string) => `${type}:${id}`;
const chunks = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export type Social = {
  reactions: (type: TargetType, id: string) => Reaction[];
  comments: (type: TargetType, id: string) => number;
  toggle: (type: TargetType, id: string, emoji: string) => Promise<void>;
};

/** Reactions and comment counts for a set of entries/goals, kept fresh by Realtime. */
export function useSocial(targets: Target[]): Social {
  const { supabase, meId } = useApp();
  const { version, touch } = useData();
  const ids = useMemo(() => [...new Set(targets.map((t) => t.id))].sort(), [targets]);
  const idKey = ids.join(",");
  const [reacts, setReacts] = useState<Reaction[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    let live = true;
    if (!ids.length) {
      setReacts([]);
      setCounts({});
      return;
    }
    (async () => {
      const rs: Reaction[] = [];
      const cs: Record<string, number> = {};
      for (const part of chunks(ids, 100)) {
        const [r, c] = await Promise.all([
          supabase.from("reactions").select("id,target_type,target_id,user_id,emoji").in("target_id", part),
          supabase.from("comments").select("target_type,target_id").in("target_id", part),
        ]);
        if (r.error || c.error) return;
        rs.push(...((r.data ?? []) as Reaction[]));
        for (const row of (c.data ?? []) as { target_type: TargetType; target_id: string }[]) {
          const key = k(row.target_type, row.target_id);
          cs[key] = (cs[key] ?? 0) + 1;
        }
      }
      if (!live) return;
      setReacts(rs);
      setCounts(cs);
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, idKey, version]);

  const toggle = useCallback<Social["toggle"]>(
    async (type, id, emoji) => {
      if (!meId) return;
      const mine = reacts.find((r) => r.target_type === type && r.target_id === id && r.user_id === meId);
      const removing = mine?.emoji === emoji;
      // Optimistic update.
      setReacts((rs) => {
        const rest = rs.filter((r) => !(r.target_type === type && r.target_id === id && r.user_id === meId));
        return removing ? rest : [...rest, { id: "tmp", target_type: type, target_id: id, user_id: meId, emoji }];
      });
      const { error } = removing
        ? await supabase.from("reactions").delete().eq("target_type", type).eq("target_id", id).eq("user_id", meId)
        : await supabase
            .from("reactions")
            .upsert({ target_type: type, target_id: id, emoji }, { onConflict: "target_type,target_id,user_id" });
      if (!error) touch();
      if (error) {
        // Put it back the way it was.
        setReacts((rs) => {
          const rest = rs.filter((r) => !(r.target_type === type && r.target_id === id && r.user_id === meId));
          return mine ? [...rest, mine] : rest;
        });
      }
    },
    [supabase, meId, reacts, touch],
  );

  return useMemo(
    () => ({
      reactions: (type, id) => reacts.filter((r) => r.target_type === type && r.target_id === id),
      comments: (type, id) => counts[k(type, id)] ?? 0,
      toggle,
    }),
    [reacts, counts, toggle],
  );
}

/** The 5 emoji buttons (one per person per item, tap again to remove), plus an optional Comments button. */
export function ReactionBar({
  type,
  id,
  social,
  onComments,
}: {
  type: TargetType;
  id: string;
  social: Social;
  onComments?: () => void;
}) {
  const { meId } = useApp();
  const rs = social.reactions(type, id);
  const mine = rs.find((r) => r.user_id === meId)?.emoji;
  const n = social.comments(type, id);
  return (
    <div className="rx">
      {EMOJI.map((m) => {
        const c = rs.filter((r) => r.emoji === m).length;
        return (
          <button
            key={m}
            type="button"
            className={`re ${mine === m ? "mine" : ""}`}
            aria-label={`React ${m}`}
            aria-pressed={mine === m}
            onClick={() => social.toggle(type, id, m)}
          >
            {m}
            {c > 0 && <> <span className="num">{c}</span></>}
          </button>
        );
      })}
      {onComments && (
        <button type="button" className="re cm" onClick={onComments}>
          {n ? `${n} ` : ""}Comment{n === 1 ? "" : "s"}
        </button>
      )}
    </div>
  );
}

/** Compact "❤️ 2 · 3 comments" line for goal rows. */
export function SocialSummary({ type, id, social }: { type: TargetType; id: string; social: Social }) {
  const rs = social.reactions(type, id);
  const n = social.comments(type, id);
  if (!rs.length && !n) return null;
  const byEmoji = EMOJI.map((m) => [m, rs.filter((r) => r.emoji === m).length] as const).filter(([, c]) => c);
  return (
    <span className="soc">
      {byEmoji.map(([m, c]) => `${m}${c > 1 ? ` ${c}` : ""}`).join(" ")}
      {byEmoji.length && n ? " · " : ""}
      {n ? `${n} comment${n === 1 ? "" : "s"}` : ""}
    </span>
  );
}
