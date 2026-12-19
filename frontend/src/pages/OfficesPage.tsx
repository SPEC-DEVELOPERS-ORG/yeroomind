import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  Building2,
  MapPin,
  Search,
  UsersRound,
} from "lucide-react";
import { getCenters } from "../api/citizenApi";
import type { Center } from "../types";
import { extractErrorMessage } from "../utils/errorMessage";
import { SECTION_HOVER } from "../utils/styles";
import CitizenLayout from "../layouts/CitizenLayout";
import RequestLookupCard from "../components/citizen/RequestLookupCard";
import TextInput from "../components/common/TextInput";

export default function OfficesPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [centers, setCenters] = useState<Center[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const list = await getCenters();
        if (active) setCenters(list);
      } catch (loadError) {
        if (active) {
          setError(extractErrorMessage(loadError, t("center.loadError")));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [t]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return centers;
    return centers.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        c.code.toLowerCase().includes(term) ||
        (c.city ?? "").toLowerCase().includes(term),
    );
  }, [centers, query]);

  return (
    <CitizenLayout mainClassName="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-bold uppercase tracking-wider text-[#BE185D]">
          YerooMind Virtual Queue
        </p>
        <h1 className="mt-2 font-heading text-3xl font-normal tracking-tight text-[#111827] sm:text-5xl">
          Select your{" "}
          <span className="text-[#BE185D]">service office.</span>
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-gray-600 sm:text-base">
          Choose the office you are visiting to view available services, check
          required documents, and join the virtual line.
        </p>

        <div className="relative mt-6 max-w-md">
          <Search
            size={17}
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <label htmlFor="office-directory-search" className="sr-only">
            Search offices
          </label>
          <TextInput
            id="office-directory-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by office name, city, or code..."
            className="pl-10"
          />
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-40 animate-pulse rounded-2xl border border-gray-200 bg-white" />
          <div className="h-40 animate-pulse rounded-2xl border border-gray-200 bg-white" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center">
          <Building2
            className="mx-auto text-gray-400"
            size={36}
            aria-hidden="true"
          />
          <p className="mt-3 text-base font-bold text-[#111827]">
            No offices found
          </p>
          <p className="mt-1 text-sm text-gray-600">
            Try a different search term or scan the QR code at your office
            entrance.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((center) => (
            <button
              key={center.id}
              type="button"
              onClick={() =>
                navigate(`/c/${encodeURIComponent(center.code)}`)
              }
              className={`group flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-6 text-left shadow-xs ${SECTION_HOVER}`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-md border border-pink-200 bg-pink-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#9D174D]">
                    {center.code}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                      center.isOpen
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-gray-200 bg-gray-100 text-gray-700"
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${
                        center.isOpen ? "bg-[#10B981]" : "bg-gray-400"
                      }`}
                      aria-hidden="true"
                    />
                    {center.isOpen ? t("center.open") : t("center.closed")}
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-bold text-[#111827] transition-colors group-hover:text-[#BE185D]">
                  {center.name}
                </h2>
                {center.city && (
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-gray-600">
                    <MapPin size={13} aria-hidden="true" />
                    {center.city}
                  </p>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-4 text-xs font-semibold text-gray-600">
                <span className="inline-flex items-center gap-1.5">
                  <UsersRound
                    size={14}
                    className="text-[#BE185D]"
                    aria-hidden="true"
                  />
                  {center.waitingCount ?? 0} waiting
                </span>
                <span className="inline-flex items-center gap-1 text-[#BE185D]">
                  Select office
                  <ArrowRight size={14} aria-hidden="true" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      <RequestLookupCard />
    </CitizenLayout>
  );
}
