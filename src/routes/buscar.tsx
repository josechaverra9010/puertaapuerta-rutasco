import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Calendar, Car, ChevronRight, Clock, MapPin, Search, Star, User } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { RedirectIfStaff } from "@/components/role-gates";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useAuth } from "@/lib/use-auth";
import {
  addBooking,
  asientosDisponibles,
  CIUDADES_CO,
  formatCOP,
  formatFecha,
  useBookings,
  useTrips,
  type Trip,
} from "@/lib/trips-store";

export const Route = createFileRoute("/buscar")({
  head: () => ({
    meta: [
      { title: "Busca tu viaje · RutasCo" },
      { name: "description", content: "Encuentra viajes intermunicipales en carro particular. Busca por ciudad, destino y fecha. Reserva fácil." },
    ],
  }),
  component: BuscarPage,
});

function BuscarPage() {
  const trips = useTrips();
  useBookings();

  const hoy = new Date().toISOString().slice(0, 10);
  const [origen, setOrigen] = useState<string>("");
  const [destino, setDestino] = useState<string>("");
  const [fecha, setFecha] = useState<string>(hoy);
  const [buscando, setBuscando] = useState(false);

  const resultados = useMemo(() => {
    if (!buscando) return [];
    return trips
      .filter((t) => t.fecha >= hoy)
      .filter((t) => t.status === "publicado" || t.status === "lleno" || !t.status)
      .filter((t) => (origen ? t.origen === origen : true))
      .filter((t) => (destino ? t.destino === destino : true))
      .filter((t) => (fecha ? t.fecha === fecha : true))
      .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  }, [trips, origen, destino, fecha, buscando, hoy]);

  const destinosDesdeOrigen = useMemo(() => {
    if (!origen) return CIUDADES_CO;
    const dests = new Set(trips.filter((t) => t.origen === origen).map((t) => t.destino));
    return Array.from(dests).sort();
  }, [trips, origen]);

  return (
    <AppShell>
      <RedirectIfStaff>
      <div className="mx-auto max-w-3xl">
        <section className="mb-8 text-center">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">¿A dónde vas?</h1>
          <p className="mt-2 text-muted-foreground">Encuentra viajes en carro particular entre ciudades de Colombia.</p>
        </section>

        <Card className="mb-8">
          <CardContent className="grid gap-4 p-5 sm:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-1">
              <Label className="text-xs">Origen</Label>
              <Select value={origen} onValueChange={(v) => { setOrigen(v); setDestino(""); }}>
                <SelectTrigger className="w-full">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <SelectValue placeholder="Ciudad origen" />
                </SelectTrigger>
                <SelectContent>
                  {CIUDADES_CO.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-1">
              <Label className="text-xs">Destino</Label>
              <Select value={destino} onValueChange={setDestino}>
                <SelectTrigger className="w-full">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <SelectValue placeholder="Ciudad destino" />
                </SelectTrigger>
                <SelectContent>
                  {destinosDesdeOrigen.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-1">
              <Label className="text-xs">Fecha</Label>
              <div className="relative">
                <Calendar className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input type="date" className="pl-9" value={fecha} onChange={(e) => setFecha(e.target.value)} min={hoy} />
              </div>
            </div>
            <div className="flex items-end">
              <Button className="w-full" onClick={() => setBuscando(true)}>
                <Search className="h-4 w-4" />
                Buscar viajes
              </Button>
            </div>
          </CardContent>
        </Card>

        {!buscando && (
          <section className="mb-8">
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wide text-muted-foreground">Rutas populares</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <RutaPopularCard origen="Bogotá" destino="Medellín" precio={95000} duracion="~9h" />
              <RutaPopularCard origen="Bogotá" destino="Bucaramanga" precio={130000} duracion="~8h" />
              <RutaPopularCard origen="Medellín" destino="Cali" precio={110000} duracion="~7h" />
              <RutaPopularCard origen="Cartagena" destino="Barranquilla" precio={45000} duracion="~2h" />
            </div>
          </section>
        )}

        {buscando && (
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight">
                {resultados.length === 0 ? "Sin resultados" : `${resultados.length} viaje${resultados.length > 1 ? "s" : ""} encontrado${resultados.length > 1 ? "s" : ""}`}
              </h2>
              <Button variant="ghost" size="sm" onClick={() => { setBuscando(false); setOrigen(""); setDestino(""); setFecha(hoy); }}>
                Nueva búsqueda
              </Button>
            </div>

            {resultados.length === 0 ? (
              <Card>
                <CardContent className="py-16 text-center">
                  <Search className="mx-auto h-10 w-10 text-muted-foreground/50" />
                  <p className="mt-3 text-sm text-muted-foreground">No encontramos viajes para esa ruta y fecha.</p>
                  <p className="mt-1 text-xs text-muted-foreground">Prueba cambiando la fecha o seleccionando otra ruta.</p>
                  <Button className="mt-4" variant="outline" onClick={() => { setOrigen(""); setDestino(""); setFecha(hoy); }}>
                    Ver todas las rutas
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {resultados.map((t) => (
                  <ResultadoViaje key={t.id} trip={t} />
                ))}
              </div>
            )}
          </section>
        )}
      </div>
      </RedirectIfStaff>
    </AppShell>
  );
}

function RutaPopularCard({ origen, destino, precio, duracion }: { origen: string; destino: string; precio: number; duracion: string }) {
  return (
    <Card className="cursor-pointer overflow-hidden transition-all hover:shadow-[var(--shadow-soft)] hover:ring-1 hover:ring-primary/20">
      <CardContent className="flex items-center justify-between p-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium">
            <MapPin className="h-4 w-4 text-primary" />
            {origen} <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" /> {destino}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" /> {duracion}
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> 4.8
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-semibold">{formatCOP(precio)}</div>
          <div className="text-[11px] text-muted-foreground">por asiento</div>
        </div>
      </CardContent>
    </Card>
  );
}

function ResultadoViaje({ trip }: { trip: Trip }) {
  const dispo = asientosDisponibles(trip);
  return (
    <Card className="overflow-hidden transition-shadow hover:shadow-[var(--shadow-soft)]">
      <CardContent className="p-0">
        <div className="flex flex-col sm:flex-row">
          <div className="flex-1 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-base font-semibold">
                  <MapPin className="h-4 w-4 text-primary" />
                  {trip.origen}
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  {trip.destino}
                </div>
                <div className="mt-1.5 flex items-center gap-3 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {formatFecha(trip.fecha)}</span>
                  <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {trip.hora}</span>
                </div>
              </div>
              <Badge variant={trip.status === "lleno" || dispo === 0 ? "destructive" : dispo <= 1 ? "secondary" : "default"} className="shrink-0">
                {trip.status === "lleno" || dispo === 0 ? "Lleno" : `${dispo} disponibles`}
              </Badge>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><User className="h-3.5 w-3.5" /> {trip.conductor}</span>
              <span className="flex items-center gap-1.5"><Car className="h-3.5 w-3.5" /> {trip.vehiculo}</span>
            </div>

            {trip.notas && (
              <p className="mt-2 text-xs text-muted-foreground">{trip.notas}</p>
            )}
          </div>

          <div className="flex flex-row items-center justify-between gap-3 border-t border-border p-5 sm:flex-col sm:justify-center sm:border-l sm:border-t-0 sm:bg-muted/30">
            <div className="text-right sm:text-center">
              <div className="text-xl font-semibold tracking-tight">{formatCOP(trip.precio)}</div>
              <div className="text-xs text-muted-foreground">por asiento</div>
            </div>
            <ReservaDialog trip={trip} dispo={dispo} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ReservaDialog({ trip, dispo }: { trip: Trip; dispo: number }) {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [nombre, setNombre] = useState("");
  const [tel, setTel] = useState("");
  const [documento, setDocumento] = useState("");
  const [asientos, setAsientos] = useState(1);
  const total = trip.precio * asientos;

  useEffect(() => {
    if (!open || !profile) return;
    setNombre((v) => v || profile.nombre || "");
    setTel((v) => v || profile.telefono || "");
    setDocumento((v) => v || profile.documento || "");
  }, [open, profile]);

  const submit = async () => {
    if (!nombre.trim() || !tel.trim()) return toast.error("Completa nombre y teléfono");
    if (documento.replace(/\s/g, "").length < 5) return toast.error("Documento (cédula) inválido");
    if (asientos < 1 || asientos > dispo) return toast.error("Cantidad de asientos no válida");
    try {
      await addBooking({ tripId: trip.id, pasajero: nombre.trim(), telefono: tel.trim(), documento: documento.trim(), asientos });
      toast.success(`Reserva confirmada · ${formatCOP(total)}`);
      setOpen(false);
      setNombre(""); setTel(""); setDocumento(""); setAsientos(1);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo reservar");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={dispo === 0 || trip.status === "lleno"} size="lg" className="w-full sm:w-auto">
          {dispo === 0 || trip.status === "lleno" ? "Sin cupos" : "Reservar"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reservar asiento</DialogTitle>
          <DialogDescription>
            {trip.origen} → {trip.destino} · {formatFecha(trip.fecha)} · {trip.hora}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="nombre">Nombre completo</Label>
            <Input id="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: María Gómez" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tel">Teléfono</Label>
            <Input id="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="300 123 4567" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="doc">Cédula</Label>
            <Input id="doc" inputMode="numeric" value={documento} onChange={(e) => setDocumento(e.target.value)} placeholder="1.012.345.678" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="asientos">Asientos ({dispo} disponibles)</Label>
            <Input
              id="asientos"
              type="number"
              min={1}
              max={dispo}
              value={asientos}
              onChange={(e) => setAsientos(Math.max(1, Math.min(dispo, Number(e.target.value) || 1)))}
            />
          </div>
          <div className="flex items-center justify-between rounded-lg bg-muted p-3 text-sm">
            <span className="text-muted-foreground">Total a pagar</span>
            <span className="text-lg font-semibold">{formatCOP(total)}</span>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button onClick={submit}>Confirmar reserva</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
