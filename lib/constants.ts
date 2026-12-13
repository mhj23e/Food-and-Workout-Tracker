export const COLORS = ["#ff375f", "#0a84ff", "#30d158", "#bf5af2", "#ff9f0a", "#5ac8fa"] as const;
export const EMOJI = ["❤️", "🔥", "💪", "👏", "😋"] as const;
export const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack", "Drink"] as const;
export const WORKOUTS = ["Run", "Walk", "Lift", "Cycle", "Swim", "Sport", "Yoga", "HIIT", "Other"] as const;
export const TITLES: Record<string, string> = {
  "/": "Today",
  "/feed": "Feed",
  "/goals": "Goals",
  "/history": "History",
  "/me": "Me",
};

export type Profile = {
  id: string;
  email: string;
  display_name: string;
  color: string;
  timezone: string | null;
  quiet_start: string;
  quiet_end: string;
  notify: Record<string, boolean>;
  created_at: string;
};
