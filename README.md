# KP — Personal Workspace (2027)

A strictly monochromatic (`#000000`, `#FFFFFF`, and neutral greys) personal productivity operating system for **January–December 2027**, built with **pure HTML5, CSS3, and vanilla JavaScript**, backed by **Supabase** (PostgreSQL + Auth + RLS) and ready for **Vercel** deployment.

## Features

- **Daily Dashboard (`Today`)**: Unified view of today's date (`Asia/Kolkata`), college timetable, urgent assignments, AI/ML, Python, Language, and DSA targets, gym activity, face skincare, body skincare, bath & personal hygiene, exam countdowns, tomorrow's timetable, **Tomorrow's Preparation**, daily journal, and intelligent time-budget planning.
- **Complete 2027 Calendar**: Annual, Monthly, Weekly, Daily, and Daily Agenda views; recurring events; reminders; category filtering; search; drag-and-drop rescheduling.
- **Academic Calendar Importer (VIT Vellore)**: Supports PDF, PNG/JPG images (OCR), ICS, CSV, and pasted text. Reviews extracted events before import, preserves original descriptions, detects duplicates, and supports multiple imports (Jan–May 2027 & Jun–Dec 2027) without overwriting personal events.
- **College Timetable**: Weekly recurring timetable, class instructions & tasks, one-time classes/modifications, CSV import, and **Tomorrow's Preparation**.
- **Assignments & Deadlines**: Priority ranking, urgency grouping (Overdue, Due Today, Tomorrow, Within 3/7 Days), subtasks, progress slider, attachments, and notes.
- **Four Technical Learning Trackers**: AI/ML Study, Python Study, Language Study (customizable, e.g., Japanese with Kanji/Vocabulary/Grammar), and DSA Study (spaced revision + topic analytics).
- **Gym & Fitness**: 28-day attendance calendar (rest days not counted as missed), weekly split, exercises/sets/reps/kg, cardio, steps, body weight & waist SVG graphs, and milestones.
- **Personal Care**: Independent trackers for **Face Skincare** (AM/PM + skin notes), **Body Skincare** (custom frequencies), and **Bath & Personal Hygiene** (independent schedules).
- **Goals, Journal, Review & Data**: Long-term goals, 5-prompt daily journal, weekly/monthly comparison tables, 2027 monochromatic consistency heatmap, CSV/JSON export & restore, and browser notifications.

---

## Project Structure

```
kp-2027/
├── index.html                  # HTML5 shell (KP — Personal Workspace)
├── package.json                # Dev scripts & pdf-parse for Vercel serverless PDF extraction
├── vercel.json                 # Vercel routing & security headers
├── .env.example                # Environment variable template
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql
├── api/
│   ├── config.js               # Exposes public Supabase URL & anon key from env
│   └── parse-calendar.js       # Serverless PDF/text calendar parser
├── css/
│   ├── tokens.css              # Strict #000000 / #FFFFFF / neutral grey tokens
│   ├── base.css                # Typography, layout, sidebar, responsive grid
│   └── components.css          # Calendar, heatmap, auth screen, badges
├── js/
│   ├── utils.js                # Asia/Kolkata dates, recurrence, SVG charts, CSV
│   ├── state.js                # Seed data & UI state
│   ├── db.js                   # Supabase Auth + PostgreSQL sync + local cache
│   ├── auth.js                 # KP Login / Sign Up / Magic Link / Local Mode
│   ├── importer.js             # PDF / Image OCR / ICS / CSV / Text importer
│   ├── app.js                  # Router & notification scheduler
│   └── pages/                  # Today, Calendar, Timetable, Assignments, Learn, Gym, Care, Goals, Journal, Review, Data
└── tests/
    └── run-tests.mjs           # Automated unit & integration tests
```

---

## Local Development & Testing

```bash
npm test
npm run dev
```

Open `http://localhost:3000`. You can use **Open KP Local Workspace** immediately or connect Supabase.

---

## Deployment Guide (Supabase + GitHub + Vercel)

1. **Create a Supabase Project**
   - Go to [supabase.com](https://supabase.com), create a free project, and copy your **Project URL** and **Anon Public Key** (`Project Settings → API`).
2. **Run Database Migrations**
   - Open **SQL Editor** in Supabase and run `supabase/migrations/001_initial_schema.sql`.
   - This creates all tables and enables Row-Level Security (`auth.uid() = user_id`).
3. **Configure Authentication**
   - In Supabase **Authentication → Providers**, ensure **Email** is enabled.
   - Add your Vercel production URL (and `http://localhost:3000`) to **Authentication → URL Configuration → Site URL / Redirect URLs**.
4. **Push to GitHub**
   ```bash
   git init
   git add .
   git commit -m "Initial KP 2027 workspace"
   git branch -M main
   git remote add origin https://github.com/<your-username>/kp-2027.git
   git push -u origin main
   ```
5. **Deploy on Vercel**
   - Import the GitHub repository in [vercel.com](https://vercel.com).
   - Add Environment Variables in Vercel **Project Settings → Environment Variables**:
     - `SUPABASE_URL` = your Supabase Project URL
     - `SUPABASE_ANON_KEY` = your Supabase Anon Public Key
   - Click **Deploy**.
6. **Verify Live Website**
   - Open your Vercel URL, create an account on the **KP** login screen, add an event/task, refresh, and confirm persistence in Supabase.
   - Optionally attach a custom domain in Vercel **Settings → Domains**.
