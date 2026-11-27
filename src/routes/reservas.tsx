import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Calendar, MapPin, Phone, User } from "lucide-react";
import { AuthGate } from "@/components/auth-gate";
import { AppShell } from "@/components/app-shell";
import { PassengerNoticeButtons } from "@/modules/notices";
import { BOOKING_STATUS_LABEL, BookingStatusBadge, bookingStatusOptions, type BookingStatus } from "@/modules/statuses";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { formatCOP, formatFecha, updateBookingStatus, useBookings, useTrips } from "@/lib/trips-store";

export const Route = createFileRoute("/reservas")({
  head: () => ({
    meta: [
      { title: "Reservas · RutasCo" },
      { name: "description", content: "Listado y gestión de reservas de pasajeros." },
    ],
  }),
  component: ReservasPage,
});

function ReservasPage() {
  const bookings = useBookings();
  const trips = useTrips();
  const [estado, setEstado] = useState<string>("todos");

  const items = useMemo(() => {
    return bookings
      .filter((b) => (estado === "todos" ? true : (b.status ?? "confirmada") === estado))
      .map((b) => ({ b, t: trips.find((x) => x.id === b.tripId) ?? b.trip }))
      .filter((x) => !!x.t)
      .sort((a, b) => (a.t!.fecha + a.t!.hora).localeCompare(b.t!.fecha + b.t!.hora));
  }, [bookings, trips, estado]);

  return (
    <AppShell><AuthGate requireAdmin>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Reservas</h1>
        <p className="mt-1 text-sm text-muted-foreground">WhatsApp y PDF del ticket para reducir ausencias. También puedes cambiar el estado.</p>
      </div>

      <Card className="mb-6">
        <CardContent className="grid gap-4 p-5 sm:max-w-xs">
          <div className="space-y-1.5">
            <Label className="text-xs">Estado</Label>
            <Select value={estado} onValueChange={setEstado}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                {Object.entries(BOOKING_STATUS_LABEL).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {items.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-sm text-muted-foreground">
            Aún no hay reservas. Crea una desde la sección <span className="font-medium text-foreground">Viajes</span>.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {items.map(({ b, t }) => {
            const current = (b.status ?? "confirmada") as BookingStatus;
            return (
            <Card key={b.id}>
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="font-mono text-[10px]">#{b.id.slice(0, 6).toUpperCase()}</Badge>
                    <BookingStatusBadge status={current} />
                    <div className="flex items-center gap-1.5 text-sm font-semibold">
                      <MapPin className="h-4 w-4 text-primary" />
                      {t!.origen} <span className="text-muted-foreground">→</span> {t!.destino}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{formatFecha(t!.fecha)} · {t!.hora}</span>
                    <span className="flex items-center gap-1"><User className="h-3.5 w-3.5" />{b.pasajero}</span>
                    <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{b.telefono}</span>
                  </div>
                </div>
                <div className="flex flex-col items-stretch gap-3 sm:items-end">
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">{b.asientos} {b.asientos === 1 ? "asiento" : "asientos"}</div>
                    <div className="text-base font-semibold">{formatCOP(t!.precio * b.asientos)}</div>
                  </div>
                  <PassengerNoticeButtons booking={b} trip={t!} />
                  <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs">
                    <Link to="/ticket/$bookingId" params={{ bookingId: b.id }}>Ver ticket</Link>
                  </Button>
                  <Select
                    value={current}
                    onValueChange={async (value) => {
                      const next = value as BookingStatus;
                      if (next === current) return;
                      try {
                        await updateBookingStatus(b.id, next);
                        toast.success(`Reserva ${BOOKING_STATUS_LABEL[next].toLowerCase()}`);
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : "No se pudo cambiar el estado");
                      }
                    }}
                  >
                    <SelectTrigger className="h-9 w-[160px] text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {bookingStatusOptions(current).map((value) => (
                        <SelectItem key={value} value={value}>{BOOKING_STATUS_LABEL[value]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
            );
          })}
        </div>
      )}
    </AuthGate></AppShell>
  );
}
