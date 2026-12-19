export type StaffRole =
  | "SUPER_ADMIN"
  | "OFFICE_MANAGER"
  | "SUPERVISOR"
  | "BOOTH_OFFICER";

export interface StaffSession {
  userId?: string;
  name: string;
  email: string;
  role: StaffRole;
  officeId: string | null;
  expiresAt: number;
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  officeId: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export type OfficeStaffRole = Extract<StaffRole, "SUPERVISOR" | "BOOTH_OFFICER">;

export interface CreateOfficeManagerRequest {
  officeId: string;
  name: string;
  email: string;
  password: string;
}

export interface CreateOfficeStaffRequest {
  name: string;
  email: string;
  password: string;
  role: OfficeStaffRole;
}
