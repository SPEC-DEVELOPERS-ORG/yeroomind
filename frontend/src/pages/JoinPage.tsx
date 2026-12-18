import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, LoaderCircle, ShieldCheck } from "lucide-react";
import { motion } from "motion/react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getCenter, submitServiceRequest } from "../api/citizenApi";
import type { Service } from "@shared/types";
import CitizenLayout from "../layouts/CitizenLayout";
import Button from "@shared/components/common/Button";
import TextInput from "@shared/components/common/TextInput";
import DocumentChecklist from "../components/citizen/DocumentChecklist";
import { saveStoredRequestAccess } from "../utils/ticketStorage";
import { extractErrorMessage } from "@shared/utils/errorMessage";
import { SECTION_HOVER } from "@shared/utils/styles";
import {
  isValidPhoneNumber,
  resolveServiceCardName,
} from "@shared/utils/validation";

export default function JoinPage() {
  const { centerCode = "JM-NID-01", serviceId = "" } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [service, setService] = useState<Service | null>(null);
  const [checkedDocuments, setCheckedDocuments] = useState<
    Record<string, boolean>
  >({});
  const [applicantName, setApplicantName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameTouched, setNameTouched] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadService() {
      try {
        const result = await getCenter(centerCode);
        const found =
          result.services.find((item) => item.id === serviceId) || null;
        if (active) setService(found);
        if (active && !found) setError(t("join.serviceUnavailable"));
      } catch (loadError) {
        if (active) {
          setError(extractErrorMessage(loadError, t("join.loadError")));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadService();
    return () => {
      active = false;
    };
  }, [centerCode, serviceId, t]);

  const allDocumentsChecked = useMemo(() => {
    if (!service) return false;
    return service.requiredDocs.every((document) => checkedDocuments[document]);
  }, [checkedDocuments, service]);

  const phoneValid = isValidPhoneNumber(phone);
  const canJoin =
    allDocumentsChecked &&
    applicantName.trim().length >= 2 &&
    phoneValid;

  async function handleJoin() {
    if (!service || !canJoin) return;

    setSubmitting(true);
    setError(null);
    try {
      const result = await submitServiceRequest(service.id, {
        applicantName: applicantName.trim(),
        phone: phone.trim(),
        docsConfirmed: true,
        confirmedDocs: service.requiredDocs,
      });

      saveStoredRequestAccess({
        requestId: result.requestId,
        requestCode: result.requestCode,
        accessSecret: result.accessSecret,
        centerCode,
      });
      navigate(`/request/${encodeURIComponent(result.requestId)}`);
    } catch (joinError) {
      setError(extractErrorMessage(joinError, t("join.submitError")));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <CitizenLayout
        centerCode={centerCode}
        mainClassName="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6"
      >
        <div className="animate-pulse rounded-2xl border border-gray-200 bg-white p-8">
          <div className="h-8 w-64 rounded bg-gray-200" />
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div className="h-52 rounded-xl bg-gray-100" />
            <div className="h-52 rounded-xl bg-gray-100" />
          </div>
        </div>
      </CitizenLayout>
    );
  }

  if (!service) {
    return (
      <CitizenLayout
        centerCode={centerCode}
        mainClassName="mx-auto grid w-full max-w-5xl flex-1 place-items-center px-4 py-16 sm:px-6"
      >
        <section
          className={`w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm ${SECTION_HOVER}`}
        >
          <h1 className="text-xl font-bold text-[#111827]">
            {t("join.serviceUnavailable")}
          </h1>
          <p className="mt-2 text-sm text-gray-600">{error}</p>
          <button
            type="button"
            onClick={() => navigate(`/c/${encodeURIComponent(centerCode)}`)}
            className="mt-6 min-h-11 w-full rounded-lg bg-[#BE185D] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 ease-out hover:bg-[#9D174D]"
          >
            {t("join.backToServices")}
          </button>
        </section>
      </CitizenLayout>
    );
  }

  return (
    <CitizenLayout
      centerCode={centerCode}
      mainClassName="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-10"
    >
      <div>
        <button
          type="button"
          onClick={() => navigate(`/c/${encodeURIComponent(centerCode)}`)}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 text-sm font-semibold text-[#111827] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D]"
        >
          <ArrowLeft size={17} className="text-[#BE185D]" aria-hidden="true" />
          {t("join.backToServices")}
        </button>
      </div>

      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className={`overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm ${SECTION_HOVER}`}
      >
        <div className="border-b border-gray-200 bg-[#111827] px-6 py-6 text-white sm:px-8">
          <p className="text-xs font-bold uppercase tracking-wider text-pink-200">
            {t("join.stepTwo")} · {service.prefix}
          </p>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {resolveServiceCardName(service, t)}
          </h1>
        </div>

        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[1.08fr_.92fr]">
          <DocumentChecklist
            documents={service.requiredDocs}
            checked={checkedDocuments}
            onToggle={(docName, next) =>
              setCheckedDocuments((current) => ({
                ...current,
                [docName]: next,
              }))
            }
            title={t("join.requiredDocuments")}
            subtitle={t("join.confirmEach")}
          />

          <section
            className={`rounded-2xl border border-gray-200 bg-[#FAFAFC] p-6 ${SECTION_HOVER}`}
          >
            <h2 className="text-lg font-bold text-[#111827]">
              {t("join.yourDetails")}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {t("join.detailsPrivacy")}
            </p>

            <form
              className="mt-5 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void handleJoin();
              }}
            >
              <div>
                <label
                  htmlFor="applicantName"
                  className="mb-1.5 block text-sm font-semibold text-[#111827]"
                >
                  {t("join.applicantName")}
                </label>
                <TextInput
                  id="applicantName"
                  value={applicantName}
                  onChange={(event) => setApplicantName(event.target.value)}
                  onBlur={() => setNameTouched(true)}
                  autoComplete="name"
                  placeholder={t("join.namePlaceholder")}
                  error={nameTouched && applicantName.trim().length < 2}
                  helperText={
                    nameTouched && applicantName.trim().length < 2
                      ? t("join.nameTooShort")
                      : undefined
                  }
                />
              </div>

              <div>
                <label
                  htmlFor="phone"
                  className="mb-1.5 block text-sm font-semibold text-[#111827]"
                >
                  {t("join.phone")}
                </label>
                <TextInput
                  id="phone"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  onBlur={() => setPhoneTouched(true)}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="+251 912 345 4821"
                  error={phoneTouched && !phoneValid}
                  helperText={
                    phoneTouched && !phoneValid
                      ? t("join.invalidPhone")
                      : undefined
                  }
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
                >
                  {error}
                </p>
              )}

              <p className="rounded-lg border border-pink-200 bg-pink-50 px-3.5 py-2.5 text-xs font-medium text-[#9D174D]">
                Staff review your request first. Once approved, your Biometric
                Ticket (Visit 1) is issued, and Pickup Ticket 2 follows when your
                ID card is ready.
              </p>

              <Button
                type="submit"
                disabled={!canJoin || submitting}
                className="min-h-12 w-full text-sm font-bold"
              >
                {submitting ? (
                  <LoaderCircle className="animate-spin" size={18} aria-hidden="true" />
                ) : (
                  <ShieldCheck size={18} aria-hidden="true" />
                )}
                {submitting ? "Submitting Request..." : "Submit Service Request"}
              </Button>
            </form>
          </section>
        </div>
      </motion.section>
    </CitizenLayout>
  );
}
