import "dotenv/config";

const DEFAULT_DB_URL =
  "postgresql://yeroomind:yeroomind_dev@localhost:5432/yeroomind";

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 5000),
  databaseUrl: process.env.DATABASE_URL || DEFAULT_DB_URL,
  jwtSecret: process.env.JWT_SECRET || "dev-only-jwt-secret-change-in-prod",
  phoneHashSecret:
    process.env.PHONE_HASH_SECRET || "dev-only-phone-secret-change-in-prod",
  corsOrigins: (
    process.env.CORS_ORIGIN || "http://localhost:5173,http://localhost:5174"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
};
