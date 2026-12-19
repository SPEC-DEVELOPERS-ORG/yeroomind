import type { ServiceRequestStatus } from "../types/serviceRequest";

export const SECTION_HOVER =
  "transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md";

export function statusTone(status: string): string {
  if (status === "OPEN" || status === "ACTIVE" || status === "IN_SERVICE") {
    return "bg-emerald-50 text-emerald-800 border border-emerald-200";
  }
  if (status === "PAUSED" || status === "CALLED" || status === "RECALLED") {
    return "bg-amber-50 text-amber-900 border border-amber-200";
  }
  return "bg-gray-100 text-gray-700 border border-gray-200";
}

export const REQUEST_STATUS_META: Record<
  ServiceRequestStatus,
  { label: string; shortLabel: string; tone: string }
> = {
  PENDING: {
    label: "Pending Review",
    shortLabel: "Pending",
    tone: "border-amber-200 bg-amber-50 text-amber-900",
  },
  APPROVED: {
    label: "Approved · Visit 1 Active",
    shortLabel: "Approved (Visit 1)",
    tone: "border-emerald-200 bg-emerald-50 text-emerald-900",
  },
  REJECTED: {
    label: "Rejected",
    shortLabel: "Rejected",
    tone: "border-red-200 bg-red-50 text-red-800",
  },
  PREPARING: {
    label: "Preparing ID Card",
    shortLabel: "Preparing",
    tone: "border-pink-200 bg-pink-50 text-[#9D174D]",
  },
  READY_FOR_PICKUP: {
    label: "Ready for Pickup · Visit 2",
    shortLabel: "Ready for Pickup (Visit 2)",
    tone: "border-emerald-300 bg-emerald-50 text-emerald-950",
  },
  COMPLETED: {
    label: "Completed",
    shortLabel: "Completed",
    tone: "border-gray-200 bg-gray-100 text-gray-800",
  },
};
