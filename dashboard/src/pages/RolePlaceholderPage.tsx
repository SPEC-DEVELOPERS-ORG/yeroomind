import { useNavigate } from "react-router-dom";
import { LogOut, ShieldCheck } from "lucide-react";
import { logoutStaff } from "../api/authApi";
import { getStaffSession } from "../utils/authStore";
import ThemeSwitcher from "@shared/components/common/ThemeSwitcher";
import Card from "@shared/components/common/Card";
import yeroomindLogo from "@shared/assets/images/yeroomind-y-logo.png";

interface RolePlaceholderPageProps {
  title: string;
  subtitle: string;
  description: string;
}

export default function RolePlaceholderPage({
  title,
  subtitle,
  description,
}: RolePlaceholderPageProps) {
  const navigate = useNavigate();
  const session = getStaffSession();

  async function handleSignOut() {
    await logoutStaff();
    navigate("/login", { replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFC] text-[#111827]">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex min-h-20 max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#111827] p-1.5">
              <img
                src={yeroomindLogo}
                alt=""
                aria-hidden="true"
                className="size-full object-contain"
              />
            </span>
            <div>
              <p className="type-brand text-[#111827]">YerooMind</p>
              <p className="type-meta">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {session && (
              <span className="hidden rounded-lg border border-gray-200 bg-[#FAFAFC] px-3 py-1.5 text-xs font-semibold text-gray-700 sm:inline-block">
                {session.name}
              </span>
            )}
            <ThemeSwitcher />
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
              className="grid size-10 place-items-center rounded-lg border border-gray-200 text-gray-700 transition hover:border-pink-300 hover:text-[#BE185D]"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-3xl flex-1 place-items-center px-4 py-12 sm:px-6">
        <Card className="w-full p-8 text-center">
          <ShieldCheck
            className="mx-auto text-[#BE185D]"
            size={40}
            aria-hidden="true"
          />
          <h1 className="mt-4 text-2xl font-bold text-[#111827]">{title}</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-gray-600">
            {description}
          </p>
          {session?.officeId && (
            <p className="mt-4 inline-flex rounded-full border border-pink-200 bg-pink-50 px-3 py-1 text-xs font-semibold text-[#9D174D]">
              Office ID: {session.officeId}
            </p>
          )}
        </Card>
      </main>
    </div>
  );
}
