import type { Booking, Trip } from "@/lib/trips-store";
import { formatCOP, formatFecha } from "@/lib/trips-store";

export function firstName(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] || "pasajero";
}

export function meetingPoint(trip: Trip): string {
  const notas = (trip.notas ?? "").trim();
  return notas || "Confirma el punto de encuentro con el conductor";
}

export function tripWhenPhrase(fecha: string, hora: string): string {
  const hhmm = hora.slice(0, 5);
  const label = relativeDayLabel(fecha);
  if (label === "hoy" || label === "mañana") return `sale ${label} a las ${hhmm}`;
  return `sale el ${formatFecha(fecha)} a las ${hhmm}`;
}

export function relativeDayLabel(fecha: string): string {
  const trip = new Date(`${fecha}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.round((trip.getTime() - today.getTime()) / 86_400_000);
  if (diff === 0) return "hoy";
  if (diff === 1) return "mañana";
  if (diff === -1) return "ayer";
  return formatFecha(fecha);
}

export function passengerWhatsAppMessage(booking: Booking, trip: Trip): string {
  const cedula = booking.documento ? `Cédula: ${booking.documento}\n` : "";
  return [
    `Hola ${firstName(booking.pasajero)},`,
    "",
    `Tu viaje ${trip.origen} → ${trip.destino} ${tripWhenPhrase(trip.fecha, trip.hora)}.`,
    `Punto: ${meetingPoint(trip)}`,
    "",
    `Conductor: ${trip.conductor}`,
    `Vehículo: ${trip.vehiculo} · Placa ${trip.placa}`,
    `Pasajero: ${booking.pasajero}`,
    `${cedula}Asientos: ${booking.asientos} · Total: ${formatCOP(trip.precio * booking.asientos)}`,
    `Reserva: #${booking.id.slice(0, 8).toUpperCase()}`,
    "",
    "Llega 15 minutos antes. Si no puedes ir, avísanos por este chat.",
    "RutasCo",
  ].join("\n");
}

export function whatsappDigits(telefono: string): string {
  const digits = telefono.replace(/\D+/g, "");
  if (digits.length === 10 && digits.startsWith("3")) return `57${digits}`;
  if (digits.startsWith("57") && digits.length >= 12) return digits;
  return digits;
}

export function whatsappHref(telefono: string, text: string): string | null {
  const n = whatsappDigits(telefono);
  if (n.length < 10) return null;
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

/** Abre WhatsApp con el texto listo (el pasajero elige chat, p. ej. guardar o avisar al operador). */
export function whatsappShareHref(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function telHref(telefono: string): string | null {
  const n = whatsappDigits(telefono);
  if (n.length < 7) return null;
  return `tel:+${n}`;
}

export function printTripTicket(booking: Booking, trip: Trip) {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    iframe.remove();
    throw new Error("No se pudo abrir el ticket");
  }
  doc.open();
  doc.write(ticketDocumentHtml(booking, trip));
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

function ticketDocumentHtml(booking: Booking, trip: Trip): string {
  const code = booking.id.slice(0, 8).toUpperCase();
  const total = formatCOP(trip.precio * booking.asientos);
  const message = esc(passengerWhatsAppMessage(booking, trip)).replace(/\n/g, "<br/>");
  const punto = esc(meetingPoint(trip));
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Ticket RutasCo ${esc(code)}</title>
  <style>
    @page { size: A5; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Segoe UI", Arial, sans-serif; color: #14221c; background: #fff; }
    .ticket { border: 2px solid #0f766e; border-radius: 16px; overflow: hidden; }
    .head { background: #0f766e; color: #fff; padding: 18px 20px; }
    .brand { font-size: 11px; letter-spacing: .18em; text-transform: uppercase; opacity: .85; }
    h1 { margin: 6px 0 0; font-size: 22px; }
    .route { font-size: 20px; font-weight: 700; margin-top: 8px; }
    .body { padding: 18px 20px 20px; }
    .msg { background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 12px; padding: 12px 14px; font-size: 13px; line-height: 1.45; white-space: normal; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 16px; margin-top: 16px; }
    .label { font-size: 10px; text-transform: uppercase; letter-spacing: .08em; color: #64748b; }
    .value { font-size: 14px; font-weight: 600; margin-top: 2px; }
    .foot { margin-top: 16px; font-size: 11px; color: #64748b; border-top: 1px dashed #cbd5e1; padding-top: 10px; }
  </style>
</head>
<body>
  <article class="ticket">
    <header class="head">
      <div class="brand">RutasCo · Ticket de viaje</div>
      <div class="route">${esc(trip.origen)} → ${esc(trip.destino)}</div>
      <div style="margin-top:6px;font-size:13px;opacity:.9">Reserva #${esc(code)}</div>
    </header>
    <div class="body">
      <div class="label">Mensaje listo para el pasajero</div>
      <div class="msg">${message}</div>
      <div class="grid">
        <div><div class="label">Fecha y hora</div><div class="value">${esc(formatFecha(trip.fecha))} · ${esc(trip.hora.slice(0, 5))}</div></div>
        <div><div class="label">Punto de encuentro</div><div class="value">${punto}</div></div>
        <div><div class="label">Pasajero</div><div class="value">${esc(booking.pasajero)}</div></div>
        <div><div class="label">Cédula</div><div class="value">${esc(booking.documento || "—")}</div></div>
        <div><div class="label">Teléfono</div><div class="value">${esc(booking.telefono)}</div></div>
        <div><div class="label">Asientos / total</div><div class="value">${booking.asientos} · ${esc(total)}</div></div>
        <div><div class="label">Conductor</div><div class="value">${esc(trip.conductor)}</div></div>
        <div><div class="label">Vehículo</div><div class="value">${esc(trip.vehiculo)} · ${esc(trip.placa)}</div></div>
      </div>
      <p class="foot">Presenta este ticket al conductor. En el diálogo de impresión elige «Guardar como PDF» para enviarlo por WhatsApp.</p>
    </div>
  </article>
</body>
</html>`;
}
