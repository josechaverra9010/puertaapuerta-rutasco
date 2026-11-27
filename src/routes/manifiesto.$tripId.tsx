import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, ClipboardCopy, Loader2, Maximize2, Printer } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { useAuth } from "@/lib/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { setPassengerRollcall } from "@/modules/driver";
import { updateBookingStatus } from "@/lib/trips-store";
import { formatManifestText, getTripManifest, ManifestDocument, type TripManifest } from "@/modules/manifest";
import { OpenRouteButtons } from "@/modules/navigation";
import { NotifyAllDialog } from "@/modules/notices";
import type { RollcallState } from "@/modules/statuses";

export const Route = createFileRoute("/manifiesto/$tripId")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Manifiesto de viaje · RutasCo" },
      { name: "description", content: "Lista de pasajeros para el conductor en el punto de encuentro." },
    ],
  }),
  component: ManifiestoPage,
});

function ManifiestoPage() {
  const { tripId } = Route.useParams();
  return (
    <AppShell>
      <AuthGate requireStaff title="Inicia sesión" message="El manifiesto es para el conductor y el operador.">
        <ManifiestoContent tripId={tripId} />
      </AuthGate>
    </AppShell>
  );
}

function ManifiestoContent({ tripId }: { tripId: string }) {
  const { isAdmin } = useAuth();
  const [data, setData] = useState<TripManifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [paymentSavingId, setPaymentSavingId] = useState<string | null>(null);

  const load = async () => {
    const manifest = await getTripManifest(tripId);
    setData(manifest);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const manifest = await getTripManifest(tripId);
        if (!cancelled) setData(manifest);
      } catch (err) {
        if (!cancelled) toast.error(err instanceof Error ? err.message : "No se pudo cargar el manifiesto");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tripId]);

  const markPayment = async (bookingId: string, status: "confirmada" | "pagada") => {
    setPaymentSavingId(bookingId);
    try {
      await updateBookingStatus(bookingId, status);
      await load();
      toast.success(status === "pagada" ? "Marcada como pagada" : "Vuelve a cobrar en punto");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo actualizar el pago");
    } finally {
      setPaymentSavingId(null);
    }
  };

  const markRollcall = async (bookingId: string, state: RollcallState) => {
    setSavingId(bookingId);
    try {
      await setPassengerRollcall(bookingId, state);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo actualizar el pase de lista");
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          No encontramos este viaje.
          <div className="mt-4">
            <Button asChild variant="outline">
              <Link to="/viajes">Volver a viajes</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const { trip, passengers } = data;

  const copy = async () => {
    const text = formatManifestText(data);
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Manifiesto copiado");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      if (ok) toast.success("Manifiesto copiado");
      else toast.error("No se pudo copiar");
    }
  };

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1">
            <Link to={isAdmin ? "/viajes" : "/conductor"}>
              <ArrowLeft className="h-4 w-4" /> {isAdmin ? "Viajes" : "Mis viajes"}
            </Link>
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">Manifiesto del viaje</h1>
          <p className="text-sm text-muted-foreground">
            Lista para el conductor en el punto de encuentro.
            {isAdmin ? " Como operador puedes marcar pagos desde la columna Pago." : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <OpenRouteButtons trip={trip} size="sm" />
          <NotifyAllDialog trip={trip} passengers={passengers} />
          <Button asChild variant="outline">
            <Link to="/manifiesto/$tripId/pantalla" params={{ tripId }} target="_blank" rel="noreferrer">
              <Maximize2 className="h-4 w-4" /> Pantalla
            </Link>
          </Button>
          <Button variant="outline" onClick={() => void copy()}>
            <ClipboardCopy className="h-4 w-4" /> Copiar
          </Button>
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Imprimir
          </Button>
        </div>
      </div>

      <ManifestDocument
        data={data}
        savingId={savingId}
        onRollcall={(id, state) => void markRollcall(id, state)}
        managePayment={isAdmin}
        paymentSavingId={paymentSavingId}
        onPaymentChange={(id, status) => void markPayment(id, status)}
      />
    </div>
  );
}
