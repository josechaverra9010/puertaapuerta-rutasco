import type { Booking, Trip } from "@/lib/trips-store";
import { isActiveBooking } from "@/modules/statuses";
import { departureReminderApplies, minutesUntilDeparture } from "./departure-window";
import { firstName, meetingPoint } from "./passenger-notice";

export function passengerDepartureReminderMessage(
  booking: Booking,
  trip: Trip,
  minutesLeft: number,
): string {
  const hora = trip.hora.slice(0, 5);
  let timing: string;
  if (minutesLeft > 0) {
    timing = `faltan ${minutesLeft} min para la salida (${hora})`;
  } else if (minutesLeft === 0) {
    timing = `es la hora de salida (${hora})`;
  } else {
    timing = `la salida programada era a las ${hora}`;
  }

  return [
    `Recordatorio RutasCo`,
    "",
    `Hola ${firstName(booking.pasajero)},`,
    "",
    `Tu viaje ${trip.origen} → ${trip.destino}: ${timing}.`,
    `Punto de encuentro: ${meetingPoint(trip)}`,
    "",
    `Conductor: ${trip.conductor}`,
    `Vehículo: ${trip.vehiculo} · Placa ${trip.placa}`,
    `Reserva #${booking.id.slice(0, 8).toUpperCase()}`,
    "",
    "Llega 15 minutos antes con tu documento. Si no puedes ir, avisa por este chat.",
  ].join("\n");
}

export function passengerDepartureReminderHeadline(trip: Pick<Trip, "hora">, minutesLeft: number): string {
  const hora = trip.hora.slice(0, 5);
  if (minutesLeft > 0) return `Salida a las ${hora} · faltan ${minutesLeft} min`;
  if (minutesLeft === 0) return `Salida a las ${hora} · es la hora`;
  return `Salida a las ${hora} · revisa el punto de encuentro`;
}

export function passengerDepartureReminderSnapshot(
  booking: Booking,
  trip: Trip,
  nowMs = Date.now(),
) {
  const minutesLeft = minutesUntilDeparture(trip.fecha, trip.hora, nowMs);
  const applies = isActiveBooking(booking.status) && departureReminderApplies(trip, nowMs);
  return {
    applies,
    minutesLeft,
    urgent: minutesLeft <= 0,
    headline: passengerDepartureReminderHeadline(trip, minutesLeft),
    message: passengerDepartureReminderMessage(booking, trip, minutesLeft),
    meetingPoint: meetingPoint(trip),
  };
}
