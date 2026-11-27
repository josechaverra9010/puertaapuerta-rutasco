import { Car } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RollcallButtons } from "@/modules/driver";
import { PassengerNoticeButtons } from "@/modules/notices";
import { isActiveBooking, RollcallBadge, TripStatusBadge, type RollcallState } from "@/modules/statuses";
import { formatCOP, formatFecha } from "@/lib/trips-store";
import { ManifestPaymentPanel } from "./manifest-payment-panel";
import { ManifestPaymentCell } from "./manifest-payment-cell";
import type { TripManifest } from "./manifest";

type Props = {
  data: TripManifest;
  variant?: "default" | "solo";
  savingId?: string | null;
  onRollcall?: (bookingId: string, state: RollcallState) => void;
  managePayment?: boolean;
  paymentSavingId?: string | null;
  onPaymentChange?: (bookingId: string, status: "confirmada" | "pagada") => void;
};

export function ManifestDocument({
  data,
  variant = "default",
  savingId,
  onRollcall,
  managePayment,
  paymentSavingId,
  onPaymentChange,
}: Props) {
  const solo = variant === "solo";
  const { trip, passengers, summary } = data;
  const generatedAt = new Date().toLocaleString("es-CO");
  const showActions = !solo && onRollcall;

  return (
    <div
      className={`rounded-xl border border-border bg-card print:border-0 print:shadow-none ${
        solo ? "border-0 p-4 md:p-8 print:p-0" : "p-6 print:p-0"
      }`}
    >
      <header className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-3">
          <span
            className={`grid place-items-center rounded-xl bg-[image:var(--gradient-hero)] text-primary-foreground print:bg-foreground print:text-background ${
              solo ? "h-14 w-14" : "h-11 w-11"
            }`}
          >
            <Car className={solo ? "h-7 w-7" : "h-5 w-5"} />
          </span>
          <div>
            <div className="text-xs uppercase tracking-[0.16em] text-muted-foreground">RutasCo · Manifiesto</div>
            <h2 className={`font-semibold tracking-tight ${solo ? "text-2xl md:text-3xl" : "text-xl"}`}>
              {trip.origen} → {trip.destino}
            </h2>
          </div>
        </div>
        <TripStatusBadge status={trip.status} />
      </header>

      <dl className={`mt-4 grid gap-3 sm:grid-cols-2 ${solo ? "text-base md:text-lg" : "text-sm"}`}>
        <Info label="Fecha" value={`${formatFecha(trip.fecha)} · ${trip.hora}`} large={solo} />
        <Info label="Conductor" value={trip.conductor} large={solo} />
        <Info label="Vehículo" value={`${trip.vehiculo} · ${trip.placa}`} large={solo} />
        <Info label="Cupos" value={`${summary.asientos} ocupados / ${summary.cupos}`} large={solo} />
      </dl>
      {trip.notas ? (
        <p className={`mt-3 text-muted-foreground ${solo ? "text-base font-medium md:text-lg" : "text-sm"}`}>
          Punto de encuentro: {trip.notas}
        </p>
      ) : null}

      <ManifestPaymentPanel summary={summary} trip={trip} passengers={passengers} />

      <h3 className={`mt-6 font-semibold uppercase tracking-wide text-muted-foreground ${solo ? "text-sm" : "text-sm"}`}>
        Pasajeros
      </h3>
      {passengers.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">No hay pasajeros confirmados o pagados en esta salida.</p>
      ) : (
        <Table className={`mt-2 ${solo ? "text-base md:text-lg" : ""}`}>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">#</TableHead>
              <TableHead>Nombre</TableHead>
              {!solo ? <TableHead>Lista</TableHead> : null}
              <TableHead>Cédula</TableHead>
              <TableHead>Teléfono</TableHead>
              <TableHead>Pago</TableHead>
              <TableHead className="text-right">As.</TableHead>
              <TableHead className="text-right">Total</TableHead>
              {showActions ? <TableHead className="print:hidden w-24" /> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {passengers.map((p, i) => (
              <TableRow key={p.id}>
                <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                <TableCell className="font-medium">{p.pasajero}</TableCell>
                {!solo ? (
                  <TableCell>
                    <RollcallBadge booking={p} />
                  </TableCell>
                ) : null}
                <TableCell className="font-mono">{p.documento || "—"}</TableCell>
                <TableCell className="font-mono tabular-nums">{p.telefono}</TableCell>
                <TableCell>
                  <ManifestPaymentCell
                    booking={p}
                    managePayment={managePayment && !solo}
                    disabled={paymentSavingId === p.id}
                    onMarkPaid={() => onPaymentChange?.(p.id, "pagada")}
                    onMarkPending={() => onPaymentChange?.(p.id, "confirmada")}
                  />
                </TableCell>
                <TableCell className="text-right">{p.asientos}</TableCell>
                <TableCell className="text-right font-semibold">{formatCOP(trip.precio * p.asientos)}</TableCell>
                {showActions ? (
                  <TableCell className="print:hidden">
                    <div className="flex flex-col items-end gap-1">
                      <RollcallButtons
                        booking={p}
                        disabled={savingId === p.id}
                        onChange={(state) => onRollcall!(p.id, state)}
                      />
                      <PassengerNoticeButtons booking={p} trip={trip} compact />
                    </div>
                  </TableCell>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <div
        className={`mt-6 grid gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4 ${
          solo ? "text-base" : "text-sm"
        }`}
      >
        <SummaryBox label="Cobrar en punto" value={formatCOP(summary.porCobrar ?? 0)} large={solo} />
        <SummaryBox label="Ya pagado" value={formatCOP(summary.yaPagado ?? 0)} large={solo} />
        <SummaryBox label="Asientos" value={`${summary.asientos} / ${summary.cupos}`} large={solo} />
        <SummaryBox label="Total viaje" value={formatCOP(summary.total)} large={solo} />
      </div>
      <p className="mt-4 text-[11px] text-muted-foreground print:text-black">
        Generado {generatedAt}
        {solo ? "" : " · Pase de lista: pendiente, a bordo o no se presentó."}
      </p>
    </div>
  );
}

function Info({ label, value, large }: { label: string; value: string; large?: boolean }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className={large ? "font-semibold" : "font-medium"}>{value}</dd>
    </div>
  );
}

function SummaryBox({ label, value, large }: { label: string; value: string; large?: boolean }) {
  return (
    <div className="rounded-lg bg-muted/50 px-3 py-2 print:bg-transparent print:px-0">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={large ? "text-xl font-semibold md:text-2xl" : "text-lg font-semibold"}>{value}</div>
    </div>
  );
}
