import { useMemo, useState } from "react";
import {
  Eye,
  EyeOff,
  KeyRound,
  Search,
  Shield,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import {
  createOfficeStaff,
  resetOfficeStaffPassword,
  setOfficeStaffActive,
} from "../../api/managerApi";
import type { OfficeStaffRole, StaffUser } from "@shared/types/auth";
import Button from "@shared/components/common/Button";
import Card from "@shared/components/common/Card";
import TextInput from "@shared/components/common/TextInput";
import { extractErrorMessage } from "@shared/utils/errorMessage";
import { SECTION_HOVER } from "@shared/utils/styles";

interface ManagerStaffSectionProps {
  officeId: string;
  officeCode: string;
  staff: StaffUser[];
  onStaffChanged: () => Promise<void>;
  onNotice: (notice: { title: string; detail?: string }) => void;
  onError: (message: string | null) => void;
}

type StaffRoleFilter = "ALL" | OfficeStaffRole;

const ROLE_LABELS: Record<OfficeStaffRole, string> = {
  SUPERVISOR: "Supervisor",
  BOOTH_OFFICER: "Booth Officer",
};

function formatRoleLabel(role: StaffUser["role"]): string {
  if (role === "SUPERVISOR") return "Supervisor";
  if (role === "BOOTH_OFFICER") return "Booth Officer";
  return role;
}

export default function ManagerStaffSection({
  officeId,
  officeCode,
  staff,
  onStaffChanged,
  onNotice,
  onError,
}: ManagerStaffSectionProps) {
  const [role, setRole] = useState<OfficeStaffRole>("BOOTH_OFFICER");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<StaffRoleFilter>("ALL");
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");

  const filteredStaff = useMemo(() => {
    const term = query.trim().toLowerCase();
    return staff.filter((member) => {
      if (roleFilter !== "ALL" && member.role !== roleFilter) {
        return false;
      }
      if (!term) return true;
      return (
        member.name.toLowerCase().includes(term) ||
        member.email.toLowerCase().includes(term) ||
        formatRoleLabel(member.role).toLowerCase().includes(term)
      );
    });
  }, [query, roleFilter, staff]);

  async function handleCreateStaff(event: React.FormEvent) {
    event.preventDefault();
    setBusyKey("create-staff");
    onError(null);
    const assignedPassword = password;

    try {
      const created = await createOfficeStaff(officeId, {
        name,
        email,
        password: assignedPassword,
        role,
      });
      await onStaffChanged();
      setName("");
      setEmail("");
      setPassword("");
      onNotice({
        title: `${formatRoleLabel(created.role)} "${created.name}" created for ${officeCode}.`,
        detail: `Login credentials: ${created.email} / ${assignedPassword}`,
      });
    } catch (actionError) {
      onError(
        extractErrorMessage(actionError, "Could not create staff account."),
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleActive(member: StaffUser) {
    setBusyKey(`toggle-${member.id}`);
    onError(null);
    try {
      const updated = await setOfficeStaffActive(
        officeId,
        member.id,
        !member.isActive,
      );
      await onStaffChanged();
      onNotice({
        title: `${updated.name} is now ${updated.isActive ? "Active" : "Suspended"}.`,
        detail: updated.isActive
          ? "They can sign in at /login."
          : "Access revoked and any assigned booth was unassigned.",
      });
    } catch (actionError) {
      onError(
        extractErrorMessage(actionError, "Could not update staff status."),
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleResetPassword(member: StaffUser) {
    setBusyKey(`reset-${member.id}`);
    onError(null);
    const nextPassword = resetPasswordValue;
    try {
      const updated = await resetOfficeStaffPassword(
        officeId,
        member.id,
        nextPassword,
      );
      setResetUserId(null);
      setResetPasswordValue("");
      await onStaffChanged();
      onNotice({
        title: `Password updated for ${updated.name}.`,
        detail: `Email: ${updated.email}`,
      });
    } catch (actionError) {
      onError(
        extractErrorMessage(actionError, "Could not reset staff password."),
      );
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Create Supervisor or Booth Officer */}
      <section className="lg:col-span-5">
        <Card className={`overflow-hidden ${SECTION_HOVER}`}>
          <div className="border-b border-gray-200 px-6 py-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
              <UserPlus size={18} className="text-[#BE185D]" aria-hidden="true" />
              Add Office Staff
            </h2>
            <p className="mt-1 text-xs text-gray-600">
              Create Supervisors and Booth Officers scoped to {officeCode}.
            </p>
          </div>

          <form
            onSubmit={(event) => void handleCreateStaff(event)}
            className="space-y-4 p-6"
          >
            <div>
              <span className="type-label mb-1.5 block">Staff Role</span>
              <div className="grid grid-cols-2 gap-2">
                {(["BOOTH_OFFICER", "SUPERVISOR"] as const).map((option) => {
                  const selected = role === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setRole(option)}
                      aria-pressed={selected}
                      className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition ${
                        selected
                          ? "border-[#BE185D] bg-pink-50 text-[#9D174D]"
                          : "border-gray-200 bg-white text-gray-700 hover:border-pink-300"
                      }`}
                    >
                      {option === "SUPERVISOR" ? (
                        <Shield size={15} aria-hidden="true" />
                      ) : (
                        <UserCheck size={15} aria-hidden="true" />
                      )}
                      {ROLE_LABELS[option]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="staff-name" className="type-label mb-1.5 block">
                Full Name
              </label>
              <TextInput
                id="staff-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Dawit Kebede"
              />
            </div>

            <div>
              <label htmlFor="staff-email" className="type-label mb-1.5 block">
                Login Email
              </label>
              <TextInput
                id="staff-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="dawit@yeroomind.gov.et"
              />
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="type-label mb-1.5 block"
              >
                Initial Password
              </label>
              <div className="relative">
                <TextInput
                  id="staff-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Minimum 6 characters"
                  className="pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-gray-500 transition hover:bg-gray-100 hover:text-[#111827]"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={
                busyKey === "create-staff" ||
                !name.trim() ||
                !email.trim() ||
                password.length < 6
              }
              className="w-full"
            >
              <UserPlus size={17} aria-hidden="true" />
              {busyKey === "create-staff"
                ? "Creating Staff..."
                : `Create ${ROLE_LABELS[role]}`}
            </Button>
          </form>
        </Card>
      </section>

      {/* Right: Office Staff Directory */}
      <section className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <Search
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <label htmlFor="staff-search" className="sr-only">
              Search office staff
            </label>
            <TextInput
              id="staff-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by staff name or email..."
              className="pl-10"
            />
          </div>

          <div
            role="group"
            aria-label="Filter staff by role"
            className="flex items-center rounded-lg border border-gray-200 bg-white p-1"
          >
            {(
              [
                { id: "ALL", label: "All" },
                { id: "SUPERVISOR", label: "Supervisors" },
                { id: "BOOTH_OFFICER", label: "Officers" },
              ] as const
            ).map((filterOption) => {
              const active = roleFilter === filterOption.id;
              return (
                <button
                  key={filterOption.id}
                  type="button"
                  onClick={() => setRoleFilter(filterOption.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#BE185D] text-white"
                      : "text-gray-600 hover:text-[#111827]"
                  }`}
                >
                  {filterOption.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredStaff.length === 0 ? (
          <Card className="p-8 text-center">
            <Users
              size={28}
              className="mx-auto text-gray-400"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-semibold text-[#111827]">
              {staff.length === 0
                ? "No Supervisors or Booth Officers assigned yet"
                : "No staff accounts match your filter"}
            </p>
            <p className="mt-1 text-xs text-gray-600">
              {staff.length === 0
                ? "Use the form on the left to add your office team."
                : "Try clearing the search input or switching the role filter."}
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredStaff.map((member) => (
              <Card key={member.id} className={`p-4 ${SECTION_HOVER}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[#111827]">
                        {member.name}
                      </p>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          member.role === "SUPERVISOR"
                            ? "border border-pink-200 bg-pink-50 text-[#9D174D]"
                            : "border border-slate-200 bg-slate-100 text-slate-700"
                        }`}
                      >
                        {formatRoleLabel(member.role)}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          member.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-gray-200 text-gray-700"
                        }`}
                      >
                        {member.isActive ? "Active" : "Suspended"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-gray-600">
                      {member.email}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResetUserId(
                          resetUserId === member.id ? null : member.id,
                        );
                        setResetPasswordValue("");
                      }}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-700 transition hover:border-pink-300 hover:text-[#BE185D]"
                    >
                      <KeyRound size={13} aria-hidden="true" />
                      Reset Password
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `toggle-${member.id}`}
                      onClick={() => void handleToggleActive(member)}
                      className="inline-flex min-h-9 items-center rounded-lg border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-700 transition hover:border-pink-300 hover:text-[#BE185D] disabled:opacity-50"
                    >
                      {busyKey === `toggle-${member.id}`
                        ? "Saving..."
                        : member.isActive
                          ? "Suspend"
                          : "Activate"}
                    </button>
                  </div>
                </div>

                {resetUserId === member.id && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-200 pt-3">
                    <div className="min-w-48 flex-1">
                      <label
                        htmlFor={`reset-pw-${member.id}`}
                        className="sr-only"
                      >
                        New password for {member.name}
                      </label>
                      <TextInput
                        id={`reset-pw-${member.id}`}
                        type="text"
                        value={resetPasswordValue}
                        onChange={(event) =>
                          setResetPasswordValue(event.target.value)
                        }
                        placeholder="New password (min 6 characters)"
                        className="min-h-9 text-sm"
                      />
                    </div>
                    <Button
                      type="button"
                      disabled={
                        busyKey === `reset-${member.id}` ||
                        resetPasswordValue.length < 6
                      }
                      onClick={() => void handleResetPassword(member)}
                      className="min-h-9 px-3 py-1.5 text-xs"
                    >
                      {busyKey === `reset-${member.id}` ? "Saving..." : "Save"}
                    </Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
