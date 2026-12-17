# Free Time

A simple shared weekly schedule board for friends to find overlapping hangout hours — no login required.

## Features

- **Weekly time grid (Mon–Sun, 8:00 AM – 11:00 PM)** in 1-hour blocks with Prev / Next week navigation.
- **Group heatmap** in emerald green — hover (desktop) or tap (mobile) any cell to see who is free.
- **No-login editing** — enter your name or pick your existing name from the list, then click-and-drag (desktop) or tap (mobile) your free hours and hit **Done**.
- **Supabase sync + local fallback** — works immediately in local browser storage, and syncs live across friends' devices once Supabase credentials are added.

## Quick Start

```bash
npm install
npm run dev
```

Without `.env`, the app runs in local browser storage mode so you can test the full UI right away.

## Connect Supabase (Live Sync Across Friends)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in Supabase and run the contents of `supabase/schema.sql`.
3. Copy `.env.example` to `.env` and fill in your **Project URL** and **anon public key** (from **Project Settings → API**):
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```
4. Restart `npm run dev` (or add the same two env vars to Vercel / Netlify / Cloudflare Pages when deploying).
