import type { Booking, Trip } from "@/lib/trips-store";
import { isActiveBooking } from "@/modules/statuses";

export type ManifestPaymentSummary = {
  porCobrar: number;
  yaPagado: number;
  asientosPorCobrar: number;
  asientosPagados: number;
  pasajerosPorCobrar: number;
  pasajerosPagados: number;
};

export function manifestPaymentSummary(trip: Pick<Trip, "precio">, passengers: Booking[]): ManifestPaymentSummary {
  const precio = trip.precio;
  let porCobrar = 0;
  let yaPagado = 0;
  let asientosPorCobrar = 0;
  let asientosPagados = 0;
  let pasajerosPorCobrar = 0;
  let pasajerosPagados = 0;

  for (const p of passengers) {
    if (!isActiveBooking(p.status)) continue;
    const monto = precio * p.asientos;
    if (p.status === "pagada") {
      yaPagado += monto;
      asientosPagados += p.asientos;
      pasajerosPagados += 1;
    } else {
      porCobrar += monto;
      asientosPorCobrar += p.asientos;
      pasajerosPorCobrar += 1;
    }
  }

  return {
    porCobrar,
    yaPagado,
    asientosPorCobrar,
    asientosPagados,
    pasajerosPorCobrar,
    pasajerosPagados,
  };
}

export function manifestPaymentLabel(status?: Booking["status"]): string {
  if (status === "pagada") return "Ya pagado";
  if (status === "confirmada" || !status) return "Cobrar en punto";
  return "";
}
