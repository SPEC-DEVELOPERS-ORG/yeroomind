import { useMemo, useState } from "react";
import {
  Edit3,
  Hash,
  Layers,
  MonitorCheck,
  Plus,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import {
  createOfficeBooth,
  setOfficeBoothStatus,
  updateOfficeBooth,
} from "../../api/managerApi";
import type { StaffUser } from "@shared/types/auth";
import type { Booth, BoothStatus } from "@shared/types/booth";
import type { Service } from "@shared/types/service";
import Button from "@shared/components/common/Button";
import Card from "@shared/components/common/Card";
import TextInput from "@shared/components/common/TextInput";
import { extractErrorMessage } from "@shared/utils/errorMessage";
import { SECTION_HOVER, statusTone } from "@shared/utils/styles";

interface ManagerBoothsSectionProps {
  officeId: string;
  officeCode: string;
  booths: Booth[];
  services: Service[];
  staff: StaffUser[];
  onBoothsChanged: () => Promise<void>;
  onNotice: (notice: { title: string; detail?: string }) => void;
  onError: (message: string | null) => void;
}

type BoothStatusFilter = "ALL" | BoothStatus;

interface BoothEditDraft {
  label: string;
  boothNumber: string;
  serviceId: string;
  assignedOfficerId: string;
}

const BOOTH_STATUSES: readonly BoothStatus[] = ["ACTIVE", "PAUSED", "CLOSED"];

function displayBoothName(booth: Booth): string {
  return booth.label?.trim() || `Booth ${String(booth.boothNumber).padStart(2, "0")}`;
}

export default function ManagerBoothsSection({
  officeId,
  officeCode,
  booths,
  services,
  staff,
  onBoothsChanged,
  onNotice,
  onError,
}: ManagerBoothsSectionProps) {
  // Create form state
  const [label, setLabel] = useState("");
  const [boothNumberRaw, setBoothNumberRaw] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [assignedOfficerId, setAssignedOfficerId] = useState("");
  const [status, setStatus] = useState<BoothStatus>("ACTIVE");

  // Directory filters & inline edit state
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<BoothStatusFilter>("ALL");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<BoothEditDraft | null>(null);

  const activeOfficers = useMemo(
    () =>
      staff.filter(
        (member) => member.role === "BOOTH_OFFICER" && member.isActive,
      ),
    [staff],
  );

  const serviceById = useMemo(
    () => new Map(services.map((service) => [service.id, service])),
    [services],
  );

  const staffById = useMemo(
    () => new Map(staff.map((member) => [member.id, member])),
    [staff],
  );

  const effectiveServiceId =
    serviceId && services.some((item) => item.id === serviceId)
      ? serviceId
      : (services[0]?.id ?? "");

  const effectiveOfficerId =
    assignedOfficerId &&
    activeOfficers.some((officer) => officer.id === assignedOfficerId)
      ? assignedOfficerId
      : "";

  const filteredBooths = useMemo(() => {
    const term = query.trim().toLowerCase();
    return [...booths]
      .sort((a, b) => a.boothNumber - b.boothNumber)
      .filter((booth) => {
        if (statusFilter !== "ALL" && booth.status !== statusFilter) {
          return false;
        }
        if (!term) return true;
        const service = serviceById.get(booth.serviceId);
        const officer = booth.assignedOfficerId
          ? staffById.get(booth.assignedOfficerId)
          : undefined;
        return (
          displayBoothName(booth).toLowerCase().includes(term) ||
          String(booth.boothNumber).includes(term) ||
          (service?.name.toLowerCase().includes(term) ?? false) ||
          (service?.prefix.toLowerCase().includes(term) ?? false) ||
          (officer?.name.toLowerCase().includes(term) ?? false) ||
          (officer?.email.toLowerCase().includes(term) ?? false)
        );
      });
  }, [booths, query, serviceById, staffById, statusFilter]);

  async function handleCreateBooth(event: React.FormEvent) {
    event.preventDefault();
    if (!effectiveServiceId) return;
    setBusyKey("create-booth");
    onError(null);

    const parsedNumber = boothNumberRaw.trim()
      ? Number(boothNumberRaw.trim())
      : undefined;

    try {
      const created = await createOfficeBooth(officeId, {
        label,
        boothNumber: parsedNumber,
        serviceId: effectiveServiceId,
        assignedOfficerId: effectiveOfficerId || null,
        status,
      });
      await onBoothsChanged();
      setLabel("");
      setBoothNumberRaw("");
      setAssignedOfficerId("");
      setStatus("ACTIVE");
      const linkedService = serviceById.get(created.serviceId);
      onNotice({
        title: `${displayBoothName(created)} (#${created.boothNumber}) created for ${officeCode}.`,
        detail: linkedService
          ? `Linked service: ${linkedService.prefix} · ${linkedService.name}`
          : undefined,
      });
    } catch (actionError) {
      onError(extractErrorMessage(actionError, "Could not create booth."));
    } finally {
      setBusyKey(null);
    }
  }

  function startEditing(booth: Booth) {
    setEditingId(booth.id);
    setEditDraft({
      label: displayBoothName(booth),
      boothNumber: String(booth.boothNumber),
      serviceId: booth.serviceId,
      assignedOfficerId: booth.assignedOfficerId ?? "",
    });
  }

  function cancelEditing() {
    setEditingId(null);
    setEditDraft(null);
  }

  async function handleSaveEdit(boothId: string) {
    if (!editDraft) return;
    setBusyKey(`edit-${boothId}`);
    onError(null);

    try {
      const updated = await updateOfficeBooth(officeId, boothId, {
        label: editDraft.label,
        boothNumber: Number(editDraft.boothNumber),
        serviceId: editDraft.serviceId,
        assignedOfficerId: editDraft.assignedOfficerId || null,
      });
      await onBoothsChanged();
      cancelEditing();
      onNotice({
        title: `Updated ${displayBoothName(updated)} (#${updated.boothNumber}).`,
      });
    } catch (actionError) {
      onError(extractErrorMessage(actionError, "Could not update booth."));
    } finally {
      setBusyKey(null);
    }
  }

  async function handleChangeStatus(booth: Booth, nextStatus: BoothStatus) {
    if (booth.status === nextStatus) return;
    setBusyKey(`status-${booth.id}`);
    onError(null);

    try {
      const updated = await setOfficeBoothStatus(
        officeId,
        booth.id,
        nextStatus,
      );
      await onBoothsChanged();
      onNotice({
        title: `${displayBoothName(updated)} is now ${updated.status}.`,
      });
    } catch (actionError) {
      onError(
        extractErrorMessage(actionError, "Could not update booth status."),
      );
    } finally {
      setBusyKey(null);
    }
  }

  const boothNumberValid =
    !boothNumberRaw.trim() ||
    (Number.isInteger(Number(boothNumberRaw)) &&
      Number(boothNumberRaw) >= 1);

  const canSubmitCreate =
    busyKey !== "create-booth" &&
    label.trim().length >= 2 &&
    boothNumberValid &&
    Boolean(effectiveServiceId);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Create Booth / Desk */}
      <section className="lg:col-span-5">
        <Card className={`overflow-hidden ${SECTION_HOVER}`}>
          <div className="border-b border-gray-200 px-6 py-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
              <Plus size={18} className="text-[#BE185D]" aria-hidden="true" />
              Add Booth / Desk
            </h2>
            <p className="mt-1 text-xs text-gray-600">
              Create physical booths or pickup desks in {officeCode}, link a
              service, and assign an officer.
            </p>
          </div>

          <form
            onSubmit={(event) => void handleCreateBooth(event)}
            className="space-y-4 p-6"
          >
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label
                  htmlFor="booth-label"
                  className="type-label mb-1.5 block"
                >
                  Booth / Desk Name
                </label>
                <TextInput
                  id="booth-label"
                  value={label}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder="e.g. Booth 01 or Pickup Desk 1"
                />
              </div>

              <div>
                <label
                  htmlFor="booth-number"
                  className="type-label mb-1.5 block"
                >
                  Station #
                </label>
                <TextInput
                  id="booth-number"
                  type="number"
                  min={1}
                  step={1}
                  value={boothNumberRaw}
                  onChange={(event) => setBoothNumberRaw(event.target.value)}
                  placeholder="Auto"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="booth-service"
                className="type-label mb-1.5 block"
              >
                Linked Service
              </label>
              <select
                id="booth-service"
                value={effectiveServiceId}
                onChange={(event) => setServiceId(event.target.value)}
                disabled={services.length === 0}
                className="min-h-12 w-full rounded-lg border border-gray-200 bg-white px-4 text-sm text-[#111827] outline-none transition hover:border-pink-300 focus:border-[#BE185D] focus:ring-2 focus:ring-pink-200 disabled:opacity-50"
              >
                {services.length === 0 ? (
                  <option value="">No services configured</option>
                ) : (
                  services.map((service) => (
                    <option key={service.id} value={service.id}>
                      [{service.prefix}] {service.name} ({service.status})
                    </option>
                  ))
                )}
              </select>
              {services.length === 0 && (
                <p className="mt-1 text-xs font-medium text-amber-800">
                  Add a service under the Services tab first before creating a
                  booth.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="booth-officer"
                className="type-label mb-1.5 block"
              >
                Assigned Booth Officer
              </label>
              <select
                id="booth-officer"
                value={effectiveOfficerId}
                onChange={(event) => setAssignedOfficerId(event.target.value)}
                className="min-h-12 w-full rounded-lg border border-gray-200 bg-white px-4 text-sm text-[#111827] outline-none transition hover:border-pink-300 focus:border-[#BE185D] focus:ring-2 focus:ring-pink-200"
              >
                <option value="">Unassigned (assign later)</option>
                {activeOfficers.map((officer) => (
                  <option key={officer.id} value={officer.id}>
                    {officer.name} ({officer.email})
                  </option>
                ))}
              </select>
              {activeOfficers.length === 0 && (
                <p className="mt-1 text-xs text-gray-500">
                  No active Booth Officers in this office yet — add one under
                  the Staff tab to assign here.
                </p>
              )}
            </div>

            <div>
              <span className="type-label mb-1.5 block">Initial Status</span>
              <div className="grid grid-cols-3 gap-2">
                {BOOTH_STATUSES.map((option) => {
                  const selected = status === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setStatus(option)}
                      aria-pressed={selected}
                      className={`min-h-10 rounded-lg border px-2 text-xs font-semibold transition ${
                        selected
                          ? "border-[#BE185D] bg-pink-50 text-[#9D174D]"
                          : "border-gray-200 bg-white text-gray-700 hover:border-pink-300"
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button
              type="submit"
              disabled={!canSubmitCreate}
              className="w-full"
            >
              <Plus size={17} aria-hidden="true" />
              {busyKey === "create-booth"
                ? "Creating Booth..."
                : "Create Booth / Desk"}
            </Button>
          </form>
        </Card>
      </section>

      {/* Right: Booths & Desks Directory */}
      <section className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <Search
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <label htmlFor="booth-search" className="sr-only">
              Search booths and desks
            </label>
            <TextInput
              id="booth-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by booth name, station #, service, or officer..."
              className="pl-10"
            />
          </div>

          <div
            role="group"
            aria-label="Filter booths by status"
            className="flex items-center rounded-lg border border-gray-200 bg-white p-1"
          >
            {(["ALL", ...BOOTH_STATUSES] as const).map((filterOption) => {
              const active = statusFilter === filterOption;
              return (
                <button
                  key={filterOption}
                  type="button"
                  onClick={() => setStatusFilter(filterOption)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#BE185D] text-white"
                      : "text-gray-600 hover:text-[#111827]"
                  }`}
                >
                  {filterOption === "ALL" ? "All" : filterOption}
                </button>
              );
            })}
          </div>
        </div>

        {filteredBooths.length === 0 ? (
          <Card className="p-8 text-center">
            <MonitorCheck
              size={28}
              className="mx-auto text-gray-400"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-semibold text-[#111827]">
              {booths.length === 0
                ? "No booths or desks configured yet"
                : "No booths match your filter"}
            </p>
            <p className="mt-1 text-xs text-gray-600">
              {booths.length === 0
                ? "Create a physical station on the left and link it to a service."
                : "Try clearing the search query or changing the status filter."}
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredBooths.map((booth) => {
              const linkedService = serviceById.get(booth.serviceId);
              const assignedOfficer = booth.assignedOfficerId
                ? staffById.get(booth.assignedOfficerId)
                : undefined;
              const isEditing = editingId === booth.id && editDraft !== null;

              return (
                <Card key={booth.id} className={`p-5 ${SECTION_HOVER}`}>
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#111827]">
                          Edit {displayBoothName(booth)}
                        </p>
                        <button
                          type="button"
                          onClick={cancelEditing}
                          aria-label="Cancel editing booth"
                          className="grid size-8 place-items-center rounded-lg border border-gray-200 text-gray-600 transition hover:border-pink-300 hover:text-[#BE185D]"
                        >
                          <X size={15} />
                        </button>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label
                            htmlFor={`edit-booth-label-${booth.id}`}
                            className="type-label mb-1 block"
                          >
                            Booth / Desk Name
                          </label>
                          <TextInput
                            id={`edit-booth-label-${booth.id}`}
                            value={editDraft.label}
                            onChange={(event) =>
                              setEditDraft({
                                ...editDraft,
                                label: event.target.value,
                              })
                            }
                            className="min-h-10 text-sm"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`edit-booth-num-${booth.id}`}
                            className="type-label mb-1 block"
                          >
                            Station #
                          </label>
                          <TextInput
                            id={`edit-booth-num-${booth.id}`}
                            type="number"
                            min={1}
                            step={1}
                            value={editDraft.boothNumber}
                            onChange={(event) =>
                              setEditDraft({
                                ...editDraft,
                                boothNumber: event.target.value,
                              })
                            }
                            className="min-h-10 text-sm"
                          />
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor={`edit-booth-service-${booth.id}`}
                            className="type-label mb-1 block"
                          >
                            Linked Service
                          </label>
                          <select
                            id={`edit-booth-service-${booth.id}`}
                            value={editDraft.serviceId}
                            onChange={(event) =>
                              setEditDraft({
                                ...editDraft,
                                serviceId: event.target.value,
                              })
                            }
                            className="min-h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-[#111827] outline-none transition hover:border-pink-300 focus:border-[#BE185D] focus:ring-2 focus:ring-pink-200"
                          >
                            {services.map((service) => (
                              <option key={service.id} value={service.id}>
                                [{service.prefix}] {service.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-booth-officer-${booth.id}`}
                            className="type-label mb-1 block"
                          >
                            Assigned Booth Officer
                          </label>
                          <select
                            id={`edit-booth-officer-${booth.id}`}
                            value={editDraft.assignedOfficerId}
                            onChange={(event) =>
                              setEditDraft({
                                ...editDraft,
                                assignedOfficerId: event.target.value,
                              })
                            }
                            className="min-h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-[#111827] outline-none transition hover:border-pink-300 focus:border-[#BE185D] focus:ring-2 focus:ring-pink-200"
                          >
                            <option value="">Unassigned</option>
                            {activeOfficers.map((officer) => (
                              <option key={officer.id} value={officer.id}>
                                {officer.name} ({officer.email})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap justify-end gap-2 pt-1">
                        <Button
                          variant="secondary"
                          onClick={cancelEditing}
                          className="min-h-9 px-3 py-1.5 text-xs"
                        >
                          Cancel
                        </Button>
                        <Button
                          disabled={
                            busyKey === `edit-${booth.id}` ||
                            editDraft.label.trim().length < 2 ||
                            !Number.isInteger(Number(editDraft.boothNumber)) ||
                            Number(editDraft.boothNumber) < 1 ||
                            !editDraft.serviceId
                          }
                          onClick={() => void handleSaveEdit(booth.id)}
                          className="min-h-9 px-4 py-1.5 text-xs"
                        >
                          {busyKey === `edit-${booth.id}`
                            ? "Saving..."
                            : "Save Changes"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-0.5 rounded-md bg-[#111827] px-2 py-0.5 font-mono text-xs font-bold text-white">
                              <Hash size={11} aria-hidden="true" />
                              {String(booth.boothNumber).padStart(2, "0")}
                            </span>
                            <h3 className="text-base font-bold text-[#111827]">
                              {displayBoothName(booth)}
                            </h3>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusTone(booth.status)}`}
                            >
                              {booth.status}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => startEditing(booth)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-700 transition hover:border-pink-300 hover:text-[#BE185D]"
                        >
                          <Edit3 size={13} aria-hidden="true" />
                          Edit / Assign
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-3">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-[#FAFAFC] px-2.5 py-1 font-medium text-gray-700">
                            <Layers
                              size={13}
                              className="text-[#BE185D]"
                              aria-hidden="true"
                            />
                            {linkedService
                              ? `[${linkedService.prefix}] ${linkedService.name}`
                              : "Unlinked service"}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-medium ${
                              assignedOfficer
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-amber-200 bg-amber-50 text-amber-900"
                            }`}
                          >
                            <UserCheck size={13} aria-hidden="true" />
                            {assignedOfficer
                              ? assignedOfficer.name
                              : "No officer assigned"}
                          </span>
                        </div>

                        <div
                          role="group"
                          aria-label={`Set status for ${displayBoothName(booth)}`}
                          className="flex shrink-0 items-center gap-1.5"
                        >
                          {BOOTH_STATUSES.map((nextStatus) => {
                            const isCurrent = booth.status === nextStatus;
                            return (
                              <button
                                key={nextStatus}
                                type="button"
                                disabled={
                                  isCurrent || busyKey === `status-${booth.id}`
                                }
                                onClick={() =>
                                  void handleChangeStatus(booth, nextStatus)
                                }
                                className={`min-h-8 rounded-lg border px-2.5 text-xs font-semibold transition ${
                                  isCurrent
                                    ? "border-[#BE185D] bg-pink-50 text-[#9D174D]"
                                    : "border-gray-200 bg-white text-gray-600 hover:border-pink-300 hover:text-[#BE185D] disabled:opacity-50"
                                }`}
                              >
                                {nextStatus}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
