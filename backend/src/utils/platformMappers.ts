import type { StaffRole } from "../middleware/auth.js";

export type ServiceStatus = "OPEN" | "PAUSED" | "CLOSED";
export type BoothStatus = "ACTIVE" | "PAUSED" | "CLOSED";

export interface OfficeDto {
  id: string;
  name: string;
  code: string;
  location: string;
  timezone: string;
  isOpen: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface StaffUserDto {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  officeId: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface ServiceDto {
  id: string;
  centerId: string;
  name: string;
  prefix: string;
  requiredDocs: string[];
  dailyCap: number;
  defaultDurationMins: number;
  status: ServiceStatus;
}

export interface BoothDto {
  id: string;
  centerId: string;
  serviceId: string;
  boothNumber: number;
  label?: string;
  assignedOfficerId: string | null;
  status: BoothStatus;
}

export interface OfficeRow {
  id: string;
  name: string;
  code: string;
  location: string;
  timezone: string;
  is_open: boolean;
  is_active: boolean;
  created_at: Date | string;
}

export interface StaffUserRow {
  id: string;
  office_id: string | null;
  full_name: string;
  email: string;
  role: StaffRole;
  is_active: boolean;
  created_at: Date | string;
}

export interface ServiceRow {
  id: string;
  office_id: string;
  name: string;
  prefix: string;
  daily_cap: number;
  default_duration_mins: number;
  required_docs: string[] | string;
  status: ServiceStatus;
}

export interface BoothRow {
  id: string;
  office_id: string;
  service_id: string;
  booth_number: number;
  label: string | null;
  assigned_officer_id: string | null;
  status: BoothStatus;
}

function toIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

export function mapOfficeRow(row: OfficeRow): OfficeDto {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    location: row.location,
    timezone: row.timezone,
    isOpen: row.is_open,
    isActive: row.is_active,
    createdAt: toIsoString(row.created_at),
  };
}

export function mapStaffUserRow(row: StaffUserRow): StaffUserDto {
  return {
    id: row.id,
    name: row.full_name,
    email: row.email,
    role: row.role,
    officeId: row.office_id,
    isActive: row.is_active,
    createdAt: toIsoString(row.created_at),
  };
}

export function mapServiceRow(row: ServiceRow): ServiceDto {
  const docs = Array.isArray(row.required_docs)
    ? row.required_docs.filter((item): item is string => typeof item === "string")
    : [];

  return {
    id: row.id,
    centerId: row.office_id,
    name: row.name,
    prefix: row.prefix,
    requiredDocs: docs,
    dailyCap: row.daily_cap,
    defaultDurationMins: row.default_duration_mins,
    status: row.status,
  };
}

export function mapBoothRow(row: BoothRow): BoothDto {
  const dto: BoothDto = {
    id: row.id,
    centerId: row.office_id,
    serviceId: row.service_id,
    boothNumber: row.booth_number,
    assignedOfficerId: row.assigned_officer_id,
    status: row.status,
  };
  if (row.label !== null && row.label !== undefined) {
    dto.label = row.label;
  }
  return dto;
}

export const DEFAULT_SERVICE_TEMPLATES: readonly {
  name: string;
  prefix: string;
  dailyCap: number;
  defaultDurationMins: number;
  requiredDocs: string[];
  status: ServiceStatus;
}[] = [
  {
    name: "New Biometric Enrollment",
    prefix: "NID",
    requiredDocs: ["Existing ID", "Birth certificate", "Residency proof"],
    dailyCap: 200,
    defaultDurationMins: 8,
    status: "OPEN",
  },
  {
    name: "Printed ID Card Pickup",
    prefix: "PKP",
    requiredDocs: ["Claim slip", "Kebele ID"],
    dailyCap: 200,
    defaultDurationMins: 5,
    status: "OPEN",
  },
  {
    name: "Demographic Update / Correction",
    prefix: "UPD",
    requiredDocs: ["Existing ID", "Birth certificate"],
    dailyCap: 150,
    defaultDurationMins: 8,
    status: "OPEN",
  },
  {
    name: "Card Re-Issuance / Lost ID",
    prefix: "REP",
    requiredDocs: ["Lost ID report", "Existing ID"],
    dailyCap: 100,
    defaultDurationMins: 8,
    status: "PAUSED",
  },
  {
    name: "Priority / Assisted Track",
    prefix: "PRI",
    requiredDocs: ["Priority eligibility document"],
    dailyCap: 50,
    defaultDurationMins: 8,
    status: "OPEN",
  },
];

export const UUID_PARAM_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
