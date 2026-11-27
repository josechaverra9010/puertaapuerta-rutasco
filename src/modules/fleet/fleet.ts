import { api } from "@/lib/api";

export type FleetUnit = {
  id: string;
  conductor: string;
  telefono?: string | null;
  placa: string;
  vehiculo: string;
  asientos: number;
  activo: boolean;
  userId?: string | null;
  createdAt: string;
};

export type FleetInput = {
  conductor: string;
  placa: string;
  vehiculo: string;
  telefono?: string;
  asientos?: number;
  activo?: boolean;
};

export async function listFleet(all = false): Promise<FleetUnit[]> {
  const q = all ? "?all=1" : "";
  const data = await api<{ fleet: FleetUnit[] }>(`/fleet${q}`);
  return data.fleet ?? [];
}

export async function createFleet(input: FleetInput): Promise<FleetUnit> {
  const data = await api<{ fleet: FleetUnit }>("/fleet", { method: "POST", json: input });
  return data.fleet;
}

export async function updateFleet(id: string, input: Partial<FleetInput>): Promise<FleetUnit> {
  const data = await api<{ fleet: FleetUnit }>(`/fleet/${id}`, { method: "PATCH", json: input });
  return data.fleet;
}

export async function deactivateFleet(id: string): Promise<void> {
  await api(`/fleet/${id}`, { method: "DELETE" });
}

export function fleetLabel(unit: FleetUnit): string {
  return `${unit.placa} · ${unit.vehiculo} · ${unit.conductor}`;
}
