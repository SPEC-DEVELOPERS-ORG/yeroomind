export type StaffRole = "SUPERVISOR";

export interface StaffSession {
  name: string;
  email: string;
  role: StaffRole;
  expiresAt: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}
