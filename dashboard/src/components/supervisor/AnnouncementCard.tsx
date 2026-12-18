import { Megaphone } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SECTION_HOVER } from "@shared/utils/styles";
import Card from "@shared/components/common/Card";

export interface AnnouncementCardProps {
  value: string;
  pending: string | null;
  onChange: (value: string) => void;
  onSave: (message: string) => void;
}

export default function AnnouncementCard({
  value,
  pending,
  onChange,
  onSave,
}: AnnouncementCardProps) {
  const { t } = useTranslation();

  return (
    <Card className={`p-5 ${SECTION_HOVER}`}>
      <h2 className="flex items-center gap-2 type-card-title text-[#111827]">
        <Megaphone size={18} className="text-[#BE185D]" aria-hidden="true" />
        {t("supervisor.announcement.title")}
      </h2>
      <p className="mt-1 text-xs text-gray-600">
        {t("supervisor.announcement.subtitle")}
      </p>
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={3}
        placeholder={t("supervisor.announcement.placeholder")}
        aria-label={t("supervisor.announcement.title")}
        className="form-control mt-3 min-h-20 py-2 text-sm"
      />
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => onSave(value)}
          className="min-h-10 flex-1 rounded-lg bg-[#BE185D] px-3 text-xs font-bold text-white transition hover:bg-[#9D174D] disabled:opacity-50"
        >
          {pending === "center-announcement"
            ? t("common.loading")
            : t("supervisor.announcement.publish")}
        </button>
        {value.trim().length > 0 && (
          <button
            type="button"
            disabled={pending !== null}
            onClick={() => onSave("")}
            className="min-h-10 rounded-lg border border-gray-200 bg-white px-3 text-xs font-bold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
          >
            {t("supervisor.announcement.clear")}
          </button>
        )}
      </div>
    </Card>
  );
}
