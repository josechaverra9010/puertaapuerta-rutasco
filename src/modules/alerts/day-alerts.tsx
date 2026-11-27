import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, ClipboardList, PhoneOff, Siren, UserRoundX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatFecha, type Booking, type Trip } from "@/lib/trips-store";
import { driverIncidentReasonPhrase, type DriverIncident } from "@/modules/driver/incident";

export type DayAlerts = {
  from: string;
  until: string;
  count: number;
  lowSeats: { trip: Trip; ocupados: number; disponibles: number }[];
  emptyTrips: { trip: Trip; disponibles: number }[];
  incompleteBookings: { booking: Booking; missing: ("telefono" | "documento")[] }[];
  driverIncidents: { trip: Trip; incident: DriverIncident; ocupados: number }[];
};

export function DayAlerts({ alerts }: { alerts: DayAlerts }) {
  const driverIncidents = alerts.driverIncidents ?? [];
  const empty = alerts.count === 0;

  return (
    <Card className={empty ? "" : "border-amber-200 bg-amber-50/40"}>
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div className="flex items-start gap-3">
          <span
            className={`grid h-11 w-11 place-items-center rounded-xl ${
              empty ? "bg-accent text-accent-foreground" : "bg-amber-100 text-amber-800"
            }`}
          >
            {empty ? <CheckCircle2 className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
          </span>
          <div>
            <CardTitle className="flex items-center gap-2">
              Alertas del día
              {!empty ? <Badge variant="secondary">{alerts.count}</Badge> : null}
            </CardTitle>
            <CardDescription>
              {empty
                ? "Nada urgente en las salidas de hoy y mañana."
                : "Conductor que no puede ir, pocos cupos, viajes vacíos o datos incompletos en próximas salidas."}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      {empty ? null : (
        <CardContent className="space-y-4">
          {driverIncidents.length > 0 ? (
            <AlertGroup title="Conductor no puede ir" hint="Reasigna unidad o cancela el viaje">
              {driverIncidents.map((item) => {
                const motivo = driverIncidentReasonPhrase(item.incident.reason, item.incident.note);
                return (
                  <AlertRow
                    key={item.trip.id}
                    icon={Siren}
                    title={`${item.trip.origen} → ${item.trip.destino}`}
                    detail={`${formatFecha(item.trip.fecha)} · ${item.trip.hora} · ${item.trip.conductor} · ${motivo} · ${item.ocupados} pax`}
                    action={
                      <div className="flex flex-wrap gap-2">
                        <Button asChild variant="default" size="sm">
                          <Link to="/viajes" search={{ reasignar: item.trip.id }}>Reasignar</Link>
                        </Button>
                        <Button asChild variant="outline" size="sm">
                          <Link to="/manifiesto/$tripId" params={{ tripId: item.trip.id }}>
                            <ClipboardList className="h-4 w-4" /> Manifiesto
                          </Link>
                        </Button>
                      </div>
                    }
                  />
                );
              })}
            </AlertGroup>
          ) : null}

          {alerts.lowSeats.length > 0 ? (
            <AlertGroup title="Pocos cupos" hint="1 o 2 asientos libres">
              {alerts.lowSeats.map((item) => (
                <AlertRow
                  key={item.trip.id}
                  title={`${item.trip.origen} → ${item.trip.destino}`}
                  detail={`${formatFecha(item.trip.fecha)} · ${item.trip.hora} · ${item.disponibles} libre${item.disponibles === 1 ? "" : "s"} de ${item.trip.asientos}`}
                  action={
                    <Button asChild variant="outline" size="sm">
                      <Link to="/manifiesto/$tripId" params={{ tripId: item.trip.id }}>
                        <ClipboardList className="h-4 w-4" /> Manifiesto
                      </Link>
                    </Button>
                  }
                />
              ))}
            </AlertGroup>
          ) : null}

          {alerts.emptyTrips.length > 0 ? (
            <AlertGroup title="Sin reservas" hint="Salida próxima vacía">
              {alerts.emptyTrips.map((item) => (
                <AlertRow
                  key={item.trip.id}
                  title={`${item.trip.origen} → ${item.trip.destino}`}
                  detail={`${formatFecha(item.trip.fecha)} · ${item.trip.hora} · ${item.trip.conductor} · ${item.disponibles} cupos`}
                  action={
                    <Button asChild variant="outline" size="sm">
                      <Link to="/viajes">Publicar / reservar</Link>
                    </Button>
                  }
                />
              ))}
            </AlertGroup>
          ) : null}

          {alerts.incompleteBookings.length > 0 ? (
            <AlertGroup title="Datos incompletos" hint="No se puede avisar bien por WhatsApp">
              {alerts.incompleteBookings.map((item) => {
                const b = item.booking;
                const t = b.trip;
                const falta = item.missing
                  .map((m) => (m === "telefono" ? "teléfono" : "cédula"))
                  .join(" y ");
                return (
                  <AlertRow
                    key={b.id}
                    icon={item.missing.includes("telefono") ? PhoneOff : UserRoundX}
                    title={b.pasajero}
                    detail={`${t ? `${t.origen} → ${t.destino} · ${t.hora}` : "Viaje"} · Falta ${falta}`}
                    action={
                      <Button asChild variant="outline" size="sm">
                        <Link to="/reservas">Reservas</Link>
                      </Button>
                    }
                  />
                );
              })}
            </AlertGroup>
          ) : null}
        </CardContent>
      )}
    </Card>
  );
}

function AlertGroup({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <span className="text-[11px] text-muted-foreground">{hint}</span>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function AlertRow({
  title,
  detail,
  action,
  icon: Icon,
}: {
  title: string;
  detail: string;
  action: ReactNode;
  icon?: typeof AlertTriangle;
}) {
  const Glyph = Icon ?? AlertTriangle;
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-background px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2">
        <Glyph className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div>
          <div className="text-sm font-medium">{title}</div>
          <div className="text-xs text-muted-foreground">{detail}</div>
        </div>
      </div>
      <div className="sm:shrink-0">{action}</div>
    </div>
  );
}
