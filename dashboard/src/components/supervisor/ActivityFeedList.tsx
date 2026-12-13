import { Activity } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { QueueEvent } from "@shared/types";

export interface ActivityFeedListProps {
  events: QueueEvent[];
  limit?: number;
  formatTime: (value: string) => string;
}

export default function ActivityFeedList({
  events,
  limit = 8,
  formatTime,
}: ActivityFeedListProps) {
  const { t } = useTranslation();
  const visibleEvents = events.slice(0, limit);

  if (visibleEvents.length === 0) {
    return (
      <p className="mt-4 rounded-xl border border-dashed border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600">
        {t("supervisor.noEvents")}
      </p>
    );
  }

  return (
    <ol className="mt-3 divide-y divide-gray-200">
      {visibleEvents.map((event) => (
        <li key={event.id} className="flex gap-3 py-3">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-pink-50 text-[#BE185D]">
            <Activity size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#111827]">
              {t(`supervisor.events.${event.type}`)}
              {event.tokenCode ? ` · ${event.tokenCode}` : ""}
            </p>
            <p className="type-meta mt-0.5">
              {event.boothNumber !== null
                ? `${t("supervisor.booth")} ${event.boothNumber} · `
                : ""}
              {t(`supervisor.actor.${event.actor}`)} · {formatTime(event.at)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
