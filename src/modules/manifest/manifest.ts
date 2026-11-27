import { api } from "@/lib/api";
import { formatCOP, formatFecha, type Booking, type Trip } from "@/lib/trips-store";
import { manifestPaymentLabel } from "./payment-summary";
import { isActiveBooking, ROLLCALL_LABEL, rollcallState } from "@/modules/statuses";

export type TripManifest = {
  trip: Trip;
  passengers: Booking[];
  summary: {
    pasajeros: number;
    asientos: number;
    cupos: number;
    disponibles: number;
    total: number;
    porCobrar: number;
    yaPagado: number;
    asientosPorCobrar: number;
    asientosPagados: number;
    pasajerosPorCobrar: number;
    pasajerosPagados: number;
    esperado?: number;
    anticipado?: number;
    efectivoCobrado?: number;
    efectivoPendiente?: number;
    recaudoReal?: number;
    faltante?: number;
  };
};

export async function getTripManifest(tripId: string): Promise<TripManifest> {
  return api<TripManifest>(`/trips/${tripId}/manifest`);
}

export function formatManifestText(data: TripManifest): string {
  const { trip, passengers, summary } = data;
  const lines = [
    `MANIFIESTO RutasCo`,
    `${trip.origen} → ${trip.destino}`,
    `${formatFecha(trip.fecha)} · ${trip.hora}`,
    `Conductor: ${trip.conductor} · ${trip.vehiculo} · Placa ${trip.placa}`,
    trip.notas ? `Notas: ${trip.notas}` : "",
    "",
    "Pase de lista",
    "----------------------------------------",
  ].filter((line) => line !== "");

  passengers.forEach((p, i) => {
    const pago = isActiveBooking(p.status) ? manifestPaymentLabel(p.status) : "";
    const pagoTag = pago ? ` · ${pago}` : "";
    lines.push(
      `${i + 1}. [${ROLLCALL_LABEL[rollcallState(p)]}] ${p.pasajero} | CC ${p.documento || "—"} | ${p.telefono} | ${p.asientos} asiento${p.asientos === 1 ? "" : "s"} | ${formatCOP(trip.precio * p.asientos)}${pagoTag}`,
    );
  });

  if (passengers.length === 0) {
    lines.push("(Sin pasajeros confirmados)");
  }

  const cobrar = summary.porCobrar ?? 0;
  const pagado = summary.yaPagado ?? 0;
  const esperado = summary.esperado ?? summary.total;
  const real = summary.recaudoReal;
  lines.push(
    ...[
      "----------------------------------------",
      `Total esperado: ${formatCOP(esperado)}`,
      real != null ? `Recaudo real: ${formatCOP(real)}` : "",
      `Anticipado (pagada): ${formatCOP(summary.anticipado ?? pagado)}`,
      `Efectivo en punto: ${formatCOP(summary.efectivoCobrado ?? cobrar)} cobrado · ${formatCOP(summary.efectivoPendiente ?? cobrar)} pendiente`,
      summary.faltante ? `No cobrado / faltante: ${formatCOP(summary.faltante)}` : "",
      `Cobrar en el punto (lista): ${formatCOP(cobrar)} (${summary.pasajerosPorCobrar ?? 0} pax · ${summary.asientosPorCobrar ?? 0} asientos)`,
      `Ya pagado: ${formatCOP(pagado)} (${summary.pasajerosPagados ?? 0} pax · ${summary.asientosPagados ?? 0} asientos)`,
      `Pasajeros: ${summary.pasajeros} · Asientos: ${summary.asientos}/${summary.cupos}`,
    ].filter(Boolean),
  );
  return lines.join("\n");
}
