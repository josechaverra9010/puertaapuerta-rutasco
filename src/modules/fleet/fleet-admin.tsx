import { useEffect, useState } from "react";
import { Pencil, PlusCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api";
import {
  createFleet,
  deactivateFleet,
  listFleet,
  updateFleet,
  type FleetUnit,
} from "./fleet";

const emptyForm = { conductor: "", placa: "", vehiculo: "", telefono: "", asientos: 4, userId: "" };

type DriverAccount = { id: string; email: string; nombre: string | null; roles: string[] };

export function FleetAdmin() {
  const [units, setUnits] = useState<FleetUnit[]>([]);
  const [accounts, setAccounts] = useState<DriverAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<FleetUnit | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [fleet, users] = await Promise.all([
      listFleet(true),
      api<{ users: DriverAccount[] }>("/admin/users"),
    ]);
    setUnits(fleet);
    setAccounts(users.users ?? []);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await load();
      } catch (err) {
        if (!cancelled) toast.error(err instanceof Error ? err.message : "No se pudo cargar la flota");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (unit: FleetUnit) => {
    setEditing(unit);
    setForm({
      conductor: unit.conductor,
      placa: unit.placa,
      vehiculo: unit.vehiculo,
      telefono: unit.telefono ?? "",
      asientos: unit.asientos,
      userId: unit.userId ?? "",
    });
    setOpen(true);
  };

  const submit = async () => {
    if (!form.conductor.trim() || !form.vehiculo.trim() || !form.placa.trim()) {
      return toast.error("Completa conductor, vehículo y placa");
    }
    setSaving(true);
    try {
      const payload = { ...form, userId: form.userId || null };
      if (editing) {
        await updateFleet(editing.id, payload);
        toast.success("Unidad actualizada");
      } else {
        await createFleet(payload);
        toast.success("Unidad agregada al catálogo");
      }
      setOpen(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div>
          <CardTitle>Conductores y vehículos</CardTitle>
          <CardDescription>
            Elige estas unidades al publicar un viaje. Así no se escriben mal la placa ni el nombre.
          </CardDescription>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button onClick={openNew}>
              <PlusCircle className="h-4 w-4" /> Nueva unidad
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editing ? "Editar unidad" : "Nueva unidad"}</DialogTitle>
              <DialogDescription>Conductor, placa y vehículo quedan juntos para elegirlos en un clic.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Cuenta del conductor</Label>
                <Select
                  value={form.userId || "none"}
                  onValueChange={(v) => {
                    const account = accounts.find((a) => a.id === v);
                    setForm((f) => ({
                      ...f,
                      userId: v === "none" ? "" : v,
                      conductor: account?.nombre || f.conductor,
                    }));
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Sin cuenta (solo nombre)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin cuenta</SelectItem>
                    {accounts.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.nombre || a.email}
                        {a.roles.includes("conductor") ? "" : " (se marcará conductor)"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Conductor</Label>
                <Input value={form.conductor} onChange={(e) => setForm((f) => ({ ...f, conductor: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Placa</Label>
                <Input
                  value={form.placa}
                  maxLength={7}
                  onChange={(e) => setForm((f) => ({ ...f, placa: e.target.value.toUpperCase() }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Cupos del vehículo</Label>
                <Input
                  type="number"
                  min={1}
                  max={8}
                  value={form.asientos}
                  onChange={(e) => setForm((f) => ({ ...f, asientos: Number(e.target.value) }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Vehículo</Label>
                <Input
                  value={form.vehiculo}
                  placeholder="Renault Logan"
                  onChange={(e) => setForm((f) => ({ ...f, vehiculo: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Teléfono (opcional)</Label>
                <Input value={form.telefono} onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button onClick={() => void submit()} disabled={saving}>{saving ? "Guardando..." : "Guardar"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">Cargando catálogo…</p>
        ) : units.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No hay unidades. Agrega la primera para dejar de escribirlas a mano.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Placa</TableHead>
                <TableHead>Vehículo</TableHead>
                <TableHead>Conductor</TableHead>
                <TableHead>Cupos</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {units.map((u) => (
                <TableRow key={u.id} className={u.activo ? "" : "opacity-60"}>
                  <TableCell className="font-mono font-medium">{u.placa}</TableCell>
                  <TableCell>{u.vehiculo}</TableCell>
                  <TableCell>
                    <div>{u.conductor}</div>
                    {u.telefono ? <div className="text-xs text-muted-foreground">{u.telefono}</div> : null}
                  </TableCell>
                  <TableCell>{u.asientos}</TableCell>
                  <TableCell>
                    <Badge variant={u.activo ? "secondary" : "outline"}>{u.activo ? "Activa" : "Inactiva"}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Switch
                        checked={u.activo}
                        onCheckedChange={async (checked) => {
                          try {
                            await updateFleet(u.id, { activo: checked });
                            await load();
                          } catch (err) {
                            toast.error(err instanceof Error ? err.message : "No se pudo actualizar");
                          }
                        }}
                        aria-label={`Activa ${u.placa}`}
                      />
                      <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => openEdit(u)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      {u.activo ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Desactivar"
                          onClick={async () => {
                            try {
                              await deactivateFleet(u.id);
                              toast.success("Unidad desactivada");
                              await load();
                            } catch (err) {
                              toast.error(err instanceof Error ? err.message : "No se pudo desactivar");
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
