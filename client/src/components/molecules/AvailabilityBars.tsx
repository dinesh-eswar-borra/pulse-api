import type { Endpoint } from "../../types";

export function AvailabilityBars({
  checks = [],
}: {
  checks?: Endpoint["recentChecks"];
}) {
  const visible = checks.slice(-30);

  if (visible.length === 0) {
    return <span className="text-xs text-muted">No checks yet</span>;
  }

  return (
    <div className="flex items-center gap-0.5" aria-label="Recent availability">
      {visible.map((check, index) => (
        <span
          key={index}
          className="availability-bar"
          style={{
            background: check.success
              ? "var(--success)"
              : "var(--danger)",
          }}
          title={`${check.success ? "Successful" : "Failed"} - ${new Date(check.checkedAt).toLocaleString()}`}
        />
      ))}
    </div>
  );
}
