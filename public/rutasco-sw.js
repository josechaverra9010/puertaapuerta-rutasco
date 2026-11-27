/* Service worker mínimo: notificaciones de salida y clic hacia /conductor */

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = { title: "RutasCo", body: "", url: "/conductor", tag: "rutasco" };
  try {
    if (event.data) {
      payload = { ...payload, ...event.data.json() };
    }
  } catch {
    /* ignore */
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      tag: payload.tag || "rutasco",
      data: { url: payload.url || "/conductor" },
      icon: "/icons/rutasco.svg",
      badge: "/icons/rutasco.svg",
    }),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "SHOW_DEPARTURE") return;

  const { title, body, tag, url } = data;
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      data: { url: url || "/conductor" },
      icon: "/icons/rutasco.svg",
      badge: "/icons/rutasco.svg",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url || "/conductor";
  const path = target.startsWith("http") ? target : new URL(target, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.includes("/conductor") && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(path);
      }
    }),
  );
});
