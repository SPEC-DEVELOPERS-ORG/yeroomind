import { useMemo, useState } from "react";
import {
  Clock,
  Edit3,
  FileText,
  Layers,
  Plus,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  createOfficeService,
  setOfficeServiceStatus,
  updateOfficeService,
} from "../../api/managerApi";
import type { Service, ServiceStatus } from "@shared/types/service";
import Button from "@shared/components/common/Button";
import Card from "@shared/components/common/Card";
import TextInput from "@shared/components/common/TextInput";
import { extractErrorMessage } from "@shared/utils/errorMessage";
import { SECTION_HOVER, statusTone } from "@shared/utils/styles";

interface ManagerServicesSectionProps {
  officeId: string;
  officeCode: string;
  services: Service[];
  onServicesChanged: () => Promise<void>;
  onNotice: (notice: { title: string; detail?: string }) => void;
  onError: (message: string | null) => void;
}

type StatusFilter = "ALL" | ServiceStatus;

interface ServiceTemplatePreset {
  prefix: string;
  name: string;
  dailyCap: number;
  defaultDurationMins: number;
  requiredDocs: string[];
}

interface ServiceEditDraft {
  name: string;
  prefix: string;
  dailyCap: string;
  defaultDurationMins: string;
  requiredDocs: string;
}

const SERVICE_STATUSES: readonly ServiceStatus[] = [
  "OPEN",
  "PAUSED",
  "CLOSED",
];

const SERVICE_PRESETS: readonly ServiceTemplatePreset[] = [
  {
    prefix: "NID",
    name: "New Biometric Enrollment",
    dailyCap: 150,
    defaultDurationMins: 8,
    requiredDocs: [
      "Existing ID (Kebele or National ID)",
      "Birth certificate",
      "Residency proof",
    ],
  },
  {
    prefix: "PKP",
    name: "Printed ID Card Pickup",
    dailyCap: 200,
    defaultDurationMins: 5,
    requiredDocs: ["Claim slip", "Kebele ID"],
  },
  {
    prefix: "UPD",
    name: "Demographic Update",
    dailyCap: 90,
    defaultDurationMins: 7,
    requiredDocs: ["Existing National ID", "Supporting legal document"],
  },
  {
    prefix: "REP",
    name: "Card Re-Issuance / Lost ID",
    dailyCap: 60,
    defaultDurationMins: 10,
    requiredDocs: ["Police loss report or damaged card", "Kebele ID"],
  },
  {
    prefix: "PRI",
    name: "Priority / Assisted Track",
    dailyCap: 45,
    defaultDurationMins: 6,
    requiredDocs: [
      "Priority eligibility ID or medical letter",
      "Supporting ID",
    ],
  },
];

function parseRequiredDocs(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function ManagerServicesSection({
  officeId,
  officeCode,
  services,
  onServicesChanged,
  onNotice,
  onError,
}: ManagerServicesSectionProps) {
  // Create form state
  const [name, setName] = useState("");
  const [prefix, setPrefix] = useState("");
  const [dailyCap, setDailyCap] = useState("150");
  const [defaultDurationMins, setDefaultDurationMins] = useState("8");
  const [requiredDocsRaw, setRequiredDocsRaw] = useState("");
  const [status, setStatus] = useState<ServiceStatus>("OPEN");

  // Directory filters & inline edit state
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<ServiceEditDraft | null>(null);

  const filteredServices = useMemo(() => {
    const term = query.trim().toLowerCase();
    return services.filter((service) => {
      if (statusFilter !== "ALL" && service.status !== statusFilter) {
        return false;
      }
      if (!term) return true;
      return (
        service.name.toLowerCase().includes(term) ||
        service.prefix.toLowerCase().includes(term) ||
        service.requiredDocs.some((doc) => doc.toLowerCase().includes(term))
      );
    });
  }, [query, services, statusFilter]);

  function applyPreset(preset: ServiceTemplatePreset) {
    setName(preset.name);
    setPrefix(preset.prefix);
    setDailyCap(String(preset.dailyCap));
    setDefaultDurationMins(String(preset.defaultDurationMins));
    setRequiredDocsRaw(preset.requiredDocs.join("\n"));
    setStatus("OPEN");
  }

  async function handleCreateService(event: React.FormEvent) {
    event.preventDefault();
    setBusyKey("create-service");
    onError(null);

    try {
      const created = await createOfficeService(officeId, {
        name,
        prefix: prefix.trim().toUpperCase(),
        dailyCap: Number(dailyCap),
        defaultDurationMins: Number(defaultDurationMins),
        requiredDocs: parseRequiredDocs(requiredDocsRaw),
        status,
      });
      await onServicesChanged();
      setName("");
      setPrefix("");
      setDailyCap("150");
      setDefaultDurationMins("8");
      setRequiredDocsRaw("");
      setStatus("OPEN");
      onNotice({
        title: `Service "${created.name}" (${created.prefix}) created for ${officeCode}.`,
        detail: `Cap: ${created.dailyCap}/day · ${created.defaultDurationMins} min · Status: ${created.status}`,
      });
    } catch (actionError) {
      onError(extractErrorMessage(actionError, "Could not create service."));
    } finally {
      setBusyKey(null);
    }
  }

  function startEditing(service: Service) {
    setEditingId(service.id);
    setEditDraft({
      name: service.name,
      prefix: service.prefix,
      dailyCap: String(service.dailyCap),
      defaultDurationMins: String(service.defaultDurationMins),
      requiredDocs: service.requiredDocs.join("\n"),
    });
  }

  function cancelEditing() {
    setEditingId(null);
    setEditDraft(null);
  }

  async function handleSaveEdit(serviceId: string) {
    if (!editDraft) return;
    setBusyKey(`edit-${serviceId}`);
    onError(null);

    try {
      const updated = await updateOfficeService(officeId, serviceId, {
        name: editDraft.name,
        prefix: editDraft.prefix.trim().toUpperCase(),
        dailyCap: Number(editDraft.dailyCap),
        defaultDurationMins: Number(editDraft.defaultDurationMins),
        requiredDocs: parseRequiredDocs(editDraft.requiredDocs),
      });
      await onServicesChanged();
      cancelEditing();
      onNotice({
        title: `Updated "${updated.name}" (${updated.prefix}).`,
        detail: `Cap: ${updated.dailyCap}/day · ${updated.defaultDurationMins} min · ${updated.requiredDocs.length} required items`,
      });
    } catch (actionError) {
      onError(extractErrorMessage(actionError, "Could not update service."));
    } finally {
      setBusyKey(null);
    }
  }

  async function handleChangeStatus(
    service: Service,
    nextStatus: ServiceStatus,
  ) {
    if (service.status === nextStatus) return;
    setBusyKey(`status-${service.id}`);
    onError(null);

    try {
      const updated = await setOfficeServiceStatus(
        officeId,
        service.id,
        nextStatus,
      );
      await onServicesChanged();
      onNotice({
        title: `${updated.name} (${updated.prefix}) is now ${updated.status}.`,
      });
    } catch (actionError) {
      onError(
        extractErrorMessage(actionError, "Could not update service status."),
      );
    } finally {
      setBusyKey(null);
    }
  }

  const parsedCreateDocs = parseRequiredDocs(requiredDocsRaw);
  const canSubmitCreate =
    busyKey !== "create-service" &&
    name.trim().length >= 2 &&
    prefix.trim().length >= 2 &&
    Number.isInteger(Number(dailyCap)) &&
    Number(dailyCap) >= 0 &&
    Number.isFinite(Number(defaultDurationMins)) &&
    Number(defaultDurationMins) >= 1 &&
    parsedCreateDocs.length > 0;

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Create Service Form */}
      <section className="lg:col-span-5">
        <Card className={`overflow-hidden ${SECTION_HOVER}`}>
          <div className="border-b border-gray-200 px-6 py-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#111827]">
              <Plus size={18} className="text-[#BE185D]" aria-hidden="true" />
              Add Office Service
            </h2>
            <p className="mt-1 text-xs text-gray-600">
              Configure dynamic services offered at {officeCode} (enrollment,
              pickup, updates, replacements, or priority tracks).
            </p>
          </div>

          <form
            onSubmit={(event) => void handleCreateService(event)}
            className="space-y-4 p-6"
          >
            <div>
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-gray-600">
                <Sparkles
                  size={13}
                  className="text-[#BE185D]"
                  aria-hidden="true"
                />
                Quick presets
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SERVICE_PRESETS.map((preset) => (
                  <button
                    key={preset.prefix}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="rounded-md border border-gray-200 bg-[#FAFAFC] px-2.5 py-1 text-xs font-semibold text-gray-700 transition hover:border-pink-300 hover:bg-pink-50 hover:text-[#9D174D]"
                  >
                    {preset.prefix} · {preset.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="service-name"
                className="type-label mb-1.5 block"
              >
                Service Name
              </label>
              <TextInput
                id="service-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Printed ID Card Pickup"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="service-prefix"
                  className="type-label mb-1.5 block"
                >
                  Prefix
                </label>
                <TextInput
                  id="service-prefix"
                  value={prefix}
                  onChange={(event) =>
                    setPrefix(event.target.value.toUpperCase())
                  }
                  placeholder="PKP"
                  maxLength={6}
                  className="font-mono uppercase"
                />
              </div>

              <div>
                <label
                  htmlFor="service-cap"
                  className="type-label mb-1.5 block"
                >
                  Daily Cap
                </label>
                <TextInput
                  id="service-cap"
                  type="number"
                  min={0}
                  step={1}
                  value={dailyCap}
                  onChange={(event) => setDailyCap(event.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="service-duration"
                  className="type-label mb-1.5 block"
                >
                  Mins / Citizen
                </label>
                <TextInput
                  id="service-duration"
                  type="number"
                  min={1}
                  step={1}
                  value={defaultDurationMins}
                  onChange={(event) =>
                    setDefaultDurationMins(event.target.value)
                  }
                />
              </div>
            </div>

            <div>
              <span className="type-label mb-1.5 block">Initial Status</span>
              <div className="grid grid-cols-3 gap-2">
                {SERVICE_STATUSES.map((option) => {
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

            <div>
              <label
                htmlFor="service-docs"
                className="type-label mb-1.5 block"
              >
                Required Documents / Items
              </label>
              <textarea
                id="service-docs"
                rows={3}
                value={requiredDocsRaw}
                onChange={(event) => setRequiredDocsRaw(event.target.value)}
                placeholder={"Claim slip\nKebele ID"}
                className="w-full rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm text-[#111827] outline-none transition placeholder:text-gray-500 hover:border-pink-300 focus:border-[#BE185D] focus:ring-2 focus:ring-pink-200"
              />
              <p className="mt-1 text-xs text-gray-500">
                Separate multiple documents by new line or comma.
              </p>
            </div>

            <Button
              type="submit"
              disabled={!canSubmitCreate}
              className="w-full"
            >
              <Plus size={17} aria-hidden="true" />
              {busyKey === "create-service"
                ? "Creating Service..."
                : "Create Service"}
            </Button>
          </form>
        </Card>
      </section>

      {/* Right: Office Services Directory */}
      <section className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1">
            <Search
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <label htmlFor="service-search" className="sr-only">
              Search office services
            </label>
            <TextInput
              id="service-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by service name, prefix, or document..."
              className="pl-10"
            />
          </div>

          <div
            role="group"
            aria-label="Filter services by status"
            className="flex items-center rounded-lg border border-gray-200 bg-white p-1"
          >
            {(["ALL", ...SERVICE_STATUSES] as const).map((filterOption) => {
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

        {filteredServices.length === 0 ? (
          <Card className="p-8 text-center">
            <Layers
              size={28}
              className="mx-auto text-gray-400"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-semibold text-[#111827]">
              {services.length === 0
                ? "No services configured yet"
                : "No services match your filter"}
            </p>
            <p className="mt-1 text-xs text-gray-600">
              {services.length === 0
                ? "Pick a quick preset or add a custom service on the left."
                : "Try clearing the search query or changing the status filter."}
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredServices.map((service) => {
              const isEditing = editingId === service.id && editDraft !== null;
              return (
                <Card key={service.id} className={`p-5 ${SECTION_HOVER}`}>
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#111827]">
                          Edit Service · {service.prefix}
                        </p>
                        <button
                          type="button"
                          onClick={cancelEditing}
                          aria-label="Cancel editing service"
                          className="grid size-8 place-items-center rounded-lg border border-gray-200 text-gray-600 transition hover:border-pink-300 hover:text-[#BE185D]"
                        >
                          <X size={15} />
                        </button>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-3">
                        <div className="sm:col-span-2">
                          <label
                            htmlFor={`edit-name-${service.id}`}
                            className="type-label mb-1 block"
                          >
                            Service Name
                          </label>
                          <TextInput
                            id={`edit-name-${service.id}`}
                            value={editDraft.name}
                            onChange={(event) =>
                              setEditDraft({
                                ...editDraft,
                                name: event.target.value,
                              })
                            }
                            className="min-h-10 text-sm"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`edit-prefix-${service.id}`}
                            className="type-label mb-1 block"
                          >
                            Prefix
                          </label>
                          <TextInput
                            id={`edit-prefix-${service.id}`}
                            value={editDraft.prefix}
                            onChange={(event) =>
                              setEditDraft({
                                ...editDraft,
                                prefix: event.target.value.toUpperCase(),
                              })
                            }
                            maxLength={6}
                            className="min-h-10 font-mono text-sm uppercase"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor={`edit-cap-${service.id}`}
                            className="type-label mb-1 block"
                          >
                            Daily Cap
                          </label>
                          <TextInput
                            id={`edit-cap-${service.id}`}
                            type="number"
                            min={0}
                            step={1}
                            value={editDraft.dailyCap}
                            onChange={(event) =>
                              setEditDraft({
                                ...editDraft,
                                dailyCap: event.target.value,
                              })
                            }
                            className="min-h-10 text-sm"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`edit-duration-${service.id}`}
                            className="type-label mb-1 block"
                          >
                            Default Duration (mins)
                          </label>
                          <TextInput
                            id={`edit-duration-${service.id}`}
                            type="number"
                            min={1}
                            step={1}
                            value={editDraft.defaultDurationMins}
                            onChange={(event) =>
                              setEditDraft({
                                ...editDraft,
                                defaultDurationMins: event.target.value,
                              })
                            }
                            className="min-h-10 text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor={`edit-docs-${service.id}`}
                          className="type-label mb-1 block"
                        >
                          Required Documents / Items
                        </label>
                        <textarea
                          id={`edit-docs-${service.id}`}
                          rows={2}
                          value={editDraft.requiredDocs}
                          onChange={(event) =>
                            setEditDraft({
                              ...editDraft,
                              requiredDocs: event.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-sm text-[#111827] outline-none transition hover:border-pink-300 focus:border-[#BE185D] focus:ring-2 focus:ring-pink-200"
                        />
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
                            busyKey === `edit-${service.id}` ||
                            !editDraft.name.trim() ||
                            !editDraft.prefix.trim() ||
                            parseRequiredDocs(editDraft.requiredDocs).length ===
                              0
                          }
                          onClick={() => void handleSaveEdit(service.id)}
                          className="min-h-9 px-4 py-1.5 text-xs"
                        >
                          {busyKey === `edit-${service.id}`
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
                            <span className="rounded-md bg-[#111827] px-2 py-0.5 font-mono text-xs font-bold text-white">
                              {service.prefix}
                            </span>
                            <h3 className="text-base font-bold text-[#111827]">
                              {service.name}
                            </h3>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusTone(service.status)}`}
                            >
                              {service.status}
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-600">
                            <span className="inline-flex items-center gap-1">
                              <Users size={13} aria-hidden="true" />
                              Daily cap:{" "}
                              <strong className="font-mono text-[#111827]">
                                {service.dailyCap}
                              </strong>
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock size={13} aria-hidden="true" />
                              Duration:{" "}
                              <strong className="font-mono text-[#111827]">
                                {service.defaultDurationMins} min
                              </strong>
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => startEditing(service)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-700 transition hover:border-pink-300 hover:text-[#BE185D]"
                        >
                          <Edit3 size={13} aria-hidden="true" />
                          Edit
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap items-start justify-between gap-3 border-t border-gray-200 pt-3">
                        <div className="min-w-0 flex-1">
                          <p className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                            <FileText size={12} aria-hidden="true" />
                            Required Documents
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {service.requiredDocs.map((doc) => (
                              <span
                                key={doc}
                                className="rounded-md border border-gray-200 bg-[#FAFAFC] px-2.5 py-1 text-xs font-medium text-gray-700"
                              >
                                {doc}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div
                          role="group"
                          aria-label={`Set status for ${service.name}`}
                          className="flex shrink-0 items-center gap-1.5"
                        >
                          {SERVICE_STATUSES.map((nextStatus) => {
                            const isCurrent = service.status === nextStatus;
                            return (
                              <button
                                key={nextStatus}
                                type="button"
                                disabled={
                                  isCurrent ||
                                  busyKey === `status-${service.id}`
                                }
                                onClick={() =>
                                  void handleChangeStatus(service, nextStatus)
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
