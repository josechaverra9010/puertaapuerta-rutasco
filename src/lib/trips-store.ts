import { useSyncExternalStore } from "react";
import { api } from "@/lib/api";
import { isActiveBooking, type BookingStatus, type RollcallState, type TripStatus } from "@/modules/statuses";

export type Trip = {
  id: string;
  origen: string;
  destino: string;
  fecha: string;
  hora: string;
  asientos: number;
  precio: number;
  conductor: string;
  placa: string;
  vehiculo: string;
  notas?: string | null;
  status?: TripStatus;
  driverId?: string | null;
  driverIncident?: {
    reason: "falla_mecanica" | "trancon" | "salud" | "otro";
    note?: string | null;
    at: string;
    by?: string | null;
  } | null;
  createdAt: string;
  ocupados?: number;
};

export type Booking = {
  id: string;
  tripId: string;
  pasajero: string;
  telefono: string;
  documento?: string | null;
  asientos: number;
  status?: BookingStatus;
  aBordo?: boolean;
  boardedAt?: string | null;
  createdAt: string;
  trip?: Trip;
};

export const CIUDADES_CO = [
  "Bogotá",
  "Medellín",
  "Cali",
  "Barranquilla",
  "Cartagena",
  "Bucaramanga",
  "Pereira",
  "Manizales",
  "Armenia",
  "Ibagué",
  "Santa Marta",
  "Cúcuta",
  "Villavicencio",
  "Neiva",
  "Pasto",
  "Popayán",
  "Tunja",
  "Montería",
  "Sincelejo",
  "Valledupar",
];

const EMPTY_TRIPS: Trip[] = [];
const EMPTY_BOOKINGS: Booking[] = [];

let trips: Trip[] = [];
let bookings: Booking[] = [];
let loaded = false;
let loading: Promise<void> | null = null;

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export async function refreshCatalog() {
  const tripsRes = await api<{ trips: Trip[] }>("/trips");
  trips = tripsRes.trips ?? [];
  try {
    const bookingsRes = await api<{ bookings: Booking[] }>("/bookings");
    bookings = bookingsRes.bookings ?? [];
  } catch {
    bookings = [];
  }
  loaded = true;
  emit();
}

function ensureLoaded() {
  if (typeof window === "undefined" || loaded || loading) return;
  loading = refreshCatalog().finally(() => {
    loading = null;
  });
}

export function getTrips(): Trip[] {
  ensureLoaded();
  return trips;
}

export function getBookings(): Booking[] {
  ensureLoaded();
  return bookings;
}

export type TripUpdate = Partial<Omit<Trip, "id" | "createdAt" | "ocupados" | "status">>;

export async function addTrip(trip: Omit<Trip, "id" | "createdAt" | "ocupados">): Promise<Trip> {
  const data = await api<{ trip: Trip }>("/trips", { method: "POST", json: trip });
  await refreshCatalog();
  return data.trip;
}

export async function updateTrip(id: string, patch: TripUpdate): Promise<Trip> {
  const data = await api<{ trip: Trip }>(`/trips/${id}`, { method: "PATCH", json: patch });
  await refreshCatalog();
  return data.trip;
}

export async function deleteTrip(id: string) {
  await api(`/trips/${id}`, { method: "DELETE" });
  await refreshCatalog();
}

export async function updateTripStatus(id: string, status: TripStatus) {
  await api(`/trips/${id}/status`, { method: "PATCH", json: { status } });
  await refreshCatalog();
}

export function asientosOcupados(tripId: string): number {
  const trip = trips.find((t) => t.id === tripId);
  if (typeof trip?.ocupados === "number") return trip.ocupados;
  return bookings.filter((b) => b.tripId === tripId && isActiveBooking(b.status)).reduce((s, b) => s + b.asientos, 0);
}

export function asientosDisponibles(trip: Trip): number {
  return Math.max(0, trip.asientos - asientosOcupados(trip.id));
}

export async function addBooking(booking: Omit<Booking, "id" | "createdAt" | "trip">): Promise<Booking> {
  const data = await api<{ booking: Booking }>("/bookings", { method: "POST", json: booking });
  await refreshCatalog();
  return data.booking;
}

export async function cancelBooking(id: string) {
  await api(`/bookings/${id}`, { method: "DELETE" });
  await refreshCatalog();
}

export async function updateBookingStatus(id: string, status: BookingStatus) {
  await api(`/bookings/${id}/status`, { method: "PATCH", json: { status } });
  await refreshCatalog();
}

export async function updateBookingRollcall(id: string, state: RollcallState) {
  await api(`/bookings/${id}/rollcall`, { method: "PATCH", json: { state } });
  await refreshCatalog();
}

export async function findBookingsByPhone(telefono: string): Promise<Booking[]> {
  const q = encodeURIComponent(telefono);
  const data = await api<{ bookings: Booking[] }>(`/bookings?telefono=${q}`);
  return data.bookings ?? [];
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  ensureLoaded();
  return () => {
    listeners.delete(cb);
  };
}

export function useTrips() {
  return useSyncExternalStore(subscribe, getTrips, () => EMPTY_TRIPS);
}
export function useBookings() {
  return useSyncExternalStore(subscribe, getBookings, () => EMPTY_BOOKINGS);
}

export const formatCOP = (n: number) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);

export const formatFecha = (iso: string) => {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
};
