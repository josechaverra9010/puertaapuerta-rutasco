import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Calendar, Car, Clock, MapPin, Phone, Search, Ticket, User, XCircle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { RedirectIfStaff } from "@/components/role-gates";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  PassengerDepartureReminderBanner,
  passengerDepartureReminderSnapshot,
  PassengerSelfTripActions,
} from "@/modules/notices";
import {
  BookingStatusBadge,
  isActiveBooking,
  passengerTripPhase,
  PassengerTripStatusBanner,
} from "@/modules/statuses";
import { cancelBooking, findBookingsByPhone, formatCOP, formatFecha, type Booking, type Trip } from "@/lib/trips-store";

export const Route = createFileRoute("/mis-reservas")({
  head: () => ({
    meta: [
      { title: "Mis reservas · RutasCo" },
      { name: "description", content: "Consulta tus reservas de viaje por teléfono. Pasajeros RutasCo." },
    ],
  }),
  component: MisReservasPage,
});

function MisReservasPage() {
  const [tel, setTel] = useState("");
  const [buscado, setBuscado] = useState<string | null>(null);
  const [resultados, setResultados] = useState<{ b: Booking; t: Trip }[]>([]);
  const [consultando, setConsultando] = useState(false);

  const hoyIso = new Date().toISOString().slice(0, 10);

  const consultar = async (value: string, quiet = false) => {
    if (!value.trim()) return toast.error("Ingresa tu teléfono");
    if (!quiet) setConsultando(true);
    setBuscado(value.trim());
    try {
      const found = await findBookingsByPhone(value.trim());
      setResultados(
        found
          .map((b) => ({ b, t: b.trip }))
          .filter((x): x is { b: Booking; t: Trip } => !!x.t)
          .sort((a, b) => (a.t.fecha + a.t.hora).localeCompare(b.t.fecha + b.t.hora)),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudieron consultar las reservas");
      setResultados([]);
    } finally {
      if (!quiet) setConsultando(false);
    }
  };

  const proximos = resultados.filter((r) => r.t!.fecha >= hoyIso);
  const pasados = resultados.filter((r) => r.t!.fecha < hoyIso);

  const liveRefresh = useMemo(
    () =>
      proximos.some(({ b, t }) => {
        const phase = passengerTripPhase(t, b);
        if (phase === "en_camino" || phase === "en_punto" || phase === "en_ruta") return true;
        return passengerDepartureReminderSnapshot(b, t).applies;
      }),
    [proximos],
  );

  useEffect(() => {
    if (!buscado || !liveRefresh) return;
    const id = window.setInterval(() => {
      void consultar(buscado, true);
    }, 45_000);
    return () => window.clearInterval(id);
  }, [buscado, liveRefresh]);

  return (
    <AppShell>
      <RedirectIfStaff>
      <div className="mx-auto max-w-2xl">
        <section className="mb-8 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[image:var(--gradient-hero)] text-primary-foreground shadow-[var(--shadow-soft)]">
            <Ticket className="h-6 w-6" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">Mis reservas</h1>
          <p className="mt-2 text-muted-foreground">
            Ingresa tu teléfono para ver tus viajes, el recordatorio 30 min antes con punto de encuentro y el estado del conductor.
          </p>
        </section>

        <Card className="mb-6">
          <CardContent className="grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="tel">Teléfono</Label>
              <div className="relative">
                <Phone className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="tel"
                  className="pl-9"
                  inputMode="tel"
                  placeholder="300 123 4567"
                  value={tel}
                  onChange={(e) => setTel(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && tel.trim()) void consultar(tel); }}
                />
              </div>
            </div>
            <Button
              size="lg"
              disabled={consultando}
              onClick={() => void consultar(tel)}
            >
              <Search className="h-4 w-4" />
              Consultar
            </Button>
          </CardContent>
        </Card>

        {buscado === null ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-sm text-muted-foreground">¿Aún no tienes reservas?</p>
              <Button asChild className="mt-3" variant="outline">
                <Link to="/buscar">Buscar un viaje</Link>
              </Button>
            </CardContent>
          </Card>
        ) : resultados.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <XCircle className="mx-auto h-10 w-10 text-muted-foreground/40" />
              <p className="mt-3 text-sm text-muted-foreground">No encontramos reservas con ese teléfono.</p>
              <p className="mt-1 text-xs text-muted-foreground">Verifica el número o reserva un viaje.</p>
              <Button asChild className="mt-4" variant="outline">
                <Link to="/buscar">Buscar viajes</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {proximos.length > 0 && (
              <section>
                <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                  Próximos ({proximos.length})
                </h2>
                <div className="space-y-3">
                  {proximos.map(({ b, t }) => (
                    <BoardingPass
                      key={b.id}
                      booking={b}
                      trip={t}
                      cancelable={isActiveBooking(b.status) && (t.status === "publicado" || t.status === "lleno" || !t.status)}
                      onCancel={async () => {
                        await cancelBooking(b.id);
                        toast.success("Reserva cancelada");
                        await consultar(buscado ?? tel);
                      }}
                    />
                  ))}
                </div>
              </section>
            )}
            {pasados.length > 0 && (
              <section>
                <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                  Anteriores ({pasados.length})
                </h2>
                <div className="space-y-3 opacity-75">
                  {pasados.map(({ b, t }) => (
                    <BoardingPass key={b.id} booking={b} trip={t} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
      </RedirectIfStaff>
    </AppShell>
  );
}

function BoardingPass({
  booking,
  trip,
  cancelable,
  onCancel,
}: {
  booking: Booking;
  trip: Trip;
  cancelable?: boolean;
  onCancel?: () => Promise<void>;
}) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="flex items-center justify-between gap-3 border-b border-dashed border-border bg-muted/40 px-5 py-3">
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="font-mono text-[10px]">#{booking.id.slice(0, 6).toUpperCase()}</Badge>
            <BookingStatusBadge status={booking.status} />
          </div>
          <div className="text-xs text-muted-foreground">
            {booking.asientos} {booking.asientos === 1 ? "asiento" : "asientos"} · {formatCOP(trip.precio * booking.asientos)}
          </div>
        </div>
        <div className="p-5">
          <div className="flex flex-wrap items-center gap-2 text-base font-semibold">
            <MapPin className="h-4 w-4 text-primary" />
            {trip.origen}
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
            {trip.destino}
            <PassengerTripStatusBanner trip={trip} booking={booking} compact />
          </div>
          <div className="mt-3 space-y-3">
            <PassengerDepartureReminderBanner booking={booking} trip={trip} />
            <PassengerTripStatusBanner trip={trip} booking={booking} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />{formatFecha(trip.fecha)}</span>
            <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />{trip.hora}</span>
          </div>
          <div className="mt-3 grid gap-1.5 rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground sm:grid-cols-2">
            <span className="flex items-center gap-1.5"><User className="h-3.5 w-3.5" />Pasajero: <span className="text-foreground">{booking.pasajero}</span></span>
            <span className="flex items-center gap-1.5"><Car className="h-3.5 w-3.5" />{trip.vehiculo} · {trip.placa}</span>
            <span className="flex items-center gap-1.5 sm:col-span-2"><User className="h-3.5 w-3.5" />Conductor: <span className="text-foreground">{trip.conductor}</span></span>
          </div>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <PassengerSelfTripActions booking={booking} trip={trip} />
            {cancelable ? (
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  if (!confirm("¿Cancelar esta reserva?")) return;
                  try {
                    await onCancel?.();
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "No se pudo cancelar");
                  }
                }}
              >
                <XCircle className="h-4 w-4" />
                Cancelar reserva
              </Button>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
