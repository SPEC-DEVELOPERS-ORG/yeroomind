import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import i18n from "@shared/utils/i18n";
import { getToken, isMockApiEnabled } from "../api/citizenApi";
import { subscribeQueueChanges } from "@shared/api/queueEngine";
import type { Token } from "@shared/types";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

interface TicketEvent {
  version?: number;
  status?: Token["status"];
  applicantsAhead?: number;
  ewtMinutes?: number | "unavailable";
  boothNumber?: number | null;
}

interface RealtimeState {
  connection: "connected" | "polling" | "connecting";
  getReady: boolean;
  yourTurn: boolean;
  unlockAlerts: () => Promise<void>;
}

export function useTicketRealtime(
  tokenId: string,
  accessSecret: string,
  setTicket: (ticket: Token) => void,
): RealtimeState {
  const socketRef = useRef<Socket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const lastVersionRef = useRef(-1);
  const getReadyShownRef = useRef(false);
  const [connection, setConnection] = useState<
    "connected" | "polling" | "connecting"
  >(isMockApiEnabled ? "polling" : "connecting");
  const [getReady, setGetReady] = useState(false);
  const [yourTurn, setYourTurn] = useState(false);

  async function unlockAlerts() {
    if (typeof window.AudioContext !== "undefined") {
      audioContextRef.current ??= new AudioContext();
      if (audioContextRef.current.state === "suspended") {
        await audioContextRef.current.resume();
      }
    }

    if ("Notification" in window && Notification.permission === "default") {
      await Notification.requestPermission();
    }
  }

  function playChime(loud = false) {
    const context = audioContextRef.current;
    if (!context || context.state !== "running") return;

    const now = context.currentTime;
    const gain = context.createGain();
    gain.gain.setValueAtTime(loud ? 0.18 : 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (loud ? 1.2 : 0.6));
    gain.connect(context.destination);

    const frequencies = loud ? [523.25, 659.25, 783.99] : [440, 523.25];
    frequencies.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      oscillator.connect(gain);
      oscillator.start(now + index * 0.12);
      oscillator.stop(now + 0.55 + index * 0.12);
    });

    if ("vibrate" in navigator) {
      navigator.vibrate(loud ? [180, 80, 180] : 180);
    }
  }

  const showBrowserNotification = useCallback(
    (title: string, body: string) => {
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(title, { body, tag: `yeroomind-${tokenId}` });
      }
    },
    [tokenId],
  );

  useEffect(() => {
    return () => {
      const context = audioContextRef.current;
      audioContextRef.current = null;
      if (context && context.state !== "closed") {
        void context.close().catch(() => undefined);
      }
    };
  }, []);

  useEffect(() => {
    if (!tokenId || !accessSecret) return;
    lastVersionRef.current = -1;
    getReadyShownRef.current = false;

    async function refreshFromServer(reason: "poll" | "socket") {
      try {
        const latest = await getToken(tokenId, accessSecret);
        setTicket(latest);

        const isCalled =
          latest.status === "CALLED" || latest.status === "RECALLED";
        setYourTurn(isCalled);
        if (latest.applicantsAhead <= 3 && latest.status === "WAITING") {
          if (!getReadyShownRef.current) {
            getReadyShownRef.current = true;
            setGetReady(true);
            playChime(false);
            showBrowserNotification(
              i18n.t("tracker.notifications.getReadyTitle"),
              i18n.t("tracker.notifications.getReadyBody", {
                count: latest.applicantsAhead,
              }),
            );
          }
        } else if (latest.applicantsAhead > 3) {
          getReadyShownRef.current = false;
          setGetReady(false);
        }

        if (reason === "socket") {
          setConnection((current) =>
            current === "connected" ? current : "connected",
          );
        }
      } catch {
        if (isMockApiEnabled || !socketRef.current?.connected) {
          setConnection("polling");
        }
      }
    }

    let pollTimer: number | undefined;
    let unsubscribeQueue: (() => void) | undefined;

    if (isMockApiEnabled) {
      pollTimer = window.setInterval(
        () => void refreshFromServer("poll"),
        10_000,
      );
      unsubscribeQueue = subscribeQueueChanges(
        () => void refreshFromServer("poll"),
      );
      void refreshFromServer("poll");
    } else {
      const socket = io(SOCKET_URL, {
        auth: { accessSecret },
        transports: ["websocket", "polling"],
      });
      socketRef.current = socket;

      socket.on("connect", () => {
        setConnection("connected");
        socket.emit("join", { rooms: [`token_${tokenId}`] });
        void refreshFromServer("socket");
      });

      socket.on("disconnect", () => {
        setConnection("polling");
      });

      socket.on("token:updated", (event: TicketEvent) => {
        if (
          typeof event.version === "number" &&
          event.version <= lastVersionRef.current
        )
          return;
        if (typeof event.version === "number")
          lastVersionRef.current = event.version;
        void refreshFromServer("socket");
      });

      socket.on("token:called", (event: TicketEvent) => {
        if (
          typeof event.version === "number" &&
          event.version <= lastVersionRef.current
        )
          return;
        if (typeof event.version === "number")
          lastVersionRef.current = event.version;
        setGetReady(false);
        setYourTurn(true);
        playChime(true);
        showBrowserNotification(
          i18n.t("tracker.notifications.yourTurnTitle"),
          i18n.t("tracker.notifications.yourTurnBody", {
            number: event.boothNumber ?? "—",
          }),
        );
        void refreshFromServer("socket");
      });

      socket.io.on("reconnect", () => void refreshFromServer("socket"));

      pollTimer = window.setInterval(() => {
        if (!socket.connected) void refreshFromServer("poll");
      }, 10_000);
    }

    const unlockOnInteraction = () => {
      void unlockAlerts();
      window.removeEventListener("pointerdown", unlockOnInteraction);
    };
    window.addEventListener("pointerdown", unlockOnInteraction, { once: true });

    return () => {
      if (pollTimer) window.clearInterval(pollTimer);
      unsubscribeQueue?.();
      window.removeEventListener("pointerdown", unlockOnInteraction);
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [accessSecret, setTicket, showBrowserNotification, tokenId]);

  return { connection, getReady, yourTurn, unlockAlerts };
}
