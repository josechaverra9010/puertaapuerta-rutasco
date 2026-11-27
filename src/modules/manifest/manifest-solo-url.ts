/** URL de pantalla completa del manifiesto (tablet / QR en el bus). */

export function manifestPantallaPath(tripId: string) {
  return `/manifiesto/${tripId}/pantalla`;
}

export function manifestPantallaUrl(tripId: string): string {
  if (typeof window === "undefined") return manifestPantallaPath(tripId);
  return `${window.location.origin}${manifestPantallaPath(tripId)}`;
}

export function conductorSalidaHoyPath() {
  return "/conductor/salida";
}
