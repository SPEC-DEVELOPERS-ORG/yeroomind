import type { ReactNode } from "react";
import { useEffect } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  getStaffSession,
  hasExpiredStaffSession,
  isStaffRoleAllowed,
} from "../utils/authStore";
import type { StaffRole } from "@shared/types/auth";

interface ProtectedRouteProps {
  role: StaffRole;
  children: ReactNode;
}

export default function ProtectedRoute({
  role,
  children,
}: ProtectedRouteProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const session = getStaffSession();
  const expired = !session && hasExpiredStaffSession();

  useEffect(() => {
    function handleSessionExpired() {
      navigate(`/login?role=${role}&expired=true`, { replace: true });
    }

    window.addEventListener("yeroomind:session-expired", handleSessionExpired);
    return () => {
      window.removeEventListener("yeroomind:session-expired", handleSessionExpired);
    };
  }, [navigate, role]);

  if (!session) {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return (
      <Navigate
        to={`/login?role=${role}${expired ? "&expired=true" : ""}&next=${next}`}
        replace
      />
    );
  }

  if (!isStaffRoleAllowed(session, role)) {
    return <Navigate to="/login?role=SUPERVISOR" replace />;
  }

  return <>{children}</>;
}
