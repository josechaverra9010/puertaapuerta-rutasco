import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fleetLabel, listFleet, type FleetUnit } from "./fleet";

export type FleetSelection = {
  fleetId: string;
  conductor: string;
  placa: string;
  vehiculo: string;
  asientos?: number;
};

type Props = {
  value: FleetSelection;
  onChange: (next: FleetSelection) => void;
  idPrefix?: string;
  /** En reasignación no enlazar la placa actual del viaje con el catálogo. */
  disablePlacaMatch?: boolean;
};

export function FleetPicker({ value, onChange, idPrefix = "fleet", disablePlacaMatch }: Props) {
  const [units, setUnits] = useState<FleetUnit[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const fleet = await listFleet();
        if (!cancelled) setUnits(fleet);
      } catch {
        if (!cancelled) setUnits([]);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (disablePlacaMatch) return;
    if (!loaded || value.fleetId || !value.placa) return;
    const placa = value.placa.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    const match = units.find((u) => u.placa === placa || u.placa === value.placa);
    if (match) {
      onChange({
        fleetId: match.id,
        conductor: match.conductor,
        placa: match.placa,
        vehiculo: match.vehiculo,
        asientos: match.asientos,
      });
    }
    // Parent onChange is setState; omit from deps to avoid a render loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disablePlacaMatch, loaded, units, value.fleetId, value.placa]);

  const selectedId =
    value.fleetId ||
    units.find((u) => u.placa === value.placa)?.id ||
    "";

  const pick = (id: string) => {
    const unit = units.find((u) => u.id === id);
    if (!unit) return;
    onChange({
      fleetId: unit.id,
      conductor: unit.conductor,
      placa: unit.placa,
      vehiculo: unit.vehiculo,
      asientos: unit.asientos,
    });
  };

  if (!loaded) {
    return <p className="text-sm text-muted-foreground">Cargando catálogo…</p>;
  }

  if (units.length === 0) {
    return (
      <p className="text-sm text-muted-foreground sm:col-span-2">
        Aún no hay unidades. Agrégalas en el panel, pestaña Flota. Al publicar se guardan en el catálogo.
      </p>
    );
  }

  return (
    <div className="space-y-1.5 sm:col-span-2">
      <Label htmlFor={idPrefix}>Unidad (placa · vehículo · conductor)</Label>
      <Select value={selectedId || undefined} onValueChange={pick}>
        <SelectTrigger id={idPrefix}>
          <SelectValue placeholder="Elige una unidad del catálogo" />
        </SelectTrigger>
        <SelectContent>
          {units.map((u) => (
            <SelectItem key={u.id} value={u.id}>
              {fleetLabel(u)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
