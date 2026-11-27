import { CalendarDays } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCOP, formatFecha } from "@/lib/trips-store";

export type PeriodBucket = {
  ingresos: number;
  reservas: number;
  asientos: number;
  desde: string;
  hasta: string;
  previous: number;
};

export type RevenuePeriodsData = {
  today: PeriodBucket;
  week: PeriodBucket;
  month: PeriodBucket;
  daily: { fecha: string; ingresos: number; reservas: number; asientos: number }[];
};

export function RevenuePeriods({ periods }: { periods: RevenuePeriodsData }) {
  const last7 = periods.daily.slice(-7);
  const maxDay = Math.max(1, ...last7.map((d) => d.ingresos));
  const todayIso = periods.today.hasta;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-accent-foreground">
            <CalendarDays className="h-5 w-5" />
          </span>
          <div>
            <CardTitle>Ingresos por período</CardTitle>
            <CardDescription>
              Lo vendido hoy, esta semana y este mes. El acumulado no dice si el día fue bueno.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <PeriodStat label="Hoy" bucket={periods.today} previousLabel="ayer" />
          <PeriodStat label="Esta semana" bucket={periods.week} previousLabel="semana anterior" />
          <PeriodStat label="Este mes" bucket={periods.month} previousLabel="mes anterior (al mismo día)" />
        </div>
        <div>
          <div className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Últimos 7 días</div>
          <div className="flex h-28 items-end gap-2">
            {last7.map((d) => {
              const isToday = d.fecha === todayIso;
              const h = Math.max(d.ingresos > 0 ? 12 : 4, Math.round((d.ingresos / maxDay) * 100));
              return (
                <div key={d.fecha} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                  <div className="flex h-24 w-full items-end justify-center">
                    <div
                      className={`w-full max-w-10 rounded-t-md ${isToday ? "bg-primary" : "bg-primary/35"}`}
                      style={{ height: `${h}%` }}
                      title={`${formatFecha(d.fecha)} · ${formatCOP(d.ingresos)}`}
                    />
                  </div>
                  <span className={`text-[10px] ${isToday ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                    {weekdayShort(d.fecha)}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Según la fecha en que se creó la reserva (confirmada o pagada). Canceladas y no-show no entran.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function PeriodStat({ label, bucket, previousLabel }: { label: string; bucket: PeriodBucket; previousLabel: string }) {
  const delta = periodDelta(bucket.ingresos, bucket.previous);
  return (
    <div className="rounded-xl border border-border bg-muted/30 px-4 py-3">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold tracking-tight">{formatCOP(bucket.ingresos)}</div>
      <div className="mt-1 text-[11px] text-muted-foreground">
        {bucket.reservas} reserva{bucket.reservas === 1 ? "" : "s"} · {bucket.asientos} asiento{bucket.asientos === 1 ? "" : "s"}
      </div>
      <div className={`mt-1 text-[11px] font-medium ${delta.className}`}>
        {delta.text} vs {previousLabel}
      </div>
    </div>
  );
}

function periodDelta(current: number, previous: number): { text: string; className: string } {
  if (previous === 0 && current === 0) {
    return { text: "Sin movimiento", className: "text-muted-foreground" };
  }
  if (previous === 0) {
    return { text: "Nuevo", className: "text-emerald-700" };
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { text: "Igual", className: "text-muted-foreground" };
  if (pct > 0) return { text: `+${pct}%`, className: "text-emerald-700" };
  return { text: `${pct}%`, className: "text-destructive" };
}

function weekdayShort(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("es-CO", { weekday: "short" }).replace(".", "");
}
