import { Activity } from "lucide-react";

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
        <Activity size={23} strokeWidth={2.4} />
      </div>
      <span className="text-xl font-semibold tracking-tight">
        Pulse<span className="text-accent">API</span>
      </span>
    </div>
  );
}
