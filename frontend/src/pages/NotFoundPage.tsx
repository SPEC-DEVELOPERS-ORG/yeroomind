import { Link, useRouteError } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { MapPinOff } from "lucide-react";
import CitizenLayout from "../layouts/CitizenLayout";
import { SECTION_HOVER } from "@shared/utils/styles";

export default function NotFoundPage() {
  const { t } = useTranslation();
  const error = useRouteError();
  const isKnown = error === undefined || error === null;

  return (
    <CitizenLayout
      centerCode="JM-NID-01"
      mainClassName="mx-auto grid w-full max-w-5xl flex-1 place-items-center px-4 py-16 sm:px-6"
    >
      <section
        className={`w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm ${SECTION_HOVER}`}
      >
        <MapPinOff className="mx-auto text-[#BE185D]" size={40} aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-bold text-[#111827]">
          {isKnown ? t("notFound.title") : t("notFound.errorTitle")}
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          {isKnown ? t("notFound.description") : t("notFound.errorDescription")}
        </p>
        <Link
          to="/c/JM-NID-01"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#BE185D] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 ease-out hover:bg-[#9D174D]"
        >
          {t("notFound.back")}
        </Link>
      </section>
    </CitizenLayout>
  );
}
