import type { Booking, Trip } from "@/lib/trips-store";
import { isActiveBooking } from "@/modules/statuses";
import { firstName, meetingPoint, tripWhenPhrase, whatsappHref } from "./passenger-notice";

export const BROADCAST_KINDS = ["at_point", "leaving_10", "delay_20"] as const;
export type BroadcastKind = (typeof BROADCAST_KINDS)[number];

export const BROADCAST_KIND_LABEL: Record<BroadcastKind, string> = {
  at_point: "Estoy en el punto",
  leaving_10: "Salen en 10 min",
  delay_20: "Voy 20 min tarde",
};

export function broadcastBody(trip: Trip, kind: BroadcastKind): string {
  const punto = meetingPoint(trip);
  const when = tripWhenPhrase(trip.fecha, trip.hora);
  const firma = `${trip.conductor} · ${trip.placa}`;
  switch (kind) {
    case "at_point":
      return [
        `Ya estoy en el punto de encuentro.`,
        `Punto: ${punto}`,
        `Viaje ${trip.origen} → ${trip.destino} ${when}.`,
        firma,
        "RutasCo",
      ].join("\n");
    case "leaving_10":
      return [
        `El viaje ${trip.origen} → ${trip.destino} sale en 10 minutos.`,
        `Punto: ${punto}`,
        "Por favor llega ya.",
        firma,
        "RutasCo",
      ].join("\n");
    case "delay_20":
      return [
        `Voy unos 20 minutos tarde al punto de encuentro.`,
        `El viaje ${trip.origen} → ${trip.destino} ${when} no se cancela.`,
        `Punto: ${punto}`,
        firma,
        "RutasCo",
      ].join("\n");
  }
}

export function broadcastMessage(booking: Booking, body: string): string {
  return `Hola ${firstName(booking.pasajero)},\n\n${body}`;
}

export function broadcastRecipients(passengers: Booking[]): Booking[] {
  return passengers.filter((p) => isActiveBooking(p.status) && Boolean(whatsappHref(p.telefono, "ok")));
}

export function broadcastSkipped(passengers: Booking[]): Booking[] {
  return passengers.filter((p) => isActiveBooking(p.status) && !whatsappHref(p.telefono, "ok"));
}
