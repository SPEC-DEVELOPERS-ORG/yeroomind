import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import { subscribeQueueChanges } from "../api/queueEngine";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";
const MOCK_API = import.meta.env.VITE_MOCK_API === "true";

/**
 * Refreshes queue data when the local mock state changes, on a polling
 * interval, and (with a real backend) when the server pushes queue events.
 */
export function useQueueSync(
  onChange: (initial?: boolean) => void,
  intervalMs: number,
  centerCode?: string,
  isMockApi = MOCK_API,
): void {
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    const refresh = () => onChangeRef.current(false);
    const initial = window.setTimeout(() => onChangeRef.current(true), 0);
    const unsubscribe = subscribeQueueChanges(refresh);
    const timer = window.setInterval(refresh, intervalMs);

    let socket: Socket | null = null;
    if (!isMockApi) {
      socket = io(SOCKET_URL, { transports: ["websocket", "polling"] });
      socket.on("connect", () => {
        if (centerCode) {
          socket?.emit("join", { rooms: [`center_${centerCode}`] });
        }
        refresh();
      });
      socket.on("queue:updated", refresh);
      socket.on("token:updated", refresh);
      socket.on("token:called", refresh);
    }

    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
      unsubscribe();
      socket?.disconnect();
    };
  }, [centerCode, intervalMs, isMockApi]);
}
