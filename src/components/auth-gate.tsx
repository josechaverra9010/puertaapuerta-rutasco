import { Link } from "@tanstack/react-router";
import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/use-auth";

export function AuthGate({
  children,
  requireAdmin,
  requireDriver,
  requireStaff,
  title = "Inicia sesión para continuar",
  message = "Necesitas una cuenta para acceder a esta sección.",
}: {
  children: ReactNode;
  requireAdmin?: boolean;
  requireDriver?: boolean;
  requireStaff?: boolean;
  title?: string;
  message?: string;
}) {
  const { isAuthenticated, isAdmin, isDriver } = useAuth();
  const isStaff = isAdmin || isDriver;

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-md py-10">
        <Card>
          <CardContent className="py-10 text-center">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-secondary text-secondary-foreground">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{message}</p>
            <Button asChild className="mt-4">
              <Link to="/auth">Iniciar sesión</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if ((requireAdmin && !isAdmin) || (requireDriver && !isStaff) || (requireStaff && !isStaff)) {
    return (
      <div className="mx-auto max-w-md py-10">
        <Card>
          <CardContent className="py-10 text-center">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold">Acceso restringido</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {requireAdmin
                ? "Esta sección es solo para administradores del operador."
                : "Esta sección es para conductores y operadores de RutasCo."}
            </p>
            <Button asChild variant="outline" className="mt-4">
              <Link to="/buscar">Ir a buscar viajes</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
