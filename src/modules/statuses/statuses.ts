export const TRIP_STATUSES = ["publicado", "lleno", "en_curso", "finalizado", "cancelado"] as const;
export type TripStatus = (typeof TRIP_STATUSES)[number];

export const BOOKING_STATUSES = ["confirmada", "pagada", "cancelada", "no_show"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const TRIP_STATUS_LABEL: Record<TripStatus, string> = {
  publicado: "Publicado",
  lleno: "Lleno",
  en_curso: "En curso",
  finalizado: "Finalizado",
  cancelado: "Cancelado",
};

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  confirmada: "Confirmada",
  pagada: "Pagada",
  cancelada: "Cancelada",
  no_show: "No se presentó",
};

export function isActiveBooking(status?: BookingStatus | string | null) {
  return status === "confirmada" || status === "pagada" || !status;
}

export type RollcallState = "pendiente" | "a_bordo" | "no_show";

export const ROLLCALL_LABEL: Record<RollcallState, string> = {
  pendiente: "Pendiente",
  a_bordo: "A bordo",
  no_show: "No se presentó",
};

export function rollcallState(booking: { status?: BookingStatus | string | null; aBordo?: boolean }): RollcallState {
  if (booking.status === "no_show") return "no_show";
  if (booking.aBordo) return "a_bordo";
  return "pendiente";
}

export function rollcallBadgeClass(state: RollcallState) {
  switch (state) {
    case "pendiente":
      return "border-transparent bg-amber-100 text-amber-800";
    case "a_bordo":
      return "border-transparent bg-emerald-100 text-emerald-800";
    case "no_show":
      return "border-border bg-muted text-muted-foreground";
  }
}

export function isBookableTrip(status?: TripStatus | string | null) {
  return status === "publicado" || !status;
}

export function isPublicTrip(status?: TripStatus | string | null) {
  return status === "publicado" || status === "lleno" || !status;
}

export function driverTripStatusOptions(current: TripStatus): TripStatus[] {
  switch (current) {
    case "publicado":
    case "lleno":
      return ["en_curso"];
    case "en_curso":
      return ["finalizado"];
    default:
      return [];
  }
}

export function tripStatusOptions(current: TripStatus): TripStatus[] {
  switch (current) {
    case "publicado":
    case "lleno":
      return [current, "en_curso", "cancelado"];
    case "en_curso":
      return ["en_curso", "finalizado", "cancelado"];
    case "finalizado":
      return ["finalizado"];
    case "cancelado":
      return ["cancelado", "publicado"];
  }
}

export function bookingStatusOptions(current: BookingStatus): BookingStatus[] {
  switch (current) {
    case "confirmada":
      return ["confirmada", "pagada", "cancelada", "no_show"];
    case "pagada":
      return ["pagada", "cancelada", "no_show"];
    case "cancelada":
      return ["cancelada", "confirmada"];
    case "no_show":
      return ["no_show", "confirmada"];
  }
}

export function tripBadgeClass(status: TripStatus) {
  switch (status) {
    case "publicado":
      return "border-transparent bg-primary/10 text-primary";
    case "lleno":
      return "border-transparent bg-secondary text-secondary-foreground";
    case "en_curso":
      return "border-transparent bg-amber-100 text-amber-800";
    case "finalizado":
      return "border-border bg-muted text-muted-foreground";
    case "cancelado":
      return "border-transparent bg-destructive/10 text-destructive";
  }
}

export function bookingBadgeClass(status: BookingStatus) {
  switch (status) {
    case "confirmada":
      return "border-transparent bg-primary/10 text-primary";
    case "pagada":
      return "border-transparent bg-emerald-100 text-emerald-800";
    case "cancelada":
      return "border-transparent bg-destructive/10 text-destructive";
    case "no_show":
      return "border-border bg-muted text-muted-foreground";
  }
}
