import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { PlusCircle } from "lucide-react";
import { AuthGate } from "@/components/auth-gate";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { FleetPicker } from "@/modules/fleet";
import { addTrip, CIUDADES_CO } from "@/lib/trips-store";

export const Route = createFileRoute("/publicar")({
  head: () => ({
    meta: [
      { title: "Publicar viaje · RutasCo" },
      { name: "description", content: "Publica un nuevo viaje intermunicipal: origen, destino, fecha, asientos y precio." },
    ],
  }),
  component: PublicarPage,
});

function PublicarPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    origen: "",
    destino: "",
    fecha: "",
    hora: "06:00",
    asientos: 4,
    precio: 80000,
    conductor: "",
    placa: "",
    vehiculo: "",
    fleetId: "",
    notas: "",
  });

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.origen || !form.destino) return toast.error("Selecciona origen y destino");
    if (form.origen === form.destino) return toast.error("Origen y destino deben ser distintos");
    if (!form.fecha) return toast.error("Selecciona la fecha");
    if (!form.conductor.trim() || !form.placa.trim() || !form.vehiculo.trim()) return toast.error("Completa los datos del conductor y vehículo");
    if (form.asientos < 1 || form.asientos > 8) return toast.error("Asientos entre 1 y 8");
    if (form.precio < 1000) return toast.error("Precio mínimo $1.000");
    try {
      await addTrip(form);
      toast.success("Viaje publicado");
      navigate({ to: "/viajes" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo publicar el viaje");
    }
  };

  return (
    <AppShell><AuthGate requireAdmin>
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Publicar un nuevo viaje</h1>
          <p className="mt-1 text-sm text-muted-foreground">Registra una ruta para que los pasajeros puedan reservar.</p>
        </div>

        <form onSubmit={submit}>
          <Card>
            <CardHeader>
              <CardTitle>Ruta</CardTitle>
              <CardDescription>Origen, destino, fecha y hora de salida.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Origen</Label>
                <Select value={form.origen} onValueChange={(v) => set("origen", v)}>
                  <SelectTrigger><SelectValue placeholder="Ciudad de salida" /></SelectTrigger>
                  <SelectContent>{CIUDADES_CO.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Destino</Label>
                <Select value={form.destino} onValueChange={(v) => set("destino", v)}>
                  <SelectTrigger><SelectValue placeholder="Ciudad de llegada" /></SelectTrigger>
                  <SelectContent>{CIUDADES_CO.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fecha">Fecha</Label>
                <Input id="fecha" type="date" value={form.fecha} onChange={(e) => set("fecha", e.target.value)} min={new Date().toISOString().slice(0, 10)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="hora">Hora</Label>
                <Input id="hora" type="time" value={form.hora} onChange={(e) => set("hora", e.target.value)} />
              </div>
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Capacidad y precio</CardTitle>
              <CardDescription>Asientos disponibles y tarifa por pasajero.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="asientos">Asientos disponibles</Label>
                <Input id="asientos" type="number" min={1} max={8} value={form.asientos} onChange={(e) => set("asientos", Number(e.target.value))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="precio">Precio por asiento (COP)</Label>
                <Input id="precio" type="number" min={1000} step={1000} value={form.precio} onChange={(e) => set("precio", Number(e.target.value))} />
              </div>
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Conductor y vehículo</CardTitle>
              <CardDescription>Elige una unidad del catálogo para no escribir placa ni conductor a mano.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <FleetPicker
                value={{ fleetId: form.fleetId, conductor: form.conductor, placa: form.placa, vehiculo: form.vehiculo }}
                onChange={(next) =>
                  setForm((f) => ({
                    ...f,
                    fleetId: next.fleetId,
                    conductor: next.conductor,
                    placa: next.placa,
                    vehiculo: next.vehiculo,
                    asientos: next.asientos ?? f.asientos,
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
                    <Label htmlFor="conductor">Conductor</Label>
                    <Input id="conductor" value={form.conductor} onChange={(e) => set("conductor", e.target.value)} placeholder="Nombre completo" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="placa">Placa</Label>
                    <Input id="placa" value={form.placa} onChange={(e) => set("placa", e.target.value.toUpperCase())} placeholder="ABC123" maxLength={7} />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="vehiculo">Vehículo</Label>
                    <Input id="vehiculo" value={form.vehiculo} onChange={(e) => set("vehiculo", e.target.value)} placeholder="Marca y modelo (ej. Renault Logan)" />
                  </div>
                </>
              )}
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="notas">Notas (opcional)</Label>
                <Textarea id="notas" value={form.notas} onChange={(e) => set("notas", e.target.value)} placeholder="Punto de encuentro, equipaje permitido, paradas..." maxLength={300} />
              </div>
            </CardContent>
          </Card>

          <div className="mt-6 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => navigate({ to: "/viajes" })}>Cancelar</Button>
            <Button type="submit"><PlusCircle className="h-4 w-4" />Publicar viaje</Button>
          </div>
        </form>
      </div>
    </AuthGate></AppShell>
  );
}
