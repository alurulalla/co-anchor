"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EventsApi, type EventDetail } from "../../../../lib/api";
import EventTabs from "../../../../components/ui/EventTabs";
import StatusPill from "../../../../components/ui/StatusPill";
import Panel from "../../../../components/ui/Panel";
import PersonaForm from "../../../../components/PersonaForm";
import HumanAnchorPanel from "../../../../components/HumanAnchorPanel";
import SegmentList from "../../../../components/SegmentList";
import ContextPanel from "../../../../components/ContextPanel";

export default function SetupPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  function togglePanel(key: string) {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  useEffect(() => {
    EventsApi.get(params.id)
      .then(setEvent)
      .catch(() => setError("Could not load event. Is the backend running?"));
  }, [params.id]);

  if (error) return <p className="text-live-soft">{error}</p>;
  if (!event)
    return <p className="font-mono text-sm text-muted">Loading console…</p>;

  return (
    <div className="flex flex-col gap-6">
      <EventTabs id={params.id} active="setup" />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <StatusPill status={event.status} />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{event.name}</h1>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
              {event.type}
            </p>
          </div>
        </div>
        <button
          onClick={() => router.push(`/events/${params.id}/rehearse`)}
          className="btn btn-primary"
        >
          Rehearse →
        </button>
      </div>

      <Panel
        title="AI Persona"
        step={1}
        collapsible
        collapsed={!!collapsed.persona}
        onToggle={() => togglePanel("persona")}
      >
        <PersonaForm
          eventId={params.id}
          initial={event.persona}
          onSaved={(p) => setEvent({ ...event, persona: p })}
        />
      </Panel>

      <Panel
        title="Human Anchors"
        step={2}
        collapsible
        collapsed={!!collapsed.humanAnchors}
        onToggle={() => togglePanel("humanAnchors")}
      >
        <HumanAnchorPanel
          eventId={params.id}
          initial={event.humanAnchors}
          onChange={(humanAnchors) => setEvent({ ...event, humanAnchors })}
        />
      </Panel>

      <Panel
        title="Run of Show"
        step={3}
        collapsible
        collapsed={!!collapsed.segments}
        onToggle={() => togglePanel("segments")}
      >
        <SegmentList eventId={params.id} initial={event.segments} />
      </Panel>

      <Panel
        title="Event Brain"
        step={4}
        collapsible
        collapsed={!!collapsed.brain}
        onToggle={() => togglePanel("brain")}
      >
        <ContextPanel eventId={params.id} initial={event.contextItems} />
      </Panel>
    </div>
  );
}
