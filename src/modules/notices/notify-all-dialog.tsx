import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, Copy, MessageCircle, Phone } from "lucide-react";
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
import {
  BROADCAST_KIND_LABEL,
  BROADCAST_KINDS,
  broadcastBody,
  broadcastMessage,
  broadcastRecipients,
  broadcastSkipped,
  type BroadcastKind,
} from "./broadcast";
import { telHref, whatsappHref } from "./passenger-notice";

type Props = {
  trip: Trip;
  passengers: Booking[];
  trigger?: ReactNode;
};

export function NotifyAllDialog({ trip, passengers, trigger }: Props) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<BroadcastKind>("at_point");
  const [body, setBody] = useState(() => broadcastBody(trip, "at_point"));
  const [sent, setSent] = useState<string[]>([]);

  const recipients = useMemo(() => broadcastRecipients(passengers), [passengers]);
  const skipped = useMemo(() => broadcastSkipped(passengers), [passengers]);
  const remaining = recipients.filter((p) => !sent.includes(p.id));
  const next = remaining[0] ?? null;
  const nextHref = next ? whatsappHref(next.telefono, broadcastMessage(next, body)) : null;

  useEffect(() => {
    if (!open) return;
    setKind("at_point");
    setBody(broadcastBody(trip, "at_point"));
    setSent([]);
  }, [open, trip]);

  const pickKind = (nextKind: BroadcastKind) => {
    setKind(nextKind);
    setBody(broadcastBody(trip, nextKind));
    setSent([]);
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
          <Button variant="outline">
            <MessageCircle className="h-4 w-4" /> Avisar a todos
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Avisar a todos</DialogTitle>
          <DialogDescription>
            WhatsApp abre un chat a la vez. Elige el aviso y ve pasando pasajero por pasajero.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2">
          {BROADCAST_KINDS.map((k) => (
            <Button key={k} type="button" size="sm" variant={kind === k ? "default" : "outline"} onClick={() => pickKind(k)}>
              {BROADCAST_KIND_LABEL[k]}
            </Button>
          ))}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="aviso-body">Mensaje</Label>
          <Textarea id="aviso-body" value={body} onChange={(e) => setBody(e.target.value)} rows={7} />
          <p className="text-[11px] text-muted-foreground">A cada uno se le antepone su nombre: “Hola Ana, …”</p>
        </div>

        {recipients.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nadie en esta salida tiene un celular válido para WhatsApp.</p>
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
          <p className="text-xs text-muted-foreground">
            Sin WhatsApp: {skipped.map((p) => p.pasajero).join(", ")}
          </p>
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
      </DialogContent>
    </Dialog>
  );
}
