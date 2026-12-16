import { useEffect, useState } from "react";

/** The current time, refreshed on an interval for "active 5m ago" style labels. */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

/** "5h 12m" until a moment, for daily resets. */
export function untilLabel(until: number, now: number) {
  const minutes = Math.max(0, Math.ceil((until - now) / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}
