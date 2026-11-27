import { Link } from "@tanstack/react-router";
import { Car, LayoutDashboard, LogIn, LogOut, MapPinned, PlusCircle, Search, ShieldCheck, Ticket, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/use-auth";
import { assetUrl } from "@/lib/api";

type NavTo = "/" | "/buscar" | "/mis-reservas" | "/perfil" | "/admin" | "/viajes" | "/publicar" | "/reservas" | "/conductor";
type NavItem = {
  to: NavTo;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
  adminOnly?: boolean;
  driverOnly?: boolean;
  authOnly?: boolean;
  passengerOnly?: boolean;
};

const navItems: NavItem[] = [
  { to: "/", label: "Inicio", icon: LayoutDashboard, exact: true, passengerOnly: true },
  { to: "/buscar", label: "Buscar", icon: Search, passengerOnly: true },
  { to: "/mis-reservas", label: "Mis reservas", icon: Ticket, passengerOnly: true },
  { to: "/perfil", label: "Perfil", icon: UserRound, authOnly: true, passengerOnly: true },
  { to: "/admin", label: "Panel", icon: ShieldCheck, adminOnly: true, exact: true },
  { to: "/viajes", label: "Viajes", icon: MapPinned, adminOnly: true },
  { to: "/publicar", label: "Publicar", icon: PlusCircle, adminOnly: true },
  { to: "/reservas", label: "Reservas", icon: Ticket, adminOnly: true },
  { to: "/conductor", label: "Mis viajes", icon: Car, driverOnly: true, exact: true },
  { to: "/perfil", label: "Perfil", icon: UserRound, driverOnly: true, authOnly: true },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, profile, isAuthenticated, isAdmin, isDriver, homeTo, signOut } = useAuth();
  const avatarUrl = assetUrl(profile?.avatar_public_url ?? profile?.avatar_url ?? null);
  const displayName = profile?.nombre || "";

  const visible = navItems.filter((n) => {
    if (n.adminOnly && !isAdmin) return false;
    if (n.driverOnly && !isDriver) return false;
    if (n.passengerOnly && (isAdmin || isDriver)) return false;
    if (n.authOnly && !isAuthenticated) return false;
    return true;
  });

  const initials = (displayName || user?.email || "U").split(/\s+/).map((s) => s[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 print:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to={homeTo} className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[image:var(--gradient-hero)] text-primary-foreground shadow-[var(--shadow-soft)]">
              <Car className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-tight">RutasCo</div>
              <div className="text-[11px] text-muted-foreground">Viajes intermunicipales</div>
            </div>
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {visible.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                activeOptions={{ exact: n.exact }}
                activeProps={{ className: "bg-secondary text-secondary-foreground" }}
                inactiveProps={{ className: "text-muted-foreground hover:text-foreground hover:bg-muted" }}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
              >
                <n.icon className="h-4 w-4" />
                {n.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-2 rounded-full p-0.5 transition hover:bg-muted">
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={avatarUrl ?? undefined} alt={displayName} />
                      <AvatarFallback>{initials}</AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold">{displayName || "Mi cuenta"}</span>
                    <span className="text-xs font-normal text-muted-foreground">{user?.email}</span>
                    {isAdmin ? (
                      <Badge className="mt-1 w-fit bg-primary/10 text-primary hover:bg-primary/15">
                        <ShieldCheck className="h-3 w-3" /> Admin
                      </Badge>
                    ) : isDriver ? (
                      <Badge className="mt-1 w-fit bg-primary/10 text-primary hover:bg-primary/15">
                        <Car className="h-3 w-3" /> Conductor
                      </Badge>
                    ) : null}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {isAdmin ? (
                    <DropdownMenuItem asChild>
                      <Link to="/admin"><ShieldCheck className="h-4 w-4" /> Panel</Link>
                    </DropdownMenuItem>
                  ) : isDriver ? (
                    <>
                      <DropdownMenuItem asChild>
                        <Link to="/conductor"><Car className="h-4 w-4" /> Mis viajes</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link to="/perfil"><UserRound className="h-4 w-4" /> Mi perfil</Link>
                      </DropdownMenuItem>
                    </>
                  ) : (
                    <>
                      <DropdownMenuItem asChild>
                        <Link to="/perfil"><UserRound className="h-4 w-4" /> Mi perfil</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link to="/mis-reservas"><Ticket className="h-4 w-4" /> Mis reservas</Link>
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={signOut}>
                    <LogOut className="h-4 w-4" /> Cerrar sesión
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button asChild size="sm">
                <Link to="/auth"><LogIn className="h-4 w-4" /> Entrar</Link>
              </Button>
            )}
          </div>
        </div>
        <nav className="flex items-center gap-1 overflow-x-auto border-t border-border px-2 py-2 md:hidden">
          {visible.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.exact }}
              activeProps={{ className: "bg-secondary text-secondary-foreground" }}
              inactiveProps={{ className: "text-muted-foreground" }}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium"
            >
              <n.icon className="h-4 w-4" />
              {n.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      <footer className="mx-auto max-w-7xl px-4 pb-8 pt-4 text-center text-xs text-muted-foreground sm:px-6 print:hidden">
        RutasCo · demo de gestión de viajes en carros particulares
      </footer>
      <Toaster richColors position="top-right" />
    </div>
  );
}
