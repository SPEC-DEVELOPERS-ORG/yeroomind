import { Printer } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useTranslation } from "react-i18next";
import { SECTION_HOVER } from "@shared/utils/styles";
import Card from "@shared/components/common/Card";

export interface QrPosterCardProps {
  posterUrl: string;
}

export default function QrPosterCard({ posterUrl }: QrPosterCardProps) {
  const { t } = useTranslation();

  return (
    <Card className={`p-5 ${SECTION_HOVER}`}>
      <h2 className="type-card-title text-[#111827]">
        {t("supervisor.qrPoster")}
      </h2>
      <div className="mx-auto mt-3 grid w-fit rounded-xl border border-gray-200 bg-white p-3">
        <QRCodeSVG
          value={posterUrl}
          size={140}
          level="M"
          title={t("poster.qrAlt")}
        />
      </div>
      <button
        type="button"
        onClick={() => window.print()}
        className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#111827] px-3 text-sm font-bold text-white transition hover:bg-[#BE185D]"
      >
        <Printer size={16} aria-hidden="true" />
        {t("supervisor.printPoster")}
      </button>
    </Card>
  );
}
