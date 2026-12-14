import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { MonitorSpeaker, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";

export interface DemoModeControlsProps {
  isMockApi: boolean;
  onReset: () => void;
  resetRedirectTo: string;
  displayTo?: string;
  displayHref?: string;
  containerClassName?: string;
}

/**
 * Quiet footer bar containing demo-mode reset controls and quick display link.
 */
export default function DemoModeControls({
  isMockApi,
  onReset,
  resetRedirectTo,
  displayTo,
  displayHref,
  containerClassName = "max-w-6xl",
}: DemoModeControlsProps) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);

  function handleReset() {
    onReset();
    setConfirming(false);
    window.location.assign(resetRedirectTo);
  }

  return (
    <footer className="mt-12 border-t border-gray-200 bg-white">
      <div
        className={`mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-gray-600 sm:px-6 lg:px-8 ${containerClassName}`}
      >
        <div className="flex flex-wrap items-center gap-4">
          {isMockApi && (
            <span className="inline-flex items-center gap-2 font-medium text-gray-600">
              <span className="size-1.5 rounded-full bg-[#DB2777]" aria-hidden="true" />
              {t("demo.label")}
            </span>
          )}
          {displayTo ? (
            <Link
              to={displayTo}
              className="inline-flex items-center gap-1.5 font-semibold text-gray-700 transition-colors duration-200 hover:text-[#BE185D]"
            >
              <MonitorSpeaker size={14} aria-hidden="true" />
              {t("supervisor.viewDisplay")}
            </Link>
          ) : (
            displayHref && (
              <a
                href={displayHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-gray-700 transition-colors duration-200 hover:text-[#BE185D]"
              >
                <MonitorSpeaker size={14} aria-hidden="true" />
                {t("supervisor.viewDisplay")}
              </a>
            )
          )}
        </div>

        {isMockApi && (
          <AnimatePresence mode="wait" initial={false}>
            {confirming ? (
              <motion.div
                key="confirm"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-2.5 py-1 shadow-xs"
              >
                <span className="font-semibold text-[#111827]">
                  {t("demo.resetShortConfirm")}
                </span>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="min-h-8 rounded px-2 font-semibold text-gray-600 transition-all duration-200 ease-out hover:bg-gray-100"
                >
                  {t("demo.cancel")}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="min-h-8 rounded bg-[#BE185D] px-2.5 font-semibold text-white transition-all duration-200 ease-out hover:bg-[#9D174D] active:scale-[0.98]"
                >
                  {t("demo.confirmReset")}
                </button>
              </motion.div>
            ) : (
              <motion.button
                key="trigger"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                type="button"
                onClick={() => setConfirming(true)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 font-semibold text-gray-700 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:text-[#BE185D] hover:shadow-xs active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D]"
              >
                <RotateCcw size={13} aria-hidden="true" />
                {t("demo.reset")}
              </motion.button>
            )}
          </AnimatePresence>
        )}
      </div>
    </footer>
  );
}
