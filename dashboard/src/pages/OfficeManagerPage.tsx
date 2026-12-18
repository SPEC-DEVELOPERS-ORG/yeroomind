import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  Layers,
  LogOut,
  MapPin,
  MonitorCheck,
  ShieldCheck,
  Users,
} from "lucide-react";
import { logoutStaff } from "../api/authApi";
import {
  getOfficeManagerOverview,
  type OfficeManagerOverview,
} from "../api/managerApi";
import ManagerBoothsSection from "../components/manager/ManagerBoothsSection";
import ManagerServicesSection from "../components/manager/ManagerServicesSection";
import ManagerStaffSection from "../components/manager/ManagerStaffSection";
import { getStaffSession } from "../utils/authStore";
import yeroomindLogo from "@shared/assets/images/yeroomind-y-logo.png";
import Card from "@shared/components/common/Card";
import ThemeSwitcher from "@shared/components/common/ThemeSwitcher";
import { extractErrorMessage } from "@shared/utils/errorMessage";
import { SECTION_HOVER } from "@shared/utils/styles";

type ManagerTab = "staff" | "services" | "booths";

export default function OfficeManagerPage() {
  const navigate = useNavigate();
  const session = getStaffSession();
  const officeId = session?.officeId?.trim() || "";

  const [overview, setOverview] = useState<OfficeManagerOverview | null>(null);
  const [loading, setLoading] = useState(Boolean(officeId));
  const [error, setError] = useState<string | null>(
    officeId
      ? null
      : "No office is assigned to this Office Manager account. Contact a Super Admin.",
  );
  const [notice, setNotice] = useState<{
    title: string;
    detail?: string;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<ManagerTab>("staff");

  const refreshOverview = useCallback(async () => {
    if (!officeId) return;
    const data = await getOfficeManagerOverview(officeId);
    setOverview(data);
    setError(null);
  }, [officeId]);

  useEffect(() => {
    if (!officeId) return;
    let cancelled = false;

    async function fetchInitialOverview() {
      try {
        const data = await getOfficeManagerOverview(officeId);
        if (cancelled) return;
        setOverview(data);
        setError(null);
      } catch (loadError) {
        if (cancelled) return;
        setError(
          extractErrorMessage(loadError, "Unable to load office overview."),
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchInitialOverview();
    return () => {
      cancelled = true;
    };
  }, [officeId]);

  async function handleSignOut() {
    await logoutStaff();
    navigate("/login", { replace: true });
  }

  const office = overview?.office;
  const staff = overview?.staff ?? [];
  const services = overview?.services ?? [];
  const booths = overview?.booths ?? [];

  const activeStaffCount = staff.filter((member) => member.isActive).length;
  const openServiceCount = services.filter(
    (service) => service.status === "OPEN",
  ).length;
  const activeBoothCount = booths.filter(
    (booth) => booth.status === "ACTIVE",
  ).length;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFC] text-[#111827]">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex min-h-20 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#111827] p-1.5">
              <img
                src={yeroomindLogo}
                alt=""
                aria-hidden="true"
                className="size-full object-contain"
              />
            </span>
            <div>
              <p className="type-brand text-[#111827]">YerooMind</p>
              <p className="type-meta">
                Office Manager{office ? ` · ${office.code}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {office && (
              <span className="hidden items-center gap-1.5 rounded-lg border border-pink-200 bg-pink-50 px-3 py-1.5 text-xs font-semibold text-[#9D174D] md:inline-flex">
                <Building2 size={14} aria-hidden="true" />
                {office.name}
              </span>
            )}
            {session && (
              <span className="hidden items-center gap-2 rounded-lg border border-gray-200 bg-[#FAFAFC] px-3 py-1.5 text-xs font-semibold text-gray-700 sm:inline-flex">
                <ShieldCheck
                  size={15}
                  className="text-[#BE185D]"
                  aria-hidden="true"
                />
                {session.name}
              </span>
            )}
            <ThemeSwitcher />
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
              className="grid size-10 place-items-center rounded-lg border border-gray-200 text-gray-700 transition hover:border-pink-300 hover:text-[#BE185D]"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Heading */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#BE185D]">
              Office Administration
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              {office ? office.name : "Office Workspace"}
            </h1>
            {office ? (
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin size={14} aria-hidden="true" />
                  {office.location}
                </span>
                <span>·</span>
                <span className="font-mono text-xs">{office.code}</span>
                <span>·</span>
                <span>{office.timezone}</span>
              </p>
            ) : (
              <p className="mt-1 text-sm text-gray-600">
                Manage staff accounts, services, and booths for your assigned
                office.
              </p>
            )}
          </div>

          {office && (
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  office.isActive
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border border-gray-200 bg-gray-100 text-gray-700"
                }`}
              >
                {office.isActive ? "Office Enabled" : "Office Disabled"}
              </span>
            </div>
          )}
        </div>

        {/* Alerts */}
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-emerald-900"
          >
            <CheckCircle2
              size={18}
              className="mt-0.5 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <div className="min-w-0 text-sm">
              <p className="font-semibold">{notice.title}</p>
              {notice.detail && (
                <p className="mt-0.5 font-mono text-xs text-emerald-800">
                  {notice.detail}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Overview Metrics */}
        <section
          aria-label="Office metrics"
          className="grid gap-4 sm:grid-cols-3"
        >
          {[
            {
              label: "Office Staff",
              value: `${activeStaffCount} / ${staff.length}`,
              hint: "Active Supervisors & Booth Officers",
              icon: Users,
            },
            {
              label: "Services",
              value: `${openServiceCount} / ${services.length}`,
              hint: "Open for citizen tickets",
              icon: Layers,
            },
            {
              label: "Booths & Desks",
              value: `${activeBoothCount} / ${booths.length}`,
              hint: "Active service stations",
              icon: MonitorCheck,
            },
          ].map(({ label, value, hint, icon: Icon }) => (
            <Card key={label} className={`p-5 ${SECTION_HOVER}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="type-label">{label}</p>
                <Icon
                  size={18}
                  className="text-[#BE185D]"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-[#111827]">
                {value}
              </p>
              <p className="mt-1 text-xs text-gray-600">{hint}</p>
            </Card>
          ))}
        </section>

        {/* Section Tabs */}
        <nav
          aria-label="Office manager sections"
          className="flex flex-wrap gap-2 border-b border-gray-200 pb-3"
        >
          {(
            [
              {
                id: "staff",
                label: `Staff (${staff.length})`,
                icon: Users,
              },
              {
                id: "services",
                label: `Services (${services.length})`,
                icon: Layers,
              },
              {
                id: "booths",
                label: `Booths & Desks (${booths.length})`,
                icon: MonitorCheck,
              },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition ${
                  active
                    ? "bg-[#BE185D] text-white shadow-xs"
                    : "border border-gray-200 bg-white text-gray-700 hover:border-pink-300 hover:text-[#BE185D]"
                }`}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </nav>

        {loading ? (
          <Card className="p-8 text-center text-sm text-gray-600">
            Loading office configuration...
          </Card>
        ) : !office ? (
          <Card className="p-8 text-center text-sm text-gray-600">
            Office details are unavailable for this session.
          </Card>
        ) : activeTab === "staff" ? (
          <ManagerStaffSection
            officeId={office.id}
            officeCode={office.code}
            staff={staff}
            onStaffChanged={refreshOverview}
            onNotice={setNotice}
            onError={setError}
          />
        ) : activeTab === "services" ? (
          <ManagerServicesSection
            officeId={office.id}
            officeCode={office.code}
            services={services}
            onServicesChanged={refreshOverview}
            onNotice={setNotice}
            onError={setError}
          />
        ) : (
          <ManagerBoothsSection
            officeId={office.id}
            officeCode={office.code}
            booths={booths}
            services={services}
            staff={staff}
            onBoothsChanged={refreshOverview}
            onNotice={setNotice}
            onError={setError}
          />
        )}
      </main>
    </div>
  );
}
