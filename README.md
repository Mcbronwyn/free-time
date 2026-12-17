# Free Time

A simple shared weekly schedule board for friends to coordinate multiple hangout events — no login required.

## Features

- **Multiple switchable events** — create separate named events (e.g., *Weekend Hangout*, *Beach Trip*, *Game Night*), rename titles inline, and share direct links (`?event=...`).
- **Compact weekly time grid (Mon–Sun, 8:00 AM – 11:00 PM)** in 1-hour blocks sized to fit comfortably on screen with Prev / Next week navigation.
- **Purple heatmap + friend initial avatars** — cells display circular first-letter avatars for each free friend over a subtle purple overlap wash.
- **Minimal right sidebar** — hover or click any hour on desktop to see full names in **Slot Details**, alongside a **Friends** roster mapping every initial badge to a friend's full name (mobile uses a tap-pinned bottom sheet).
- **No-login editing** — enter your name or pick an existing name, click-and-drag (desktop) or tap (mobile) your free hours, and hit **Done**.
- **Supabase live sync + local fallback** — works immediately in local browser storage and syncs live across devices once Supabase credentials are configured.

## Quick Start

```bash
npm install
npm run dev
```

## Connect Supabase (Live Sync Across Friends)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in Supabase and run [supabase/schema.sql](supabase/schema.sql).
3. Copy `.env.example` to `.env` and fill in your **Project URL** and **Publishable / anon key** (from **Project Settings → API**):
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-publishable-key
   ```
4. Restart `npm run dev` (or add the same two env vars to Vercel / Netlify / Cloudflare Pages when deploying).
