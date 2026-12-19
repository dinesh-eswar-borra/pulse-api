import type { ReactNode } from "react";

interface Props {
  label: string;
  value: string | number;
  description: string;
  icon: ReactNode;
  color?: string;
}

export function MetricCard({
  label,
  value,
  description,
  icon,
  color = "var(--text)",
}: Props) {
  return (
    <section className="glass-panel p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted">{label}</span>
        <div className="rounded-lg border border-line bg-raised p-2 text-accent">
          {icon}
        </div>
      </div>

      <div className="metric-value mt-4" style={{ color }}>
        {value}
      </div>

      <p className="mt-2 text-xs text-muted">{description}</p>
    </section>
  );
}
