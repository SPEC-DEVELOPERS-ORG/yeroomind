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
