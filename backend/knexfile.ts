import "dotenv/config";
import type { Knex } from "knex";

const connectionString =
  process.env.DATABASE_URL ||
  "postgresql://yeroomind:yeroomind_dev@localhost:5432/yeroomind";

const config: Record<string, Knex.Config> = {
  development: {
    client: "pg",
    connection: connectionString,
    migrations: {
      directory: "./src/db/migrations",
      extension: "ts",
    },
    seeds: {
      directory: "./src/db/seeds",
      extension: "ts",
    },
  },
  production: {
    client: "pg",
    connection: {
      connectionString,
      ssl: { rejectUnauthorized: false },
    },
    pool: {
      min: 2,
      max: 10,
    },
    migrations: {
      directory: "./src/db/migrations",
      extension: "ts",
    },
    seeds: {
      directory: "./src/db/seeds",
      extension: "ts",
    },
  },
};

export default config;
