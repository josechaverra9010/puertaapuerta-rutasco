import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { DriverBoard } from "@/modules/driver";

export const Route = createFileRoute("/conductor")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Panel del conductor · RutasCo" },
      { name: "description", content: "Salidas, pasajeros y manifiesto para el conductor." },
      { name: "apple-mobile-web-app-title", content: "RutasCo" },
    ],
  }),
  component: ConductorPage,
});

function ConductorPage() {
  return (
    <AppShell>
      <AuthGate
        requireDriver
        title="Inicia sesión como conductor"
        message="Este panel es solo para conductores de RutasCo."
      >
        <DriverBoard />
      </AuthGate>
    </AppShell>
  );
}
