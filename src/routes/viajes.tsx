import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Calendar, Car, ClipboardList, MapPin, Search, Trash2, User } from "lucide-react";
import { AuthGate } from "@/components/auth-gate";
import { AppShell } from "@/components/app-shell";
import { TripStatusBadge, isBookableTrip, TRIP_STATUS_LABEL, tripStatusOptions, type TripStatus } from "@/modules/statuses";
import { EditTripDialog } from "@/modules/trip-edit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  addBooking,
  asientosDisponibles,
  asientosOcupados,
  CIUDADES_CO,
  deleteTrip,
  formatCOP,
  formatFecha,
  updateTripStatus,
  useBookings,
  useTrips,
  type Trip,
} from "@/lib/trips-store";

type ViajesSearch = {
  reasignar?: string;
};

export const Route = createFileRoute("/viajes")({
  validateSearch: (search: Record<string, unknown>): ViajesSearch => ({
    reasignar: typeof search.reasignar === "string" && search.reasignar.length > 0 ? search.reasignar : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Viajes disponibles · RutasCo" },
      { name: "description", content: "Busca viajes intermunicipales por origen, destino y fecha. Reserva asientos al instante." },
    ],
  }),
  component: ViajesPage,
});

function ViajesPage() {
  const trips = useTrips();
  useBookings(); // re-render on bookings change
  const navigate = useNavigate();
  const { reasignar: reasignarTripId } = Route.useSearch();
  const [origen, setOrigen] = useState<string>("todas");
  const [destino, setDestino] = useState<string>("todas");
  const [fecha, setFecha] = useState<string>("");
  const [estado, setEstado] = useState<string>("todos");
  const reasignarTrip = reasignarTripId ? trips.find((t) => t.id === reasignarTripId) : undefined;

  useEffect(() => {
    if (!reasignarTrip) return;
    setFecha(reasignarTrip.fecha);
    setEstado("todos");
  }, [reasignarTrip?.id, reasignarTrip?.fecha]);

  const clearReasignar = () => {
    navigate({ to: "/viajes", search: {}, replace: true });
  };

  const filtrados = useMemo(() => {
    return trips
      .filter((t) => (origen === "todas" ? true : t.origen === origen))
      .filter((t) => (destino === "todas" ? true : t.destino === destino))
      .filter((t) => (fecha ? t.fecha === fecha : true))
      .filter((t) => (estado === "todos" ? true : (t.status ?? "publicado") === estado))
      .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  }, [trips, origen, destino, fecha, estado]);

  return (
    <AppShell><AuthGate requireAdmin>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Viajes disponibles</h1>
        <p className="mt-1 text-sm text-muted-foreground">Filtra por ciudad, fecha y estado. Cambia el estado de cada salida.</p>
      </div>

      {reasignarTripId && !reasignarTrip ? (
        <Card className="mb-6 border-amber-200 bg-amber-50/50">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-amber-950">No encontramos ese viaje. Puede que ya se haya reasignado o eliminado.</p>
            <Button variant="outline" size="sm" onClick={clearReasignar}>Cerrar</Button>
          </CardContent>
        </Card>
      ) : null}

      {reasignarTrip ? (
        <Card className="mb-6 border-primary/30 bg-primary/5">
          <CardContent className="flex gap-3 p-4">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold">Reasignación guiada</p>
              <p className="text-muted-foreground">
                {reasignarTrip.origen} → {reasignarTrip.destino} · {formatFecha(reasignarTrip.fecha)} {reasignarTrip.hora}.
                Abajo está el viaje resaltado: confirma la nueva unidad en el diálogo y guarda para cerrar la alerta.
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={clearReasignar}>Cancelar</Button>
          </CardContent>
        </Card>
      ) : null}

      <Card className="mb-6">
        <CardContent className="grid gap-4 p-5 md:grid-cols-5">
          <div className="space-y-1.5">
            <Label className="text-xs">Origen</Label>
            <Select value={origen} onValueChange={setOrigen}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas las ciudades</SelectItem>
                {CIUDADES_CO.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Destino</Label>
            <Select value={destino} onValueChange={setDestino}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas las ciudades</SelectItem>
                {CIUDADES_CO.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Fecha</Label>
            <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Estado</Label>
            <Select value={estado} onValueChange={setEstado}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                {Object.entries(TRIP_STATUS_LABEL).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-end">
            <Button variant="outline" className="w-full" onClick={() => { setOrigen("todas"); setDestino("todas"); setFecha(""); setEstado("todos"); }}>
              <Search className="h-4 w-4" />
              Limpiar filtros
            </Button>
          </div>
        </CardContent>
      </Card>

      {filtrados.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-sm text-muted-foreground">
            No se encontraron viajes con esos filtros.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtrados.map((t) => (
            <TripCard
              key={t.id}
              trip={t}
              reassignFlow={t.id === reasignarTripId}
              onReassignClose={clearReasignar}
            />
          ))}
        </div>
      )}
    </AuthGate></AppShell>
  );
}

function TripCard({
  trip,
  reassignFlow,
  onReassignClose,
}: {
  trip: Trip;
  reassignFlow?: boolean;
  onReassignClose?: () => void;
}) {
  const dispo = asientosDisponibles(trip);
  const ocup = asientosOcupados(trip.id);
  const cardRef = useRef<HTMLDivElement>(null);
  const [reassignOpen, setReassignOpen] = useState(false);

  useEffect(() => {
    if (!reassignFlow) return;
    setReassignOpen(true);
    const t = window.setTimeout(() => {
      cardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
    return () => window.clearTimeout(t);
  }, [reassignFlow, trip.id]);

  return (
    <Card
      ref={cardRef}
      className={`overflow-hidden transition-shadow hover:shadow-[var(--shadow-soft)] ${
        reassignFlow ? "ring-2 ring-primary shadow-[var(--shadow-soft)]" : ""
      }`}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base font-semibold">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              <span>{trip.origen}</span>
              <span className="text-muted-foreground">→</span>
              <span>{trip.destino}</span>
            </div>
          </CardTitle>
          <TripStatusBadge status={trip.status} />
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Calendar className="h-4 w-4" />
          <span>{formatFecha(trip.fecha)} · {trip.hora}</span>
        </div>
        <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/50 p-3 text-xs">
          <div className="flex items-center gap-2"><User className="h-3.5 w-3.5 text-muted-foreground" />{trip.conductor}</div>
          <div className="flex items-center gap-2"><Car className="h-3.5 w-3.5 text-muted-foreground" />{trip.vehiculo}</div>
          <div className="text-muted-foreground">Placa <span className="font-medium text-foreground">{trip.placa}</span></div>
          <div className="text-muted-foreground">Ocup. <span className="font-medium text-foreground">{ocup}/{trip.asientos}</span></div>
        </div>
        {trip.driverIncident ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-amber-950">
            Incidente: conductor no puede ir — reasigna unidad
          </p>
        ) : null}
        {trip.notas && <p className="text-xs text-muted-foreground">{trip.notas}</p>}
        <div className="flex items-center justify-between pt-1">
          <div>
            <div className="text-xs text-muted-foreground">Por asiento</div>
            <div className="text-lg font-semibold tracking-tight">{formatCOP(trip.precio)}</div>
          </div>
          <div className="flex gap-2">
            <EditTripDialog
              trip={trip}
              mode={reassignFlow ? "reassign" : "edit"}
              open={reassignFlow ? reassignOpen : undefined}
              onOpenChange={(next) => {
                setReassignOpen(next);
                if (!next && reassignFlow) onReassignClose?.();
              }}
              trigger={
                reassignFlow ? (
                  <Button variant="default" size="sm">
                    Reasignar
                  </Button>
                ) : undefined
              }
            />
            <Button asChild variant="outline" size="icon" aria-label="Manifiesto">
              <Link to="/manifiesto/$tripId" params={{ tripId: trip.id }}>
                <ClipboardList className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Eliminar viaje"
              onClick={async () => {
                if (!confirm("¿Eliminar este viaje y sus reservas?")) return;
                try {
                  await deleteTrip(trip.id);
                  toast.success("Viaje eliminado");
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "No se pudo eliminar");
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
            {isBookableTrip(trip.status) ? <ReservaDialog trip={trip} dispo={dispo} /> : null}
          </div>
        </div>
        <StatusPicker trip={trip} />
      </CardContent>
    </Card>
  );
}

function StatusPicker({ trip }: { trip: Trip }) {
  const current = (trip.status ?? "publicado") as TripStatus;
  const options = tripStatusOptions(current);
  return (
    <Select
      value={current}
      onValueChange={async (value) => {
        const next = value as TripStatus;
        if (next === current) return;
        try {
          await updateTripStatus(trip.id, next);
          toast.success(`Viaje ${TRIP_STATUS_LABEL[next].toLowerCase()}`);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "No se pudo cambiar el estado");
        }
      }}
    >
      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
      <SelectContent>
        {options.map((value) => (
          <SelectItem key={value} value={value}>{TRIP_STATUS_LABEL[value]}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ReservaDialog({ trip, dispo }: { trip: Trip; dispo: number }) {
  const [open, setOpen] = useState(false);
  const [nombre, setNombre] = useState("");
  const [tel, setTel] = useState("");
  const [documento, setDocumento] = useState("");
  const [asientos, setAsientos] = useState(1);
  const total = trip.precio * asientos;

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
        <Button disabled={dispo === 0}>{dispo === 0 ? "Sin cupos" : "Reservar"}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reservar asiento</DialogTitle>
          <DialogDescription>
            {trip.origen} → {trip.destino} · {formatFecha(trip.fecha)} {trip.hora}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="nombre">Nombre del pasajero</Label>
            <Input id="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: María Gómez" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tel">Teléfono</Label>
            <Input id="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="3001234567" />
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
            <span className="text-muted-foreground">Total</span>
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
