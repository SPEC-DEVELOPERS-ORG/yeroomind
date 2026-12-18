import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Building2, Languages, Ticket } from "lucide-react";
import i18n, { changeAppLanguage } from "@shared/utils/i18n";
import {
  readStoredRequestAccess,
  readStoredTicketAccess,
  type StoredRequestAccess,
  type StoredTicketAccess,
} from "../../utils/ticketStorage";
import { getServiceRequest, getToken } from "../../api/citizenApi";
import { subscribeQueueChanges } from "@shared/api/queueEngine";
import yeroomindLogo from "@shared/assets/images/yeroomind-y-logo.png";
import ThemeSwitcher from "@shared/components/common/ThemeSwitcher";
import { REQUEST_STATUS_META } from "@shared/utils/styles";
import type { ServiceRequest, Token } from "@shared/types";

export interface CitizenNavbarProps {
  currentCenterCode?: string;
  activeToken?: Token | null;
  activeRequest?: ServiceRequest | null;
}

export default function CitizenNavbar({
  currentCenterCode = "",
  activeToken,
  activeRequest,
}: CitizenNavbarProps) {
  const { t } = useTranslation();
  const [storedAccess, setStoredAccess] = useState<StoredTicketAccess | null>(
    readStoredTicketAccess,
  );
  const [storedRequest, setStoredRequest] =
    useState<StoredRequestAccess | null>(readStoredRequestAccess);
  const [sessionToken, setSessionToken] = useState<Token | null>(
    activeToken ?? null,
  );
  const [sessionRequest, setSessionRequest] = useState<ServiceRequest | null>(
    activeRequest ?? null,
  );

  useEffect(() => {
    const unsubscribe = subscribeQueueChanges(() => {
      setStoredAccess(readStoredTicketAccess());
      setStoredRequest(readStoredRequestAccess());
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (activeRequest !== undefined) return;
    const storedReq = readStoredRequestAccess();
    if (!storedReq) return;
    let active = true;

    getServiceRequest(storedReq.requestId, storedReq.accessSecret)
      .then((detail) => {
        if (active) setSessionRequest(detail.request);
      })
      .catch(() => {
        if (active) setSessionRequest(null);
      });

    return () => {
      active = false;
    };
  }, [activeRequest, currentCenterCode]);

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

  const effectiveRequest =
    activeRequest !== undefined
      ? activeRequest
      : storedRequest
        ? sessionRequest
        : null;
  const effectiveToken =
    activeToken !== undefined ? activeToken : storedAccess ? sessionToken : null;
  const displayTokenCode = effectiveToken?.tokenCode ?? storedAccess?.tokenCode;
  const displayTokenId = effectiveToken?.id ?? storedAccess?.tokenId;
  const displayStatus = effectiveToken?.status;
  const isCalled =
    displayStatus === "CALLED" ||
    displayStatus === "RECALLED" ||
    displayStatus === "IN_SERVICE";
  const requestBadgeCode =
    effectiveRequest?.pickupTokenCode ??
    effectiveRequest?.biometricTokenCode ??
    effectiveRequest?.requestCode ??
    storedRequest?.requestCode;

  const homePath = currentCenterCode
    ? `/c/${encodeURIComponent(currentCenterCode)}`
    : "/";

  return (
    <header className="border-b border-gray-200 bg-white transition-all duration-200 ease-out">
      <nav
        aria-label={t("nav.ariaLabel")}
        className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8"
      >
        <div className="flex items-center gap-3">
          <Link
            to={homePath}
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
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-2.5">
          {currentCenterCode && (
            <Link
              to="/"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-gray-200 bg-[#FAFAFC] px-3 py-1.5 text-xs font-semibold text-[#111827] transition hover:border-pink-300 hover:text-[#BE185D]"
            >
              <Building2 size={14} className="text-[#BE185D]" aria-hidden="true" />
              <span>All offices</span>
            </Link>
          )}

          {storedRequest && requestBadgeCode ? (
            <Link
              to={`/request/${encodeURIComponent(storedRequest.requestId)}`}
              className={`inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] ${
                isCalled || effectiveRequest?.status === "READY_FOR_PICKUP"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                  : "border-pink-200 bg-pink-50 text-[#9D174D] hover:border-pink-300 hover:bg-pink-100"
              }`}
            >
              <span
                className={`size-2 shrink-0 rounded-full ${
                  isCalled || effectiveRequest?.status === "READY_FOR_PICKUP"
                    ? "civic-live-dot bg-[#10B981]"
                    : "bg-[#DB2777]"
                }`}
                aria-hidden="true"
              />
              <Ticket size={14} aria-hidden="true" />
              <span className="tabular-nums">{requestBadgeCode}</span>
              {effectiveRequest && (
                <span className="hidden text-gray-700 md:inline">
                  · {REQUEST_STATUS_META[effectiveRequest.status].shortLabel}
                </span>
              )}
            </Link>
          ) : (
            displayTokenId &&
            displayTokenCode && (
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
            )
          )}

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
              onChange={(event) => changeAppLanguage(event.target.value)}
              className="min-h-10 rounded-lg border border-gray-200 bg-white py-2 pl-8 pr-3 text-xs font-semibold text-[#111827] transition-all duration-200 ease-out hover:border-pink-300 hover:shadow-xs focus:border-[#BE185D] focus:outline-none focus:ring-2 focus:ring-pink-200"
            >
              <option value="en">EN</option>
              <option value="om">OM</option>
              <option value="am">አማ</option>
            </select>
          </div>

          <ThemeSwitcher />
        </div>
      </nav>
    </header>
  );
}
