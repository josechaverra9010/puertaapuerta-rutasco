import type { Booking, Trip } from "@/lib/trips-store";
import { isActiveBooking, rollcallState, type TripStatus } from "./statuses";

export type PassengerTripPhase =
  | "programado"
  | "en_camino"
  | "en_punto"
  | "en_ruta"
  | "finalizado"
  | "cancelado";

export type PassengerTripPhaseMeta = {
  label: string;
  hint: string;
};

export const PASSENGER_TRIP_PHASE: Record<PassengerTripPhase, PassengerTripPhaseMeta> = {
  programado: {
    label: "Salida confirmada",
    hint: "Te avisamos aquí cuando el conductor se acerque al punto.",
  },
  en_camino: {
    label: "Conductor en camino",
    hint: "Va hacia el punto de encuentro. No hace falta llamar: actualiza solo.",
  },
  en_punto: {
    label: "Conductor en el punto",
    hint: "Ya está en el lugar de salida. Preséntate con tu nombre y cédula.",
  },
  en_ruta: {
    label: "En ruta",
    hint: "El viaje ya salió hacia tu destino.",
  },
  finalizado: {
    label: "Viaje finalizado",
    hint: "Gracias por viajar con RutasCo.",
  },
  cancelado: {
    label: "Viaje cancelado",
    hint: "Si tienes dudas, escribe al operador por WhatsApp.",
  },
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function passengerTripPhase(trip: Trip, booking?: Pick<Booking, "status" | "aBordo">): PassengerTripPhase {
  const status = (trip.status ?? "publicado") as TripStatus;
  if (status === "cancelado") return "cancelado";
  if (status === "finalizado") return "finalizado";

  if (status === "en_curso") {
    if (booking && rollcallState(booking) === "a_bordo") return "en_ruta";
    return "en_punto";
  }

  if (trip.fecha === todayIso()) return "en_camino";
  return "programado";
}

export function passengerTripPhaseMeta(trip: Trip, booking?: Pick<Booking, "status" | "aBordo">): PassengerTripPhaseMeta {
  const phase = passengerTripPhase(trip, booking);
  const base = PASSENGER_TRIP_PHASE[phase];
  if (phase === "en_ruta" && trip.destino) {
    return {
      label: `En ruta a ${trip.destino}`,
      hint: base.hint,
    };
  }
  return base;
}

export function passengerTripStatusVisible(
  trip: Trip,
  booking?: Pick<Booking, "status" | "aBordo">,
): boolean {
  if (!booking || !isActiveBooking(booking.status)) {
    return passengerTripPhase(trip, booking) === "cancelado";
  }
  const phase = passengerTripPhase(trip, booking);
  return phase !== "programado";
}

export function passengerTripStatusBadgeClass(phase: PassengerTripPhase): string {
  switch (phase) {
    case "en_camino":
      return "border-transparent bg-sky-100 text-sky-900";
    case "en_punto":
      return "border-transparent bg-amber-100 text-amber-900";
    case "en_ruta":
      return "border-transparent bg-emerald-100 text-emerald-900";
    case "finalizado":
      return "border-border bg-muted text-muted-foreground";
    case "cancelado":
      return "border-transparent bg-destructive/10 text-destructive";
    default:
      return "border-transparent bg-primary/10 text-primary";
  }
}
