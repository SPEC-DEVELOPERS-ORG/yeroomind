import http from "node:http";
import pino from "pino";
import { Server as SocketIOServer } from "socket.io";
import { createApp } from "./app.js";
import { db } from "./config/db.js";
import { env } from "./config/env.js";
import {
  startDailyMaintenanceScheduler,
  stopDailyMaintenanceScheduler,
} from "./jobs/dailyMaintenance.js";
import { initRealtime } from "./modules/realtime/realtime.service.js";

const logger = pino({ name: "yeroomind-backend" });
const app = createApp();
const server = http.createServer(app);

export const io = new SocketIOServer(server, {
  cors: {
    origin: env.corsOrigins,
    credentials: true,
  },
});

initRealtime(io);
startDailyMaintenanceScheduler();

server.listen(env.port, () => {
  logger.info({ port: env.port, env: env.nodeEnv }, "YerooMind backend running");
});

async function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down gracefully");
  stopDailyMaintenanceScheduler();
  server.close(async () => {
    await db.destroy();
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
