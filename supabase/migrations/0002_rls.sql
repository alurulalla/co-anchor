-- Co-Anchor AI — Row Level Security
-- Run this AFTER 0001_init.sql. Locks every table to authenticated operators:
-- the anon key alone can read/write nothing. Any logged-in operator can manage
-- all events (this is an internal operator tool — no per-user ownership).
--
-- The service-role key used by the Next.js route handlers (Claude / Polly)
-- BYPASSES RLS, so server-side line-gen and TTS keep working.

do $$
declare t text;
begin
  foreach t in array array[
    'events', 'personas', 'segments', 'context_items',
    'transcripts', 'qa_questions', 'recaps'
  ]
  loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('drop policy if exists "operators full access" on public.%I;', t);
    execute format(
      'create policy "operators full access" on public.%I
         for all to authenticated using (true) with check (true);', t
    );
  end loop;
end $$;

-- Ensure the PostgREST roles can actually reach the tables. RLS still gates
-- every row (anon has no policy → blocked; authenticated → allowed), but
-- without these grants you get "permission denied for table ..." even when
-- signed in. This is idempotent and safe to re-run.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
