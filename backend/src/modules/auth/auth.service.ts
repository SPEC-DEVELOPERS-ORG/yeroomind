import { db } from "../../config/db.js";
import type {
  AuthenticatedStaff,
  StaffRole,
} from "../../middleware/auth.js";
import { verifyPassword } from "../../utils/crypto.js";
import { AppError } from "../../utils/errors.js";

// Precomputed bcrypt (cost 12) dummy hash to equalize timing when email is not found.
const DUMMY_PASSWORD_HASH =
  "$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW";

interface StaffLoginRow {
  id: string;
  full_name: string;
  email: string;
  password_hash: string;
  role: StaffRole;
  office_id: string | null;
  is_active: boolean;
  office_is_active: boolean | null;
}

export async function loginWithCredentials(
  email: string,
  password: string,
): Promise<AuthenticatedStaff> {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await db("staff_users as u")
    .leftJoin("offices as o", "o.id", "u.office_id")
    .select(
      "u.id",
      "u.full_name",
      "u.email",
      "u.password_hash",
      "u.role",
      "u.office_id",
      "u.is_active",
      "o.is_active as office_is_active",
    )
    .where("u.email", normalizedEmail)
    .first<StaffLoginRow>();

  if (!user) {
    await verifyPassword(password, DUMMY_PASSWORD_HASH);
    throw new AppError(401, "UNAUTHORIZED", "Invalid email or password.");
  }

  const passwordValid = await verifyPassword(password, user.password_hash);
  if (!passwordValid) {
    throw new AppError(401, "UNAUTHORIZED", "Invalid email or password.");
  }

  if (!user.is_active) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Your account has been suspended. Please contact an administrator.",
    );
  }

  if (user.office_id !== null && user.office_is_active === false) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Your assigned office is currently deactivated.",
    );
  }

  return {
    userId: user.id,
    name: user.full_name,
    email: user.email,
    role: user.role,
    officeId: user.office_id,
  };
}
