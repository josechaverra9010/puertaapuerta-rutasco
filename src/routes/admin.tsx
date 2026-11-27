import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Calendar,
  Loader2,
  MapPinned,
  PlusCircle,
  ShieldCheck,
  Ticket,
  TrendingUp,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { AuthGate } from "@/components/auth-gate";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/use-auth";
import { DayAlerts, type DayAlertsData } from "@/modules/alerts";
import { FleetAdmin } from "@/modules/fleet";
import { RevenuePeriods, type RevenuePeriodsData } from "@/modules/revenue";
import { BookingStatusBadge, TripStatusBadge } from "@/modules/statuses";
import { EditTripDialog } from "@/modules/trip-edit";
import { asientosDisponibles, formatCOP, formatFecha, type Booking, type Trip } from "@/lib/trips-store";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Panel de administrador · RutasCo" },
      { name: "description", content: "Administra viajes, reservas, ingresos y usuarios de RutasCo." },
    ],
  }),
  component: AdminPage,
});

type AdminUser = {
  id: string;
  email: string;
  nombre: string | null;
  telefono: string | null;
  documento: string | null;
  createdAt: string;
  roles: string[];
};

type Overview = {
  stats: {
    users: number;
    admins: number;
    pasajeros: number;
    trips: number;
    upcomingTrips: number;
    bookings: number;
    seatsBooked: number;
    seatsTotal: number;
    occupancy: number;
    revenue: number;
    revenueToday?: number;
  };
  periods?: RevenuePeriodsData;
  routes: { origen: string; destino: string; viajes: number; asientos: number; ingresos: number }[];
  upcomingTrips: Trip[];
  recentBookings: Booking[];
  users: AdminUser[];
  alerts?: DayAlertsData;
};

function AdminPage() {
  return (
    <AppShell>
      <AuthGate requireAdmin title="Inicia sesión como administrador" message="El panel de control es solo para el operador de RutasCo.">
        <AdminDashboard />
      </AuthGate>
    </AppShell>
  );
}

function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = async () => {
    const overview = await api<Overview>("/admin/overview");
    setData(overview);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await load();
      } catch (err) {
        if (!cancelled) toast.error(err instanceof Error ? err.message : "No se pudo cargar el panel");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const users = useMemo(() => {
    const list = data?.users ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((u) =>
      [u.nombre, u.email, u.telefono, u.documento].some((v) => (v ?? "").toLowerCase().includes(q)),
    );
  }, [data?.users, query]);

  const toggleDriver = async (target: AdminUser, grant: boolean) => {
    setSavingId(target.id);
    try {
      const res = await api<{ users: AdminUser[] }>(`/admin/users/${target.id}/driver`, {
        method: "POST",
        json: { grant },
      });
      setData((prev) => (prev ? { ...prev, users: res.users } : prev));
      toast.success(grant ? `${target.nombre || target.email} ahora es conductor` : "Rol de conductor retirado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo actualizar el rol");
    } finally {
      setSavingId(null);
    }
  };

  const toggleAdmin = async (target: AdminUser, grant: boolean) => {
    setSavingId(target.id);
    try {
      const res = await api<{ users: AdminUser[] }>(`/admin/users/${target.id}/admin`, {
        method: "POST",
        json: { grant },
      });
      setData((prev) => (prev ? { ...prev, users: res.users } : prev));
      toast.success(grant ? `${target.nombre || target.email} ahora es admin` : "Rol de admin retirado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo actualizar el rol");
    } finally {
      setSavingId(null);
    }
  };

  if (loading || !data) {
    return (
      <div className="grid place-items-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const { stats } = data;
  const maxIngresos = Math.max(1, ...data.routes.map((r) => r.ingresos));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Operación</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Panel de administrador</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Control de rutas, cupos, reservas e ingresos. Sesión: {user?.email}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/viajes">
              <MapPinned className="h-4 w-4" /> Viajes
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/reservas">
              <Ticket className="h-4 w-4" /> Reservas
            </Link>
          </Button>
          <Button asChild>
            <Link to="/publicar">
              <PlusCircle className="h-4 w-4" /> Publicar viaje
            </Link>
          </Button>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={MapPinned} label="Viajes" value={String(stats.trips)} hint={`${stats.upcomingTrips} próximos`} />
        <Stat icon={Ticket} label="Reservas" value={String(stats.bookings)} hint={`${stats.seatsBooked} asientos vendidos`} />
        <Stat icon={Users} label="Usuarios" value={String(stats.users)} hint={`${stats.admins} administradores`} />
        <Stat
          icon={TrendingUp}
          label="Ingresos hoy"
          value={formatCOP(stats.revenueToday ?? data.periods?.today.ingresos ?? 0)}
          hint={`${stats.occupancy}% ocupación · acum. ${formatCOP(stats.revenue)}`}
        />
      </section>

      {data.alerts ? <DayAlerts alerts={data.alerts} /> : null}

      {data.periods ? <RevenuePeriods periods={data.periods} /> : null}

      <Tabs defaultValue="resumen">
        <TabsList>
          <TabsTrigger value="resumen">Resumen</TabsTrigger>
          <TabsTrigger value="flota">Flota</TabsTrigger>
          <TabsTrigger value="usuarios">Usuarios ({stats.users})</TabsTrigger>
        </TabsList>

        <TabsContent value="resumen" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Rutas con más ingresos</CardTitle>
                <CardDescription>Acumulado por origen y destino.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.routes.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">Aún no hay rutas publicadas.</p>
                ) : (
                  data.routes.map((r) => (
                    <div key={`${r.origen}-${r.destino}`}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="font-medium">
                          {r.origen} → {r.destino}
                        </span>
                        <span className="text-muted-foreground">{formatCOP(r.ingresos)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.max(8, (r.ingresos / maxIngresos) * 100)}%` }}
                        />
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        {r.viajes} viajes · {r.asientos} asientos reservados
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Próximas salidas</CardTitle>
                  <CardDescription>Viajes con fecha de hoy o posterior.</CardDescription>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/viajes">
                    Ver todos <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.upcomingTrips.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">No hay salidas próximas.</p>
                ) : (
                  data.upcomingTrips.map((t) => {
                    const dispo = asientosDisponibles(t);
                    return (
                      <div key={t.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
                        <div>
                          <div className="text-sm font-medium">
                            {t.origen} → {t.destino}
                          </div>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatFecha(t.fecha)} · {t.hora} · {t.conductor}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <TripStatusBadge status={t.status} />
                          <span className="text-[11px] text-muted-foreground">{dispo} cupos</span>
                          <div className="flex items-center gap-2">
                            <EditTripDialog
                              trip={t}
                              trigger={
                                <button type="button" className="text-[11px] font-medium text-primary hover:underline">
                                  Editar
                                </button>
                              }
                            />
                            <Link to="/manifiesto/$tripId" params={{ tripId: t.id }} className="text-[11px] font-medium text-primary hover:underline">
                              Manifiesto
                            </Link>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Reservas recientes</CardTitle>
                <CardDescription>Últimas reservas registradas en el sistema.</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link to="/reservas">
                  Gestionar <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {data.recentBookings.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Todavía no hay reservas.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Pasajero</TableHead>
                      <TableHead>Ruta</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.recentBookings.map((b) => (
                      <TableRow key={b.id}>
                        <TableCell>
                          <div className="font-medium">{b.pasajero}</div>
                          <div className="text-xs text-muted-foreground">{b.telefono}</div>
                        </TableCell>
                        <TableCell>
                          {b.trip ? `${b.trip.origen} → ${b.trip.destino}` : "—"}
                          <div className="text-xs text-muted-foreground">{b.asientos} asiento{b.asientos === 1 ? "" : "s"}</div>
                        </TableCell>
                        <TableCell><BookingStatusBadge status={b.status} /></TableCell>
                        <TableCell className="text-muted-foreground">
                          {b.trip ? `${formatFecha(b.trip.fecha)} · ${b.trip.hora}` : "—"}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {b.trip ? formatCOP(b.trip.precio * b.asientos) : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="flota" className="mt-4">
          <FleetAdmin />
        </TabsContent>

        <TabsContent value="usuarios" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Usuarios registrados</CardTitle>
              <CardDescription>Asigna admin o conductor. El conductor ve solo sus viajes en /conductor.</CardDescription>
              <Input
                className="max-w-sm"
                placeholder="Buscar por nombre, email o teléfono"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </CardHeader>
            <CardContent>
              {users.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">No hay usuarios con ese criterio.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Usuario</TableHead>
                      <TableHead>Contacto</TableHead>
                      <TableHead>Roles</TableHead>
                      <TableHead className="text-right">Admin</TableHead>
                      <TableHead className="text-right">Conductor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => {
                      const isAdmin = u.roles.includes("admin");
                      const isDriver = u.roles.includes("conductor");
                      return (
                        <TableRow key={u.id}>
                          <TableCell>
                            <div className="font-medium">{u.nombre || "Sin nombre"}</div>
                            <div className="text-xs text-muted-foreground">{u.email}</div>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {u.telefono || "Sin teléfono"}
                            {u.documento ? <div className="text-xs">CC {u.documento}</div> : null}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {u.roles.map((role) => (
                                <Badge key={role} variant={role === "admin" ? "default" : "secondary"}>
                                  {role === "admin" ? <ShieldCheck className="h-3 w-3" /> : null}
                                  {role === "admin" ? "admin" : role === "conductor" ? "conductor" : "pasajero"}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              {savingId === u.id ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                              <Switch
                                checked={isAdmin}
                                disabled={savingId === u.id}
                                onCheckedChange={(checked) => void toggleAdmin(u, checked)}
                                aria-label={`Admin ${u.email}`}
                              />
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <Switch
                              checked={isDriver}
                              disabled={savingId === u.id}
                              onCheckedChange={(checked) => void toggleDriver(u, checked)}
                              aria-label={`Conductor ${u.email}`}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof MapPinned;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-5">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-accent-foreground">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
          <div className="text-xl font-semibold tracking-tight">{value}</div>
          <div className="text-[11px] text-muted-foreground">{hint}</div>
        </div>
      </CardContent>
    </Card>
  );
}
