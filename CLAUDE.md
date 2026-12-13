# Food & Fitness Tracker: build spec for Claude Code

A private food and exercise tracker for **exactly two people** (Mark and his partner). Each person logs meals with photos, logs workouts, writes their own goals, and can see, react to and comment on the other person's entries. It must feel like a native iPhone app: installable to the Home Screen, with push notifications.

A working prototype of the full UI and behavior is in `docs/prototype.html` (single-file HTML + JS). **It is the source of truth for the design and UX.** Match its look, wording, layout, flows and edge-case handling. It used a document store; this project replaces that with Supabase.

---

## 1. Stack

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router, TypeScript, React Server Components where sensible) |
| Styling | Plain CSS Modules or a single global stylesheet ported from the prototype's CSS variables. No component library. |
| Database / Auth / Storage / Realtime | Supabase (Postgres, Auth, Storage, Realtime) |
| Hosting / Scheduled jobs | Vercel (+ Vercel Cron) |
| Push | Web Push with VAPID keys (`web-push` npm on the server), a service worker on the client |
| PWA | `app/manifest.ts`, icons, service worker in `public/sw.js` |
| AI (milestone 6 only) | Provider-agnostic `lib/ai.ts`; start with the Google Gemini API free tier, swappable to Claude or OpenAI |

Use the **Supabase and Vercel connectors/MCP tools** if they're available in this session. If not, install and use the `supabase` and `vercel` CLIs, and ask Mark to log in when needed.

## 2. Design system (port from the prototype)

- iOS look: `-apple-system` / SF Pro font stack, SF Pro Rounded (`ui-rounded`) for big numbers.
- Tokens: `--bg` (#f2f2f7 / #000), `--card` (#fff / #1c1c1e), `--acc` system blue, `--red`, `--green`, separators at 0.5px, `light-dark()` for every color. Light **and** dark mode.
- Large-title header with small uppercase date caption; frosted bottom tab bar (Today, Feed, Goals, History, Me) with safe-area insets.
- Grouped white cards, 16–18px radius; progress **rings** for goals; segmented control on Goals; Apple-Calendar-style month grid.
- Bottom sheets for every form (grabber, Cancel / Title / Save bar, grouped form rows). Comments show as iMessage-style bubbles (mine blue, right). iOS-style alert for destructive confirms.
- Press feedback (`scale(.97)`), sheet spring curve `cubic-bezier(.32,.72,0,1)`, all motion off under `prefers-reduced-motion`.
- Person colors: `#ff375f, #0a84ff, #30d158, #bf5af2, #ff9f0a, #5ac8fa`. Each user picks one on the Me tab.

## 3. Features (everything in the prototype, plus the additions marked ★)

**Accounts**
- Supabase Auth with **magic link and Sign in with Apple ★ (optional; skip if it needs a paid Apple developer account)**.
- **Invite-only:** an `allowed_emails` table. Sign-up for any other email is rejected (DB trigger or auth hook). Exactly two rows, seeded from env `ALLOWED_EMAILS`.
- Profile: display name, color, timezone (auto-detected and editable), notification preferences.

**Food log**
- Photo from camera or library. Client-side resize to 1280px JPEG (~0.82 quality). HEIC fallback via `heic2any` if the browser can't decode it.
- Upload to a **private** Storage bucket `meal-photos/{user_id}/{uuid}.jpg`. Read it back through signed URLs.
- Fields: title, meal (Breakfast/Lunch/Dinner/Snack/Drink), date, time, note, optional calories/protein.
- Reserved AI columns: `ai_status` (none|pending|done|failed), `ai` jsonb.

**Exercise log**
- Fields: type, minutes, intensity, distance + unit, sets/reps, date, time, note, optional photo or screenshot.

**Goals**
- Title, description, category (food/exercise/habit), period (daily/weekly), tracking (manual check-off | auto: workouts | auto: exercise minutes | auto: meals logged), target, unit, start/end dates, status (active/completed/archived).
- Manual goals with no unit are a tap-to-mark-done. With a unit, they use a −/+ stepper. Weekly targets with no unit count days.
- Progress rings and daily streaks (computed in SQL or a server util over all history, not just two months).
- **Both people see both goal lists** (view-only for the other person's).
- ★ Cheering: comments and reactions on goals too.

**Social**
- Shared feed (newest first, infinite scroll), 5 emoji reactions (one per person per entry, tap again to remove), comment threads as chat bubbles, delete own comments.
- ★ **Realtime:** feed, comments, reactions and goal progress update live via Supabase Realtime.

**Nudges and notifications ★ (the main reason to move off the prototype)**
- **Nudge button** sends a preset or custom message → **Web Push notification** to the partner's phone, plus the in-app banner.
- Push on: a new comment on your entry, a reaction on your entry, and the partner logging a workout or meal. Each is a toggle in Me → Notifications.
- **Scheduled reminders** (Vercel Cron, evaluated in each user's timezone): "No lunch logged yet" around 1pm, an evening goals reminder around 8pm if daily goals are unchecked, and the Sunday weekly recap.
- Quiet hours setting (default 10pm–7am); no pushes inside it.
- Store subscriptions in `push_subscriptions`. Remove expired ones on 404/410 responses.
- **iOS rules:** web push works only once the site is **installed to the Home Screen** (iOS 16.4+), and permission must be requested from a tap. Build an "Install & enable notifications" onboarding card with step-by-step instructions that appears until both are done.

**History and stats**
- Month calendar with a colored dot per person per active day; tap a day to see that day's entries.
- Month totals per person; This Week card (workouts, active minutes, meals, goals met).

**Me**
- Color, name, timezone, notification toggles, quiet hours.
- Export my data (JSON + CSV download).
- ★ **Import from prototype:** accept the JSON from the prototype's "Copy My Data" (shape: `{exported, entries[], goals[]}`) and map it into the new tables. Photos from the prototype can't be carried over; import the entries without them.

**PWA ★**
- Manifest (name "Food & Fitness", standalone display, theme colors for light and dark), app icons (generate a simple ring icon), splash/background color.
- Service worker: push handler, notification click opens the relevant entry, offline shell caching.
- ★ Offline queue: if a save fails offline, keep it in IndexedDB and retry when back online. Show a "Waiting to upload" chip.

## 4. Data model (Postgres)

```
profiles          id uuid pk = auth.users.id, display_name, color, timezone, quiet_start time, quiet_end time,
                  notify jsonb default '{"nudges":true,"comments":true,"reactions":true,"partner_logs":false,"reminders":true}', created_at
allowed_emails    email text pk
food_entries      id, user_id, date, time, meal, title, note, calories int null, protein int null,
                  photo_path text null, ai_status text default 'none', ai jsonb null, created_at, updated_at
exercise_entries  id, user_id, date, time, type, minutes int, intensity, distance numeric, dist_unit, sets text,
                  note, photo_path, created_at, updated_at
goals             id, user_id, title, description, category, period, track, target numeric, unit, start_date,
                  end_date, status, created_at
goal_checkins     goal_id, user_id, date, value numeric, done bool, pk(goal_id, date)
reactions         id, target_type ('food'|'exercise'|'goal'), target_id, user_id, emoji, unique(target_type,target_id,user_id)
comments          id, target_type, target_id, user_id, body text check(length<=1000), created_at
nudges            id, from_user, to_user, message, created_at, seen_at
push_subscriptions id, user_id, endpoint unique, p256dh, auth, user_agent, created_at
weekly_summaries  id, user_id, week_start, body, created_at        -- milestone 6
```

Indexes on `(user_id, date)` for entries and `(target_type, target_id)` for reactions and comments.

**Row Level Security, enabled on every table:**
- A helper `is_member()` returns true when `auth.uid()` has a profile whose email is in `allowed_emails`.
- **Select:** any member can read everything (it's a shared two-person app).
- **Insert/update/delete:** only rows where `user_id = auth.uid()`. Nudges insert with `from_user = auth.uid()`; the recipient can update `seen_at`.
- Storage: members can read the `meal-photos` bucket; each user can write and delete only under their own `{user_id}/` prefix.
- The service-role key is used **only** in server routes and cron jobs, never shipped to the client.

## 5. Environment variables

```
NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
ALLOWED_EMAILS=mark@example.com,partner@example.com      # ask Mark for the real two
NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT=mailto:...
CRON_SECRET                                              # protects /api/cron/*
GEMINI_API_KEY                                           # milestone 6 only
```

Generate VAPID keys with `npx web-push generate-vapid-keys`. Add every variable to `.env.local` (gitignored) **and** to Vercel.

## 6. Milestones (commit after each; show Mark a working preview)

1. **Scaffold & deploy:** Next.js app, design tokens, tab bar shell, Supabase project + migrations + RLS, magic-link auth with allowlist, deploy to Vercel. *Check:* both emails can sign in and a third email is rejected.
2. **Logging:** food (photo pipeline), exercise, the Today tab, edit/delete. *Check:* an iPhone photo uploads and renders and the other user can see it.
3. **Goals:** CRUD, check-ins, stepper, rings, streaks, both lists visible. *Check:* auto goals count from logs.
4. **Social & realtime:** feed, reactions, comments (entries and goals), History calendar, Me tab, export/import. *Check:* a comment from one phone appears live on the other.
5. **PWA & push:** manifest, icons, service worker, install onboarding, nudges, notification toggles, quiet hours, cron reminders, weekly recap card. *Check:* a nudge arrives as a push on an iPhone with the app installed to the Home Screen.
6. **AI (later):** `analyzeMeal()` after upload (async, `ai_status`), editable suggestion UI, weekly AI recap via cron. Prompts must be supportive, never shame food choices, and label numbers as estimates.

## 7. Working agreements

- Ask Mark before anything destructive (dropping tables, resetting the database, deleting Storage objects, changing production env vars).
- Keep secrets out of git. Commit `.env.example` with names only.
- Mobile-first: test at 390×844. 44px tap targets. 16px+ inputs so iOS doesn't zoom.
- Escape all user content (React does this by default; never use `dangerouslySetInnerHTML` on user text).
- Dates: store `date` as the user's local calendar date and `time` as local time, and use the profile timezone for the "today" and week boundaries (weeks start Monday).
- Keep `docs/prototype.html` as reference; don't ship it.
