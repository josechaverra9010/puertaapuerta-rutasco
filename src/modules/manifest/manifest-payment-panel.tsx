import { formatCOP } from "@/lib/trips-store";
import type { Booking, Trip } from "@/lib/trips-store";
import type { TripManifest } from "./manifest";
import { ManifestRevenueBreakdown } from "./manifest-revenue-breakdown";

type Summary = TripManifest["summary"];

export function ManifestPaymentPanel({
  summary,
  trip,
  passengers,
}: {
  summary: Summary;
  trip?: Trip;
  passengers?: Booking[];
}) {
  if (trip && passengers) {
    return <ManifestRevenueBreakdown trip={trip} passengers={passengers} summary={summary} />;
  }
  const porCobrar = summary.porCobrar ?? 0;
  const yaPagado = summary.yaPagado ?? 0;

  return (
    <section className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="Efectivo en punto y pagos anticipados">
      <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 print:border-amber-400 print:bg-transparent">
        <p className="text-xs font-semibold uppercase tracking-wide text-amber-900">Cobrar en el punto</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight text-amber-950">{formatCOP(porCobrar)}</p>
        <p className="mt-1 text-xs text-amber-900/80">
          {summary.pasajerosPorCobrar ?? 0} pasajero{(summary.pasajerosPorCobrar ?? 0) === 1 ? "" : "s"} ·{" "}
          {summary.asientosPorCobrar ?? 0} asiento{(summary.asientosPorCobrar ?? 0) === 1 ? "" : "s"} · estado confirmada
        </p>
      </div>
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 print:border-emerald-400 print:bg-transparent">
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-900">Ya pagado</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight text-emerald-950">{formatCOP(yaPagado)}</p>
        <p className="mt-1 text-xs text-emerald-900/80">
          {summary.pasajerosPagados ?? 0} pasajero{(summary.pasajerosPagados ?? 0) === 1 ? "" : "s"} ·{" "}
          {summary.asientosPagados ?? 0} asiento{(summary.asientosPagados ?? 0) === 1 ? "" : "s"} · no volver a cobrar
        </p>
      </div>
    </section>
  );
}
