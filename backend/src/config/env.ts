import "dotenv/config";

const DEFAULT_DB_URL =
  "postgresql://yeroomind:yeroomind_dev@localhost:5432/yeroomind";
const DEV_JWT_SECRET = "dev-only-jwt-secret-change-in-prod";
const DEV_PHONE_SECRET = "dev-only-phone-secret-change-in-prod";

const nodeEnv = process.env.NODE_ENV || "development";
const jwtSecret = process.env.JWT_SECRET || DEV_JWT_SECRET;
const phoneHashSecret = process.env.PHONE_HASH_SECRET || DEV_PHONE_SECRET;

if (nodeEnv === "production") {
  if (!process.env.JWT_SECRET || jwtSecret === DEV_JWT_SECRET) {
    throw new Error("JWT_SECRET must be set to a strong value in production.");
  }
  if (!process.env.PHONE_HASH_SECRET || phoneHashSecret === DEV_PHONE_SECRET) {
    throw new Error(
      "PHONE_HASH_SECRET must be set to a strong value in production.",
    );
  }
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be set in production.");
  }
}

export const env = {
  nodeEnv,
  port: Number(process.env.PORT || 5000),
  databaseUrl: process.env.DATABASE_URL || DEFAULT_DB_URL,
  jwtSecret,
  phoneHashSecret,
  corsOrigins: (
    process.env.CORS_ORIGIN || "http://localhost:5173,http://localhost:5174"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
};
