-- Human anchors / MCs for the event.
-- These are structured so the AI co-anchor can recognize who is speaking,
-- how to hand back, and which wake phrases/cues matter during live mode.

create table if not exists public.human_anchors (
  id             uuid primary key default gen_random_uuid(),
  "eventId"      uuid not null references public.events(id) on delete cascade,
  "orderIndex"   int not null default 0,
  name           text not null,
  role           text,
  pronunciation  text,
  bio            text,
  "handoffNotes" text,
  "cuePhrases"   text,
  "createdAt"    timestamptz not null default now()
);

create index if not exists human_anchors_event_idx
  on public.human_anchors ("eventId", "orderIndex", "createdAt");

do $$
begin
  begin alter publication supabase_realtime add table public.human_anchors; exception when others then null; end;
end $$;

alter table public.human_anchors enable row level security;
drop policy if exists "operators full access" on public.human_anchors;
create policy "operators full access" on public.human_anchors
  for all to authenticated using (true) with check (true);

grant select, insert, update, delete on public.human_anchors to anon, authenticated;
