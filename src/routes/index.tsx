import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Calendar, MapPinned, PlusCircle, Search, Ticket, TrendingUp, Users } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { RedirectIfStaff } from "@/components/role-gates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  asientosDisponibles,
  asientosOcupados,
  formatCOP,
  formatFecha,
  useBookings,
  useTrips,
} from "@/lib/trips-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "RutasCo · Panel de control" },
      { name: "description", content: "Gestiona viajes intermunicipales en carros particulares: publica rutas, controla asientos y reservas." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const trips = useTrips();
  const bookings = useBookings();

  const hoy = new Date().toISOString().slice(0, 10);
  const proximos = trips.filter((t) => t.fecha >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const ocupadosTotal = trips.reduce((s, t) => s + asientosOcupados(t.id), 0);
  const ingresos = bookings.length
    ? bookings.reduce((sum, b) => {
        const t = trips.find((x) => x.id === b.tripId);
        return sum + (t ? t.precio * b.asientos : 0);
      }, 0)
    : trips.reduce((sum, t) => sum + t.precio * asientosOcupados(t.id), 0);
  const totalAsientos = trips.reduce((s, t) => s + t.asientos, 0);
  const ocupacion = totalAsientos > 0 ? Math.round((ocupadosTotal / totalAsientos) * 100) : 0;

  return (
    <AppShell>
      <RedirectIfStaff>
      <section
        className="relative overflow-hidden rounded-2xl p-6 text-primary-foreground shadow-[var(--shadow-elevated)] sm:p-10"
        style={{ background: "var(--gradient-hero)" }}
      >
        <div className="relative z-10 max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary-foreground/80">Panel del operador</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Mueve Colombia, viaje a viaje.</h1>
          <p className="mt-3 text-sm text-primary-foreground/85 sm:text-base">
            Publica rutas entre ciudades, controla cupos disponibles y registra reservas en segundos.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg" variant="secondary" className="font-semibold">
              <Link to="/buscar">
                <Search className="h-4 w-4" />
                Buscar viaje
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <Link to="/publicar">
                <PlusCircle className="h-4 w-4" />
                Publicar viaje
              </Link>
            </Button>
          </div>
        </div>
        <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 right-10 h-56 w-56 rounded-full bg-white/10 blur-3xl" />
      </section>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={MapPinned} label="Viajes publicados" value={trips.length.toString()} />
        <Stat icon={Ticket} label="Reservas" value={bookings.length.toString()} />
        <Stat icon={Users} label="Ocupación" value={`${ocupacion}%`} />
        <Stat icon={TrendingUp} label="Ingresos demo" value={formatCOP(ingresos)} />
      </section>

      <section className="mt-8">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Próximos viajes</h2>
            <p className="text-sm text-muted-foreground">Las salidas más cercanas registradas.</p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/viajes">
              Ver todos <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        {proximos.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No hay viajes próximos. <Link to="/publicar" className="font-medium text-primary underline-offset-4 hover:underline">Publica el primero</Link>.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {proximos.slice(0, 6).map((t) => {
              const dispo = asientosDisponibles(t);
              const ocup = asientosOcupados(t.id);
              return (
                <Card key={t.id} className="overflow-hidden transition-shadow hover:shadow-[var(--shadow-soft)]">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-base font-semibold leading-tight">
                        {t.origen} <span className="text-muted-foreground">→</span> {t.destino}
                      </CardTitle>
                      <Badge variant={dispo === 0 ? "destructive" : dispo <= 1 ? "secondary" : "default"}>
                        {dispo === 0 ? "Lleno" : `${dispo} cupos`}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>{formatFecha(t.fecha)} · {t.hora}</span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-muted-foreground">{t.conductor}</span>
                      <span className="font-semibold text-foreground">{formatCOP(t.precio)}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Ocupados {ocup} / {t.asientos}
                    </div>
                    <Button asChild size="sm" className="mt-2 w-full">
                      <Link to="/viajes">Ver y reservar</Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
      </RedirectIfStaff>
    </AppShell>
  );
}

function Stat({ icon: Icon, label, value }: { icon: typeof MapPinned; label: string; value: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-5">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-accent-foreground">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
          <div className="text-xl font-semibold tracking-tight">{value}</div>
        </div>
      </CardContent>
    </Card>
  );
}
