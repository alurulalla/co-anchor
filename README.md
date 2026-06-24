# Co-Anchor AI

AI co-anchor control room for live events. The app helps organizers prepare a run of show, add event brain context, configure human anchors, rehearse scripted voice lines, run a live console, capture Q&A, and generate recaps.

## Stack

- Next.js 14
- Supabase Auth, Postgres, Realtime, pgvector
- Claude for script generation and recaps
- OpenAI/OpenRouter-compatible embeddings for Event Brain
- Vapi browser SDK for scripted voice playback and Talk Mode
- Optional Polly/Sarvam TTS fallback

## Local Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Required Environment

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

ANTHROPIC_API_KEY=

OPENAI_API_KEY=
OPENAI_EMBEDDING_MODEL=text-embedding-3-small
EMBEDDING_DIMENSIONS=1536

NEXT_PUBLIC_TTS_PROVIDER=vapi
VAPI_API_KEY=
NEXT_PUBLIC_VAPI_PUBLIC_KEY=
NEXT_PUBLIC_VAPI_ASSISTANT_ID=

NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Supabase

Migrations live in `supabase/migrations`.

```bash
npx supabase db push
```

The historical `0003_agent.sql` migration may remain even though the old Python voice agent has been removed. It is harmless and keeps migration history consistent for projects that already applied it.

## Railway

This repo is configured for Railway/Node deployment:

- `next.config.js` uses `output: "standalone"`
- `npm run build`
- `npm run start`

After Railway generates a public domain, set `NEXT_PUBLIC_APP_URL` to that URL and update Supabase Auth URL configuration.
