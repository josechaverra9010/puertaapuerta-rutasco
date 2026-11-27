import { useCallback, useEffect, useRef, useState } from "react";
import type { Booking, Trip } from "@/lib/trips-store";
import { registerRutascoServiceWorker } from "@/lib/pwa-register";
import {
  departureNotificationsEnabled,
  ensureDepartureNotificationPermission,
  getNotificationSupport,
  msUntilDepartureNotification,
  disableDepartureNotifications,
  setDepartureNotificationsEnabled,
  shouldFireDepartureNotification,
  showDepartureNotification,
  type NotificationSupport,
} from "./departure-notifications";

type NextTrip = {
  trip: Trip;
  passengers: Booking[];
} | null;

export function useDepartureNotifications(nextTrip: NextTrip) {
  const [enabled, setEnabled] = useState(() => departureNotificationsEnabled());
  const [support, setSupport] = useState<NotificationSupport>(() => getNotificationSupport());
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setSupport(getNotificationSupport());
    if (departureNotificationsEnabled() && getNotificationSupport() === "granted") {
      void registerRutascoServiceWorker();
    }
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const tryNotify = useCallback(async () => {
    if (!nextTrip || !enabled || support !== "granted") return;
    const { trip, passengers } = nextTrip;
    if (!shouldFireDepartureNotification(trip)) return;
    await showDepartureNotification(trip, passengers);
  }, [enabled, nextTrip, support]);

  const schedule = useCallback(() => {
    clearTimer();
    if (!nextTrip || !enabled || support !== "granted") return;

    const { trip } = nextTrip;
    const delay = msUntilDepartureNotification(trip);
    if (delay <= 0) {
      void tryNotify();
      return;
    }

    timerRef.current = window.setTimeout(() => {
      void tryNotify();
    }, Math.min(delay, 2_147_483_647));
  }, [clearTimer, enabled, nextTrip, support, tryNotify]);

  useEffect(() => {
    schedule();
    return clearTimer;
  }, [schedule, clearTimer]);

  useEffect(() => {
    if (!enabled || support !== "granted") return;
    const id = window.setInterval(() => {
      void tryNotify();
    }, 60_000);
    return () => window.clearInterval(id);
  }, [enabled, support, tryNotify]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") void tryNotify();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [tryNotify]);

  const enable = useCallback(async () => {
    const perm = await ensureDepartureNotificationPermission();
    setSupport(perm);
    if (perm === "granted") {
      setDepartureNotificationsEnabled(true);
      setEnabled(true);
      void tryNotify();
      schedule();
      return true;
    }
    return false;
  }, [schedule, tryNotify]);

  const disable = useCallback(() => {
    void disableDepartureNotifications();
    setEnabled(false);
    clearTimer();
  }, [clearTimer]);

  return { enabled, support, enable, disable };
}
