import { Navigation } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { Trip } from "@/lib/trips-store";
import { googleMapsDirectionsUrl, routeNavSummary, wazeDirectionsUrl } from "./route-navigation";

type Props = {
  trip: Pick<Trip, "origen" | "destino" | "notas">;
  size?: "default" | "sm";
  /** Un solo botón desplegable en filas muy compactas */
  compact?: boolean;
};

export function OpenRouteButtons({ trip, size = "default", compact }: Props) {
  const maps = googleMapsDirectionsUrl(trip);
  const waze = wazeDirectionsUrl(trip);
  const label = routeNavSummary(trip);
  const short = `${trip.origen} → ${trip.destino}`;

  if (compact) {
    return (
      <div className="flex gap-1">
        <NavLink href={waze} size={size} title={`Waze: ${label}`} aria-label={`Waze ${short}`}>
          Waze
        </NavLink>
        <NavLink href={maps} size={size} title={`Google Maps: ${label}`} aria-label={`Maps ${short}`}>
          Maps
        </NavLink>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      <NavLink href={waze} size={size} title={`Abrir ruta en Waze: ${label}`}>
        <Navigation className="h-4 w-4" /> Waze
      </NavLink>
      <NavLink href={maps} size={size} title={`Abrir ruta en Google Maps: ${label}`}>
        <Navigation className="h-4 w-4" /> Google Maps
      </NavLink>
    </div>
  );
}

function NavLink({
  href,
  size,
  title,
  "aria-label": ariaLabel,
  children,
}: {
  href: string;
  size: "default" | "sm";
  title: string;
  "aria-label"?: string;
  children: ReactNode;
}) {
  return (
    <Button asChild variant="outline" size={size}>
      <a href={href} target="_blank" rel="noreferrer noopener" title={title} aria-label={ariaLabel}>
        {children}
      </a>
    </Button>
  );
}
