/** Enlaces externos a Waze / Google Maps (sin mapa embebido en la app). */

export type RouteTrip = {
  origen: string;
  destino: string;
  notas?: string | null;
};

export function placeLabel(city: string): string {
  const t = city.trim();
  if (t === "") return "Colombia";
  if (/colombia/i.test(t)) return t;
  return `${t}, Colombia`;
}

/** Origen: punto de encuentro + ciudad (terminal). Sin notas, solo ciudad. */
export function routeOriginLabel(origen: string, notas?: string | null): string {
  const city = placeLabel(origen);
  const point = (notas ?? "").trim();
  if (point === "") return city;
  if (/colombia/i.test(point)) return point;
  return `${point}, ${city}`;
}

/** Destino intermunicipal: ciudad (sin punto de encuentro del manifiesto). */
export function routeDestinationLabel(destino: string): string {
  return placeLabel(destino);
}

export function googleMapsDirectionsUrl(trip: RouteTrip): string {
  const params = new URLSearchParams({
    api: "1",
    origin: routeOriginLabel(trip.origen, trip.notas),
    destination: routeDestinationLabel(trip.destino),
    travelmode: "driving",
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** Waze abre ruta en la app del teléfono cuando está instalada. */
export function wazeDirectionsUrl(trip: RouteTrip): string {
  const params = new URLSearchParams({
    from: routeOriginLabel(trip.origen, trip.notas),
    to: routeDestinationLabel(trip.destino),
    navigate: "yes",
  });
  return `https://www.waze.com/ul?${params.toString()}`;
}

export function routeNavSummary(trip: RouteTrip): string {
  const from = routeOriginLabel(trip.origen, trip.notas);
  const to = routeDestinationLabel(trip.destino);
  return `${from} → ${to}`;
}
