import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { Button } from "@/components/ui/button";
import { getDriverBoard } from "@/modules/driver";

export const Route = createFileRoute("/conductor/salida")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Salida de hoy · RutasCo" }],
  }),
  component: ConductorSalidaPage,
});

function ConductorSalidaPage() {
  return (
    <AppShell>
      <AuthGate requireDriver title="Inicia sesión como conductor" message="Enlace a la salida de hoy.">
        <SalidaRedirect />
      </AuthGate>
    </AppShell>
  );
}

function SalidaRedirect() {
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const board = await getDriverBoard();
        const tripId =
          board.nextTrip?.trip.id ??
          board.trips.find((t) => t.trip.fecha === board.today && t.trip.status !== "cancelado")?.trip.id;
        if (cancelled) return;
        if (tripId) {
          navigate({ to: "/manifiesto/$tripId/pantalla", params: { tripId }, replace: true });
        } else {
          setFailed(true);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  if (failed) {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <p className="text-muted-foreground">No hay una salida de hoy asignada para abrir el manifiesto.</p>
        <Button asChild className="mt-4">
          <Link to="/conductor">Ir al panel</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid place-items-center py-24">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      <p className="mt-2 text-sm text-muted-foreground">Abriendo manifiesto de tu salida…</p>
    </div>
  );
}
