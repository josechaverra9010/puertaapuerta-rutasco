import { useEffect, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/use-auth";

export function RedirectIfAdmin({ children }: { children: ReactNode }) {
  const { isAdmin, ready } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (ready && isAdmin) navigate({ to: "/admin" });
  }, [ready, isAdmin, navigate]);

  if (!ready || isAdmin) return null;
  return <>{children}</>;
}

export function RedirectIfStaff({ children }: { children: ReactNode }) {
  const { isAdmin, isDriver, ready } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!ready) return;
    if (isAdmin) navigate({ to: "/admin" });
    else if (isDriver) navigate({ to: "/conductor" });
  }, [ready, isAdmin, isDriver, navigate]);

  if (!ready || isAdmin || isDriver) return null;
  return <>{children}</>;
}
