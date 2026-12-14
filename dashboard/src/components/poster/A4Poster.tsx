import { QRCodeSVG } from "qrcode.react";
import { useTranslation } from "react-i18next";
import type { Center } from "@shared/types";
import yeroomindLogo from "@shared/assets/images/yeroomind-y-logo.png";

interface A4PosterProps {
  center: Center;
  posterUrl: string;
}

export default function A4Poster({ center, posterUrl }: A4PosterProps) {
  const { t } = useTranslation();

  return (
    <section className="print-poster" aria-label={t("poster.ariaLabel")}>
      <div className="print-poster__content">
        <div className="print-poster__brand">
          <img src={yeroomindLogo} alt="" aria-hidden="true" />
          <span>YerooMind</span>
        </div>
        <h1>{center.name}</h1>
        <p className="print-poster__code">{center.code}</p>
        <div className="print-poster__qr">
          <QRCodeSVG
            value={posterUrl}
            size={260}
            level="M"
            includeMargin
            title={t("poster.qrAlt")}
          />
        </div>
        <h2>{t("poster.scanTitle")}</h2>
        <p className="print-poster__note">{t("poster.note")}</p>
        <p className="print-poster__url">{posterUrl}</p>
      </div>
    </section>
  );
}
