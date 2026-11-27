import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, Check, Copy, Loader2, MessageCircle, Phone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Booking, Trip } from "@/lib/trips-store";
import { broadcastMessage, broadcastRecipients, broadcastSkipped } from "@/modules/notices/broadcast";
import { telHref, whatsappHref } from "@/modules/notices/passenger-notice";
import { type OperatorContact, reportDriverIncident } from "./api";
import { OperatorCallButton } from "./operator-call-button";
import { OperatorWhatsAppButton } from "./operator-whatsapp-button";
import {
  DRIVER_INCIDENT_LABEL,
  DRIVER_INCIDENT_REASONS,
  driverIncidentReasonPhrase,
  operatorIncidentWhatsAppMessage,
  passengerIncidentMessage,
  type DriverIncidentReason,
} from "./incident";

type Props = {
  trip: Trip;
  passengers: Booking[];
  onReported?: () => void;
  operator?: OperatorContact | null;
  trigger?: ReactNode;
};

export function CannotGoDialog({ trip, passengers, onReported, operator, trigger }: Props) {
  const already = Boolean(trip.driverIncident);
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<"form" | "done">("form");
  const [reason, setReason] = useState<DriverIncidentReason>("falla_mecanica");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState<string[]>([]);

  const activeReason = trip.driverIncident?.reason ?? reason;
  const activeNote = trip.driverIncident?.note ?? note;
  const body = useMemo(
    () => passengerIncidentMessage(trip, activeReason, activeNote),
    [trip, activeReason, activeNote],
  );
  const operatorWhatsAppBody = useMemo(
    () =>
      operatorIncidentWhatsAppMessage(
        trip,
        phase === "form" ? reason : activeReason,
        phase === "form" ? note : activeNote,
        passengers.length,
      ),
    [trip, phase, reason, note, activeReason, activeNote, passengers.length],
  );
  const recipients = useMemo(() => broadcastRecipients(passengers), [passengers]);
  const skipped = useMemo(() => broadcastSkipped(passengers), [passengers]);
  const remaining = recipients.filter((p) => !sent.includes(p.id));
  const next = remaining[0] ?? null;
  const nextHref = next ? whatsappHref(next.telefono, broadcastMessage(next, body)) : null;

  useEffect(() => {
    if (!open) return;
    setPhase(already ? "done" : "form");
    setReason("falla_mecanica");
    setNote("");
    setSent([]);
  }, [open, already]);

  const submit = async () => {
    if (reason === "otro" && !note.trim()) {
      toast.error("Describe el motivo");
      return;
    }
    setSaving(true);
    try {
      await reportDriverIncident(trip.id, { reason, note: note.trim() || undefined });
      toast.success("Operador avisado. No canceles el viaje: ellos reasignan o cancelan.");
      setPhase("done");
      onReported?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo enviar el aviso");
    } finally {
      setSaving(false);
    }
  };

  const copyBody = async () => {
    try {
      await navigator.clipboard.writeText(body);
      toast.success("Mensaje copiado");
    } catch {
      toast.error("No se pudo copiar");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" className="border-amber-300 text-amber-900 hover:bg-amber-50">
            <AlertTriangle className="h-4 w-4" /> No puedo ir
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{phase === "form" ? "Avisar al operador" : "Operador notificado"}</DialogTitle>
          <DialogDescription>
            {phase === "form"
              ? "El viaje no se cancela solo. El operador verá la alerta y puede reasignar conductor o cancelar."
              : "Opcional: avisa a los pasajeros por WhatsApp. El operador ya fue notificado en el panel."}
          </DialogDescription>
        </DialogHeader>

        {phase === "form" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {DRIVER_INCIDENT_REASONS.map((r) => (
                <Button key={r} type="button" size="sm" variant={reason === r ? "default" : "outline"} onClick={() => setReason(r)}>
                  {DRIVER_INCIDENT_LABEL[r]}
                </Button>
              ))}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="incident-note">{reason === "otro" ? "¿Qué pasó?" : "Detalle (opcional)"}</Label>
              <Textarea
                id="incident-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder={reason === "otro" ? "Ej. choque menor, familiar enfermo…" : "Algo que el operador deba saber"}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => void submit()} disabled={saving} className="w-full sm:w-auto">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <AlertTriangle className="h-4 w-4" />}
                Enviar aviso al operador
              </Button>
              <OperatorWhatsAppButton operator={operator} message={operatorWhatsAppBody} variant="secondary" />
              <OperatorCallButton operator={operator} variant="outline" label="Llamar ya" />
            </div>
            {!operator?.telefono ? (
              <p className="text-xs text-muted-foreground">
                Sin celular de central configurado. El operador verá la alerta en el panel si envías el aviso.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                También puedes escribir por WhatsApp a la empresa con el mensaje listo, además del aviso en el panel.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
              Motivo: {driverIncidentReasonPhrase(activeReason, activeNote)}
            </p>
            <div className="flex flex-wrap gap-2">
              <OperatorWhatsAppButton operator={operator} message={operatorWhatsAppBody} />
              <OperatorCallButton operator={operator} variant="outline" label="Llamar al operador" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pasajeros-body">Mensaje para pasajeros (opcional)</Label>
              <Textarea id="pasajeros-body" value={body} onChange={() => {}} readOnly rows={6} className="bg-muted/30" />
            </div>
            {recipients.length === 0 ? (
              <p className="text-sm text-muted-foreground">No hay celulares válidos en esta salida.</p>
            ) : (
              <ul className="space-y-1.5 rounded-lg border border-border p-2">
                {recipients.map((p) => {
                  const done = sent.includes(p.id);
                  return (
                    <li key={p.id} className="flex items-center justify-between gap-2 px-1 py-1 text-sm">
                      <span className={done ? "text-muted-foreground line-through" : ""}>
                        {p.pasajero}
                        <span className="ml-2 text-xs text-muted-foreground">{p.telefono}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        {telHref(p.telefono) ? (
                          <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                            <a href={telHref(p.telefono) ?? undefined} aria-label={`Llamar a ${p.pasajero}`} title="Llamar">
                              <Phone className="h-4 w-4" />
                            </a>
                          </Button>
                        ) : null}
                        {done ? <Check className="h-4 w-4 text-emerald-700" /> : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {skipped.length > 0 ? (
              <p className="text-xs text-muted-foreground">Sin WhatsApp: {skipped.map((p) => p.pasajero).join(", ")}</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => void copyBody()}>
                <Copy className="h-4 w-4" /> Copiar texto
              </Button>
              {next && nextHref ? (
                <Button asChild>
                  <a
                    href={nextHref}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setSent((ids) => (ids.includes(next.id) ? ids : [...ids, next.id]))}
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp a {next.pasajero.split(/\s+/)[0]} ({sent.length + 1}/{recipients.length})
                  </a>
                </Button>
              ) : recipients.length > 0 ? (
                <p className="self-center text-sm font-medium text-emerald-700">Listo, avisaste a todos.</p>
              ) : null}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
