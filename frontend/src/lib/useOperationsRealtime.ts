"use client";

import { useEffect } from "react";

export const OPERATIONS_CHANGED = "parking:operations-changed";

export function useOperationsRealtime(accountId: string | null) {
  useEffect(() => {
    if (!accountId) return;
    let stopped = false;
    let socket: WebSocket | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let heartbeat: ReturnType<typeof setTimeout> | undefined;
    let delay = 1000;

    const notify = (changes: string[] | null) =>
      window.dispatchEvent(new CustomEvent(OPERATIONS_CHANGED, { detail: changes }));

    function connect() {
      const target = new URL("/api/v1/realtime/operations", window.location.href);
      target.protocol = target.protocol === "https:" ? "wss:" : "ws:";
      const connection = new WebSocket(target);
      socket = connection;
      let sequence = 0;
      const checkHeartbeat = () => {
        clearTimeout(heartbeat);
        heartbeat = setTimeout(() => connection.close(), 35000);
      };
      checkHeartbeat();
      connection.onopen = () => {
        if (!stopped) notify(null);
      };
      connection.onmessage = ({ data }) => {
        if (stopped || typeof data !== "string" || data.length > 2048) return;
        try {
          const message = JSON.parse(data);
          if (message.schemaVersion !== 1) return;
          if (message.eventType === "heartbeat") {
            checkHeartbeat();
            delay = 1000;
            return;
          }
          if (message.eventType !== "operations.changed" ||
              !Number.isSafeInteger(message.sequence) || message.sequence <= sequence ||
              !Array.isArray(message.changes) ||
              !message.changes.every((change: unknown) => typeof change === "string")) return;
          sequence = message.sequence;
          checkHeartbeat();
          delay = 1000;
          notify(message.changes);
        } catch {
          // Invalid frames are ignored; REST remains authoritative.
        }
      };
      connection.onclose = () => {
        clearTimeout(heartbeat);
        if (stopped) return;
        retry = setTimeout(connect, delay + Math.random() * 500);
        delay = Math.min(30000, delay * 2);
      };
    }
    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      clearTimeout(heartbeat);
      socket?.close();
    };
  }, [accountId]);
}
