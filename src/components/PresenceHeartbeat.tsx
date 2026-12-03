import { useMutation } from "convex/react";
import { useEffect } from "react";
import { api } from "@/lib/api";

const HEARTBEAT_INTERVAL = 45_000;

export function PresenceHeartbeat() {
  const touchActive = useMutation(api.profiles.touchActive);

  useEffect(() => {
    let lastHeartbeat = 0;

    function heartbeat() {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastHeartbeat < HEARTBEAT_INTERVAL) return;
      lastHeartbeat = now;
      void touchActive({}).catch((error) => {
        if (import.meta.env.DEV) console.error("Presence heartbeat failed.", error);
      });
    }

    heartbeat();
    document.addEventListener("pointerdown", heartbeat, { passive: true });
    document.addEventListener("keydown", heartbeat);
    document.addEventListener("scroll", heartbeat, { capture: true, passive: true });
    document.addEventListener("visibilitychange", heartbeat);
    window.addEventListener("focus", heartbeat);
    return () => {
      document.removeEventListener("pointerdown", heartbeat);
      document.removeEventListener("keydown", heartbeat);
      document.removeEventListener("scroll", heartbeat, true);
      document.removeEventListener("visibilitychange", heartbeat);
      window.removeEventListener("focus", heartbeat);
    };
  }, [touchActive]);

  return null;
}
