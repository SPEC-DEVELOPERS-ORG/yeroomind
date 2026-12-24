import pino from "pino";
import type { Server as SocketIOServer, Socket } from "socket.io";
import { db } from "../../config/db.js";
import { verifyAccessSecret } from "../../utils/crypto.js";
import { UUID_PARAM_REGEX } from "../../utils/platformMappers.js";
import {
  enrichTokenById,
  getServiceRequestDtoById,
  type ServiceRequestDto,
  type TokenDto,
  type VisitPhase,
} from "../citizen/citizen.service.js";
import {
  calculateEwtMinutes,
  getEffectiveDurationMins,
} from "../ewt/ewt.service.js";

const logger = pino({ name: "yeroomind-realtime" });

let ioInstance: SocketIOServer | null = null;
const lastVersionByCenter = new Map<string, number>();

interface JoinPayload {
  rooms?: unknown;
}

interface JoinAck {
  joined: string[];
  rejected: Array<{ room: string; reason: string }>;
}

function getHandshakeSecret(socket: Socket): string {
  const auth = socket.handshake.auth;
  if (auth && typeof auth === "object" && "accessSecret" in auth) {
    const val = (auth as { accessSecret?: unknown }).accessSecret;
    if (typeof val === "string") {
      return val.trim();
    }
  }
  const headerVal = socket.handshake.headers["x-access-secret"];
  if (typeof headerVal === "string") {
    return headerVal.trim();
  }
  return "";
}

async function resolveNextVersion(
  centerCode: string,
  explicitVersion?: number,
): Promise<number> {
  const key = centerCode.trim().toUpperCase();
  const prev = lastVersionByCenter.get(key) ?? 0;

  let candidate = explicitVersion;
  if (candidate === undefined) {
    try {
      const row = (await db("queue_events as e")
        .join("offices as o", "o.id", "e.office_id")
        .where("o.code", key)
        .count<{ count: string }>("e.id as count")
        .first()) as { count: string } | undefined;
      candidate = Number(row?.count ?? 0);
    } catch {
      candidate = prev + 1;
    }
  }

  const next = Math.max(candidate, prev + 1);
  lastVersionByCenter.set(key, next);
  return next;
}

async function canJoinTokenRoom(
  tokenId: string,
  accessSecret: string,
): Promise<{ ok: boolean; reason?: string }> {
  if (!accessSecret) {
    return { ok: false, reason: "Missing accessSecret in socket handshake auth." };
  }
  if (!UUID_PARAM_REGEX.test(tokenId)) {
    return { ok: false, reason: "Invalid token ID." };
  }

  const token = (await db("queue_tokens")
    .select("id", "access_hash", "request_id")
    .where({ id: tokenId })
    .first()) as
    | { id: string; access_hash: string; request_id: string | null }
    | undefined;

  if (!token) {
    return { ok: false, reason: "Token not found." };
  }

  if (verifyAccessSecret(accessSecret, token.access_hash)) {
    return { ok: true };
  }

  if (token.request_id) {
    const parentReq = (await db("service_requests")
      .select("access_hash")
      .where({ id: token.request_id })
      .first()) as { access_hash: string } | undefined;

    if (parentReq && verifyAccessSecret(accessSecret, parentReq.access_hash)) {
      return { ok: true };
    }
  }

  return { ok: false, reason: "Invalid accessSecret for this token." };
}

async function canJoinRequestRoom(
  requestId: string,
  accessSecret: string,
): Promise<{ ok: boolean; reason?: string }> {
  if (!accessSecret) {
    return { ok: false, reason: "Missing accessSecret in socket handshake auth." };
  }
  if (!UUID_PARAM_REGEX.test(requestId)) {
    return { ok: false, reason: "Invalid request ID." };
  }

  const requestRow = (await db("service_requests")
    .select("id", "access_hash")
    .where({ id: requestId })
    .first()) as { id: string; access_hash: string } | undefined;

  if (!requestRow) {
    return { ok: false, reason: "Service request not found." };
  }

  if (!verifyAccessSecret(accessSecret, requestRow.access_hash)) {
    return { ok: false, reason: "Invalid accessSecret for this request." };
  }

  return { ok: true };
}

export function initRealtime(io: SocketIOServer): void {
  ioInstance = io;

  io.on("connection", (socket) => {
    logger.info({ socketId: socket.id }, "Socket connected");

    socket.on(
      "join",
      async (
        payload: JoinPayload | undefined,
        ack?: (result: JoinAck) => void,
      ) => {
        const joined: string[] = [];
        const rejected: Array<{ room: string; reason: string }> = [];

        const rooms = Array.isArray(payload?.rooms)
          ? payload.rooms.filter((r): r is string => typeof r === "string")
          : [];

        const accessSecret = getHandshakeSecret(socket);

        for (const rawRoom of rooms) {
          const room = rawRoom.trim();
          if (!room) continue;

          try {
            if (room.startsWith("center_")) {
              const code = room.slice("center_".length).trim().toUpperCase();
              if (!/^[A-Z0-9-]{2,30}$/.test(code)) {
                rejected.push({ room, reason: "Invalid center code." });
                continue;
              }
              const canonical = `center_${code}`;
              await socket.join(canonical);
              joined.push(canonical);
              continue;
            }

            if (room.startsWith("token_")) {
              const tokenId = room.slice("token_".length).trim();
              const check = await canJoinTokenRoom(tokenId, accessSecret);
              if (!check.ok) {
                rejected.push({ room, reason: check.reason ?? "Forbidden." });
                continue;
              }
              const canonical = `token_${tokenId}`;
              await socket.join(canonical);
              joined.push(canonical);
              continue;
            }

            if (room.startsWith("request_")) {
              const requestId = room.slice("request_".length).trim();
              const check = await canJoinRequestRoom(requestId, accessSecret);
              if (!check.ok) {
                rejected.push({ room, reason: check.reason ?? "Forbidden." });
                continue;
              }
              const canonical = `request_${requestId}`;
              await socket.join(canonical);
              joined.push(canonical);
              continue;
            }

            rejected.push({ room, reason: "Unknown room prefix." });
          } catch (error) {
            logger.error({ error, room, socketId: socket.id }, "Room join failed");
            rejected.push({ room, reason: "Unable to join room." });
          }
        }

        if (joined.length > 0) {
          logger.info({ socketId: socket.id, joined }, "Socket joined rooms");
        }
        if (rejected.length > 0) {
          logger.warn({ socketId: socket.id, rejected }, "Socket room joins rejected");
          socket.emit("join:error", { rejected });
        }
        if (typeof ack === "function") {
          ack({ joined, rejected });
        }
      },
    );

    socket.on("disconnect", (reason) => {
      logger.info({ socketId: socket.id, reason }, "Socket disconnected");
    });
  });
}

export function getRealtimeStats(): {
  initialized: boolean;
  connectedClients: number;
  centerRooms: Record<string, number>;
} {
  if (!ioInstance) {
    return {
      initialized: false,
      connectedClients: 0,
      centerRooms: {},
    };
  }

  const centerRooms: Record<string, number> = {};
  for (const [roomName, sockets] of ioInstance.sockets.adapter.rooms.entries()) {
    if (roomName.startsWith("center_")) {
      centerRooms[roomName] = sockets.size;
    }
  }

  return {
    initialized: true,
    connectedClients: ioInstance.engine.clientsCount,
    centerRooms,
  };
}

// ---------- Post-Commit Broadcast Emitters ----------

export async function emitQueueUpdated(
  centerCode: string,
  version?: number,
): Promise<number> {
  const normalizedCode = centerCode.trim().toUpperCase();
  const nextVersion = await resolveNextVersion(normalizedCode, version);
  if (!ioInstance) return nextVersion;

  ioInstance.to(`center_${normalizedCode}`).emit("queue:updated", {
    centerCode: normalizedCode,
    version: nextVersion,
    at: new Date().toISOString(),
  });
  return nextVersion;
}

export async function emitTokenUpdated(
  centerCode: string,
  token: TokenDto,
  version?: number,
): Promise<number> {
  const normalizedCode = centerCode.trim().toUpperCase();
  const nextVersion = await resolveNextVersion(normalizedCode, version);
  if (!ioInstance) return nextVersion;

  const payload = { ...token, version: nextVersion };
  ioInstance
    .to(`center_${normalizedCode}`)
    .to(`token_${token.id}`)
    .emit("token:updated", payload);
  return nextVersion;
}

export async function emitTokenCalled(
  centerCode: string,
  token: TokenDto,
  version?: number,
): Promise<number> {
  const normalizedCode = centerCode.trim().toUpperCase();
  const nextVersion = await resolveNextVersion(normalizedCode, version);
  if (!ioInstance) return nextVersion;

  const payload = { ...token, version: nextVersion };
  ioInstance
    .to(`center_${normalizedCode}`)
    .to(`token_${token.id}`)
    .emit("token:called", payload);
  return nextVersion;
}

export async function emitRequestUpdated(
  centerCode: string,
  request: ServiceRequestDto,
  version?: number,
): Promise<number> {
  const normalizedCode = centerCode.trim().toUpperCase();
  const nextVersion = await resolveNextVersion(normalizedCode, version);
  if (!ioInstance) return nextVersion;

  const payload = { ...request, version: nextVersion };
  ioInstance
    .to(`center_${normalizedCode}`)
    .to(`request_${request.id}`)
    .emit("request:updated", payload);
  return nextVersion;
}

// ---------- Automatic Stage 1 READY Notifications ----------

export async function triggerReadyNotificationsForService(
  serviceId: string,
  serviceDate: string,
): Promise<void> {
  try {
    const service = (await db("services as s")
      .join("offices as o", "o.id", "s.office_id")
      .select(
        "s.id",
        "s.office_id",
        "s.status",
        "s.default_duration_mins",
        "o.code as center_code",
      )
      .where("s.id", serviceId)
      .first()) as
      | {
          id: string;
          office_id: string;
          status: "OPEN" | "PAUSED" | "CLOSED";
          default_duration_mins: number;
          center_code: string;
        }
      | undefined;

    if (!service || service.status !== "OPEN") return;

    const activeBoothRow = await db("booths")
      .where({ service_id: serviceId, status: "ACTIVE" })
      .count<{ count: string }>("id as count")
      .first();
    const activeBooths = Number(activeBoothRow?.count ?? 0);
    if (activeBooths <= 0) return;

    const effectiveDuration = await getEffectiveDurationMins(
      serviceId,
      service.default_duration_mins,
    );

    const waitingTokens = (await db("queue_tokens")
      .select(
        "id",
        "request_id",
        "visit_phase",
        "token_code",
        "sequence_num",
      )
      .where({
        service_id: serviceId,
        service_date: serviceDate,
        status: "WAITING",
      })
      .orderBy("sequence_num", "asc")) as Array<{
      id: string;
      request_id: string | null;
      visit_phase: VisitPhase | null;
      token_code: string;
      sequence_num: number;
    }>;

    for (let index = 0; index < waitingTokens.length; index++) {
      const token = waitingTokens[index];
      const applicantsAhead = index;
      const ewtMinutes = calculateEwtMinutes(
        service.status,
        effectiveDuration,
        activeBooths,
        applicantsAhead,
      );

      const isApproaching =
        applicantsAhead <= 2 ||
        (typeof ewtMinutes === "number" && ewtMinutes <= 15);

      if (!isApproaching || !token.request_id) {
        continue;
      }

      // Deduplicate Stage 1 READY notifications per (request_id, token_code)
      const existing = await db("citizen_notifications")
        .select("id")
        .where({
          request_id: token.request_id,
          stage: "READY",
          token_code: token.token_code,
        })
        .first();

      if (existing) {
        continue;
      }

      const visitPhase: VisitPhase = token.visit_phase ?? "BIOMETRIC";
      await db.transaction(async (trx) => {
        await trx("citizen_notifications").insert({
          request_id: token.request_id,
          stage: "READY",
          visit_phase: visitPhase,
          title:
            visitPhase === "PICKUP"
              ? "Ready — Your ID pickup turn is approaching"
              : "Ready — Your biometric turn is approaching",
          message:
            applicantsAhead === 0
              ? `Ticket ${token.token_code} is next in line! Please stay close to the waiting area.`
              : `Ticket ${token.token_code} has ${applicantsAhead} applicant(s) ahead (est. ~${ewtMinutes} min). Please get ready.`,
          token_code: token.token_code,
          booth_number: null,
        });

        await trx("queue_events").insert({
          office_id: service.office_id,
          type: "NOTIFICATION_READY",
          actor: "AUTOMATION",
          service_id: service.id,
          token_code: token.token_code,
          booth_number: null,
        });
      });

      // Broadcast updated request & token strictly after commit
      const [updatedReq, updatedTok] = await Promise.all([
        getServiceRequestDtoById(token.request_id),
        enrichTokenById(token.id),
      ]);
      await emitRequestUpdated(service.center_code, updatedReq);
      await emitTokenUpdated(service.center_code, updatedTok);
    }
  } catch (error) {
    logger.error(
      { error, serviceId, serviceDate },
      "Failed to trigger automatic READY notifications",
    );
  }
}
