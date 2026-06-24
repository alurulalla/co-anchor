-- Co-Anchor AI — Supabase schema
-- Run this in the Supabase SQL editor (or `supabase db push`).
-- Columns are camelCase (quoted) so supabase-js returns keys that match the
-- app's TypeScript types directly — no snake_case⇄camelCase mapping needed.

create extension if not exists "pgcrypto";

-- Events
create table if not exists public.events (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  type               text not null,                       -- hackathon/demo/allhands/meetup
  status             text not null default 'draft',       -- draft/ready/live/completed
  "expectedDuration" int,
  "eventDate"        timestamptz,
  "createdAt"        timestamptz not null default now()
);

-- AI persona (1:1 with event)
create table if not exists public.personas (
  id            uuid primary key default gen_random_uuid(),
  "eventId"     uuid not null unique references public.events(id) on delete cascade,
  "anchorName"  text not null,
  "voiceId"     text not null,                            -- Amazon Polly voice id
  tone          text not null,                            -- formal/casual/hype
  instructions  text
);

-- Run-of-show segments
create table if not exists public.segments (
  id               uuid primary key default gen_random_uuid(),
  "eventId"        uuid not null references public.events(id) on delete cascade,
  "orderIndex"     int not null,
  name             text not null,
  "firstSpeaker"   text not null,                         -- ai/human
  "durationBudget" int,
  "aiLine"         text,
  status           text not null default 'pending',       -- pending/active/done
  "createdAt"      timestamptz not null default now()
);

-- Injected context (bios / briefs / theme)
create table if not exists public.context_items (
  id          uuid primary key default gen_random_uuid(),
  "eventId"   uuid not null references public.events(id) on delete cascade,
  type        text not null,                              -- bio/brief/theme
  content     text not null,
  "createdAt" timestamptz not null default now()
);

-- Live transcript lines (Phase 4)
create table if not exists public.transcripts (
  id          uuid primary key default gen_random_uuid(),
  "eventId"   uuid not null references public.events(id) on delete cascade,
  "segmentId" uuid references public.segments(id),
  speaker     text not null,                              -- ai/human
  content     text not null,
  "timestamp" timestamptz not null default now()
);

-- Q&A questions (Phase 4)
create table if not exists public.qa_questions (
  id          uuid primary key default gen_random_uuid(),
  "eventId"   uuid not null references public.events(id) on delete cascade,
  question    text not null,
  source      text not null,                              -- manual/form
  status      text not null default 'pending',            -- pending/read/skipped
  "createdAt" timestamptz not null default now()
);

-- Post-event recap (Phase 5)
create table if not exists public.recaps (
  id              uuid primary key default gen_random_uuid(),
  "eventId"       uuid not null unique references public.events(id) on delete cascade,
  announcements   text,
  speakers        text,
  "qaSummary"     text,
  highlights      text,
  "generatedAt"   timestamptz not null default now()
);

create index if not exists segments_event_idx on public.segments ("eventId", "orderIndex");
create index if not exists context_event_idx on public.context_items ("eventId");
create index if not exists transcripts_event_idx on public.transcripts ("eventId", "timestamp");
create index if not exists qa_event_idx on public.qa_questions ("eventId");

-- Realtime: stream changes on the live-event tables to the operator panel
-- (Phase 4). Guarded so a publication quirk can't abort the whole migration
-- (e.g. table already a member, or publication is FOR ALL TABLES).
do $$
begin
  begin alter publication supabase_realtime add table public.transcripts; exception when others then null; end;
  begin alter publication supabase_realtime add table public.qa_questions; exception when others then null; end;
  begin alter publication supabase_realtime add table public.segments;     exception when others then null; end;
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- Tables created via SQL have RLS DISABLED by default, so the anon key can
-- read/write during development. That is fine for a hackathon build but NOT
-- for production. Before going live, enable RLS and add real policies, e.g.:
--
--   alter table public.events enable row level security;
--   create policy "events readable" on public.events for select using (true);
--   create policy "events writable" on public.events for all using (auth.uid() is not null);
--
-- (Secret-keyed server routes use the service-role key, which bypasses RLS.)
-- ---------------------------------------------------------------------------
