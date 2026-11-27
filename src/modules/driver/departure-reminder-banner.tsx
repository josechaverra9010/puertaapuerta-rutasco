import { AlarmClock } from "lucide-react";
import { useEffect, useState } from "react";
import type { Booking, Trip } from "@/lib/trips-store";
import type { OperatorContact } from "./api";
import { OperatorCallButton } from "./operator-call-button";
import { departureReminderSnapshot } from "./departure-reminder";

type Props = {
  trip: Trip;
  passengers: Booking[];
  operator?: OperatorContact | null;
  compact?: boolean;
};

/** Actualiza cada minuto (misma lógica serviría para programar un push 30 min antes). */
function useNowMs(tickMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), tickMs);
    return () => window.clearInterval(id);
  }, [tickMs]);
  return now;
}

export function DepartureReminderBanner({ trip, passengers, operator, compact }: Props) {
  const now = useNowMs();
  const snap = departureReminderSnapshot(trip, passengers, now);
  if (!snap.applies) return null;

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <p
          className={`text-xs font-medium ${snap.urgent ? "text-red-700" : "text-primary"}`}
          role="status"
          aria-live="polite"
        >
          {snap.text}
        </p>
        {snap.urgent ? (
          <OperatorCallButton operator={operator} size="sm" variant="destructive" label="Operador" className="h-7 text-xs" />
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
        snap.urgent ? "border-red-300 bg-red-50 text-red-950" : "border-primary/30 bg-primary/5 text-foreground"
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-start gap-3">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${
            snap.urgent ? "bg-red-200 text-red-900" : "bg-primary/15 text-primary"
          }`}
        >
          <AlarmClock className="h-5 w-5" />
        </span>
        <div className="min-w-0 pt-0.5">
          <p className="text-xs font-medium uppercase tracking-wide opacity-80">Recordatorio de salida</p>
          <p className="text-sm font-semibold tracking-tight sm:text-base">{snap.text}</p>
        </div>
      </div>
      <OperatorCallButton
        operator={operator}
        size="sm"
        variant={snap.urgent ? "destructive" : "secondary"}
        label="Llamar operador"
        className="shrink-0"
      />
    </div>
  );
}
