import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { logoutStaff } from "../api/authApi";
import {
  createOffice,
  createOfficeManager,
  getPlatformOverview,
  resetManagerPassword,
  setManagerActive,
  setOfficeActive,
  type PlatformOverview,
} from "../api/adminApi";
import type { StaffUser } from "../types/auth";
import type { Office } from "../types/center";
import { getStaffSession } from "../utils/authStore";
import { extractErrorMessage } from "../utils/errorMessage";
import { SECTION_HOVER } from "../utils/styles";
import Button from "../components/common/Button";
import Card from "../components/common/Card";
import TextInput from "../components/common/TextInput";
import ThemeSwitcher from "../components/common/ThemeSwitcher";
import yeroomindLogo from "../assets/images/yeroomind-y-logo.png";

type AdminFormTab = "office" | "manager";

const TIMEZONES = ["Africa/Addis_Ababa", "UTC"] as const;

export default function SuperAdminPage() {
  const navigate = useNavigate();
  const session = getStaffSession();

  const [overview, setOverview] = useState<PlatformOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    title: string;
    detail?: string;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<AdminFormTab>("office");
  const [query, setQuery] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Create Office form state
  const [officeName, setOfficeName] = useState("");
  const [officeCode, setOfficeCode] = useState("");
  const [officeLocation, setOfficeLocation] = useState("");
  const [officeTimezone, setOfficeTimezone] = useState<string>(TIMEZONES[0]);

  // Create Office Manager form state
  const [targetOfficeId, setTargetOfficeId] = useState("");
  const [managerName, setManagerName] = useState("");
  const [managerEmail, setManagerEmail] = useState("");
  const [managerPassword, setManagerPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Inline password reset state
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await getPlatformOverview();
      setOverview(data);
      setTargetOfficeId((current) => {
        if (current && data.offices.some((o) => o.id === current)) {
          return current;
        }
        return data.offices[0]?.id ?? "";
      });
      setError(null);
    } catch (loadError) {
      setError(extractErrorMessage(loadError, "Unable to load platform data."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchInitialOverview() {
      try {
        const data = await getPlatformOverview();
        if (cancelled) return;
        setOverview(data);
        setTargetOfficeId((current) => {
          if (current && data.offices.some((o) => o.id === current)) {
            return current;
          }
          return data.offices[0]?.id ?? "";
        });
        setError(null);
      } catch (loadError) {
        if (cancelled) return;
        setError(
          extractErrorMessage(loadError, "Unable to load platform data."),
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
  }, []);

  async function handleSignOut() {
    await logoutStaff();
    navigate("/login", { replace: true });
  }

  async function handleCreateOffice(event: React.FormEvent) {
    event.preventDefault();
    setBusyKey("create-office");
    setError(null);
    setNotice(null);
    try {
      const created = await createOffice({
        name: officeName,
        code: officeCode,
        location: officeLocation,
        timezone: officeTimezone,
      });
      await load();
      setTargetOfficeId(created.id);
      setOfficeName("");
      setOfficeCode("");
      setOfficeLocation("");
      setActiveTab("manager");
      setNotice({
        title: `Office "${created.name}" (${created.code}) created.`,
        detail: "Now assign an Office Manager for this office.",
      });
    } catch (actionError) {
      setError(extractErrorMessage(actionError, "Could not create office."));
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCreateManager(event: React.FormEvent) {
    event.preventDefault();
    setBusyKey("create-manager");
    setError(null);
    setNotice(null);
    const assignedPassword = managerPassword;
    try {
      const created = await createOfficeManager({
        officeId: targetOfficeId,
        name: managerName,
        email: managerEmail,
        password: assignedPassword,
      });
      await load();
      const office = overview?.offices.find((o) => o.id === targetOfficeId);
      setManagerName("");
      setManagerEmail("");
      setManagerPassword("");
      setNotice({
        title: `Office Manager "${created.name}" created for ${office?.code ?? "office"}.`,
        detail: `Credentials: ${created.email} / ${assignedPassword}`,
      });
    } catch (actionError) {
      setError(
        extractErrorMessage(actionError, "Could not create office manager."),
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleOffice(office: Office) {
    setBusyKey(`office-${office.id}`);
    setError(null);
    try {
      await setOfficeActive(office.id, !office.isActive);
      await load();
    } catch (actionError) {
      setError(
        extractErrorMessage(actionError, "Could not update office status."),
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleManager(manager: StaffUser) {
    setBusyKey(`manager-${manager.id}`);
    setError(null);
    try {
      await setManagerActive(manager.id, !manager.isActive);
      await load();
    } catch (actionError) {
      setError(
        extractErrorMessage(actionError, "Could not update manager status."),
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleResetPassword(userId: string) {
    setBusyKey(`reset-${userId}`);
    setError(null);
    setNotice(null);
    try {
      const updated = await resetManagerPassword(userId, resetPasswordValue);
      setResetUserId(null);
      setResetPasswordValue("");
      setNotice({
        title: `Password updated for ${updated.name}.`,
        detail: `Email: ${updated.email}`,
      });
    } catch (actionError) {
      setError(
        extractErrorMessage(actionError, "Could not reset manager password."),
      );
    } finally {
      setBusyKey(null);
    }
  }

  const managersByOffice = useMemo(() => {
    const map = new Map<string, StaffUser[]>();
    for (const manager of overview?.managers ?? []) {
      if (!manager.officeId) continue;
      const list = map.get(manager.officeId) ?? [];
      list.push(manager);
      map.set(manager.officeId, list);
    }
    return map;
  }, [overview]);

  const filteredOffices = useMemo(() => {
    const offices = overview?.offices ?? [];
    const term = query.trim().toLowerCase();
    if (!term) return offices;
    return offices.filter((office) => {
      const officeManagers = managersByOffice.get(office.id) ?? [];
      const matchesOffice =
        office.name.toLowerCase().includes(term) ||
        office.code.toLowerCase().includes(term) ||
        office.location.toLowerCase().includes(term);
      const matchesManager = officeManagers.some(
        (m) =>
          m.name.toLowerCase().includes(term) ||
          m.email.toLowerCase().includes(term),
      );
      return matchesOffice || matchesManager;
    });
  }, [managersByOffice, overview, query]);

  const totalOffices = overview?.offices.length ?? 0;
  const activeOffices =
    overview?.offices.filter((office) => office.isActive).length ?? 0;
  const totalManagers = overview?.managers.length ?? 0;
  const totalStaff = overview?.totalStaffCount ?? 0;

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
              <p className="type-meta">Platform Administration</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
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
        {/* Page Heading */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#BE185D]">
              Super Admin Console
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              Offices &amp; Manager Provisioning
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Create service offices and assign Office Managers with login
              credentials.
            </p>
          </div>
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

        {/* Metrics */}
        <section
          aria-label="Platform metrics"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {[
            { label: "Total Offices", value: totalOffices, icon: Building2 },
            { label: "Active Offices", value: activeOffices, icon: ShieldCheck },
            { label: "Office Managers", value: totalManagers, icon: UserPlus },
            { label: "Total Office Staff", value: totalStaff, icon: Users },
          ].map(({ label, value, icon: Icon }) => (
            <Card key={label} className={`p-5 ${SECTION_HOVER}`}>
              <Icon className="text-[#BE185D]" size={20} aria-hidden="true" />
              <p className="type-copy mt-3 font-semibold">{label}</p>
              <p className="type-stat-value mt-1 text-[#111827]">
                {loading ? "—" : value}
              </p>
            </Card>
          ))}
        </section>

        {/* Main Workspace */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Provisioning Forms */}
          <section className="lg:col-span-5">
            <Card className="overflow-hidden">
              <div
                role="tablist"
                aria-label="Provisioning forms"
                className="grid grid-cols-2 border-b border-gray-200 bg-[#FAFAFC]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "office"}
                  onClick={() => setActiveTab("office")}
                  className={`flex min-h-12 items-center justify-center gap-2 border-b-2 px-4 text-sm font-semibold transition ${
                    activeTab === "office"
                      ? "border-[#BE185D] bg-white text-[#BE185D]"
                      : "border-transparent text-gray-600 hover:text-[#111827]"
                  }`}
                >
                  <Plus size={16} aria-hidden="true" />
                  Create Office
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "manager"}
                  onClick={() => setActiveTab("manager")}
                  className={`flex min-h-12 items-center justify-center gap-2 border-b-2 px-4 text-sm font-semibold transition ${
                    activeTab === "manager"
                      ? "border-[#BE185D] bg-white text-[#BE185D]"
                      : "border-transparent text-gray-600 hover:text-[#111827]"
                  }`}
                >
                  <UserPlus size={16} aria-hidden="true" />
                  Create Manager
                </button>
              </div>

              {activeTab === "office" ? (
                <form
                  onSubmit={(event) => void handleCreateOffice(event)}
                  className="space-y-4 p-6"
                >
                  <div>
                    <label
                      htmlFor="office-name"
                      className="type-label mb-1.5 block"
                    >
                      Office Name
                    </label>
                    <TextInput
                      id="office-name"
                      value={officeName}
                      onChange={(event) => setOfficeName(event.target.value)}
                      placeholder="e.g. Addis Ababa Bole Center"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="office-code"
                      className="type-label mb-1.5 block"
                    >
                      Office Code
                    </label>
                    <TextInput
                      id="office-code"
                      value={officeCode}
                      onChange={(event) =>
                        setOfficeCode(event.target.value.toUpperCase())
                      }
                      placeholder="e.g. AA-NID-02"
                      helperText="Used in QR links (/c/AA-NID-02). Letters, numbers, hyphens."
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="office-location"
                      className="type-label mb-1.5 block"
                    >
                      City / Location
                    </label>
                    <TextInput
                      id="office-location"
                      value={officeLocation}
                      onChange={(event) =>
                        setOfficeLocation(event.target.value)
                      }
                      placeholder="e.g. Bole Sub-City, Addis Ababa"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="office-timezone"
                      className="type-label mb-1.5 block"
                    >
                      Timezone
                    </label>
                    <select
                      id="office-timezone"
                      value={officeTimezone}
                      onChange={(event) =>
                        setOfficeTimezone(event.target.value)
                      }
                      className="min-h-12 w-full rounded-lg border border-gray-200 bg-white px-4 text-base text-[#111827] outline-none transition hover:border-pink-300 focus:border-[#BE185D] focus:ring-2 focus:ring-pink-200"
                    >
                      {TIMEZONES.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </select>
                  </div>

                  <Button
                    type="submit"
                    disabled={
                      busyKey === "create-office" ||
                      !officeName.trim() ||
                      !officeCode.trim() ||
                      !officeLocation.trim()
                    }
                    className="w-full"
                  >
                    <Plus size={17} aria-hidden="true" />
                    {busyKey === "create-office"
                      ? "Creating Office..."
                      : "Create Office"}
                  </Button>
                </form>
              ) : (
                <form
                  onSubmit={(event) => void handleCreateManager(event)}
                  className="space-y-4 p-6"
                >
                  <div>
                    <label
                      htmlFor="manager-office"
                      className="type-label mb-1.5 block"
                    >
                      Assign to Office
                    </label>
                    <select
                      id="manager-office"
                      value={targetOfficeId}
                      onChange={(event) =>
                        setTargetOfficeId(event.target.value)
                      }
                      disabled={totalOffices === 0}
                      className="min-h-12 w-full rounded-lg border border-gray-200 bg-white px-4 text-base text-[#111827] outline-none transition hover:border-pink-300 focus:border-[#BE185D] focus:ring-2 focus:ring-pink-200"
                    >
                      {overview?.offices.map((office) => (
                        <option key={office.id} value={office.id}>
                          {office.name} ({office.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="manager-name"
                      className="type-label mb-1.5 block"
                    >
                      Manager Full Name
                    </label>
                    <TextInput
                      id="manager-name"
                      value={managerName}
                      onChange={(event) => setManagerName(event.target.value)}
                      placeholder="e.g. Hanna Tesfaye"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="manager-email"
                      className="type-label mb-1.5 block"
                    >
                      Login Email
                    </label>
                    <TextInput
                      id="manager-email"
                      type="email"
                      value={managerEmail}
                      onChange={(event) => setManagerEmail(event.target.value)}
                      placeholder="hanna@yeroomind.gov.et"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="manager-password"
                      className="type-label mb-1.5 block"
                    >
                      Initial Password
                    </label>
                    <div className="relative">
                      <TextInput
                        id="manager-password"
                        type={showPassword ? "text" : "password"}
                        value={managerPassword}
                        onChange={(event) =>
                          setManagerPassword(event.target.value)
                        }
                        placeholder="Minimum 6 characters"
                        className="pr-11"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((current) => !current)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-gray-500 transition hover:bg-gray-100 hover:text-[#111827]"
                      >
                        {showPassword ? (
                          <EyeOff size={17} />
                        ) : (
                          <Eye size={17} />
                        )}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={
                      busyKey === "create-manager" ||
                      !targetOfficeId ||
                      !managerName.trim() ||
                      !managerEmail.trim() ||
                      managerPassword.length < 6
                    }
                    className="w-full"
                  >
                    <UserPlus size={17} aria-hidden="true" />
                    {busyKey === "create-manager"
                      ? "Creating Manager..."
                      : "Create Office Manager"}
                  </Button>
                </form>
              )}
            </Card>
          </section>

          {/* Right: Offices & Managers Directory */}
          <section className="space-y-4 lg:col-span-7">
            <div className="relative">
              <Search
                size={17}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <label htmlFor="office-search" className="sr-only">
                Search offices or managers
              </label>
              <TextInput
                id="office-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by office name, code, location, or manager..."
                className="pl-10"
              />
            </div>

            {loading ? (
              <Card className="p-8 text-center text-sm text-gray-600">
                Loading offices...
              </Card>
            ) : filteredOffices.length === 0 ? (
              <Card className="p-8 text-center">
                <p className="text-sm font-semibold text-[#111827]">
                  No offices match your search.
                </p>
                <p className="mt-1 text-xs text-gray-600">
                  Create a new office using the form on the left.
                </p>
              </Card>
            ) : (
              <div className="space-y-4">
                {filteredOffices.map((office) => {
                  const officeManagers = managersByOffice.get(office.id) ?? [];
                  return (
                    <Card
                      key={office.id}
                      className={`p-5 ${SECTION_HOVER}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-bold text-[#111827]">
                              {office.name}
                            </h2>
                            <span className="rounded-md border border-pink-200 bg-pink-50 px-2 py-0.5 font-mono text-xs font-semibold text-[#9D174D]">
                              {office.code}
                            </span>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                office.isActive
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                  : "border-gray-200 bg-gray-100 text-gray-700"
                              }`}
                            >
                              {office.isActive ? "Active" : "Inactive"}
                            </span>
                          </div>
                          <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-gray-600">
                            <span className="inline-flex items-center gap-1">
                              <MapPin size={13} aria-hidden="true" />
                              {office.location}
                            </span>
                            <span>{office.timezone}</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            variant="secondary"
                            disabled={busyKey === `office-${office.id}`}
                            onClick={() => void handleToggleOffice(office)}
                            className="min-h-9 px-3 py-1.5 text-xs"
                          >
                            {office.isActive ? "Deactivate" : "Activate"}
                          </Button>
                        </div>
                      </div>

                      <div className="mt-4 border-t border-gray-100 pt-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                            Office Managers ({officeManagers.length})
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setTargetOfficeId(office.id);
                              setActiveTab("manager");
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#BE185D] hover:underline"
                          >
                            <UserPlus size={13} aria-hidden="true" />
                            Assign Manager
                          </button>
                        </div>

                        {officeManagers.length === 0 ? (
                          <p className="mt-2 rounded-lg border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                            No manager assigned yet. Click &ldquo;Assign
                            Manager&rdquo; to create credentials.
                          </p>
                        ) : (
                          <ul className="mt-2 space-y-2">
                            {officeManagers.map((manager) => (
                              <li
                                key={manager.id}
                                className="rounded-xl border border-gray-200 bg-[#FAFAFC] px-3.5 py-2.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                      <p className="text-sm font-semibold text-[#111827]">
                                        {manager.name}
                                      </p>
                                      <span
                                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                          manager.isActive
                                            ? "bg-emerald-100 text-emerald-800"
                                            : "bg-gray-200 text-gray-700"
                                        }`}
                                      >
                                        {manager.isActive
                                          ? "Active"
                                          : "Suspended"}
                                      </span>
                                    </div>
                                    <p className="text-xs text-gray-600">
                                      {manager.email}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setResetUserId(
                                          resetUserId === manager.id
                                            ? null
                                            : manager.id,
                                        );
                                        setResetPasswordValue("");
                                      }}
                                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-semibold text-gray-700 transition hover:border-pink-300 hover:text-[#BE185D]"
                                    >
                                      <KeyRound size={13} aria-hidden="true" />
                                      Reset Password
                                    </button>
                                    <button
                                      type="button"
                                      disabled={
                                        busyKey === `manager-${manager.id}`
                                      }
                                      onClick={() =>
                                        void handleToggleManager(manager)
                                      }
                                      className="inline-flex min-h-8 items-center rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-semibold text-gray-700 transition hover:border-pink-300 hover:text-[#BE185D]"
                                    >
                                      {manager.isActive
                                        ? "Suspend"
                                        : "Activate"}
                                    </button>
                                  </div>
                                </div>

                                {resetUserId === manager.id && (
                                  <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-gray-200 pt-2.5">
                                    <div className="min-w-48 flex-1">
                                      <TextInput
                                        type="text"
                                        value={resetPasswordValue}
                                        onChange={(event) =>
                                          setResetPasswordValue(
                                            event.target.value,
                                          )
                                        }
                                        placeholder="New password (min 6 chars)"
                                        className="min-h-9 text-sm"
                                      />
                                    </div>
                                    <Button
                                      type="button"
                                      disabled={
                                        busyKey === `reset-${manager.id}` ||
                                        resetPasswordValue.length < 6
                                      }
                                      onClick={() =>
                                        void handleResetPassword(manager.id)
                                      }
                                      className="min-h-9 px-3 py-1.5 text-xs"
                                    >
                                      Save
                                    </Button>
                                  </div>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
