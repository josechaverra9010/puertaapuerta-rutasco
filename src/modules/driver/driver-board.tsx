import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  Car,
  ClipboardList,
  Flag,
  Loader2,
  MapPinned,
  Play,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCOP, formatFecha, updateTripStatus } from "@/lib/trips-store";
import { useAuth } from "@/lib/use-auth";
import { OpenRouteButtons } from "@/modules/navigation";
import { NotifyAllDialog, PassengerNoticeButtons } from "@/modules/notices";
import {
  BookingStatusBadge,
  driverTripStatusOptions,
  rollcallState,
  RollcallBadge,
  TripStatusBadge,
  type RollcallState,
  type TripStatus,
} from "@/modules/statuses";
import {
  getDriverBoard,
  setPassengerRollcall,
  type DriverBoard,
  type DriverTripCard,
  type OperatorContact,
} from "./api";
import { OperatorCallButton } from "./operator-call-button";
import { CannotGoDialog } from "./cannot-go-dialog";
import { DepartureNotificationsPrompt } from "./departure-notifications-prompt";
import { DepartureReminderBanner } from "./departure-reminder-banner";
import { useDepartureNotifications } from "./use-departure-notifications";
import { RollcallButtons } from "./rollcall-buttons";
import { DriverTripHistory } from "./trip-history";
import { ConductorSalidaHoyLink, ManifestSoloActions } from "./manifest-solo-actions";

export function DriverBoard() {
  const { profile, user } = useAuth();
  const [data, setData] = useState<DriverBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const departureNotify = useDepartureNotifications(data?.nextTrip ?? null);

  const load = useCallback(async () => {
    const board = await getDriverBoard();
    setData(board);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await load();
      } catch (err) {
        if (!cancelled) toast.error(err instanceof Error ? err.message : "No se pudo cargar el panel");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const changeTrip = async (tripId: string, status: TripStatus) => {
    setSaving(tripId);
    try {
      await updateTripStatus(tripId, status);
      await load();
      toast.success(status === "en_curso" ? "Viaje iniciado" : "Viaje finalizado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo actualizar el viaje");
    } finally {
      setSaving(null);
    }
  };

  const markRollcall = async (bookingId: string, state: RollcallState) => {
    setSaving(bookingId);
    try {
      await setPassengerRollcall(bookingId, state);
      await load();
      const msg =
        state === "a_bordo" ? "Pasajero a bordo" : state === "no_show" ? "Marcado como no se presentó" : "Vuelve a pendiente";
      toast.success(msg);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo actualizar el pase de lista");
    } finally {
      setSaving(null);
    }
  };

  if (loading || !data) {
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const next = data.nextTrip;
  const rest = data.trips.filter((item) => item.trip.id !== next?.trip.id);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Conductor</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          Hola, {profile?.nombre?.split(/\s+/)[0] || "conductor"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tus salidas, pasajeros y WhatsApp. Sesión: {user?.email}
        </p>
        <div className="mt-3">
          <ConductorSalidaHoyLink />
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-3">
        <Stat label="Salidas próximas" value={String(data.stats.upcoming)} hint="Publicadas o en curso" />
        <Stat label="Asientos hoy" value={String(data.stats.seatsToday)} hint={`${data.stats.tripsToday} viaje${data.stats.tripsToday === 1 ? "" : "s"}`} />
        <Stat label="Recaudo hoy" value={formatCOP(data.stats.revenueToday)} hint="Reservas activas" />
      </section>

      <DepartureNotificationsPrompt
        enabled={departureNotify.enabled}
        support={departureNotify.support}
        operator={data.operator}
        onEnable={departureNotify.enable}
        onDisable={departureNotify.disable}
      />

      {next ? (
        <DepartureReminderBanner trip={next.trip} passengers={next.passengers} operator={data.operator} />
      ) : null}

      {next ? (
        <NextTripCard
          item={next}
          operator={data.operator}
          busy={saving === next.trip.id}
          onStatus={(status) => void changeTrip(next.trip.id, status)}
          onRollcall={(id, state) => void markRollcall(id, state)}
          onIncidentReported={() => void load()}
          savingId={saving}
        />
      ) : (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No tienes salidas asignadas. El operador te asigna una unidad en Flota y publica el viaje.
          </CardContent>
        </Card>
      )}

      {data.units.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Unidades: {data.units.map((u) => `${u.placa} · ${u.vehiculo}`).join(" · ")}
        </p>
      ) : null}

      {rest.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Otras salidas</h2>
          {rest.map((item) => (
            <TripRow
              key={item.trip.id}
              item={item}
              operator={data.operator}
              busy={saving === item.trip.id}
              onStatus={(status) => void changeTrip(item.trip.id, status)}
              onIncidentReported={() => void load()}
            />
          ))}
        </section>
      ) : null}

      {data.history ? <DriverTripHistory history={data.history} conductorName={profile?.nombre} /> : null}
    </div>
  );
}

function NextTripCard({
  item,
  operator,
  busy,
  onStatus,
  onRollcall,
  onIncidentReported,
  savingId,
}: {
  item: DriverTripCard;
  operator: OperatorContact;
  busy: boolean;
  onStatus: (status: TripStatus) => void;
  onRollcall: (id: string, state: RollcallState) => void;
  onIncidentReported: () => void;
  savingId: string | null;
}) {
  const { trip, passengers, summary } = item;
  const nextStatus = driverTripStatusOptions((trip.status ?? "publicado") as TripStatus)[0];

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-[image:var(--gradient-hero)] text-primary-foreground">
              <MapPinned className="h-5 w-5" />
            </span>
            <div>
              <CardTitle>
                {trip.origen} → {trip.destino}
              </CardTitle>
              <CardDescription>
                {formatFecha(trip.fecha)} · {trip.hora} · {trip.vehiculo} · {trip.placa}
              </CardDescription>
            </div>
          </div>
          <TripStatusBadge status={trip.status} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {trip.driverIncident ? (
          <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
            <p>Operador avisado: no puedes ir en este viaje. Espera reasignación o cancelación.</p>
            <OperatorCallButton operator={operator} size="sm" label="Llamar operador" />
          </div>
        ) : null}
        {trip.notas ? <p className="text-sm text-muted-foreground">Punto: {trip.notas}</p> : null}
        <div className="flex flex-wrap gap-2">
          {nextStatus ? (
            <Button onClick={() => onStatus(nextStatus)} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : nextStatus === "en_curso" ? <Play className="h-4 w-4" /> : <Flag className="h-4 w-4" />}
              {nextStatus === "en_curso" ? "Iniciar viaje" : "Finalizar viaje"}
            </Button>
          ) : null}
          <Button asChild variant="outline">
            <Link to="/manifiesto/$tripId" params={{ tripId: trip.id }}>
              <ClipboardList className="h-4 w-4" /> Manifiesto
            </Link>
          </Button>
          <ManifestSoloActions tripId={trip.id} size="sm" />
          <OpenRouteButtons trip={trip} />
          <NotifyAllDialog trip={trip} passengers={passengers} />
          {canReportIncident(trip.status) ? (
            <CannotGoDialog
              trip={trip}
              passengers={passengers}
              operator={operator}
              onReported={onIncidentReported}
              trigger={
                trip.driverIncident ? (
                  <Button variant="outline">
                    Avisar pasajeros (novedad)
                  </Button>
                ) : undefined
              }
            />
          ) : null}
        </div>
        <div className="grid gap-2 text-sm sm:grid-cols-3">
          <div className="rounded-lg bg-muted/50 px-3 py-2">
            <div className="text-xs text-muted-foreground">Pasajeros</div>
            <div className="font-semibold">{summary.pasajeros}</div>
          </div>
          <div className="rounded-lg bg-muted/50 px-3 py-2">
            <div className="text-xs text-muted-foreground">Asientos</div>
            <div className="font-semibold">
              {summary.asientos}/{summary.cupos}
            </div>
          </div>
          <div className="rounded-lg bg-muted/50 px-3 py-2">
            <div className="text-xs text-muted-foreground">Recaudo</div>
            <div className="font-semibold">{formatCOP(summary.total)}</div>
          </div>
        </div>
        <div>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-semibold">Pase de lista</h3>
            <p className="text-xs text-muted-foreground">{rollcallSummary(passengers)}</p>
          </div>
          {passengers.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no hay reservas en esta salida.</p>
          ) : (
            <ul className="space-y-2">
              {passengers.map((p) => (
                <li key={p.id} className="flex flex-col gap-2 rounded-lg border border-border px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{p.pasajero}</span>
                      <RollcallBadge booking={p} />
                      {p.status && p.status !== "no_show" ? <BookingStatusBadge status={p.status} /> : null}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {p.documento ? `CC ${p.documento} · ` : "Sin cédula · "}
                      {p.telefono || "Sin teléfono"} · {p.asientos} asiento{p.asientos === 1 ? "" : "s"}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <RollcallButtons booking={p} disabled={savingId === p.id} onChange={(state) => onRollcall(p.id, state)} />
                    <PassengerNoticeButtons booking={p} trip={trip} compact />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function TripRow({
  item,
  operator,
  busy,
  onStatus,
  onIncidentReported,
}: {
  item: DriverTripCard;
  operator: OperatorContact;
  busy: boolean;
  onStatus: (status: TripStatus) => void;
  onIncidentReported: () => void;
}) {
  const { trip, passengers, summary } = item;
  const nextStatus = driverTripStatusOptions((trip.status ?? "publicado") as TripStatus)[0];
  return (
    <Card>
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">
              {trip.origen} → {trip.destino}
            </span>
            <TripStatusBadge status={trip.status} />
          </div>
          <div className="text-xs text-muted-foreground">
            {formatFecha(trip.fecha)} · {trip.hora} · {summary.asientos}/{summary.cupos} asientos
          </div>
          <DepartureReminderBanner trip={trip} passengers={passengers} operator={operator} compact />
        </div>
        <div className="flex flex-wrap gap-2">
          {nextStatus ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onStatus(nextStatus)}>
              {nextStatus === "en_curso" ? "Iniciar" : "Finalizar"}
            </Button>
          ) : null}
          <Button asChild size="sm" variant="ghost">
            <Link to="/manifiesto/$tripId" params={{ tripId: trip.id }}>
              Manifiesto
            </Link>
          </Button>
          <OpenRouteButtons trip={trip} size="sm" compact />
          <NotifyAllDialog
            trip={trip}
            passengers={passengers}
            trigger={
              <Button size="sm" variant="ghost">
                Avisar
              </Button>
            }
          />
          {canReportIncident(trip.status) ? (
            <CannotGoDialog
              trip={trip}
              passengers={passengers}
              operator={operator}
              onReported={onIncidentReported}
              trigger={
                <Button size="sm" variant="ghost" className="text-amber-800">
                  No puedo ir
                </Button>
              }
            />
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

function canReportIncident(status?: TripStatus) {
  return status === "publicado" || status === "lleno" || status === "en_curso";
}

function rollcallSummary(passengers: DriverTripCard["passengers"]) {
  const pendientes = passengers.filter((p) => rollcallState(p) === "pendiente").length;
  const aBordo = passengers.filter((p) => rollcallState(p) === "a_bordo").length;
  const noShow = passengers.filter((p) => rollcallState(p) === "no_show").length;
  const expected = pendientes + aBordo;
  if (passengers.length === 0) return "Sin reservas";
  return `${aBordo} de ${expected} a bordo${pendientes ? ` · faltan ${pendientes}` : ""}${noShow ? ` · ${noShow} no show` : ""}`;
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 p-4">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground">
          {label.startsWith("Asientos") ? <Users className="h-4 w-4" /> : label.startsWith("Recaudo") ? <Car className="h-4 w-4" /> : <MapPinned className="h-4 w-4" />}
        </span>
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
          <div className="text-lg font-semibold tracking-tight">{value}</div>
          <div className="text-[11px] text-muted-foreground">{hint}</div>
        </div>
      </CardContent>
    </Card>
  );
}
