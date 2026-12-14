import type { LoginRequest, StaffRole, StaffSession } from "@shared/types/auth";
import { clearStaffSession, setStaffSession } from "../utils/authStore";
import { apiRequest } from "@shared/api/httpClient";
import { isStaffLoginResponse, isUnknownResponse } from "@shared/api/apiSchemas";

const MOCK_API = import.meta.env.VITE_MOCK_API === "true";

function handleStaffUnauthorized(): void {
  clearStaffSession();
  window.dispatchEvent(new Event("yeroomind:session-expired"));
}

export async function loginStaff(
  request: LoginRequest,
  role: StaffRole,
): Promise<StaffSession> {
  if (MOCK_API) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, 300));
    if (!request.email || !request.password) {
      throw {
        status: 400,
        code: "REQUEST_FAILED",
        message: "Email and password are required.",
      };
    }
    return setStaffSession({
      name: "Meron Tadesse",
      email: request.email,
      role,
      expiresAt: Date.now() + 12 * 60 * 60 * 1000,
    });
  }

  const result = await apiRequest<{
    name: string;
    email: string;
    role: StaffRole;
  }>(
    "/auth/login",
    {
      method: "POST",
      body: JSON.stringify(request),
    },
    isStaffLoginResponse,
    handleStaffUnauthorized,
  );
  if (result.role !== role) {
    throw {
      status: 403,
      code: "FORBIDDEN",
      message: "This account does not have the requested role.",
    };
  }
  return setStaffSession({
    ...result,
    expiresAt: Date.now() + 12 * 60 * 60 * 1000,
  });
}

export async function logoutStaff(): Promise<void> {
  try {
    if (!MOCK_API) {
      await apiRequest<unknown>(
        "/auth/logout",
        { method: "POST" },
        isUnknownResponse,
        handleStaffUnauthorized,
      );
    }
  } finally {
    clearStaffSession();
  }
}
