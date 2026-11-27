import { Bus, CheckCircle2, MapPin, Navigation, XCircle } from "lucide-react";
import type { Booking, Trip } from "@/lib/trips-store";
import {
  passengerTripPhase,
  passengerTripPhaseMeta,
  passengerTripStatusBadgeClass,
  passengerTripStatusVisible,
  type PassengerTripPhase,
} from "./passenger-trip-status";

const ICON: Record<PassengerTripPhase, typeof MapPin> = {
  programado: MapPin,
  en_camino: Navigation,
  en_punto: MapPin,
  en_ruta: Bus,
  finalizado: CheckCircle2,
  cancelado: XCircle,
};

type Props = {
  trip: Trip;
  booking: Booking;
  compact?: boolean;
};

export function PassengerTripStatusBanner({ trip, booking, compact }: Props) {
  if (!passengerTripStatusVisible(trip, booking)) return null;

  const phase = passengerTripPhase(trip, booking);
  const { label, hint } = passengerTripPhaseMeta(trip, booking);
  const Icon = ICON[phase];
  const badge = passengerTripStatusBadgeClass(phase);

  if (compact) {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium ${badge}`}>
        <Icon className="h-3.5 w-3.5 shrink-0" />
        {label}
      </span>
    );
  }

  return (
    <div className={`rounded-lg border px-3 py-2.5 ${phase === "cancelado" ? "border-destructive/30 bg-destructive/5" : "border-border bg-muted/30"}`}>
      <div className="flex items-start gap-2">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${badge}`}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-snug">{label}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
        </div>
      </div>
    </div>
  );
}
