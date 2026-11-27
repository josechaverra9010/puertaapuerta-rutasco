import type { Booking, Trip } from "@/lib/trips-store";
import { registerRutascoServiceWorker } from "@/lib/pwa-register";
import { fetchPushConfig, subscribeDriverPush, unsubscribeDriverPush } from "./push-subscribe";
import {
  departureNotificationFireAt,
  departureReminderSnapshot,
  DEPARTURE_REMINDER_LEAD_MINUTES,
  tripDepartureTimestamp,
} from "./departure-reminder";

const PREF_KEY = "rutasco.driver.departureNotifications";
const NOTIFIED_PREFIX = "rutasco.departure.notified.";

export type NotificationSupport = "unsupported" | "default" | "granted" | "denied";

export function departureNotificationsEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(PREF_KEY) === "1";
}

export function setDepartureNotificationsEnabled(enabled: boolean) {
  localStorage.setItem(PREF_KEY, enabled ? "1" : "0");
}

export function getNotificationSupport(): NotificationSupport {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  return "default";
}

export function wasDepartureNotified(tripId: string): boolean {
  return localStorage.getItem(NOTIFIED_PREFIX + tripId) === "1";
}

export function markDepartureNotified(tripId: string) {
  localStorage.setItem(NOTIFIED_PREFIX + tripId, "1");
}

export function shouldFireDepartureNotification(
  trip: Pick<Trip, "id" | "fecha" | "hora" | "status">,
  nowMs = Date.now(),
): boolean {
  if (wasDepartureNotified(trip.id)) return false;
  if (trip.status === "en_curso" || trip.status === "finalizado" || trip.status === "cancelado") {
    return false;
  }
  const fireAt = departureNotificationFireAt(trip.fecha, trip.hora);
  if (nowMs < fireAt) return false;
  const departure = tripDepartureTimestamp(trip.fecha, trip.hora);
  if (nowMs > departure) return false;
  return true;
}

export function buildDepartureNotificationContent(trip: Trip, passengers: Booking[]) {
  const snap = departureReminderSnapshot(trip, passengers);
  const route = `${trip.origen} → ${trip.destino}`;
  return {
    title: `Salida en ${DEPARTURE_REMINDER_LEAD_MINUTES} min · RutasCo`,
    body: `${route}. ${snap.text}`,
    tag: `departure-${trip.id}`,
    url: "/conductor",
  };
}

export async function ensureDepartureNotificationPermission(): Promise<NotificationSupport> {
  const support = getNotificationSupport();
  if (support === "unsupported" || support === "denied") return support;
  if (support === "granted") {
    await registerRutascoServiceWorker();
    await tryRegisterServerPush();
    return "granted";
  }
  const result = await Notification.requestPermission();
  if (result === "granted") {
    await registerRutascoServiceWorker();
    await tryRegisterServerPush();
    return "granted";
  }
  return result === "denied" ? "denied" : "default";
}

async function tryRegisterServerPush() {
  try {
    const config = await fetchPushConfig();
    if (config.enabled) {
      await subscribeDriverPush();
    }
  } catch (err) {
    console.warn("Push del servidor no disponible", err);
  }
}

export async function disableDepartureNotifications() {
  setDepartureNotificationsEnabled(false);
  try {
    await unsubscribeDriverPush();
  } catch {
    /* ignore */
  }
}

export async function serverPushAvailable(): Promise<boolean> {
  try {
    const config = await fetchPushConfig();
    return config.enabled && Boolean(config.publicKey);
  } catch {
    return false;
  }
}

export async function showDepartureNotification(trip: Trip, passengers: Booking[]) {
  const content = buildDepartureNotificationContent(trip, passengers);
  if (Notification.permission !== "granted") return false;

  try {
    const reg = await registerRutascoServiceWorker();
    if (reg?.active) {
      reg.active.postMessage({ type: "SHOW_DEPARTURE", ...content });
    } else {
      new Notification(content.title, {
        body: content.body,
        tag: content.tag,
        icon: "/icons/rutasco.svg",
      });
    }
    markDepartureNotified(trip.id);
    return true;
  } catch (err) {
    console.warn("No se pudo mostrar la notificación", err);
    return false;
  }
}

export function msUntilDepartureNotification(trip: Pick<Trip, "fecha" | "hora">, nowMs = Date.now()): number {
  return departureNotificationFireAt(trip.fecha, trip.hora) - nowMs;
}
