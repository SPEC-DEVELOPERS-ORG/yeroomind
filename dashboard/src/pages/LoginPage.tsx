import { useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { loginStaff } from "../api/authApi";
import {
  clearExpiredSessionFlag,
  getRoleHomePath,
  getStaffSession,
} from "../utils/authStore";
import { extractErrorMessage } from "@shared/utils/errorMessage";
import { SECTION_HOVER } from "@shared/utils/styles";
import AuthLayout from "../layouts/AuthLayout";
import Button from "@shared/components/common/Button";
import TextInput from "@shared/components/common/TextInput";
import yeroomindLogo from "@shared/assets/images/yeroomind-y-logo.png";

function safeDestination(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value === "/login") {
    return null;
  }
  return value;
}

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const next = safeDestination(searchParams.get("next"));
  const expired = searchParams.get("expired") === "true";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (expired) clearExpiredSessionFlag();
  }, [expired]);

  const existingSession = getStaffSession();
  if (existingSession) {
    return <Navigate to={getRoleHomePath(existingSession.role)} replace />;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const session = await loginStaff({
        email: email.trim(),
        password,
      });
      const roleHome = getRoleHomePath(session.role);
      const target = next && next.startsWith(roleHome) ? next : roleHome;
      navigate(target, { replace: true });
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
              placeholder="name@yeroomind.gov.et"
              autoComplete="username"
            />
          </div>

          <div>
            <label htmlFor="staff-password" className="type-label mb-2 block">
              {t("auth.password")}
            </label>
            <div className="relative">
              <TextInput
                id="staff-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                className="pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-gray-500 transition hover:bg-gray-100 hover:text-[#111827]"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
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
            disabled={submitting || !email.trim() || !password}
            className="flex min-h-12 w-full items-center justify-center gap-2 font-bold"
          >
            <LogIn size={19} aria-hidden="true" />
            {submitting ? t("auth.signingIn") : t("auth.signIn")}
          </Button>
        </form>
      </section>
    </AuthLayout>
  );
}
