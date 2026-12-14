import { useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LogIn } from "lucide-react";
import { loginStaff } from "../api/authApi";
import {
  clearExpiredSessionFlag,
  getStaffSession,
} from "../utils/authStore";
import { extractErrorMessage } from "@shared/utils/errorMessage";
import { SECTION_HOVER } from "@shared/utils/styles";
import type { StaffRole } from "@shared/types/auth";
import AuthLayout from "../layouts/AuthLayout";
import Button from "@shared/components/Button";
import TextInput from "@shared/components/TextInput";
import yeroomindLogo from "@shared/assets/images/yeroomind-y-logo.png";

const SUPERVISOR_HOME = "/supervisor";

function safeDestination(value: string | null): string {
  if (!value) return SUPERVISOR_HOME;
  if (!value.startsWith("/") || value.startsWith("//")) return SUPERVISOR_HOME;
  return value;
}

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const requestedRole: StaffRole = "SUPERVISOR";
  const next = safeDestination(searchParams.get("next"));
  const expired = searchParams.get("expired") === "true";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (expired) clearExpiredSessionFlag();
  }, [expired]);

  const existingSession = getStaffSession();
  if (existingSession) {
    return <Navigate to={SUPERVISOR_HOME} replace />;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const session = await loginStaff(
        { email: email.trim(), password },
        requestedRole,
      );
      navigate(session.role === requestedRole ? next : SUPERVISOR_HOME, {
        replace: true,
      });
    } catch (loginError) {
      setError(extractErrorMessage(loginError, t("auth.loginFailed")));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <section
        className={`w-full max-w-md overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm ${SECTION_HOVER}`}
      >
        <div className="bg-[#111827] px-7 py-8 text-white">
          <span className="inline-grid size-12 place-items-center rounded-xl border border-white/15 bg-white/10 p-1.5">
            <img
              src={yeroomindLogo}
              alt=""
              aria-hidden="true"
              className="size-full object-contain"
            />
          </span>
          <h1 className="type-page-title mt-5 text-white">YerooMind</h1>
          <p className="type-copy-inverse mt-2">{t("auth.staffSignIn")}</p>
        </div>
        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="space-y-4 p-7"
        >
          <fieldset>
            <legend className="type-label mb-2">{t("auth.role")}</legend>
            <p className="min-h-11 rounded-xl border border-pink-200 bg-pink-50 px-3 py-3 text-sm font-semibold text-[#9D174D]">
              {t("auth.supervisor")}
            </p>
          </fieldset>
          {expired && (
            <p
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800"
            >
              {t("auth.sessionExpired")}
            </p>
          )}
          <div>
            <label htmlFor="staff-email" className="type-label mb-2 block">
              {t("auth.email")}
            </label>
            <TextInput
              id="staff-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
            />
          </div>
          <div>
            <label htmlFor="staff-password" className="type-label mb-2 block">
              {t("auth.password")}
            </label>
            <TextInput
              id="staff-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
            />
          </div>
          {error && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
            >
              {error}
            </p>
          )}
          <Button
            type="submit"
            disabled={submitting || !email.trim() || !password.trim()}
            className="flex min-h-12 w-full items-center justify-center gap-2 font-bold"
          >
            <LogIn size={19} />
            {submitting ? t("auth.signingIn") : t("auth.signIn")}
          </Button>
        </form>
      </section>
    </AuthLayout>
  );
}
