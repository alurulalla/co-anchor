-- Event Brain / RAG
-- Stores uploaded or pasted context as documents, chunks it, and keeps OpenAI
-- embedding vectors for retrieval.

create extension if not exists vector;

create table if not exists public.event_brain_documents (
  id          uuid primary key default gen_random_uuid(),
  "eventId"   uuid not null references public.events(id) on delete cascade,
  title       text not null,
  type        text not null default 'note',
  source      text not null default 'manual',
  content     text not null,
  "createdAt" timestamptz not null default now()
);

create table if not exists public.event_brain_chunks (
  id            uuid primary key default gen_random_uuid(),
  "eventId"     uuid not null references public.events(id) on delete cascade,
  "documentId"  uuid not null references public.event_brain_documents(id) on delete cascade,
  "chunkIndex"  int not null,
  content       text not null,
  embedding     vector(1536),
  "createdAt"   timestamptz not null default now()
);

create index if not exists event_brain_documents_event_idx
  on public.event_brain_documents ("eventId", "createdAt");

create index if not exists event_brain_chunks_event_idx
  on public.event_brain_chunks ("eventId", "documentId", "chunkIndex");

create index if not exists event_brain_chunks_embedding_idx
  on public.event_brain_chunks
  using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

create or replace function public.match_event_brain_chunks(
  query_embedding vector(1536),
  match_event_id uuid,
  match_count int default 6
)
returns table (
  id uuid,
  "documentId" uuid,
  title text,
  type text,
  content text,
  similarity float
)
language sql stable
as $$
  select
    c.id,
    c."documentId",
    d.title,
    d.type,
    c.content,
    1 - (c.embedding <=> query_embedding) as similarity
  from public.event_brain_chunks c
  join public.event_brain_documents d on d.id = c."documentId"
  where c."eventId" = match_event_id
    and c.embedding is not null
  order by c.embedding <=> query_embedding
  limit match_count;
$$;
