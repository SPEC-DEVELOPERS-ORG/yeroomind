import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion } from "motion/react";
import {
  ArrowRight,
  Building2,
  Clock3,
  Megaphone,
  ShieldCheck,
  Ticket,
  UsersRound,
} from "lucide-react";
import { getCenter, getServiceRequest } from "../api/citizenApi";
import { subscribeQueueChanges } from "@shared/api/queueEngine";
import type { Center, Service, ServiceRequest } from "@shared/types";
import { resolveServiceCardName } from "@shared/utils/validation";
import {
  readStoredRequestAccess,
  readStoredTicketAccess,
} from "../utils/ticketStorage";
import { extractErrorMessage } from "@shared/utils/errorMessage";
import { REQUEST_STATUS_META, SECTION_HOVER } from "@shared/utils/styles";
import CitizenLayout from "../layouts/CitizenLayout";
import ServiceSelectionCard from "../components/citizen/ServiceSelectionCard";

export default function CenterPage() {
  const { centerCode = "JM-NID-01" } = useParams<{ centerCode: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [center, setCenter] = useState<Center | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [activeRequest, setActiveRequest] = useState<ServiceRequest | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const storedTicket = readStoredTicketAccess();
  const storedRequest = readStoredRequestAccess();

  useEffect(() => {
    let active = true;

    async function loadCenter(quiet = false) {
      if (!quiet) setLoading(true);
      setError(null);
      try {
        const result = await getCenter(centerCode);
        const reqAccess = readStoredRequestAccess();
        let loadedRequest: ServiceRequest | null = null;
        if (reqAccess) {
          try {
            const detail = await getServiceRequest(
              reqAccess.requestId,
              reqAccess.accessSecret,
            );
            loadedRequest = detail.request;
          } catch {
            loadedRequest = null;
          }
        }
        if (active) {
          setCenter(result.center);
          setServices(result.services);
          setActiveRequest(loadedRequest);
        }
      } catch (loadError) {
        if (active) {
          setError(extractErrorMessage(loadError, t("center.loadError")));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadCenter(false);
    const unsubscribe = subscribeQueueChanges(() => void loadCenter(true));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [centerCode, t]);

  if (loading) {
    return (
      <CitizenLayout
        centerCode={centerCode}
        mainClassName="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8"
      >
        <div className="animate-pulse space-y-6">
          <div className="h-44 rounded-2xl border border-gray-200 bg-white p-6" />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="h-56 rounded-2xl border border-gray-200 bg-white" />
            <div className="h-56 rounded-2xl border border-gray-200 bg-white" />
            <div className="h-56 rounded-2xl border border-gray-200 bg-white" />
          </div>
        </div>
      </CitizenLayout>
    );
  }

  if (error) {
    return (
      <CitizenLayout
        centerCode={centerCode}
        mainClassName="mx-auto grid w-full max-w-6xl flex-1 place-items-center px-4 py-16 sm:px-6"
      >
        <section
          className={`w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm ${SECTION_HOVER}`}
        >
          <ShieldCheck className="mx-auto text-[#BE185D]" size={38} aria-hidden="true" />
          <h1 className="mt-4 text-xl font-bold text-[#111827]">
            {t("center.unavailable")}
          </h1>
          <p className="mt-2 text-sm text-gray-600">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 min-h-11 w-full rounded-lg bg-[#BE185D] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 ease-out hover:bg-[#9D174D]"
          >
            {t("center.tryAgain")}
          </button>
        </section>
      </CitizenLayout>
    );
  }

  return (
    <CitizenLayout
      centerCode={centerCode}
      mainClassName="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-6 sm:px-6 sm:py-10 lg:px-8"
    >
      {/* Center Announcement Notice */}
      {center?.announcement && (
        <motion.section
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          aria-label={t("center.announcementLabel")}
          className={`flex items-start gap-3.5 rounded-2xl border border-pink-200 bg-white px-5 py-4 shadow-xs ${SECTION_HOVER}`}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-pink-50 text-[#BE185D]">
            <Megaphone size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-[#BE185D]">
              {t("center.announcementLabel")}
            </p>
            <p className="mt-0.5 text-sm font-medium text-[#111827]">
              {center.announcement.message}
            </p>
          </div>
        </motion.section>
      )}

      {/* Active citizen request quick-resume bar */}
      {storedRequest && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          aria-label="Active service request"
          className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-pink-200 bg-white px-5 py-4 shadow-xs ${SECTION_HOVER}`}
        >
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-[#BE185D] text-white">
              <ShieldCheck size={18} aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#111827]">
                Service Request {storedRequest.requestCode}
                {activeRequest
                  ? ` · ${REQUEST_STATUS_META[activeRequest.status].shortLabel}`
                  : ""}
              </p>
              <p className="text-xs text-gray-600">
                {activeRequest?.pickupTokenCode
                  ? `Pickup Ticket 2: ${activeRequest.pickupTokenCode}`
                  : activeRequest?.biometricTokenCode
                    ? `Biometric Ticket 1: ${activeRequest.biometricTokenCode}`
                    : "Track approval status, dual-visit tickets, and notifications."}
              </p>
            </div>
          </div>
          <Link
            to={`/request/${encodeURIComponent(storedRequest.requestId)}`}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#BE185D] px-4 py-2 text-xs font-bold text-white transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-[#9D174D] active:scale-[0.98]"
          >
            Track Request
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </motion.section>
      )}

      {/* Active citizen ticket quick-resume bar */}
      {!storedRequest && storedTicket && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          aria-label={t("nav.activeSession")}
          className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-white px-5 py-4 shadow-xs ${SECTION_HOVER}`}
        >
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-emerald-600 text-white">
              <Ticket size={18} aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#111827]">
                {t("center.activeTicketBanner", {
                  code: storedTicket.tokenCode,
                })}
              </p>
              <p className="text-xs text-gray-600">
                {t("center.activeTicketHint")}
              </p>
            </div>
          </div>
          <Link
            to={`/ticket/${encodeURIComponent(storedTicket.tokenId)}`}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#BE185D] px-4 py-2 text-xs font-bold text-white transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-[#9D174D] active:scale-[0.98]"
          >
            {t("center.viewTicket")}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </motion.section>
      )}

      {/* Institutional Center Summary Header */}
      <motion.section
        key={center?.code || centerCode}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className={`rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8 lg:p-10 ${SECTION_HOVER}`}
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold ${
                  center?.isOpen
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-gray-200 bg-gray-100 text-gray-700"
                }`}
              >
                <span
                  className={`size-2 rounded-full ${
                    center?.isOpen ? "civic-live-dot bg-[#10B981]" : "bg-gray-400"
                  }`}
                  aria-hidden="true"
                />
                {center?.isOpen ? t("center.open") : t("center.closed")}
              </span>
              <span className="rounded-full border border-gray-200 bg-[#FAFAFC] px-3 py-1 text-xs font-semibold text-gray-700">
                {center?.code}
              </span>
            </div>

            <h1 className="mt-4 font-heading text-3xl font-normal tracking-tight text-[#111827] sm:text-5xl">
              {t("center.heroHeadingLead")}{" "}
              <span className="text-[#BE185D]">
                {t("center.heroHeadingEmphasis")}
              </span>
            </h1>
            <p className="mt-3 text-base leading-relaxed text-gray-600">
              {t("center.heroDescription")}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:shrink-0">
            <div
              className={`rounded-xl border border-gray-200 bg-[#FAFAFC] px-4 py-3 ${SECTION_HOVER}`}
            >
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
                <Building2 size={14} className="text-[#10B981]" aria-hidden="true" />
                {t("center.boothsLabel")}
              </dt>
              <dd className="mt-1 text-xl font-extrabold tabular-nums text-[#111827]">
                {center?.activeBooths ?? 0}
              </dd>
            </div>
            <div
              className={`rounded-xl border border-gray-200 bg-[#FAFAFC] px-4 py-3 ${SECTION_HOVER}`}
            >
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
                <UsersRound size={14} className="text-[#BE185D]" aria-hidden="true" />
                {t("center.inQueueLabel")}
              </dt>
              <dd className="mt-1 text-xl font-extrabold tabular-nums text-[#111827]">
                {center?.waitingCount ?? 0}
              </dd>
            </div>
            <div
              className={`col-span-2 rounded-xl border border-gray-200 bg-[#FAFAFC] px-4 py-3 sm:col-span-1 ${SECTION_HOVER}`}
            >
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-gray-600">
                <Clock3 size={14} className="text-[#BE185D]" aria-hidden="true" />
                {t("center.modeLabel")}
              </dt>
              <dd className="mt-1 text-sm font-bold text-[#111827]">
                {t("center.virtualQueue")}
              </dd>
            </div>
          </dl>
        </div>
      </motion.section>

      {/* Service Selection */}
      <section
        id="services"
        aria-labelledby="services-heading"
        className={`rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8 ${SECTION_HOVER}`}
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#BE185D]">
              {t("center.stepOne")}
            </p>
            <h2
              id="services-heading"
              className="mt-1 text-2xl font-bold tracking-tight text-[#111827]"
            >
              {t("center.chooseService")}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {t("center.chooseServiceDescription")}
            </p>
          </div>
        </div>

        {!center?.isOpen || services.length === 0 ? (
          <div
            className={`mt-6 rounded-2xl border border-gray-200 bg-[#FAFAFC] p-10 text-center ${SECTION_HOVER}`}
          >
            <UsersRound className="mx-auto text-gray-400" size={36} aria-hidden="true" />
            <h3 className="mt-4 text-lg font-bold text-[#111827]">
              {t("center.noServices")}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-gray-600">
              {t("center.noServicesHint")}
            </p>
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => (
              <ServiceSelectionCard
                key={service.id}
                service={service}
                index={index}
                name={resolveServiceCardName(service, t)}
                description={t("center.serviceCardDescription")}
                documentsLabel={t("center.documentsRequired", {
                  count: service.requiredDocs.length,
                })}
                onSelect={() =>
                  navigate(
                    `/c/${encodeURIComponent(center.code)}/services/${encodeURIComponent(service.id)}`,
                  )
                }
              />
            ))}
          </div>
        )}
      </section>
    </CitizenLayout>
  );
}
