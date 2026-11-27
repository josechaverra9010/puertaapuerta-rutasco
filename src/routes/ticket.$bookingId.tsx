import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Car, FileDown, MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  meetingPoint,
  passengerWhatsAppMessage,
  printTripTicket,
  tripWhenPhrase,
  telHref,
  whatsappHref,
} from "@/modules/notices";
import { BookingStatusBadge, isActiveBooking } from "@/modules/statuses";
import { formatCOP, formatFecha, useBookings, useTrips } from "@/lib/trips-store";

export const Route = createFileRoute("/ticket/$bookingId")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Ticket de viaje · RutasCo" },
      { name: "description", content: "Ticket y mensaje de WhatsApp para el pasajero." },
    ],
  }),
  component: TicketPage,
});

function TicketPage() {
  const { bookingId } = Route.useParams();
  return (
    <AppShell>
      <AuthGate requireStaff title="Inicia sesión" message="El ticket es para el conductor y el operador.">
        <TicketContent bookingId={bookingId} />
      </AuthGate>
    </AppShell>
  );
}

function TicketContent({ bookingId }: { bookingId: string }) {
  const bookings = useBookings();
  const trips = useTrips();
  const booking = bookings.find((b) => b.id === bookingId);
  const trip = booking ? (trips.find((t) => t.id === booking.tripId) ?? booking.trip) : undefined;

  if (!booking || !trip) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          No encontramos esta reserva.
          <div className="mt-4">
            <Button asChild variant="outline">
              <Link to="/reservas">Volver a reservas</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const text = passengerWhatsAppMessage(booking, trip);
  const href = whatsappHref(booking.telefono, text);
  const call = telHref(booking.telefono);
  const canMessage = Boolean(href) && isActiveBooking(booking.status);
  const canCall = Boolean(call);
  const code = booking.id.slice(0, 8).toUpperCase();
  const total = formatCOP(trip.precio * booking.asientos);

  const pdf = () => {
    try {
      printTripTicket(booking, trip);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo abrir el PDF");
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
            <Link to="/reservas">
              <ArrowLeft className="h-4 w-4" /> Reservas
            </Link>
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">Ticket y WhatsApp</h1>
          <p className="text-sm text-muted-foreground">
            Mensaje listo para el pasajero y PDF con toda la información del viaje.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" disabled={!canCall}>
            <a href={canCall && call ? call : undefined}>
              <Phone className="h-4 w-4" /> Llamar
            </a>
          </Button>
          <Button asChild variant="outline" disabled={!canMessage}>
            <a href={canMessage && href ? href : undefined} target="_blank" rel="noreferrer">
              <MessageCircle className="h-4 w-4" /> WhatsApp
            </a>
          </Button>
          <Button onClick={pdf}>
            <FileDown className="h-4 w-4" /> PDF
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="bg-[image:var(--gradient-hero)] px-6 py-5 text-primary-foreground">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/15">
              <Car className="h-5 w-5" />
            </span>
            <div>
              <div className="text-xs uppercase tracking-[0.16em] opacity-80">RutasCo · Ticket</div>
              <h2 className="text-xl font-semibold">
                {trip.origen} → {trip.destino}
              </h2>
            </div>
          </div>
          <p className="mt-3 text-sm opacity-90">
            Tu viaje {tripWhenPhrase(trip.fecha, trip.hora)}. Punto: {meetingPoint(trip)}
          </p>
        </div>
        <CardContent className="space-y-5 p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-muted-foreground">#{code}</span>
            <BookingStatusBadge status={booking.status} />
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <Info label="Pasajero" value={booking.pasajero} />
            <Info label="Cédula" value={booking.documento || "—"} />
            <Info label="Teléfono" value={booking.telefono} />
            <Info label="Fecha" value={`${formatFecha(trip.fecha)} · ${trip.hora}`} />
            <Info label="Conductor" value={trip.conductor} />
            <Info label="Vehículo" value={`${trip.vehiculo} · ${trip.placa}`} />
            <Info label="Asientos" value={String(booking.asientos)} />
            <Info label="Total" value={total} />
          </dl>
          <div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Mensaje listo</div>
            <pre className="mt-2 whitespace-pre-wrap rounded-xl bg-muted/60 p-4 text-sm leading-relaxed">{text}</pre>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
