import type { LucideIcon } from "lucide-react";
import Card from "../common/Card";

export interface SupervisorMetric {
  label: string;
  value: string | number;
  icon: LucideIcon;
}

interface SupervisorMetricsProps {
  metrics: SupervisorMetric[];
}

export default function SupervisorMetrics({ metrics }: SupervisorMetricsProps) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {metrics.map(({ label, value, icon: Icon }) => (
        <Card
          key={label}
          className="flex flex-col justify-between px-4 py-3 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md"
        >
          <div className="flex items-center gap-1.5">
            <Icon
              className="shrink-0 text-[#BE185D]"
              size={15}
              aria-hidden="true"
            />
            <p className="truncate text-xs font-semibold text-gray-600" title={label}>
              {label}
            </p>
          </div>
          <p className="mt-1.5 text-2xl font-black leading-none tabular-nums text-[#111827]">
            {value}
          </p>
        </Card>
      ))}
    </div>
  );
}
