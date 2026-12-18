import type { LoginRequest, StaffSession } from "@shared/types/auth";
import { clearStaffSession, setStaffSession } from "../utils/authStore";
import { apiRequest } from "@shared/api/httpClient";
import { isStaffLoginResponse, isUnknownResponse } from "@shared/api/apiSchemas";
import { authenticateMockAccount } from "./platformStore";

const MOCK_API = import.meta.env.VITE_MOCK_API === "true";

function handleStaffUnauthorized(): void {
  clearStaffSession();
  window.dispatchEvent(new Event("yeroomind:session-expired"));
}

export async function loginStaff(request: LoginRequest): Promise<StaffSession> {
  if (MOCK_API) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, 250));
    if (!request.email.trim() || !request.password) {
      throw {
        status: 400,
        code: "REQUEST_FAILED",
        message: "Email and password are required.",
      };
    }

    const user = authenticateMockAccount(request.email, request.password);
    return setStaffSession({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      officeId: user.officeId,
      expiresAt: Date.now() + 12 * 60 * 60 * 1000,
    });
  }

  const result = await apiRequest(
    "/auth/login",
    {
      method: "POST",
      body: JSON.stringify(request),
    },
    isStaffLoginResponse,
    handleStaffUnauthorized,
  );

  return setStaffSession({
    userId: result.userId,
    name: result.name,
    email: result.email,
    role: result.role,
    officeId: result.officeId ?? null,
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
