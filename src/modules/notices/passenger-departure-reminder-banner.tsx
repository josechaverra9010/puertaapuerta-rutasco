import { AlarmClock, MapPin, MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Booking, Trip } from "@/lib/trips-store";
import { passengerDepartureReminderSnapshot } from "./passenger-departure-reminder";
import { whatsappShareHref } from "./passenger-notice";

type Props = {
  booking: Booking;
  trip: Trip;
};

function useNowMs(tickMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), tickMs);
    return () => window.clearInterval(id);
  }, [tickMs]);
  return now;
}

export function PassengerDepartureReminderBanner({ booking, trip }: Props) {
  const now = useNowMs();
  const snap = passengerDepartureReminderSnapshot(booking, trip, now);
  if (!snap.applies) return null;

  const wa = whatsappShareHref(snap.message);

  return (
    <div
      className={`mt-3 flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
        snap.urgent ? "border-amber-300 bg-amber-50 text-amber-950" : "border-primary/30 bg-primary/5"
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-3 min-w-0">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${
            snap.urgent ? "bg-amber-200 text-amber-900" : "bg-primary/15 text-primary"
          }`}
        >
          <AlarmClock className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide opacity-80">Recordatorio de salida</p>
          <p className="text-sm font-semibold">{snap.headline}</p>
          <p className="mt-1 flex items-start gap-1.5 text-xs opacity-90">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{snap.meetingPoint}</span>
          </p>
        </div>
      </div>
      <Button asChild size="sm" className="shrink-0" variant={snap.urgent ? "default" : "secondary"}>
        <a href={wa} target="_blank" rel="noreferrer">
          <MessageCircle className="h-4 w-4" />
          Abrir en WhatsApp
        </a>
      </Button>
    </div>
  );
}
