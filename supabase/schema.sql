-- OneFarm Lean v1 — Supabase Postgres Schema
-- Paste and run once in Supabase Dashboard -> SQL Editor -> New Query

create extension if not exists "pgcrypto";

-- 1. Farmers Registry
create table if not exists public.farmers (
  id uuid primary key default gen_random_uuid(),
  farmer_code text not null unique,
  name text not null,
  phone text not null unique,
  state text not null,
  district text not null,
  crop text not null,
  expected_tonnes numeric(10, 2) not null default 0,
  language text not null default 'Assamese + English',
  harvest_window text not null default 'Nov-Dec 2026',
  status text not null default 'ACTIVE',
  created_at timestamptz not null default now()
);

create index if not exists idx_farmers_crop_state on public.farmers (crop, state);
create index if not exists idx_farmers_status on public.farmers (status);

-- 2. Weekly 3-Number Price Index
create table if not exists public.weekly_prices (
  id uuid primary key default gen_random_uuid(),
  crop text not null,
  state text not null,
  week_label text not null,
  mandi_rate numeric(10, 2) not null,
  export_rate numeric(10, 2) not null,
  export_powder_rate numeric(10, 2),
  direct_target_rate numeric(10, 2) not null,
  advisory_note text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_weekly_prices_active on public.weekly_prices (crop, is_active);

-- 3. Lot Commitments (farmer tapped YES / LOCK via WhatsApp)
create table if not exists public.lot_commitments (
  id uuid primary key default gen_random_uuid(),
  lot_code text not null,
  farmer_code text not null,
  farmer_phone text not null,
  crop text not null,
  state text not null,
  committed_tonnes numeric(10, 2) not null default 0,
  target_rate numeric(10, 2) not null default 0,
  channel text not null default 'NERAMAC',
  status text not null default 'COMMITTED',
  created_at timestamptz not null default now()
);

create index if not exists idx_lot_commitments_crop_status on public.lot_commitments (crop, status);
create index if not exists idx_lot_commitments_farmer on public.lot_commitments (farmer_code);

-- 4. 48-Hr Village Grading Logs (mobile field-agent QC)
create table if not exists public.grading_logs (
  id uuid primary key default gen_random_uuid(),
  lot_code text not null,
  farmer_code text not null,
  agent_name text not null,
  crop text not null,
  weight_kg numeric(10, 2) not null,
  moisture_pct numeric(5, 2) not null,
  grade text not null,
  crate_count integer not null default 0,
  photo_url text,
  notes text,
  graded_at timestamptz not null default now()
);

create index if not exists idx_grading_logs_lot on public.grading_logs (lot_code);
create index if not exists idx_grading_logs_farmer on public.grading_logs (farmer_code);

-- Enable Row Level Security (Vercel API uses service_role key which bypasses RLS)
alter table public.farmers enable row level security;
alter table public.weekly_prices enable row level security;
alter table public.lot_commitments enable row level security;
alter table public.grading_logs enable row level security;

-- Read-only public policy for active price index if needed by client apps
drop policy if exists "Allow public read active weekly_prices" on public.weekly_prices;
create policy "Allow public read active weekly_prices"
  on public.weekly_prices
  for select
  using (is_active = true);

-- Seed 5 initial active weekly price rows (idempotent by crop)
insert into public.weekly_prices (crop, state, week_label, mandi_rate, export_rate, export_powder_rate, direct_target_rate, advisory_note, is_active)
select v.crop, v.state, v.week_label, v.mandi_rate, v.export_rate, v.export_powder_rate, v.direct_target_rate, v.advisory_note, true
from (values
  ('Karbi Anglong Ginger', 'Assam', '2026-W52', 60, 85, 680, 68, 'Stop irrigation 14 days pre-harvest. Cure rhizomes 48 hrs in ventilated shade.', true),
  ('Queen Pineapple', 'Tripura', '2026-W52', 8, 115, 420, 18, 'Harvest at 25-30% yellow shell eye stage. Use breathable crates to prevent bruising.', true),
  ('Khasi Mandarin', 'Meghalaya', '2026-W52', 32, 92, null, 46, 'Clip with 2mm stem button; avoid pulling. Pre-cool before 48-hr dispatch.', true),
  ('Chak-Hao Black Rice', 'Manipur', '2026-W52', 95, 195, 290, 138, 'Maintain grain moisture <= 13.5% before hermetically sealed packing.', true),
  ('Pahadi Ginger', 'Uttarakhand', '2026-W52', 56, 88, 650, 66, 'Brush off dry hill soil only — avoid wet washing prior to 48-hr village grading.', true)
) as v(crop, state, week_label, mandi_rate, export_rate, export_powder_rate, direct_target_rate, advisory_note, is_active)
where not exists (
  select 1 from public.weekly_prices wp where wp.crop = v.crop and wp.is_active = true
);
