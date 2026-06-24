"use client";

import { useEffect, useState } from "react";
import type { Segment } from "../../lib/api";

function fmt(s: number) {
  const m = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

// Counts up while a segment is active. Amber at 80% of budget, red (pulsing)
// at/over 100%.
export default function SegmentTimer({ active }: { active: Segment | null }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setElapsed(0);
    if (!active) return;
    const start = Date.now();
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(t);
  }, [active?.id]);

  const budgetSec = (active?.durationBudget ?? 0) * 60;
  const pct = budgetSec ? elapsed / budgetSec : 0;
  const over = budgetSec > 0 && elapsed >= budgetSec;
  const warn = budgetSec > 0 && pct >= 0.8 && !over;
  const color = over ? "text-live" : warn ? "text-ready" : "text-fg";

  return (
    <div className="flex items-baseline gap-1.5 font-mono">
      <span className={`text-lg tabular-nums ${color} ${over ? "animate-pulse-led" : ""}`}>
        {fmt(elapsed)}
      </span>
      <span className="text-xs text-muted">
        / {active?.durationBudget ? `${String(active.durationBudget).padStart(2, "0")}:00` : "--:--"}
      </span>
    </div>
  );
}
