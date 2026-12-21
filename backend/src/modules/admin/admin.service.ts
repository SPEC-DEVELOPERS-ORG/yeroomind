import { db } from "../../config/db.js";
import { hashPassword } from "../../utils/crypto.js";
import { AppError } from "../../utils/errors.js";
import {
  DEFAULT_SERVICE_TEMPLATES,
  mapOfficeRow,
  mapStaffUserRow,
  type OfficeDto,
  type OfficeRow,
  type StaffUserDto,
  type StaffUserRow,
} from "../../utils/platformMappers.js";
import type { CreateManagerInput, CreateOfficeInput } from "./admin.schema.js";

export interface PlatformOverviewDto {
  offices: OfficeDto[];
  managers: StaffUserDto[];
  totalStaffCount: number;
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

export async function getPlatformOverview(): Promise<PlatformOverviewDto> {
  const [officeRows, managerRows, countRow] = await Promise.all([
    db("offices")
      .select(...OFFICE_COLUMNS)
      .orderBy("created_at", "desc") as Promise<OfficeRow[]>,
    db("staff_users")
      .select(...STAFF_COLUMNS)
      .where({ role: "OFFICE_MANAGER" })
      .orderBy("created_at", "desc") as Promise<StaffUserRow[]>,
    db("staff_users")
      .whereNot({ role: "SUPER_ADMIN" })
      .count<{ count: string }>("id as count")
      .first(),
  ]);

  return {
    offices: officeRows.map(mapOfficeRow),
    managers: managerRows.map(mapStaffUserRow),
    totalStaffCount: Number(countRow?.count ?? 0),
  };
}

export async function createOffice(
  input: CreateOfficeInput,
): Promise<OfficeDto> {
  const normalizedCode = input.code.trim().toUpperCase();

  return db.transaction(async (trx) => {
    const existing = await trx("offices")
      .select("id")
      .where({ code: normalizedCode })
      .first();

    if (existing) {
      throw new AppError(
        409,
        "REQUEST_FAILED",
        `An office with code "${normalizedCode}" already exists.`,
      );
    }

    const [created] = (await trx("offices")
      .insert({
        name: input.name,
        code: normalizedCode,
        location: input.location,
        timezone: input.timezone,
        is_open: false,
        is_active: true,
      })
      .returning([...OFFICE_COLUMNS])) as OfficeRow[];

    await trx("services").insert(
      DEFAULT_SERVICE_TEMPLATES.map((template) => ({
        office_id: created.id,
        name: template.name,
        prefix: template.prefix,
        daily_cap: template.dailyCap,
        default_duration_mins: template.defaultDurationMins,
        required_docs: JSON.stringify(template.requiredDocs),
        status: template.status,
      })),
    );

    return mapOfficeRow(created);
  });
}

export async function setOfficeActive(
  officeId: string,
  isActive: boolean,
): Promise<OfficeDto> {
  const updateFields: { is_active: boolean; is_open?: boolean } = {
    is_active: isActive,
  };
  if (!isActive) {
    updateFields.is_open = false;
  }

  const [updated] = (await db("offices")
    .where({ id: officeId })
    .update(updateFields)
    .returning([...OFFICE_COLUMNS])) as OfficeRow[];

  if (!updated) {
    throw new AppError(404, "CENTER_NOT_FOUND", "Office not found.");
  }

  return mapOfficeRow(updated);
}

export async function createOfficeManager(
  input: CreateManagerInput,
): Promise<StaffUserDto> {
  const office = await db("offices")
    .select("id")
    .where({ id: input.officeId })
    .first();

  if (!office) {
    throw new AppError(404, "CENTER_NOT_FOUND", "Selected office was not found.");
  }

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
      office_id: input.officeId,
      full_name: input.name,
      email: input.email,
      password_hash: passwordHash,
      role: "OFFICE_MANAGER",
      is_active: true,
    })
    .returning([...STAFF_COLUMNS])) as StaffUserRow[];

  return mapStaffUserRow(created);
}

async function ensureManagerExists(userId: string): Promise<void> {
  const existing = await db("staff_users")
    .select("id", "role")
    .where({ id: userId })
    .first<{ id: string; role: string }>();

  if (!existing || existing.role === "SUPER_ADMIN") {
    throw new AppError(404, "REQUEST_FAILED", "Manager account not found.");
  }
  if (existing.role !== "OFFICE_MANAGER") {
    throw new AppError(
      404,
      "REQUEST_FAILED",
      "Manager account not found.",
    );
  }
}

export async function setManagerActive(
  userId: string,
  isActive: boolean,
): Promise<StaffUserDto> {
  await ensureManagerExists(userId);

  const [updated] = (await db("staff_users")
    .where({ id: userId, role: "OFFICE_MANAGER" })
    .update({ is_active: isActive })
    .returning([...STAFF_COLUMNS])) as StaffUserRow[];

  if (!updated) {
    throw new AppError(404, "REQUEST_FAILED", "Manager account not found.");
  }

  return mapStaffUserRow(updated);
}

export async function resetManagerPassword(
  userId: string,
  newPassword: string,
): Promise<StaffUserDto> {
  await ensureManagerExists(userId);
  const passwordHash = await hashPassword(newPassword);

  const [updated] = (await db("staff_users")
    .where({ id: userId, role: "OFFICE_MANAGER" })
    .update({ password_hash: passwordHash })
    .returning([...STAFF_COLUMNS])) as StaffUserRow[];

  if (!updated) {
    throw new AppError(404, "REQUEST_FAILED", "Manager account not found.");
  }

  return mapStaffUserRow(updated);
}
