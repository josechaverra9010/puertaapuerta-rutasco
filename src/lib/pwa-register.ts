/** Registro del service worker (notificaciones de salida del conductor). */

export async function registerRutascoServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    return await navigator.serviceWorker.register("/rutasco-sw.js", { scope: "/" });
  } catch (err) {
    console.warn("No se pudo registrar el service worker", err);
    return null;
  }
}
