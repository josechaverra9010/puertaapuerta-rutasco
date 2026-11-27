import { Bell, BellOff, BellRing, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { OperatorContact } from "./api";
import { serverPushAvailable } from "./departure-notifications";
import { OperatorCallButton } from "./operator-call-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { DEPARTURE_REMINDER_LEAD_MINUTES } from "./departure-reminder";
import type { NotificationSupport } from "./departure-notifications";

type Props = {
  enabled: boolean;
  support: NotificationSupport;
  operator?: OperatorContact | null;
  onEnable: () => Promise<boolean>;
  onDisable: () => void;
};

export function DepartureNotificationsPrompt({ enabled, support, operator, onEnable, onDisable }: Props) {
  const [busy, setBusy] = useState(false);
  const [serverPush, setServerPush] = useState(false);

  useEffect(() => {
    void serverPushAvailable().then(setServerPush);
  }, [enabled, support]);

  if (support === "unsupported") {
    return null;
  }

  const toggle = async (next: boolean) => {
    if (!next) {
      onDisable();
      return;
    }
    setBusy(true);
    try {
      const ok = await onEnable();
      if (!ok && support === "default") {
        // permission dismissed
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="border-dashed">
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0 pb-2">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
            {enabled ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
          </span>
          <div>
            <CardTitle className="text-base">Aviso {DEPARTURE_REMINDER_LEAD_MINUTES} min antes</CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              {serverPush
                ? "Aviso del servidor 30 min antes (también con la app cerrada, si el cron está activo). En el panel sigue el recordatorio en vivo."
                : "Mismo mensaje del panel en el teléfono. Con VAPID en el servidor también llega con la app cerrada."}
            </CardDescription>
          </div>
        </div>
        {support === "granted" ? (
          <Switch checked={enabled} disabled={busy} onCheckedChange={(v) => void toggle(v)} aria-label="Activar avisos" />
        ) : null}
      </CardHeader>
      <CardContent className="pt-0">
        {support === "denied" ? (
          <p className="text-sm text-muted-foreground">
            Las notificaciones están bloqueadas. En el navegador, permite notificaciones para este sitio y vuelve a
            intentar.
          </p>
        ) : support === "default" ? (
          <Button disabled={busy} onClick={() => void toggle(true)}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
            Activar avisos de salida
          </Button>
        ) : enabled ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs text-muted-foreground">
              Te avisamos una vez por salida, {DEPARTURE_REMINDER_LEAD_MINUTES} minutos antes de la hora programada.
            </p>
            <OperatorCallButton operator={operator} size="sm" label="Operador" />
          </div>
        ) : (
          <Button variant="outline" size="sm" onClick={() => void toggle(true)}>
            <BellOff className="h-4 w-4" /> Volver a activar
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
