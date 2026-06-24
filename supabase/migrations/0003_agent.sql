-- Co-Anchor AI — Phase 3 control channel
-- The operator panel inserts commands here; the Python voice agent consumes
-- them (polls / subscribes) and acts (speak via Polly, mute, stop).
-- Run AFTER 0001_init.sql and 0002_rls.sql.

create table if not exists public.agent_commands (
  id          uuid primary key default gen_random_uuid(),
  "eventId"   uuid not null references public.events(id) on delete cascade,
  command     text not null,                 -- speak / mute / unmute / stop
  payload     jsonb,                          -- e.g. { "content": "...", "segmentId": "..." }
  consumed    boolean not null default false,
  "createdAt" timestamptz not null default now()
);

create index if not exists agent_commands_event_idx
  on public.agent_commands ("eventId", "createdAt");

-- Stream commands to the agent in real time (it may also poll as a fallback).
do $$
begin
  begin alter publication supabase_realtime add table public.agent_commands; exception when others then null; end;
end $$;

-- RLS: operators (authenticated) can write/read; the agent uses the
-- service-role key, which bypasses RLS.
alter table public.agent_commands enable row level security;
drop policy if exists "operators full access" on public.agent_commands;
create policy "operators full access" on public.agent_commands
  for all to authenticated using (true) with check (true);

grant select, insert, update, delete on public.agent_commands to anon, authenticated;
