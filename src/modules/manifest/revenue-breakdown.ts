import type { Booking, Trip } from "@/lib/trips-store";
import { isActiveBooking, rollcallState } from "@/modules/statuses";
import { manifestPaymentSummary } from "./payment-summary";

export type RevenueBreakdown = {
  esperado: number;
  anticipado: number;
  efectivoCobrado: number;
  efectivoPendiente: number;
  recaudoReal: number;
  faltante: number;
};

export type RevenueBreakdownSummary = Partial<RevenueBreakdown> & {
  porCobrar?: number;
  yaPagado?: number;
  total?: number;
};

export function computeRevenueBreakdown(trip: Trip, passengers: Booking[]): RevenueBreakdown {
  const precio = trip.precio;
  const finalizado = trip.status === "finalizado";
  let esperado = 0;
  let anticipado = 0;
  let efectivoEsperado = 0;
  let efectivoCobrado = 0;

  for (const p of passengers) {
    if (!isActiveBooking(p.status)) continue;
    const monto = precio * p.asientos;
    esperado += monto;
    if (p.status === "pagada") {
      anticipado += monto;
    } else {
      efectivoEsperado += monto;
      if (finalizado && rollcallState(p) === "a_bordo") {
        efectivoCobrado += monto;
      }
    }
  }

  const efectivoPendiente = finalizado ? Math.max(0, efectivoEsperado - efectivoCobrado) : efectivoEsperado;
  const recaudoReal = anticipado + (finalizado ? efectivoCobrado : 0);
  const faltante = finalizado ? Math.max(0, esperado - recaudoReal) : 0;

  return {
    esperado,
    anticipado,
    efectivoCobrado,
    efectivoPendiente,
    recaudoReal,
    faltante,
  };
}

export function resolveRevenueBreakdown(
  trip: Trip,
  passengers: Booking[],
  summary?: RevenueBreakdownSummary,
): RevenueBreakdown {
  if (summary?.recaudoReal != null && summary.esperado != null) {
    return {
      esperado: summary.esperado ?? summary.total ?? 0,
      anticipado: summary.anticipado ?? summary.yaPagado ?? 0,
      efectivoCobrado: summary.efectivoCobrado ?? 0,
      efectivoPendiente: summary.efectivoPendiente ?? summary.porCobrar ?? 0,
      recaudoReal: summary.recaudoReal,
      faltante: summary.faltante ?? 0,
    };
  }
  const base = manifestPaymentSummary(trip, passengers);
  return computeRevenueBreakdown(trip, passengers);
}

export function revenueBreakdownLine(b: RevenueBreakdown): string {
  const parts = [
    `real ${formatShort(b.recaudoReal)}`,
    `antic. ${formatShort(b.anticipado)}`,
    `efectivo ${formatShort(b.efectivoCobrado)}`,
  ];
  if (b.faltante > 0) parts.push(`falt. ${formatShort(b.faltante)}`);
  return parts.join(" · ");
}

function formatShort(n: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(n);
}
