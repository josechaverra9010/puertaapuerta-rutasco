import { Link } from "@tanstack/react-router";
import { History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCOP, formatFecha } from "@/lib/trips-store";
import type { DriverHistory } from "./api";
import { HistoryWeekExportButtons } from "./history-week-export-buttons";

export function DriverTripHistory({
  history,
  conductorName,
}: {
  history: DriverHistory;
  conductorName?: string | null;
}) {
  const empty = history.trips.length === 0;

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-muted text-muted-foreground">
            <History className="h-5 w-5" />
          </span>
          <div>
            <CardTitle>Historial de viajes</CardTitle>
            <CardDescription>
              Finalizados · últimos {history.days} días ({formatFecha(history.from)} – {formatFecha(history.to)})
            </CardDescription>
          </div>
        </div>
        <HistoryWeekExportButtons history={history} conductorName={conductorName} />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <PeriodTotals
            label={`Últimos ${history.weekDays} días`}
            trips={history.weekTotals.trips}
            seats={history.weekTotals.seats}
            revenue={history.weekTotals.revenue}
          />
          <PeriodTotals
            label={`Últimos ${history.days} días`}
            trips={history.totals.trips}
            seats={history.totals.seats}
            revenue={history.totals.revenue}
            muted={history.days === history.weekDays}
          />
        </div>

        {empty ? (
          <p className="text-sm text-muted-foreground">
            Aún no tienes viajes finalizados en este periodo. Cuando marques una salida como finalizada, aparecerá aquí con
            asientos y recaudo.
          </p>
        ) : (
          <ul className="space-y-2">
            {history.trips.map((item) => (
              <li
                key={item.trip.id}
                className="flex flex-col gap-2 rounded-lg border border-border px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="font-medium">
                    {item.trip.origen} → {item.trip.destino}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {formatFecha(item.trip.fecha)} · {item.trip.hora} · {item.asientos} asiento
                    {item.asientos === 1 ? "" : "s"}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <span className="text-sm font-semibold tabular-nums">{formatCOP(item.recaudo)}</span>
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/manifiesto/$tripId" params={{ tripId: item.trip.id }}>Manifiesto</Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function PeriodTotals({
  label,
  trips,
  seats,
  revenue,
  muted,
}: {
  label: string;
  trips: number;
  seats: number;
  revenue: number;
  muted?: boolean;
}) {
  return (
    <div className={`rounded-lg px-3 py-2 ${muted ? "bg-muted/30" : "bg-muted/50"}`}>
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-semibold tracking-tight">{formatCOP(revenue)}</div>
      <div className="text-xs text-muted-foreground">
        {trips} viaje{trips === 1 ? "" : "s"} · {seats} asiento{seats === 1 ? "" : "s"}
      </div>
    </div>
  );
}
