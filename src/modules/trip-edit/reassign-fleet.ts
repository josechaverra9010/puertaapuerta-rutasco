import type { FleetUnit } from "@/modules/fleet";
import type { Trip } from "@/lib/trips-store";

export function normalizePlaca(placa: string): string {
  return placa.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

/** Primera unidad del catálogo distinta a la asignada al viaje con incidente. */
export function suggestReassignFleet(units: FleetUnit[], trip: Trip): FleetUnit | null {
  const current = normalizePlaca(trip.placa);
  const pool = units.filter((u) => u.activo);
  const candidates = pool.length > 0 ? pool : units;
  return candidates.find((u) => normalizePlaca(u.placa) !== current) ?? null;
}

export function isSameAssignment(
  trip: Trip,
  conductor: string,
  placa: string,
  driverId?: string | null,
): boolean {
  const samePlaca = normalizePlaca(placa) === normalizePlaca(trip.placa);
  const sameConductor = conductor.trim().toLowerCase() === trip.conductor.trim().toLowerCase();
  const tripDriver = trip.driverId ?? null;
  const nextDriver = driverId ?? null;
  if (tripDriver && nextDriver) return tripDriver === nextDriver;
  return samePlaca && sameConductor;
}
