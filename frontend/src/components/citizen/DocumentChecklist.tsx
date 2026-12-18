import { AnimatePresence, motion } from "motion/react";
import { Check, ClipboardCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { resolveDocumentName } from "@shared/utils/validation";

export interface DocumentChecklistProps {
  documents: string[];
  checked: Record<string, boolean>;
  onToggle: (documentName: string, nextChecked: boolean) => void;
  title?: string;
  subtitle?: string;
  disabled?: boolean;
}

const EASE_CIVIC = [0.22, 1, 0.36, 1] as const;

/**
 * Interactive Pre-Visit Document Readiness Checklist.
 * Lets citizens confirm they have physical National ID enrollment documents
 * before arriving at the center.
 */
export default function DocumentChecklist({
  documents,
  checked,
  onToggle,
  title,
  subtitle,
  disabled = false,
}: DocumentChecklistProps) {
  const { t } = useTranslation();
  const verifiedCount = documents.filter((doc) => Boolean(checked[doc])).length;
  const allVerified = documents.length > 0 && verifiedCount === documents.length;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, delay: 0.05, ease: EASE_CIVIC }}
      aria-labelledby="doc-checklist-heading"
      className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-md"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className={`grid size-10 shrink-0 place-items-center rounded-lg transition-colors duration-200 ${
              allVerified
                ? "bg-emerald-50 text-emerald-700"
                : "bg-pink-50 text-[#BE185D]"
            }`}
          >
            <ClipboardCheck size={20} aria-hidden="true" />
          </span>
          <div>
            <h2
              id="doc-checklist-heading"
              className="text-lg font-bold text-[#111827]"
            >
              {title ?? t("checklist.title")}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {subtitle ?? t("checklist.subtitle")}
            </p>
          </div>
        </div>

        <motion.span
          key={allVerified ? "all-verified" : "pending"}
          initial={{ scale: 0.96 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.18, ease: EASE_CIVIC }}
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold transition-colors duration-200 ${
            allVerified
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-gray-200 bg-[#FAFAFC] text-gray-700"
          }`}
        >
          {t("checklist.progress", {
            verified: verifiedCount,
            total: documents.length,
          })}
        </motion.span>
      </div>

      {documents.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-gray-200 bg-[#FAFAFC] px-4 py-4 text-sm text-gray-600">
          {t("checklist.empty")}
        </p>
      ) : (
        <ul className="mt-5 space-y-2.5">
          {documents.map((documentName) => {
            const isChecked = Boolean(checked[documentName]);
            return (
              <li key={documentName}>
                <label
                  className={`flex min-h-14 cursor-pointer items-center gap-3.5 rounded-xl border px-4 py-3 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md ${
                    isChecked
                      ? "border-emerald-300 bg-emerald-50/70"
                      : "border-gray-200 bg-white hover:border-pink-300"
                  } ${disabled ? "cursor-not-allowed opacity-70" : ""}`}
                >
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={isChecked}
                    onChange={(event) =>
                      onToggle(documentName, event.target.checked)
                    }
                    className="size-5 shrink-0 rounded border-gray-300 accent-[#BE185D] transition-transform duration-150 active:scale-95"
                  />
                  <span className="flex-1 text-sm font-semibold text-[#111827]">
                    {resolveDocumentName(documentName, t)}
                  </span>
                  <AnimatePresence initial={false}>
                    {isChecked && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.85 }}
                        transition={{ duration: 0.16, ease: EASE_CIVIC }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800"
                      >
                        <Check size={15} aria-hidden="true" />
                        {t("checklist.readyBadge")}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </motion.section>
  );
}
