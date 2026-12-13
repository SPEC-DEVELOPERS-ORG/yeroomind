import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Building2, Languages, Ticket } from "lucide-react";
import { changeAppLanguage } from "../../utils/i18n";
import i18n from "../../utils/i18n";
import { getDashboardUrl } from "../../utils/appUrls";
import {
  readStoredTicketAccess,
  type StoredTicketAccess,
} from "../../utils/ticketStorage";
import { getCenters, getToken } from "../../api/citizenApi";
import { subscribeQueueChanges } from "../../api/queueEngine";
import yeroomindLogo from "../../assets/images/yeroomind-y-logo.png";
import type { Center, Token } from "../../types";

export interface CitizenNavbarProps {
  currentCenterCode: string;
  activeToken?: Token | null;
}

/**
 * Top bar for the YerooMind portal.
 * Includes YerooMind branding, a Citizen / Supervisor view switcher,
 * a full-width enrollment center selector, citizen session status, and language control.
 */
export default function CitizenNavbar({
  currentCenterCode,
  activeToken,
}: CitizenNavbarProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [centers, setCenters] = useState<Center[]>([]);
  const [centersLoading, setCentersLoading] = useState(true);
  const [storedAccess, setStoredAccess] = useState<StoredTicketAccess | null>(
    readStoredTicketAccess,
  );
  const [sessionToken, setSessionToken] = useState<Token | null>(
    activeToken ?? null,
  );

  useEffect(() => {
    let active = true;

    async function loadCenters() {
      try {
        const list = await getCenters();
        if (active) setCenters(list);
      } catch {
        // Keep selector graceful if the center directory cannot be loaded.
      } finally {
        if (active) setCentersLoading(false);
      }
    }

    void loadCenters();
    const unsubscribe = subscribeQueueChanges(() => {
      setStoredAccess(readStoredTicketAccess());
      void loadCenters();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (activeToken !== undefined) return;

    let active = true;
    const stored = readStoredTicketAccess();

    if (!stored) return;

    getToken(stored.tokenId, stored.accessSecret)
      .then((token) => {
        if (active) setSessionToken(token);
      })
      .catch(() => {
        if (active) setSessionToken(null);
      });

    return () => {
      active = false;
    };
  }, [activeToken, currentCenterCode]);

  function handleCenterChange(nextCode: string) {
    if (!nextCode || nextCode === currentCenterCode) return;
    navigate(`/c/${encodeURIComponent(nextCode)}`);
  }

  function handleLanguageChange(language: string) {
    changeAppLanguage(language);
  }

  const effectiveCenterCode =
    currentCenterCode || centers[0]?.code || "JM-NID-01";
  const hasCenterInList = centers.some(
    (center) => center.code === effectiveCenterCode,
  );

  const effectiveToken =
    activeToken !== undefined ? activeToken : storedAccess ? sessionToken : null;
  const displayTokenCode = effectiveToken?.tokenCode ?? storedAccess?.tokenCode;
  const displayTokenId = effectiveToken?.id ?? storedAccess?.tokenId;
  const displayStatus = effectiveToken?.status;
  const isCalled =
    displayStatus === "CALLED" ||
    displayStatus === "RECALLED" ||
    displayStatus === "IN_SERVICE";

  return (
    <header className="border-b border-gray-200 bg-white transition-all duration-200 ease-out hover:border-pink-200">
      <nav
        aria-label={t("nav.ariaLabel")}
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8"
      >
        <div className="flex flex-wrap items-center gap-4">
          <Link
            to={`/c/${encodeURIComponent(effectiveCenterCode)}`}
            className="group flex items-center gap-3 rounded-lg transition-all duration-200 ease-out hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D]"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#111827] p-1.5 shadow-xs transition-colors duration-200 ease-out group-hover:bg-[#BE185D]">
              <img
                src={yeroomindLogo}
                alt=""
                aria-hidden="true"
                className="size-full object-contain"
              />
            </span>
            <span>
              <span className="block text-base font-bold tracking-tight text-[#111827]">
                YerooMind
              </span>
              <span className="block text-xs font-semibold text-gray-600">
                {t("app.nationalIdServices")}
              </span>
            </span>
          </Link>

          {/* Clean Citizen / Supervisor View Switcher */}
          <div
            role="group"
            aria-label={t("nav.viewSwitcher")}
            className="inline-flex items-center rounded-lg border border-gray-200 bg-[#FAFAFC] p-1"
          >
            <Link
              to={`/c/${encodeURIComponent(effectiveCenterCode)}`}
              aria-current="page"
              className="rounded-md bg-[#BE185D] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition-all duration-200 ease-out hover:bg-[#9D174D]"
            >
              {t("nav.citizenView")}
            </Link>
            <a
              href={`${getDashboardUrl()}/supervisor`}
              className="rounded-md px-3 py-1.5 text-xs font-semibold text-gray-700 transition-all duration-200 ease-out hover:text-[#BE185D]"
            >
              {t("nav.supervisorView")}
            </a>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end sm:gap-2.5">
          {/* Full-width Enrollment Center Selector (never truncates mid-word) */}
          <div className="relative min-w-0 flex-1 sm:min-w-fit sm:flex-initial">
            <Building2
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#BE185D]"
            />
            <label htmlFor="center-selector" className="sr-only">
              {t("nav.selectCenter")}
            </label>
            <select
              id="center-selector"
              value={effectiveCenterCode}
              disabled={centersLoading && centers.length === 0}
              onChange={(event) => handleCenterChange(event.target.value)}
              className="min-h-10 w-full max-w-full whitespace-nowrap rounded-lg border border-gray-200 bg-[#FAFAFC] py-2 pl-9 pr-8 text-sm font-semibold text-[#111827] transition-all duration-200 ease-out hover:border-pink-300 hover:bg-white hover:shadow-xs focus:border-[#BE185D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-pink-200 sm:w-auto sm:min-w-fit"
            >
              {!hasCenterInList && (
                <option value={effectiveCenterCode}>{effectiveCenterCode}</option>
              )}
              {centers.map((center) => (
                <option key={center.id} value={center.code}>
                  {center.name} (
                  {center.isOpen ? t("nav.centerOpen") : t("nav.centerClosed")})
                </option>
              ))}
            </select>
          </div>

          {/* Current Citizen Session Status */}
          {displayTokenId && displayTokenCode ? (
            <Link
              to={`/ticket/${encodeURIComponent(displayTokenId)}`}
              className={`inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] ${
                isCalled
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                  : "border-pink-200 bg-pink-50 text-[#9D174D] hover:border-pink-300 hover:bg-pink-100"
              }`}
            >
              <span
                className={`size-2 shrink-0 rounded-full ${
                  isCalled ? "civic-live-dot bg-[#10B981]" : "bg-[#DB2777]"
                }`}
                aria-hidden="true"
              />
              <Ticket size={14} aria-hidden="true" />
              <span className="tabular-nums">{displayTokenCode}</span>
              {displayStatus && (
                <span className="hidden text-gray-700 md:inline">
                  · {t(`nav.sessionStatus.${displayStatus}`)}
                </span>
              )}
            </Link>
          ) : (
            <span className="inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-lg border border-gray-200 bg-[#FAFAFC] px-3 py-1.5 text-xs font-semibold text-gray-700">
              <span
                className="size-2 shrink-0 rounded-full bg-gray-400"
                aria-hidden="true"
              />
              {t("nav.noSession")}
            </span>
          )}

          {/* Language Selector */}
          <div className="relative">
            <Languages
              size={15}
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#BE185D]"
            />
            <label htmlFor="portal-language" className="sr-only">
              {t("center.language")}
            </label>
            <select
              id="portal-language"
              value={i18n.resolvedLanguage || "en"}
              onChange={(event) => handleLanguageChange(event.target.value)}
              className="min-h-10 rounded-lg border border-gray-200 bg-white py-2 pl-8 pr-3 text-xs font-semibold text-[#111827] transition-all duration-200 ease-out hover:border-pink-300 hover:shadow-xs focus:border-[#BE185D] focus:outline-none focus:ring-2 focus:ring-pink-200"
            >
              <option value="en">EN</option>
              <option value="om">OM</option>
              <option value="am">አማ</option>
            </select>
          </div>
        </div>
      </nav>
    </header>
  );
}
