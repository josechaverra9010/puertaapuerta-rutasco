import { api } from "@/lib/api";
import { updateBookingRollcall, type Booking, type Trip } from "@/lib/trips-store";
import type { RollcallState } from "@/modules/statuses";
import type { FleetUnit } from "@/modules/fleet";

export type DriverTripCard = {
  trip: Trip;
  passengers: Booking[];
  summary: {
    pasajeros: number;
    asientos: number;
    cupos: number;
    disponibles: number;
    total: number;
  };
};

export type DriverRevenueBreakdown = {
  esperado: number;
  anticipado: number;
  efectivoCobrado: number;
  efectivoPendiente: number;
  recaudoReal: number;
  faltante: number;
};

export type DriverHistoryTrip = {
  trip: Trip;
  asientos: number;
  recaudo: number;
  breakdown?: DriverRevenueBreakdown;
};

export type DriverHistoryTotals = {
  trips: number;
  seats: number;
  revenue: number;
  recaudoReal?: number;
  anticipado?: number;
  efectivoCobrado?: number;
  faltante?: number;
};

export type DriverHistory = {
  days: number;
  weekDays: number;
  from: string;
  weekFrom: string;
  to: string;
  trips: DriverHistoryTrip[];
  totals: DriverHistoryTotals;
  weekTotals: DriverHistoryTotals;
};

export type OperatorContact = {
  telefono: string | null;
  nombre: string | null;
  display: string | null;
};

export type DriverBoard = {
  today: string;
  operator: OperatorContact;
  history: DriverHistory;
  stats: {
    tripsToday: number;
    seatsToday: number;
    revenueToday: number;
    upcoming: number;
  };
  units: FleetUnit[];
  nextTrip: DriverTripCard | null;
  trips: DriverTripCard[];
};

export async function getDriverBoard(): Promise<DriverBoard> {
  return api<DriverBoard>("/driver/board");
}

export async function setPassengerRollcall(bookingId: string, state: RollcallState) {
  await updateBookingRollcall(bookingId, state);
}

export async function reportDriverIncident(
  tripId: string,
  payload: { reason: "falla_mecanica" | "trancon" | "salud" | "otro"; note?: string },
) {
  return api<{ trip: Trip }>(`/trips/${tripId}/incident`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
