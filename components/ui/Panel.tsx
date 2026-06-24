import type { ReactNode } from "react";

// Equipment-rack panel: hairline-bordered card with an optional mono header bar.
export default function Panel({
  title,
  step,
  action,
  children,
  className = "",
  bodyClassName = "panel-body",
  collapsible = false,
  collapsed = false,
  onToggle,
}: {
  title?: ReactNode;
  step?: string | number;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  collapsible?: boolean;
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || action) && (
        <header className="panel-header">
          <button
            type="button"
            onClick={collapsible ? onToggle : undefined}
            className={`flex items-center gap-2.5 text-left ${collapsible ? "cursor-pointer" : "cursor-default"}`}
            aria-expanded={collapsible ? !collapsed : undefined}
          >
            {step != null && (
              <span className="grid h-5 w-5 place-items-center rounded border border-line bg-base font-mono text-[10px] text-accent">
                {step}
              </span>
            )}
            <span className="panel-title">{title}</span>
            {collapsible && (
              <span
                className={`grid h-5 w-5 place-items-center rounded border border-line font-mono text-[10px] text-muted transition-transform ${
                  collapsed ? "" : "rotate-90"
                }`}
                aria-hidden="true"
              >
                ›
              </span>
            )}
          </button>
          {action}
        </header>
      )}
      {!collapsed && <div className={bodyClassName}>{children}</div>}
    </section>
  );
}
