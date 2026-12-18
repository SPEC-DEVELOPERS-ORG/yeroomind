import type { LucideIcon } from "lucide-react";
import Card from "@shared/components/common/Card";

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
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {metrics.map(({ label, value, icon: Icon }) => (
        <Card
          key={label}
          className="p-5 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md"
        >
          <Icon className="text-[#BE185D]" size={22} aria-hidden="true" />
          <p className="type-copy mt-4 font-semibold">{label}</p>
          <p className="type-stat-value mt-1 text-[#111827]">
            {value}
          </p>
        </Card>
      ))}
    </div>
  );
}
