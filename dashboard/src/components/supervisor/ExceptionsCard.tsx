import { CircleSlash, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { SupervisorTokenAction, Token } from "@shared/types";
import { SECTION_HOVER } from "@shared/utils/styles";
import Card from "@shared/components/common/Card";

export interface ExceptionsCardProps {
  tokens: Token[];
  pending: string | null;
  onTokenAction: (token: Token, action: SupervisorTokenAction) => void;
}

export default function ExceptionsCard({
  tokens,
  pending,
  onTokenAction,
}: ExceptionsCardProps) {
  const { t } = useTranslation();

  const exceptions = tokens
    .filter((token) =>
      ["NO_SHOW", "DEFERRED_DOCS", "CANCELLED", "EXPIRED"].includes(
        token.status,
      ),
    )
    .sort(
      (left, right) =>
        Date.parse(right.calledAt ?? right.joinedAt) -
        Date.parse(left.calledAt ?? left.joinedAt),
    )
    .slice(0, 6);

  return (
    <Card className={`p-5 ${SECTION_HOVER}`}>
      <h2 className="flex items-center gap-2 type-card-title text-[#111827]">
        <CircleSlash size={19} className="text-[#BE185D]" aria-hidden="true" />
        {t("supervisor.exceptions")}
      </h2>
      {exceptions.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600">
          {t("supervisor.exceptionsEmpty")}
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {exceptions.map((token) => (
            <li
              key={token.id}
              data-exception={token.tokenCode}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-[#FAFAFC] px-3 py-2"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="text-base font-black tabular-nums text-[#111827]">
                  {token.tokenCode}
                </span>
                <span className="truncate text-xs font-bold text-gray-600">
                  {t(`tracker.status.${token.status}`)}
                </span>
              </span>
              <button
                type="button"
                disabled={pending !== null}
                onClick={() => onTokenAction(token, "REQUEUE")}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-pink-200 bg-pink-50 px-2.5 text-xs font-bold text-[#9D174D] transition hover:bg-pink-100 disabled:opacity-50"
              >
                <RefreshCw size={14} aria-hidden="true" />
                {t("supervisor.requeue")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
