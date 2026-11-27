import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FleetPicker, listFleet } from "@/modules/fleet";
import { driverIncidentReasonPhrase } from "@/modules/driver/incident";
import { asientosOcupados, CIUDADES_CO, formatCOP, updateTrip, type Trip } from "@/lib/trips-store";
import { isSameAssignment, suggestReassignFleet } from "./reassign-fleet";

type Props = {
  trip: Trip;
  trigger?: ReactNode;
  mode?: "edit" | "reassign";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export function EditTripDialog({ trip, trigger, mode = "edit", open: openProp, onOpenChange }: Props) {
  const reassign = mode === "reassign";
  const ocupados = asientosOcupados(trip.id);
  const [openInternal, setOpenInternal] = useState(false);
  const open = openProp ?? openInternal;
  const setOpen = (next: boolean) => {
    onOpenChange?.(next);
    if (openProp === undefined) setOpenInternal(next);
  };
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(formFromTrip(trip));
  const ciudades = Array.from(new Set([...CIUDADES_CO, form.origen, form.destino].filter(Boolean)));

  useEffect(() => {
    if (!open) return;
    if (!reassign) {
      setForm(formFromTrip(trip));
      return;
    }
    let cancelled = false;
    setForm(formFromTrip(trip));
    (async () => {
      try {
        const units = await listFleet();
        if (cancelled) return;
        const suggested = suggestReassignFleet(units, trip);
        if (!suggested) return;
        setForm((f) => ({
          ...f,
          fleetId: suggested.id,
          conductor: suggested.conductor,
          placa: suggested.placa,
          vehiculo: suggested.vehiculo,
          asientos: Math.max(f.asientos, suggested.asientos, ocupados || 1),
        }));
      } catch {
        /* manual pick */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, reassign, trip, ocupados]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!form.origen || !form.destino) return toast.error("Selecciona origen y destino");
    if (form.origen === form.destino) return toast.error("Origen y destino deben ser distintos");
    if (!form.fecha) return toast.error("Selecciona la fecha");
    if (!/^\d{2}:\d{2}$/.test(form.hora)) return toast.error("Hora inválida");
    if (!form.conductor.trim() || !form.placa.trim() || !form.vehiculo.trim()) {
      return toast.error("Completa los datos del conductor y vehículo");
    }
    if (form.asientos < ocupados) {
      return toast.error(`Hay ${ocupados} asientos reservados. No puedes bajar los cupos por debajo de eso.`);
    }
    if (form.asientos < 1 || form.asientos > 8) return toast.error("Asientos entre 1 y 8");
    if (form.precio < 1000) return toast.error("Precio mínimo $1.000");
    if (reassign && isSameAssignment(trip, form.conductor, form.placa)) {
      return toast.error("Elige otra unidad del catálogo para reasignar y cerrar el incidente.");
    }
    if (reassign && !form.fleetId) {
      return toast.error("Selecciona la nueva unidad en el catálogo de flota.");
    }
    setSaving(true);
    try {
      await updateTrip(trip.id, form);
      toast.success(
        reassign
          ? "Conductor reasignado. La alerta de incidente se cerró y las reservas se mantienen."
          : "Viaje actualizado. Las reservas se mantienen.",
      );
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="icon" aria-label="Editar viaje">
            <Pencil className="h-4 w-4" />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{reassign ? "Reasignar conductor" : "Editar viaje"}</DialogTitle>
          <DialogDescription>
            {reassign
              ? "El conductor reportó que no puede ir. Elige otra unidad y guarda; el incidente se limpia al cambiar la asignación."
              : "Cambia hora, precio, cupos o notas. Las reservas confirmadas no se eliminan."}
            {ocupados > 0 ? ` Hay ${ocupados} asientos ocupados.` : null}
          </DialogDescription>
        </DialogHeader>
        {reassign && trip.driverIncident ? (
          <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">Incidente activo</p>
              <p className="text-xs opacity-90">
                {trip.conductor} · {trip.placa} —{" "}
                {driverIncidentReasonPhrase(trip.driverIncident.reason, trip.driverIncident.note)}
              </p>
            </div>
          </div>
        ) : null}
        <div className="grid gap-4 py-1 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Origen</Label>
            <Select value={form.origen} onValueChange={(v) => set("origen", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ciudades.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Destino</Label>
            <Select value={form.destino} onValueChange={(v) => set("destino", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ciudades.map((c) => <SelectItem key={`d-${c}`} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`fecha-${trip.id}`}>Fecha</Label>
            <Input id={`fecha-${trip.id}`} type="date" value={form.fecha} onChange={(e) => set("fecha", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`hora-${trip.id}`}>Hora</Label>
            <Input id={`hora-${trip.id}`} type="time" value={form.hora} onChange={(e) => set("hora", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`asientos-${trip.id}`}>Cupos (mín. {ocupados || 1})</Label>
            <Input
              id={`asientos-${trip.id}`}
              type="number"
              min={Math.max(1, ocupados)}
              max={8}
              value={form.asientos}
              onChange={(e) => set("asientos", Number(e.target.value))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`precio-${trip.id}`}>Precio por asiento</Label>
            <Input
              id={`precio-${trip.id}`}
              type="number"
              min={1000}
              step={1000}
              value={form.precio}
              onChange={(e) => set("precio", Number(e.target.value))}
            />
            <p className="text-[11px] text-muted-foreground">{formatCOP(form.precio || 0)} por asiento</p>
          </div>
          <FleetPicker
            idPrefix={reassign ? `fleet-reassign-${trip.id}` : `fleet-${trip.id}`}
            disablePlacaMatch={reassign}
            value={{ fleetId: form.fleetId, conductor: form.conductor, placa: form.placa, vehiculo: form.vehiculo }}
            onChange={(next) =>
              setForm((f) => ({
                ...f,
                fleetId: next.fleetId,
                conductor: next.conductor,
                placa: next.placa,
                vehiculo: next.vehiculo,
              }))
            }
          />
          {form.fleetId ? (
            <p className="text-sm text-muted-foreground sm:col-span-2">
              {form.conductor} · {form.vehiculo} · Placa {form.placa}
            </p>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor={`conductor-${trip.id}`}>Conductor</Label>
                <Input id={`conductor-${trip.id}`} value={form.conductor} onChange={(e) => set("conductor", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`placa-${trip.id}`}>Placa</Label>
                <Input
                  id={`placa-${trip.id}`}
                  value={form.placa}
                  maxLength={7}
                  onChange={(e) => set("placa", e.target.value.toUpperCase())}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor={`vehiculo-${trip.id}`}>Vehículo</Label>
                <Input id={`vehiculo-${trip.id}`} value={form.vehiculo} onChange={(e) => set("vehiculo", e.target.value)} />
              </div>
            </>
          )}
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor={`notas-${trip.id}`}>Notas / punto de encuentro</Label>
            <Textarea
              id={`notas-${trip.id}`}
              value={form.notas}
              maxLength={300}
              onChange={(e) => set("notas", e.target.value)}
              placeholder="Punto de encuentro, equipaje, paradas..."
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button onClick={() => void submit()} disabled={saving}>
            {saving ? "Guardando..." : reassign ? "Confirmar reasignación" : "Guardar cambios"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function formFromTrip(trip: Trip) {
  return {
    origen: trip.origen,
    destino: trip.destino,
    fecha: trip.fecha,
    hora: trip.hora.slice(0, 5),
    asientos: trip.asientos,
    precio: trip.precio,
    conductor: trip.conductor,
    placa: trip.placa,
    vehiculo: trip.vehiculo,
    fleetId: "",
    notas: trip.notas ?? "",
  };
}
