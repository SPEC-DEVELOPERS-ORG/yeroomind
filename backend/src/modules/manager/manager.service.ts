import type { Knex } from "knex";
import { db } from "../../config/db.js";
import { hashPassword } from "../../utils/crypto.js";
import { AppError } from "../../utils/errors.js";
import {
  mapBoothRow,
  mapOfficeRow,
  mapServiceRow,
  mapStaffUserRow,
  type BoothDto,
  type BoothRow,
  type BoothStatus,
  type OfficeDto,
  type OfficeRow,
  type ServiceDto,
  type ServiceRow,
  type ServiceStatus,
  type StaffUserDto,
  type StaffUserRow,
} from "../../utils/platformMappers.js";
import type {
  CreateBoothInput,
  CreateServiceInput,
  CreateStaffInput,
  UpdateBoothInput,
  UpdateServiceInput,
} from "./manager.schema.js";

export interface OfficeManagerOverviewDto {
  office: OfficeDto;
  staff: StaffUserDto[];
  services: ServiceDto[];
  booths: BoothDto[];
}

const OFFICE_COLUMNS = [
  "id",
  "name",
  "code",
  "location",
  "timezone",
  "is_open",
  "is_active",
  "created_at",
] as const;

const STAFF_COLUMNS = [
  "id",
  "office_id",
  "full_name",
  "email",
  "role",
  "is_active",
  "created_at",
] as const;

const SERVICE_COLUMNS = [
  "id",
  "office_id",
  "name",
  "prefix",
  "daily_cap",
  "default_duration_mins",
  "required_docs",
  "status",
] as const;

const BOOTH_COLUMNS = [
  "id",
  "office_id",
  "service_id",
  "booth_number",
  "label",
  "assigned_officer_id",
  "status",
] as const;

const OFFICE_STAFF_ROLES = new Set(["SUPERVISOR", "BOOTH_OFFICER"]);

async function ensureOfficeExists(
  officeId: string,
  conn: Knex | Knex.Transaction = db,
): Promise<OfficeRow> {
  const office = (await conn("offices")
    .select(...OFFICE_COLUMNS)
    .where({ id: officeId })
    .first()) as OfficeRow | undefined;

  if (!office) {
    throw new AppError(404, "CENTER_NOT_FOUND", "Office not found.");
  }
  return office;
}

async function ensureOfficeStaffAccount(
  officeId: string,
  userId: string,
  conn: Knex | Knex.Transaction = db,
): Promise<StaffUserRow> {
  const account = (await conn("staff_users")
    .select(...STAFF_COLUMNS)
    .where({ id: userId })
    .first()) as StaffUserRow | undefined;

  if (!account || account.role === "SUPER_ADMIN") {
    throw new AppError(404, "REQUEST_FAILED", "User account not found.");
  }

  if (account.office_id !== officeId || !OFFICE_STAFF_ROLES.has(account.role)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You can only manage Supervisors and Booth Officers in your assigned office.",
    );
  }

  return account;
}

export async function getOfficeManagerOverview(
  officeId: string,
): Promise<OfficeManagerOverviewDto> {
  const [office, staffRows, serviceRows, boothRows] = await Promise.all([
    ensureOfficeExists(officeId),
    db("staff_users")
      .select(...STAFF_COLUMNS)
      .where({ office_id: officeId })
      .whereIn("role", ["SUPERVISOR", "BOOTH_OFFICER"])
      .orderBy("created_at", "desc") as Promise<StaffUserRow[]>,
    db("services")
      .select(...SERVICE_COLUMNS)
      .where({ office_id: officeId })
      .orderBy("created_at", "asc") as Promise<ServiceRow[]>,
    db("booths")
      .select(...BOOTH_COLUMNS)
      .where({ office_id: officeId })
      .orderBy("booth_number", "asc") as Promise<BoothRow[]>,
  ]);

  return {
    office: mapOfficeRow(office),
    staff: staffRows.map(mapStaffUserRow),
    services: serviceRows.map(mapServiceRow),
    booths: boothRows.map(mapBoothRow),
  };
}

// ---------- Staff CRUD ----------

export async function listOfficeStaff(officeId: string): Promise<StaffUserDto[]> {
  await ensureOfficeExists(officeId);
  const rows = (await db("staff_users")
    .select(...STAFF_COLUMNS)
    .where({ office_id: officeId })
    .whereIn("role", ["SUPERVISOR", "BOOTH_OFFICER"])
    .orderBy("created_at", "desc")) as StaffUserRow[];

  return rows.map(mapStaffUserRow);
}

export async function createOfficeStaff(
  officeId: string,
  input: CreateStaffInput,
): Promise<StaffUserDto> {
  if (!OFFICE_STAFF_ROLES.has(input.role)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Office Managers can only create Supervisor or Booth Officer accounts.",
    );
  }

  await ensureOfficeExists(officeId);

  const existing = await db("staff_users")
    .select("id")
    .where({ email: input.email })
    .first();

  if (existing) {
    throw new AppError(
      409,
      "REQUEST_FAILED",
      `An account with email "${input.email}" already exists.`,
    );
  }

  const passwordHash = await hashPassword(input.password);

  const [created] = (await db("staff_users")
    .insert({
      office_id: officeId,
      full_name: input.name,
      email: input.email,
      password_hash: passwordHash,
      role: input.role,
      is_active: true,
    })
    .returning([...STAFF_COLUMNS])) as StaffUserRow[];

  return mapStaffUserRow(created);
}

export async function setOfficeStaffActive(
  officeId: string,
  userId: string,
  isActive: boolean,
): Promise<StaffUserDto> {
  return db.transaction(async (trx) => {
    await ensureOfficeStaffAccount(officeId, userId, trx);

    const [updated] = (await trx("staff_users")
      .where({ id: userId, office_id: officeId })
      .update({ is_active: isActive })
      .returning([...STAFF_COLUMNS])) as StaffUserRow[];

    if (!isActive) {
      await trx("booths")
        .where({ office_id: officeId, assigned_officer_id: userId })
        .update({ assigned_officer_id: null });
    }

    return mapStaffUserRow(updated);
  });
}

export async function resetOfficeStaffPassword(
  officeId: string,
  userId: string,
  newPassword: string,
): Promise<StaffUserDto> {
  await ensureOfficeStaffAccount(officeId, userId);
  const passwordHash = await hashPassword(newPassword);

  const [updated] = (await db("staff_users")
    .where({ id: userId, office_id: officeId })
    .update({ password_hash: passwordHash })
    .returning([...STAFF_COLUMNS])) as StaffUserRow[];

  return mapStaffUserRow(updated);
}

// ---------- Services CRUD ----------

async function ensureUniquePrefix(
  officeId: string,
  prefix: string,
  excludeServiceId?: string,
  conn: Knex | Knex.Transaction = db,
): Promise<void> {
  const query = conn("services")
    .select("id")
    .where({ office_id: officeId, prefix });

  if (excludeServiceId) {
    query.andWhereNot({ id: excludeServiceId });
  }

  const duplicate = await query.first();
  if (duplicate) {
    throw new AppError(
      409,
      "REQUEST_FAILED",
      `Another service in this office already uses prefix "${prefix}".`,
    );
  }
}

export async function listOfficeServices(officeId: string): Promise<ServiceDto[]> {
  await ensureOfficeExists(officeId);
  const rows = (await db("services")
    .select(...SERVICE_COLUMNS)
    .where({ office_id: officeId })
    .orderBy("created_at", "asc")) as ServiceRow[];

  return rows.map(mapServiceRow);
}

export async function createOfficeService(
  officeId: string,
  input: CreateServiceInput,
): Promise<ServiceDto> {
  await ensureOfficeExists(officeId);
  await ensureUniquePrefix(officeId, input.prefix);

  const [created] = (await db("services")
    .insert({
      office_id: officeId,
      name: input.name,
      prefix: input.prefix,
      daily_cap: input.dailyCap,
      default_duration_mins: input.defaultDurationMins,
      required_docs: JSON.stringify(input.requiredDocs),
      status: input.status,
    })
    .returning([...SERVICE_COLUMNS])) as ServiceRow[];

  return mapServiceRow(created);
}

export async function updateOfficeService(
  officeId: string,
  serviceId: string,
  patch: UpdateServiceInput,
): Promise<ServiceDto> {
  await ensureOfficeExists(officeId);

  const existing = (await db("services")
    .select(...SERVICE_COLUMNS)
    .where({ id: serviceId })
    .first()) as ServiceRow | undefined;

  if (!existing) {
    throw new AppError(404, "SERVICE_NOT_FOUND", "Service not found.");
  }

  if (existing.office_id !== officeId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You can only manage services belonging to your assigned office.",
    );
  }

  if (patch.prefix !== undefined) {
    await ensureUniquePrefix(officeId, patch.prefix, serviceId);
  }

  const updateFields: Record<string, unknown> = {};
  if (patch.name !== undefined) updateFields.name = patch.name;
  if (patch.prefix !== undefined) updateFields.prefix = patch.prefix;
  if (patch.dailyCap !== undefined) updateFields.daily_cap = patch.dailyCap;
  if (patch.defaultDurationMins !== undefined) {
    updateFields.default_duration_mins = patch.defaultDurationMins;
  }
  if (patch.requiredDocs !== undefined) {
    updateFields.required_docs = JSON.stringify(patch.requiredDocs);
  }
  if (patch.status !== undefined) updateFields.status = patch.status;

  const [updated] = (await db("services")
    .where({ id: serviceId, office_id: officeId })
    .update(updateFields)
    .returning([...SERVICE_COLUMNS])) as ServiceRow[];

  return mapServiceRow(updated);
}

export async function setOfficeServiceStatus(
  officeId: string,
  serviceId: string,
  status: ServiceStatus,
): Promise<ServiceDto> {
  return updateOfficeService(officeId, serviceId, { status });
}

// ---------- Booths CRUD ----------

async function ensureServiceInOffice(
  officeId: string,
  serviceId: string,
  conn: Knex | Knex.Transaction = db,
): Promise<void> {
  const service = await conn("services")
    .select("id", "office_id")
    .where({ id: serviceId })
    .first<{ id: string; office_id: string }>();

  if (!service) {
    throw new AppError(404, "SERVICE_NOT_FOUND", "Selected service was not found.");
  }

  if (service.office_id !== officeId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Booths can only be linked to services in the same office.",
    );
  }
}

async function ensureAssignableOfficer(
  officeId: string,
  officerId: string,
  conn: Knex | Knex.Transaction = db,
): Promise<void> {
  const officer = await conn("staff_users")
    .select("id", "office_id", "role", "is_active")
    .where({ id: officerId })
    .first<{
      id: string;
      office_id: string | null;
      role: string;
      is_active: boolean;
    }>();

  if (!officer) {
    throw new AppError(404, "REQUEST_FAILED", "Assigned officer was not found.");
  }

  if (officer.office_id !== officeId || officer.role !== "BOOTH_OFFICER") {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only Booth Officers belonging to this office can be assigned.",
    );
  }

  if (!officer.is_active) {
    throw new AppError(
      400,
      "REQUEST_FAILED",
      "Suspended officers cannot be assigned to a booth.",
    );
  }
}

async function ensureUniqueBoothNumber(
  officeId: string,
  boothNumber: number,
  excludeBoothId?: string,
  conn: Knex | Knex.Transaction = db,
): Promise<void> {
  const query = conn("booths")
    .select("id")
    .where({ office_id: officeId, booth_number: boothNumber });

  if (excludeBoothId) {
    query.andWhereNot({ id: excludeBoothId });
  }

  const duplicate = await query.first();
  if (duplicate) {
    throw new AppError(
      409,
      "REQUEST_FAILED",
      `Booth number ${boothNumber} already exists in this office.`,
    );
  }
}

export async function listOfficeBooths(officeId: string): Promise<BoothDto[]> {
  await ensureOfficeExists(officeId);
  const rows = (await db("booths")
    .select(...BOOTH_COLUMNS)
    .where({ office_id: officeId })
    .orderBy("booth_number", "asc")) as BoothRow[];

  return rows.map(mapBoothRow);
}

export async function createOfficeBooth(
  officeId: string,
  input: CreateBoothInput,
): Promise<BoothDto> {
  return db.transaction(async (trx) => {
    await ensureOfficeExists(officeId, trx);
    await ensureServiceInOffice(officeId, input.serviceId, trx);

    if (input.assignedOfficerId) {
      await ensureAssignableOfficer(officeId, input.assignedOfficerId, trx);
    }

    let boothNumber = input.boothNumber;
    if (boothNumber === undefined) {
      const row = await trx("booths")
        .where({ office_id: officeId })
        .max<{ maxNum: number | null }>("booth_number as maxNum")
        .first();
      boothNumber = Number(row?.maxNum ?? 0) + 1;
    } else {
      await ensureUniqueBoothNumber(officeId, boothNumber, undefined, trx);
    }

    const [created] = (await trx("booths")
      .insert({
        office_id: officeId,
        service_id: input.serviceId,
        booth_number: boothNumber,
        label: input.label,
        assigned_officer_id: input.assignedOfficerId,
        status: input.status,
      })
      .returning([...BOOTH_COLUMNS])) as BoothRow[];

    return mapBoothRow(created);
  });
}

export async function updateOfficeBooth(
  officeId: string,
  boothId: string,
  patch: UpdateBoothInput,
): Promise<BoothDto> {
  return db.transaction(async (trx) => {
    await ensureOfficeExists(officeId, trx);

    const existing = (await trx("booths")
      .select(...BOOTH_COLUMNS)
      .where({ id: boothId })
      .first()) as BoothRow | undefined;

    if (!existing) {
      throw new AppError(404, "BOOTH_NOT_FOUND", "Booth not found.");
    }

    if (existing.office_id !== officeId) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "You can only manage booths belonging to your assigned office.",
      );
    }

    if (patch.boothNumber !== undefined) {
      await ensureUniqueBoothNumber(officeId, patch.boothNumber, boothId, trx);
    }
    if (patch.serviceId !== undefined) {
      await ensureServiceInOffice(officeId, patch.serviceId, trx);
    }
    if (patch.assignedOfficerId) {
      await ensureAssignableOfficer(officeId, patch.assignedOfficerId, trx);
    }

    const updateFields: Record<string, unknown> = {};
    if (patch.label !== undefined) updateFields.label = patch.label;
    if (patch.boothNumber !== undefined) updateFields.booth_number = patch.boothNumber;
    if (patch.serviceId !== undefined) updateFields.service_id = patch.serviceId;
    if (patch.assignedOfficerId !== undefined) {
      updateFields.assigned_officer_id = patch.assignedOfficerId;
    }
    if (patch.status !== undefined) updateFields.status = patch.status;

    const [updated] = (await trx("booths")
      .where({ id: boothId, office_id: officeId })
      .update(updateFields)
      .returning([...BOOTH_COLUMNS])) as BoothRow[];

    return mapBoothRow(updated);
  });
}

export async function setOfficeBoothStatus(
  officeId: string,
  boothId: string,
  status: BoothStatus,
): Promise<BoothDto> {
  return updateOfficeBooth(officeId, boothId, { status });
}
