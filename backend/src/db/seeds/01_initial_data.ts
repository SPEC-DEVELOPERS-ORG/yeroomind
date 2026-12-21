import bcrypt from "bcryptjs";
import type { Knex } from "knex";

const BCRYPT_ROUNDS = 12;

interface ServiceSeed {
  name: string;
  prefix: string;
  daily_cap: number;
  default_duration_mins: number;
  required_docs: string[];
  status: "OPEN" | "PAUSED" | "CLOSED";
}

const PILOT_OFFICE = {
  name: "Jimma National ID Center",
  code: "JM-NID-01",
  location: "Jimma, Oromia",
  timezone: "Africa/Addis_Ababa",
  is_open: true,
  is_active: true,
  announcement: {
    id: "ann-initial-jm",
    message:
      "Please bring original physical documents. Biometric capture takes approximately 8 minutes per applicant.",
    updatedAt: new Date().toISOString(),
  },
  auto_call_enabled: false,
  response_timeout_seconds: 180,
  recall_limit: 2,
};

const DEFAULT_SERVICES: ServiceSeed[] = [
  {
    name: "New Biometric Enrollment",
    prefix: "NID",
    required_docs: ["Existing ID", "Birth certificate", "Residency proof"],
    daily_cap: 200,
    default_duration_mins: 8,
    status: "OPEN",
  },
  {
    name: "Printed ID Card Pickup",
    prefix: "PKP",
    required_docs: ["Claim slip", "Kebele ID"],
    daily_cap: 200,
    default_duration_mins: 5,
    status: "OPEN",
  },
  {
    name: "Demographic Update / Correction",
    prefix: "UPD",
    required_docs: ["Existing ID", "Birth certificate"],
    daily_cap: 150,
    default_duration_mins: 8,
    status: "OPEN",
  },
  {
    name: "Card Re-Issuance / Lost ID",
    prefix: "REP",
    required_docs: ["Lost ID report", "Existing ID"],
    daily_cap: 100,
    default_duration_mins: 8,
    status: "PAUSED",
  },
  {
    name: "Priority / Assisted Track",
    prefix: "PRI",
    required_docs: ["Priority eligibility document"],
    daily_cap: 50,
    default_duration_mins: 8,
    status: "OPEN",
  },
];

export async function seed(knex: Knex): Promise<void> {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@yeroomind.gov.et")
    .trim()
    .toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Admin@123";

  const [adminHash, managerHash, supervisorHash, officerHash] =
    await Promise.all([
      bcrypt.hash(adminPassword, BCRYPT_ROUNDS),
      bcrypt.hash("Manager@123", BCRYPT_ROUNDS),
      bcrypt.hash("Supervisor@123", BCRYPT_ROUNDS),
      bcrypt.hash("Officer@123", BCRYPT_ROUNDS),
    ]);

  await knex.transaction(async (trx) => {
    // 1. Seed Super Admin (global, office_id = null)
    await trx("staff_users")
      .insert({
        office_id: null,
        full_name: "YerooMind Platform Admin",
        email: adminEmail,
        password_hash: adminHash,
        role: "SUPER_ADMIN",
        is_active: true,
      })
      .onConflict("email")
      .ignore();

    // 2. Seed Pilot Office (JM-NID-01)
    await trx("offices")
      .insert({
        ...PILOT_OFFICE,
        announcement: JSON.stringify(PILOT_OFFICE.announcement),
      })
      .onConflict("code")
      .ignore();

    const office = await trx("offices")
      .select("id")
      .where({ code: PILOT_OFFICE.code })
      .first<{ id: string }>();

    if (!office) {
      throw new Error(`Failed to resolve seeded office ${PILOT_OFFICE.code}`);
    }

    // 3. Seed Office Manager, Supervisor, and 2 Booth Officers
    const staffSeeds = [
      {
        office_id: office.id,
        full_name: "Dawit Bekele",
        email: "manager@yeroomind.gov.et",
        password_hash: managerHash,
        role: "OFFICE_MANAGER",
        is_active: true,
      },
      {
        office_id: office.id,
        full_name: "Meron Tadesse",
        email: "supervisor@yeroomind.gov.et",
        password_hash: supervisorHash,
        role: "SUPERVISOR",
        is_active: true,
      },
      {
        office_id: office.id,
        full_name: "Abebe Bikila",
        email: "officer@yeroomind.gov.et",
        password_hash: officerHash,
        role: "BOOTH_OFFICER",
        is_active: true,
      },
      {
        office_id: office.id,
        full_name: "Hana Alemu",
        email: "officer2@yeroomind.gov.et",
        password_hash: officerHash,
        role: "BOOTH_OFFICER",
        is_active: true,
      },
    ];

    await trx("staff_users").insert(staffSeeds).onConflict("email").ignore();

    const officers = await trx("staff_users")
      .select("id", "email")
      .whereIn("email", [
        "officer@yeroomind.gov.et",
        "officer2@yeroomind.gov.et",
      ]);

    const officerIdByEmail = new Map<string, string>(
      officers.map((row: { id: string; email: string }) => [row.email, row.id]),
    );

    // 4. Seed 5 default services (NID, PKP, UPD, REP, PRI)
    await trx("services")
      .insert(
        DEFAULT_SERVICES.map((svc) => ({
          office_id: office.id,
          name: svc.name,
          prefix: svc.prefix,
          daily_cap: svc.daily_cap,
          default_duration_mins: svc.default_duration_mins,
          required_docs: JSON.stringify(svc.required_docs),
          status: svc.status,
        })),
      )
      .onConflict(["office_id", "prefix"])
      .ignore();

    const services = await trx("services")
      .select("id", "prefix")
      .where({ office_id: office.id });

    const serviceIdByPrefix = new Map<string, string>(
      services.map((row: { id: string; prefix: string }) => [
        row.prefix,
        row.id,
      ]),
    );

    const nidServiceId = serviceIdByPrefix.get("NID");
    const pkpServiceId = serviceIdByPrefix.get("PKP");
    const updServiceId = serviceIdByPrefix.get("UPD");

    if (!nidServiceId || !pkpServiceId || !updServiceId) {
      throw new Error("Failed to resolve seeded NID/PKP/UPD services");
    }

    // 5. Seed initial booths (Booth 01..04)
    const boothSeeds = [
      {
        office_id: office.id,
        service_id: nidServiceId,
        booth_number: 1,
        label: "Booth 01",
        assigned_officer_id:
          officerIdByEmail.get("officer@yeroomind.gov.et") ?? null,
        status: "ACTIVE",
      },
      {
        office_id: office.id,
        service_id: nidServiceId,
        booth_number: 2,
        label: "Booth 02",
        assigned_officer_id: null,
        status: "PAUSED",
      },
      {
        office_id: office.id,
        service_id: pkpServiceId,
        booth_number: 3,
        label: "Pickup Desk 1",
        assigned_officer_id:
          officerIdByEmail.get("officer2@yeroomind.gov.et") ?? null,
        status: "ACTIVE",
      },
      {
        office_id: office.id,
        service_id: updServiceId,
        booth_number: 4,
        label: "Desk 4",
        assigned_officer_id: null,
        status: "ACTIVE",
      },
    ];

    await trx("booths")
      .insert(boothSeeds)
      .onConflict(["office_id", "booth_number"])
      .ignore();
  });
}
