import { formatCOP, formatFecha } from "@/lib/trips-store";
import type { DriverHistory, DriverHistoryTrip } from "./api";

export function historyWeekTrips(history: DriverHistory): DriverHistoryTrip[] {
  return history.trips.filter((item) => item.trip.fecha >= history.weekFrom);
}

export function historyWeekTitle(history: DriverHistory): string {
  const end = formatFecha(history.to);
  const start = formatFecha(history.weekFrom);
  if (start === end) return `Semana del ${start}`;
  return `Semana del ${start} al ${end}`;
}

export function historyWeekSummaryLine(history: DriverHistory): string {
  const { trips, revenue } = history.weekTotals;
  return `${trips} viaje${trips === 1 ? "" : "s"}, ${formatCOP(revenue)}`;
}

export function formatDriverWeekExportText(history: DriverHistory, conductorName?: string | null): string {
  const items = historyWeekTrips(history);
  const title = historyWeekTitle(history);
  const summary = historyWeekSummaryLine(history);
  const seats = history.weekTotals.seats;
  const lines: string[] = [
    "RutasCo · Cuadre semanal",
    conductorName ? `Conductor: ${conductorName}` : "",
    `${title}: ${summary}`,
    `${seats} asiento${seats === 1 ? "" : "s"} en total`,
    "",
    "Detalle de viajes finalizados:",
  ].filter(Boolean);

  if (items.length === 0) {
    lines.push("— Sin viajes en este periodo —");
  } else {
    for (const item of items) {
      const { trip, asientos, recaudo } = item;
      lines.push(
        `• ${formatFecha(trip.fecha)} · ${trip.hora.slice(0, 5)} · ${trip.origen} → ${trip.destino} · ${asientos} as. · ${formatCOP(recaudo)}`,
      );
    }
  }

  lines.push("", `Generado ${new Date().toLocaleString("es-CO")}`);
  return lines.join("\n");
}

export function printDriverWeekExport(history: DriverHistory, conductorName?: string | null) {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    throw new Error("No se pudo abrir el cuadre");
  }
  doc.open();
  doc.write(weekExportDocumentHtml(history, conductorName));
  doc.close();
  const cleanup = () => iframe.remove();
  win.addEventListener("afterprint", cleanup);
  window.setTimeout(() => {
    win.focus();
    win.print();
  }, 300);
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function weekExportDocumentHtml(history: DriverHistory, conductorName?: string | null): string {
  const items = historyWeekTrips(history);
  const title = esc(historyWeekTitle(history));
  const summary = esc(historyWeekSummaryLine(history));
  const seats = history.weekTotals.seats;
  const rows = items
    .map((item) => {
      const { trip, asientos, recaudo } = item;
      return `<tr>
        <td>${esc(formatFecha(trip.fecha))}</td>
        <td>${esc(trip.hora.slice(0, 5))}</td>
        <td>${esc(`${trip.origen} → ${trip.destino}`)}</td>
        <td class="num">${asientos}</td>
        <td class="num">${esc(formatCOP(recaudo))}</td>
      </tr>`;
    })
    .join("");

  const conductor = conductorName ? `<p class="meta">Conductor: <strong>${esc(conductorName)}</strong></p>` : "";

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Cuadre semanal · RutasCo</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Segoe UI", Arial, sans-serif; color: #14221c; background: #fff; }
    h1 { margin: 0 0 4px; font-size: 20px; }
    .brand { font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: #0f766e; }
    .summary { font-size: 18px; font-weight: 700; margin: 12px 0 4px; }
    .meta { margin: 4px 0; font-size: 13px; color: #475569; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
    th, td { border-bottom: 1px solid #e2e8f0; padding: 8px 6px; text-align: left; }
    th { font-size: 10px; text-transform: uppercase; letter-spacing: .06em; color: #64748b; }
    td.num { text-align: right; font-variant-numeric: tabular-nums; }
    th.num { text-align: right; }
    .foot { margin-top: 18px; font-size: 11px; color: #64748b; }
    .empty { padding: 24px; text-align: center; color: #64748b; }
  </style>
</head>
<body>
  <div class="brand">RutasCo</div>
  <h1>Cuadre con operador</h1>
  ${conductor}
  <p class="summary">${title}: ${summary}</p>
  <p class="meta">${seats} asiento${seats === 1 ? "" : "s"} en total · últimos ${history.weekDays} días</p>
  ${
    items.length === 0
      ? '<p class="empty">Sin viajes finalizados en este periodo.</p>'
      : `<table>
    <thead>
      <tr>
        <th>Fecha</th>
        <th>Hora</th>
        <th>Ruta</th>
        <th class="num">As.</th>
        <th class="num">Recaudo</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>`
  }
  <p class="foot">Generado ${esc(new Date().toLocaleString("es-CO"))}. En impresión elige «Guardar como PDF» para enviar por WhatsApp.</p>
</body>
</html>`;
}
