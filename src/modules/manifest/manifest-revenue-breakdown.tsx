import { formatCOP } from "@/lib/trips-store";
import type { Booking, Trip } from "@/lib/trips-store";
import { resolveRevenueBreakdown, type RevenueBreakdownSummary } from "./revenue-breakdown";

type Props = {
  trip: Trip;
  passengers: Booking[];
  summary: RevenueBreakdownSummary;
};

export function ManifestRevenueBreakdown({ trip, passengers, summary }: Props) {
  const b = resolveRevenueBreakdown(trip, passengers, summary);
  const live = trip.status !== "finalizado" && trip.status !== "cancelado";
  const realLabel = live ? "Recaudo real (hasta ahora)" : "Recaudo real";
  const realHint = live
    ? "Solo anticipos cobrados; el efectivo en punto se suma al marcar pagada o al cerrar el viaje."
    : "Anticipos + efectivo cobrado en punto (pasajeros a bordo con estado confirmada).";

  return (
    <section className="mt-4 space-y-3" aria-label="Recaudo esperado vs real">
      <div className="flex flex-wrap items-end justify-between gap-2 rounded-xl border border-border bg-muted/30 px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Total esperado (lista)</p>
          <p className="text-2xl font-semibold tracking-tight">{formatCOP(b.esperado)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{realLabel}</p>
          <p className="text-2xl font-semibold tracking-tight text-primary">{formatCOP(b.recaudoReal)}</p>
          <p className="mt-0.5 max-w-xs text-[11px] text-muted-foreground">{realHint}</p>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <BreakdownCard
          title="Anticipado"
          amount={b.anticipado}
          hint="Reservas marcadas pagada (no volver a cobrar)."
          tone="emerald"
        />
        <BreakdownCard
          title={live ? "Efectivo en punto" : "Efectivo cobrado"}
          amount={live ? b.efectivoPendiente : b.efectivoCobrado}
          hint={
            live
              ? "Por cobrar al abordar (confirmada)."
              : "Cobrado en el punto (confirmada y a bordo)."
          }
          tone="amber"
        />
        <BreakdownCard
          title={live ? "Pendiente de cierre" : "No cobrado"}
          amount={live ? b.efectivoPendiente : b.faltante}
          hint={
            live
              ? "Se ajusta al marcar pagada o al finalizar."
              : "No-show o no abordó (base para descuentos/abonos)."
          }
          tone="muted"
        />
      </div>
      <p className="text-[11px] text-muted-foreground print:text-black">
        El total esperado usa tarifa × asientos activos. Abonos o descuentos parciales se registrarán aparte; hoy el real
        sigue el estado de pago y el pase de lista.
      </p>
    </section>
  );
}

function BreakdownCard({
  title,
  amount,
  hint,
  tone,
}: {
  title: string;
  amount: number;
  hint: string;
  tone: "emerald" | "amber" | "muted";
}) {
  const styles =
    tone === "emerald"
      ? "border-emerald-200 bg-emerald-50/80 text-emerald-950"
      : tone === "amber"
        ? "border-amber-200 bg-amber-50/80 text-amber-950"
        : "border-border bg-muted/40 text-foreground";
  return (
    <div className={`rounded-xl border px-3 py-2.5 print:bg-transparent ${styles}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{title}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{formatCOP(amount)}</p>
      <p className="mt-1 text-[11px] opacity-80">{hint}</p>
    </div>
  );
}
