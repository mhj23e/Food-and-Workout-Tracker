# Food & Fitness

A private food and workout tracker for two people. Next.js (App Router) + Supabase + Vercel.
See `CLAUDE.md` for the full spec and `docs/prototype.html` for the design reference (not shipped).

## Local development
1. `cp .env.example .env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (the project's publishable key).
2. `npm install && npm run dev`

## Database
Migrations live in `supabase/migrations/` and are applied to the Supabase project in order.

### Invite list
Only emails in `public.allowed_emails` can create an account (a trigger on `auth.users` rejects every other email, for every sign-in method).
Add someone in the Supabase Table Editor, or with SQL:
```sql
insert into public.allowed_emails (email) values ('partner@example.com');
```
With Google sign-in, also add the same address as a test user on the Google Cloud OAuth consent screen.
