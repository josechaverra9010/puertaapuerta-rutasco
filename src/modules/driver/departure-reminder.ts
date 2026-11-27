import type { Trip } from "@/lib/trips-store";
import type { Booking } from "@/lib/trips-store";
import { rollcallState, type TripStatus } from "@/modules/statuses";

/** Ventana del recordatorio en panel (base para notificaciones push después). */
export const DEPARTURE_REMINDER_LEAD_MINUTES = 30;

/** Minutos después de la hora de salida en que sigue mostrando el aviso si el viaje no inició. */
export const DEPARTURE_REMINDER_OVERDUE_MINUTES = 120;

const BOGOTA_OFFSET = "-05:00";

export function tripDepartureTimestamp(fecha: string, hora: string): number {
  const hhmm = hora.slice(0, 5);
  return new Date(`${fecha}T${hhmm}:00${BOGOTA_OFFSET}`).getTime();
}

export function minutesUntilDeparture(fecha: string, hora: string, nowMs = Date.now()): number {
  return Math.round((tripDepartureTimestamp(fecha, hora) - nowMs) / 60_000);
}

function liveTripStatus(status?: TripStatus) {
  return status === "publicado" || status === "lleno" || status === "en_curso";
}

export function departureReminderApplies(trip: Pick<Trip, "fecha" | "hora" | "status">, nowMs = Date.now()): boolean {
  if (!liveTripStatus(trip.status)) return false;
  if (trip.status === "en_curso") return false;
  const mins = minutesUntilDeparture(trip.fecha, trip.hora, nowMs);
  return mins <= DEPARTURE_REMINDER_LEAD_MINUTES && mins >= -DEPARTURE_REMINDER_OVERDUE_MINUTES;
}

export function countPassengersBoarded(passengers: Booking[]): number {
  return passengers.filter((p) => rollcallState(p) === "a_bordo").length;
}

/** Texto único para panel y, más adelante, notificación del teléfono. */
export function departureReminderText(
  trip: Pick<Trip, "hora">,
  boarded: number,
  minutesLeft: number,
): string {
  const hora = trip.hora.slice(0, 5);
  const aboardPhrase = `${boarded} a bordo`;

  if (minutesLeft > 0) {
    return `Sales a las ${hora} · faltan ${minutesLeft} min · ${aboardPhrase}`;
  }
  if (minutesLeft === 0) {
    return `Sales a las ${hora} · es la hora · ${aboardPhrase}`;
  }
  const late = Math.abs(minutesLeft);
  return `Sales a las ${hora} · hace ${late} min · ${aboardPhrase}`;
}

/** Momento en que debe dispararse la notificación (30 min antes de la salida). */
export function departureNotificationFireAt(fecha: string, hora: string): number {
  return tripDepartureTimestamp(fecha, hora) - DEPARTURE_REMINDER_LEAD_MINUTES * 60_000;
}

export function departureReminderSnapshot(
  trip: Pick<Trip, "fecha" | "hora" | "status">,
  passengers: Booking[],
  nowMs = Date.now(),
) {
  const minutesLeft = minutesUntilDeparture(trip.fecha, trip.hora, nowMs);
  const boarded = countPassengersBoarded(passengers);
  return {
    applies: departureReminderApplies(trip, nowMs),
    minutesLeft,
    boarded,
    text: departureReminderText(trip, boarded, minutesLeft),
    urgent: minutesLeft <= 0,
  };
}
