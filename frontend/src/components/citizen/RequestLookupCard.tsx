import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, FileSearch, Loader2 } from "lucide-react";
import { isMockApiEnabled, lookupServiceRequest } from "../../api/citizenApi";
import { extractErrorMessage } from "../../utils/errorMessage";
import {
  readStoredRequestAccess,
  saveStoredRequestAccess,
} from "../../utils/ticketStorage";
import TextInput from "../common/TextInput";

export default function RequestLookupCard() {
  const navigate = useNavigate();
  const storedRequest = readStoredRequestAccess();
  const [requestCode, setRequestCode] = useState("");
  const [phoneLast4, setPhoneLast4] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedCode = requestCode.trim().toUpperCase();
    const digits = phoneLast4.replace(/\D/g, "");

    if (!cleanedCode) {
      setError("Enter your request code (for example REQ-001).");
      return;
    }
    if (digits.length !== 4) {
      setError("Enter the last 4 digits of the phone number used on the request.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const result = await lookupServiceRequest(cleanedCode, digits);
      saveStoredRequestAccess({
        requestId: result.requestId,
        requestCode: result.requestCode,
        accessSecret: result.accessSecret,
        centerCode: result.request.centerCode,
      });
      navigate(`/request/${encodeURIComponent(result.requestId)}`);
    } catch (lookupError) {
      setError(
        extractErrorMessage(
          lookupError,
          "No service request matched that code and phone number.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="request-lookup-heading"
      className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-pink-200 bg-pink-50 text-[#BE185D]">
            <FileSearch size={19} aria-hidden="true" />
          </span>
          <div>
            <h2
              id="request-lookup-heading"
              className="text-lg font-bold text-[#111827]"
            >
              Track an existing service request
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Check your review status, preparing stage, or pickup ticket using
              your request code and the last 4 digits of your phone number.
            </p>
          </div>
        </div>

        {storedRequest && (
          <button
            type="button"
            onClick={() =>
              navigate(`/request/${encodeURIComponent(storedRequest.requestId)}`)
            }
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-pink-200 bg-pink-50 px-3.5 text-xs font-semibold text-[#9D174D] transition-colors hover:bg-pink-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D]"
          >
            Resume {storedRequest.requestCode}
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      <form
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
        className="mt-5 grid gap-3 sm:grid-cols-[1fr_11rem_auto] sm:items-end"
      >
        <div>
          <label
            htmlFor="lookup-request-code"
            className="mb-1.5 block text-xs font-semibold text-gray-700"
          >
            Request code
          </label>
          <TextInput
            id="lookup-request-code"
            value={requestCode}
            onChange={(event) => setRequestCode(event.target.value)}
            placeholder="e.g. REQ-001"
            autoComplete="off"
            className="font-mono uppercase"
          />
        </div>

        <div>
          <label
            htmlFor="lookup-phone-last4"
            className="mb-1.5 block text-xs font-semibold text-gray-700"
          >
            Last 4 phone digits
          </label>
          <TextInput
            id="lookup-phone-last4"
            value={phoneLast4}
            onChange={(event) =>
              setPhoneLast4(event.target.value.replace(/\D/g, "").slice(0, 4))
            }
            placeholder="3344"
            inputMode="numeric"
            maxLength={4}
            autoComplete="off"
            className="font-mono tracking-widest"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#BE185D] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#9D174D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              Checking...
            </>
          ) : (
            <>
              Track Request
              <ArrowRight size={16} aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
        >
          {error}
        </p>
      )}

      {isMockApiEnabled && (
        <p className="mt-3 text-xs text-gray-500">
          Demo requests:{" "}
          <span className="font-mono font-semibold text-gray-700">
            REQ-001 / 3344
          </span>{" "}
          (Pending) or{" "}
          <span className="font-mono font-semibold text-gray-700">
            REQ-002 / 5566
          </span>{" "}
          (Preparing).
        </p>
      )}
    </section>
  );
}
