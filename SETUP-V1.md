# OneFarm Lean v1 — 5-Minute Live Setup Guide

Everything runs on **zero npm dependencies** using pure HTML + Vercel Serverless Functions (`api/*.js`), with graceful demo/fallback mode whenever env vars are not yet configured.

---

## Step 1 — Create Your Supabase Database (2 min)

1. Go to [supabase.com](https://supabase.com), sign in, and create a free project (e.g., `onefarm-v1`, region **Mumbai `ap-south-1`**).
2. Open **SQL Editor → New Query**.
3. Copy and paste the full contents of [`supabase/schema.sql`](./supabase/schema.sql) and click **Run**.
   - Creates 4 tables with indexes & RLS: `farmers`, `weekly_prices`, `lot_commitments`, `grading_logs`.
   - Seeds 5 active `weekly_prices` rows (`Karbi Anglong Ginger`, `Queen Pineapple`, `Khasi Mandarin`, `Chak-Hao Black Rice`, `Pahadi Ginger`).
4. Go to **Project Settings → API** and copy:
   - **Project URL** → `SUPABASE_URL`
   - **service_role secret key** → `SUPABASE_SERVICE_ROLE_KEY` *(server-side only — never paste in frontend HTML or chat!)*

---

## Step 2 — Add Vercel Environment Variables (2 min)

Go to **Vercel Dashboard → Your Project (`ofc`) → Settings → Environment Variables** and add:

| Variable | Where to Get It | Required For |
| :--- | :--- | :--- |
| `SUPABASE_URL` | Supabase → Project Settings → API | Persistent DB |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API (`service_role`) | Server writes/reads |
| `WHATSAPP_TOKEN` | Meta Developers → WhatsApp → API Setup (Permanent Token) | Real 1-on-1 sends |
| `WHATSAPP_PHONE_NUMBER_ID` | Meta Developers → WhatsApp → API Setup | Real 1-on-1 sends |
| `WHATSAPP_VERIFY_TOKEN` | Set to `onefarm_verify_4488` (optional default) | Meta webhook GET |
| `GEMINI_API_KEY` | Google AI Studio (optional; built-in agronomy engine fallback included) | Live Gemini AI Crop & Zero-Rot Doctor |
| `ADMIN_PIN` | Optional override (defaults to `4488`) | Admin/Prices/Broadcast |
| `ONEFARM_ADMIN_PHONE` | Optional (defaults to `918368289737`) | Buyer inquiry handoff |

Click **Save**, then trigger a **Redeploy** from the Deployments tab.

---

## Step 3 — Connect Meta WhatsApp Webhook (1 min)

In **Meta for Developers → Your App → WhatsApp → Configuration → Webhook**:
- **Callback URL:** `https://ofc-two.vercel.app/api/webhook`
- **Verify Token:** `onefarm_verify_4488` *(or your custom `WHATSAPP_VERIFY_TOKEN`)*
- Subscribe to the **`messages`** webhook field.

---

## Live Pages & API Endpoints

| URL | Purpose |
| :--- | :--- |
| `/index.html` | **Farmer-First App** (EN / हिंदी / অসমীয়া / বাংলা + Voice Read-Aloud, 3-Number Price & Earnings Calculator, Live Open-Meteo Harvest Weather, 1-Tap 20t Lot Join, AI Crop Doctor) |
| `/agent.html` | Mobile 48-Hr Village Grading Form with live IoT-ready moisture QC rules & 1-tap farmer WhatsApp receipt (PIN `4488`) |
| `/ops.html` | Full Ops & Direct Buyer Workspace — 9-Crop Price Index, WhatsApp Broadcast, 20–50t Tracker, CSV/PDF Lot Sheet (PIN `4488`) |
| `/deck-stpi.html` | STPI IGNITE CoE (Dehradun) 15-Slide Pitch Deck (PIN `4488`) |
| `/deck.html` | General v7 Investor 13-Slide Pitch Deck (PIN `4488`) |
| `GET / POST /api/advisory` | Live 5-day Open-Meteo village harvest weather (`GET`) + Gemini AI / multilingual agronomy Q&A (`POST`) |
| `POST /api/commit` | Self-serve 1-tap farmer 20–50t lot commitment + Digital Lot Pass |
| `GET / POST /api/prices` | Live 3-Number Weekly Price Index (`POST` requires `x-admin-pin`) |
| `GET / POST /api/grading` | 48-Hr Grading Logs + crop moisture QC evaluation + farmer WhatsApp receipt |
| `GET /api/lots` | Aggregated DB status, 9 crop profiles, farmers, commitments, grading logs & lot summaries |
| `POST /api/whatsapp` | `onboard` (upserts farmer), `monday_signal`, `buyer_inquiry`, `broadcast_monday` |
| `GET / POST /api/webhook` | Meta verification + live `YES`/`LOCK`, `PRICE`, `WEATHER`, and `STORAGE` auto-replies |

> **Security Note:** Never commit `.env` files or paste `SUPABASE_SERVICE_ROLE_KEY` / `WHATSAPP_TOKEN` in chat or client-side JavaScript.
