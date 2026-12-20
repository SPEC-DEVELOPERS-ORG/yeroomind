import { useEffect, useState } from "react";
import { Timer } from "lucide-react";

interface GraceCountdownProps {
  calledAt: string | null;
  durationSeconds?: number;
}

const DEFAULT_GRACE_SECONDS = 180;

export default function GraceCountdown({
  calledAt,
  durationSeconds = DEFAULT_GRACE_SECONDS,
}: GraceCountdownProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1_000);
    return () => {
      window.clearInterval(timer);
    };
  }, [calledAt]);

  const calledMs = calledAt ? Date.parse(calledAt) : NaN;
  const elapsedSeconds = Number.isFinite(calledMs)
    ? Math.max(0, Math.floor((nowMs - calledMs) / 1_000))
    : 0;
  const remaining = Math.max(0, durationSeconds - elapsedSeconds);
  const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
  const seconds = String(remaining % 60).padStart(2, "0");
  const expired = remaining === 0;
  const urgent = remaining > 0 && remaining <= 30;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold ${
        expired
          ? "border-red-200 bg-red-50 text-red-800"
          : urgent
            ? "border-amber-300 bg-amber-50 text-amber-900"
            : "border-emerald-200 bg-emerald-50 text-emerald-900"
      }`}
    >
      <Timer size={14} aria-hidden="true" />
      <span className="font-mono text-sm tabular-nums">
        {expired ? "00:00" : `${minutes}:${seconds}`}
      </span>
      <span>
        {expired ? "Grace period expired" : "Grace countdown"}
      </span>
    </div>
  );
}
