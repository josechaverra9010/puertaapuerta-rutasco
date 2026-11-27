import { formatFecha, type Trip } from "@/lib/trips-store";
import { tripWhenPhrase } from "@/modules/notices/passenger-notice";

export type DriverIncidentReason = "falla_mecanica" | "trancon" | "salud" | "otro";

export type DriverIncident = {
  reason: DriverIncidentReason;
  note?: string | null;
  at: string;
  by?: string | null;
};

export const DRIVER_INCIDENT_REASONS: DriverIncidentReason[] = ["falla_mecanica", "trancon", "salud", "otro"];

export const DRIVER_INCIDENT_LABEL: Record<DriverIncidentReason, string> = {
  falla_mecanica: "Falla mecánica",
  trancon: "Trancón / vía",
  salud: "Salud",
  otro: "Otro",
};

export function driverIncidentReasonPhrase(reason: DriverIncidentReason, note?: string | null): string {
  if (reason === "otro" && note) {
    return note;
  }
  const base = DRIVER_INCIDENT_LABEL[reason];
  if (note && reason !== "otro") {
    return `${base}: ${note}`;
  }
  return base;
}

export function passengerIncidentMessage(trip: Trip, reason: DriverIncidentReason, note?: string | null): string {
  const when = tripWhenPhrase(trip.fecha, trip.hora);
  const motivo = driverIncidentReasonPhrase(reason, note);
  return (
    `Hola, soy tu conductor del viaje ${trip.origen} → ${trip.destino} ${when}. ` +
    `Lamentablemente no podré salir por ${motivo}. El operador de RutasCo te contactará para reasignar o reprogramar. Disculpa las molestias.`
  );
}

export function incidentSummary(trip: Trip, incident: DriverIncident): string {
  const motivo = driverIncidentReasonPhrase(incident.reason, incident.note);
  return `${trip.conductor} · ${formatFecha(trip.fecha)} ${trip.hora} · ${motivo}`;
}

/** Mensaje para avisar al operador por WhatsApp tras «No puedo ir». */
export function operatorIncidentWhatsAppMessage(
  trip: Trip,
  reason: DriverIncidentReason,
  note?: string | null,
  passengerCount?: number,
): string {
  const when = tripWhenPhrase(trip.fecha, trip.hora);
  const motivo = driverIncidentReasonPhrase(reason, note);
  const pax =
    typeof passengerCount === "number"
      ? `\nPasajeros con reserva: ${passengerCount}.`
      : "";
  return (
    `Hola, soy ${trip.conductor} (RutasCo). No puedo ir al viaje ${trip.origen} → ${trip.destino} ${when}.\n` +
    `Motivo: ${motivo}.\n` +
    `Vehículo ${trip.vehiculo} · placa ${trip.placa}.${pax}\n` +
    `Por favor reasignar conductor o cancelar. También envié el aviso en el panel.`
  );
}
