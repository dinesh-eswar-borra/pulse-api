import type { EndpointStatus } from "../../types";

export function StatusBadge({ status }: { status: EndpointStatus }) {
  const config = {
    up: { label: "Operational", color: "text-success", dot: "bg-success" },
    down: { label: "Down", color: "text-danger", dot: "bg-danger" },
    pending: { label: "Pending", color: "text-warning", dot: "bg-warning" },
  }[status];

  return (
    <span className={`inline-flex items-center gap-2 text-xs font-medium ${config.color}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
      {config.label}
    </span>
  );
}
