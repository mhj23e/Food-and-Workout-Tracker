export type Food = {
  id: string;
  user_id: string;
  date: string;
  time: string | null;
  meal: string;
  title: string;
  note: string;
  calories: number | null;
  protein: number | null;
  photo_path: string | null;
  ai_status: "none" | "pending" | "done" | "failed";
  ai: unknown;
  created_at: string;
};

export type Exercise = {
  id: string;
  user_id: string;
  date: string;
  time: string | null;
  type: string;
  minutes: number | null;
  intensity: string;
  distance: number | null;
  dist_unit: "mi" | "km";
  sets: string;
  note: string;
  photo_path: string | null;
  created_at: string;
};

export type Entry = ({ kind: "food" } & Food) | ({ kind: "exercise" } & Exercise);

export type Goal = {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: "food" | "exercise" | "habit";
  period: "daily" | "weekly";
  track: "manual" | "workouts" | "minutes" | "meals";
  target: number | null;
  unit: string;
  start_date: string;
  end_date: string | null;
  status: "active" | "completed" | "archived";
  created_at: string;
};

export type Checkin = {
  goal_id: string;
  user_id: string;
  date: string;
  value: number;
  done: boolean;
};

export type TargetType = "food" | "exercise" | "goal";
export type Target = { type: TargetType; id: string };

export type Reaction = { id: string; target_type: TargetType; target_id: string; user_id: string; emoji: string };
export type Comment = { id: string; target_type: TargetType; target_id: string; user_id: string; body: string; created_at: string };
