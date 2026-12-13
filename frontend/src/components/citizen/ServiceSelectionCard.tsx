import { ChevronRight, Clock3, ShieldCheck, Users } from "lucide-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import type { Service } from "@shared/types";

export interface ServiceSelectionCardProps {
  service: Service;
  index?: number;
  name: string;
  description: string;
  documentsLabel: string;
  onSelect: () => void;
}

const EASE_CIVIC = [0.22, 1, 0.36, 1] as const;

export default function ServiceSelectionCard({
  service,
  index = 0,
  name,
  description,
  documentsLabel,
  onSelect,
}: ServiceSelectionCardProps) {
  const { t } = useTranslation();

  const waitLabel =
    service.ewtMinutes === undefined || service.ewtMinutes === "unavailable"
      ? t("tracker.unavailable")
      : service.ewtMinutes === 0
        ? t("tracker.readyNow")
        : t("tracker.aboutMinutes", { count: service.ewtMinutes });

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: index * 0.05, ease: EASE_CIVIC }}
      whileTap={{ scale: 0.99 }}
      className="group flex h-full w-full cursor-pointer flex-col justify-between rounded-2xl border border-gray-200 bg-white p-6 text-left shadow-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md focus:outline-none focus-visible:ring-4 focus-visible:ring-pink-200"
    >
      <div>
        <div className="flex items-start justify-between gap-4">
          <span className="inline-flex min-w-12 items-center justify-center rounded-lg border border-gray-200 bg-[#FAFAFC] px-2.5 py-1.5 text-xs font-extrabold tracking-wide text-[#111827] transition-colors duration-200 ease-out group-hover:border-pink-200 group-hover:bg-pink-50 group-hover:text-[#BE185D]">
            {service.prefix}
          </span>
          <span className="grid size-10 place-items-center rounded-full border border-gray-200 text-gray-500 transition-all duration-200 ease-out group-hover:translate-x-0.5 group-hover:border-[#BE185D] group-hover:bg-[#BE185D] group-hover:text-white">
            <ChevronRight size={18} aria-hidden="true" />
          </span>
        </div>

        <h3 className="mt-4 text-lg font-bold leading-snug text-[#111827]">
          {name}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-gray-600">
          {description}
        </p>
      </div>

      <div className="mt-5 space-y-2 border-t border-gray-100 pt-4 text-xs font-semibold text-gray-700">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Users size={14} className="text-[#BE185D]" aria-hidden="true" />
            {t("center.waitingCount", { count: service.waitingCount ?? 0 })}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock3 size={14} className="text-[#BE185D]" aria-hidden="true" />
            {waitLabel}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-800">
          <ShieldCheck size={15} className="shrink-0" aria-hidden="true" />
          <span>{documentsLabel}</span>
        </div>
      </div>
    </motion.button>
  );
}
