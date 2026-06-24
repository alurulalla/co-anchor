import { cookies } from "next/headers";
import Link from "next/link";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

type CookieToSet = { name: string; value: string; options: CookieOptions };

type WorkspaceStats = {
  events: number;
  liveEvents: number;
  completedEvents: number;
  segments: number;
  scriptedSegments: number;
  plannedMinutes: number;
  brainDocs: number;
  humanAnchors: number;
  qaQuestions: number;
  transcriptLines: number;
  recaps: number;
};

const PUBLIC_FLOW = [
  ["Brief", "Upload decks, notes, presenter bios, judging rules, and logistics into the event brain."],
  ["Prepare", "Generate run-of-show handoffs, intros, and co-anchor lines before the room opens."],
  ["Support", "Let the AI listen for cues, answer briefly, capture Q&A, and hand back to human anchors."],
  ["Summarize", "Use transcript and Q&A history to produce a cleaner post-event recap."],
];

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const supabase = createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return <PublicLanding />;

  const stats = await getWorkspaceStats(supabase);
  return <OperatorHome email={user.email ?? "operator"} stats={stats} />;
}

function PublicLanding() {
  return (
    <div className="flex flex-col gap-10">
      <section className="grid items-center gap-8 pt-2 lg:grid-cols-[1fr_0.92fr]">
        <div className="flex flex-col items-start gap-6">
          <span className="pill border-done/40 bg-done/10 text-done">
            <span className="led bg-done" />
            Built for live event teams
          </span>

          <div className="max-w-3xl">
            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">
              An AI co-anchor that helps organizers and presenters run smoother events.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-muted">
              Co-Anchor AI turns event plans, presenter details, uploaded files, and Q&amp;A into
              a live stage assistant. It prepares lines before the event, supports human anchors
              during the show, and keeps the recap work lighter afterward.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link href="/login" className="btn btn-primary">
              Sign in to Start →
            </Link>
            <Link href="/events" className="btn btn-ghost">
              Open Control Room
            </Link>
          </div>
        </div>

        <StagePreview />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {PUBLIC_FLOW.map(([title, detail]) => (
          <div key={title} className="rounded-md border border-line bg-panel p-4">
            <h3 className="font-semibold">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted">{detail}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <ValuePanel
          title="For organizers"
          detail="Less copy-paste script work, fewer live cueing mistakes, and one place for event knowledge."
        />
        <ValuePanel
          title="For presenters"
          detail="Cleaner introductions, better context, and a co-anchor that can hand back to the right person."
        />
        <ValuePanel
          title="For live teams"
          detail="Segment timers, voice playback, Q&A queueing, talk mode, and transcript-backed recaps."
        />
      </section>
    </div>
  );
}

function OperatorHome({ email, stats }: { email: string; stats: WorkspaceStats }) {
  const impact = calculateImpact(stats);

  return (
    <div className="flex flex-col gap-10">
      <section className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="panel p-5">
          <span className="pill border-accent/40 bg-accent/10 text-accent">
            <span className="led bg-accent" />
            Signed in
          </span>
          <h1 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">Your event workspace impact</h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            Real workspace data for {email}. Saved-time is calculated from your actual events,
            scripts, event brain documents, Q&amp;A items, and recaps.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/events" className="btn btn-primary">
              Open Events →
            </Link>
            <Link href="/events/new" className="btn btn-ghost">
              + New Event
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Metric label="Hours saved" value={`${impact.totalHours.toFixed(1)}h`} tone="accent" />
          <Metric label="Events managed" value={stats.events.toString()} tone="done" />
          <Metric label="Live/completed" value={`${stats.liveEvents + stats.completedEvents}`} tone="ready" />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Scripted segments" value={`${stats.scriptedSegments}/${stats.segments}`} />
        <Metric label="Event brain docs" value={stats.brainDocs.toString()} />
        <Metric label="Q&A captured" value={stats.qaQuestions.toString()} />
        <Metric label="Recaps generated" value={stats.recaps.toString()} />
      </section>

      <section className="grid gap-4 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="panel p-5">
          <p className="panel-title">Time Saved Breakdown</p>
          <div className="mt-5 grid gap-3">
            <ImpactRow label="Script preparation" value={impact.scriptPrepHours} />
            <ImpactRow label="Event brain reuse" value={impact.brainHours} />
            <ImpactRow label="Live Q&A handling" value={impact.qaHours} />
            <ImpactRow label="Post-event recap" value={impact.recapHours} />
            <ImpactRow label="Live coordination" value={impact.liveHours} />
          </div>
        </div>

        <div className="panel p-5">
          <p className="panel-title">Workspace Signals</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Signal label="Planned event minutes" value={`${stats.plannedMinutes || 0}m`} />
            <Signal label="Human anchors" value={stats.humanAnchors.toString()} />
            <Signal label="Transcript lines" value={stats.transcriptLines.toString()} />
            <Signal label="Completed events" value={stats.completedEvents.toString()} />
          </div>
        </div>
      </section>
    </div>
  );
}

function StagePreview() {
  return (
    <div className="panel overflow-hidden">
      <div className="panel-header">
        <div className="panel-title">What the app runs</div>
        <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          <span className="led bg-live" />
          Stage ready
        </div>
      </div>
      <div className="p-4">
        <div className="rounded-md border border-line bg-base p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">Demo Day</p>
              <h2 className="mt-1 text-xl font-semibold">Founder Pitches</h2>
            </div>
            <div className="font-mono text-2xl text-fg">12:00</div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <ConsoleButton label="Script Voice" state="active" />
            <ConsoleButton label="Talk Mode" state="standby" />
            <ConsoleButton label="Capture Q&A" state="ready" />
            <ConsoleButton label="Hand Back" state="ready" />
          </div>

          <div className="mt-4 rounded-md border border-line bg-panel p-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">Co-anchor knows</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-fg/90">
              <PreviewSignal text="Human anchors and handback notes" />
              <PreviewSignal text="Presenter bios and uploaded files" />
              <PreviewSignal text="Run of show and segment timing" />
              <PreviewSignal text="Q&A capture instructions" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value, tone = "fg" }: { label: string; value: string; tone?: "fg" | "accent" | "done" | "ready" }) {
  const color = {
    fg: "text-fg",
    accent: "text-accent",
    done: "text-done",
    ready: "text-ready",
  }[tone];

  return (
    <div className="rounded-md border border-line bg-panel p-4">
      <div className={`text-3xl font-bold tracking-tight ${color}`}>{value}</div>
      <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.15em] text-muted">{label}</div>
    </div>
  );
}

function ImpactRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-line bg-base px-3 py-2">
      <span className="text-sm text-muted">{label}</span>
      <span className="font-mono text-sm text-fg">{value.toFixed(1)}h</span>
    </div>
  );
}

function Signal({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-line bg-base p-3">
      <div className="font-mono text-xl text-fg">{value}</div>
      <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted">{label}</div>
    </div>
  );
}

function ValuePanel({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="rounded-md border border-line bg-panel p-5">
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-muted">{detail}</p>
    </div>
  );
}

function PreviewSignal({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="led bg-done" />
      {text}
    </div>
  );
}

function ConsoleButton({ label, state }: { label: string; state: "active" | "standby" | "ready" }) {
  const styles = {
    active: "border-accent/60 bg-accent/15 text-accent",
    standby: "border-line bg-raised text-muted",
    ready: "border-done/50 bg-done/10 text-done",
  };

  return (
    <div className={`rounded-md border px-3 py-2 font-mono text-[11px] uppercase tracking-[0.14em] ${styles[state]}`}>
      {label}
    </div>
  );
}

function calculateImpact(stats: WorkspaceStats) {
  const scriptPrepHours = stats.scriptedSegments * 0.25;
  const brainHours = stats.brainDocs * 0.35 + stats.humanAnchors * 0.1;
  const qaHours = stats.qaQuestions * 0.05;
  const recapHours = stats.recaps * 1.25;
  const liveHours = stats.completedEvents * 0.75 + stats.liveEvents * 0.25;
  const totalHours = scriptPrepHours + brainHours + qaHours + recapHours + liveHours;

  return { scriptPrepHours, brainHours, qaHours, recapHours, liveHours, totalHours };
}

async function getWorkspaceStats(supabase: ReturnType<typeof createServerSupabase>): Promise<WorkspaceStats> {
  const [
    eventsRes,
    liveEventsRes,
    completedEventsRes,
    segmentsRes,
    scriptedSegmentsRes,
    brainDocsRes,
    humanAnchorsRes,
    qaQuestionsRes,
    transcriptLinesRes,
    recapsRes,
  ] = await Promise.all([
    countRows(supabase, "events"),
    countRows(supabase, "events", "status", "live"),
    countRows(supabase, "events", "status", "completed"),
    countRows(supabase, "segments"),
    countRows(supabase, "segments", "aiLine", null, "not"),
    countRows(supabase, "event_brain_documents"),
    countRows(supabase, "human_anchors"),
    countRows(supabase, "qa_questions"),
    countRows(supabase, "transcripts"),
    countRows(supabase, "recaps"),
  ]);

  const { data: eventDurations } = await supabase.from("events").select("expectedDuration");

  return {
    events: eventsRes,
    liveEvents: liveEventsRes,
    completedEvents: completedEventsRes,
    segments: segmentsRes,
    scriptedSegments: scriptedSegmentsRes,
    plannedMinutes: (eventDurations ?? []).reduce((sum, event) => sum + Number(event.expectedDuration ?? 0), 0),
    brainDocs: brainDocsRes,
    humanAnchors: humanAnchorsRes,
    qaQuestions: qaQuestionsRes,
    transcriptLines: transcriptLinesRes,
    recaps: recapsRes,
  };
}

async function countRows(
  supabase: ReturnType<typeof createServerSupabase>,
  table: string,
  column?: string,
  value?: string | null,
  mode: "eq" | "not" = "eq"
): Promise<number> {
  let query = supabase.from(table).select("id", { count: "exact", head: true });
  if (column && mode === "eq") query = query.eq(column, value);
  if (column && mode === "not") query = query.not(column, "is", value);
  const { count } = await query;
  return count ?? 0;
}

function createServerSupabase() {
  const cookieStore = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key",
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value, options }) => {
            try {
              cookieStore.set(name, value, options);
            } catch {
              // Server components cannot always write refreshed auth cookies.
            }
          });
        },
      },
    }
  );
}
