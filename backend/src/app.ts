import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { checkDatabaseHealth } from "./config/db.js";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { boothsRouter } from "./modules/booths/booths.routes.js";
import { citizenRouter } from "./modules/citizen/citizen.routes.js";
import { managerRouter } from "./modules/manager/manager.routes.js";
import { getRealtimeStats } from "./modules/realtime/realtime.service.js";
import { supervisorRouter } from "./modules/supervisor/supervisor.routes.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/api/health", async (_req, res) => {
    const dbOk = await checkDatabaseHealth();
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? "ok" : "degraded",
      database: dbOk ? "connected" : "disconnected",
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/api/realtime/status", (_req, res) => {
    res.status(200).json({
      ...getRealtimeStats(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/manager", managerRouter);
  app.use("/api", supervisorRouter);
  app.use("/api", boothsRouter);
  app.use("/api", citizenRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
