import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Loader2, Printer, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { AuthGate } from "@/components/auth-gate";
import { Button } from "@/components/ui/button";
import { getTripManifest, ManifestDocument, type TripManifest } from "@/modules/manifest";

export const Route = createFileRoute("/manifiesto/$tripId/pantalla")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Manifiesto · pantalla · RutasCo" },
      { name: "description", content: "Lista de pasajeros en pantalla grande para el conductor." },
      { name: "theme-color", content: "#0f766e" },
    ],
  }),
  component: ManifestPantallaPage,
});

const REFRESH_MS = 90_000;

function ManifestPantallaPage() {
  const { tripId } = Route.useParams();
  return (
    <AuthGate requireStaff title="Inicia sesión" message="El manifiesto es para el conductor y el operador.">
      <ManifestPantallaContent tripId={tripId} />
    </AuthGate>
  );
}

function ManifestPantallaContent({ tripId }: { tripId: string }) {
  const [data, setData] = useState<TripManifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setRefreshing(true);
    try {
      const manifest = await getTripManifest(tripId);
      setData(manifest);
    } catch (err) {
      if (!quiet) toast.error(err instanceof Error ? err.message : "No se pudo actualizar");
    } finally {
      if (!quiet) setRefreshing(false);
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    void load(true);
  }, [load]);

  useEffect(() => {
    const id = window.setInterval(() => void load(true), REFRESH_MS);
    return () => window.clearInterval(id);
  }, [load]);

  if (loading && !data) {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid min-h-screen place-items-center bg-background p-6 text-center text-muted-foreground">
        No encontramos este viaje.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/95 px-3 py-2 backdrop-blur print:hidden">
        <Button asChild variant="ghost" size="sm">
          <Link to="/conductor">
            <ArrowLeft className="h-4 w-4" /> Panel
          </Link>
        </Button>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={refreshing} onClick={() => void load()}>
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} /> Actualizar
          </Button>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Imprimir
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link to="/manifiesto/$tripId" params={{ tripId }}>
              Manifiesto completo
            </Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl">
        <ManifestDocument data={data} variant="solo" />
      </main>
    </div>
  );
}
