import { api } from "@/lib/api";
import { registerRutascoServiceWorker } from "@/lib/pwa-register";

export type PushConfig = {
  enabled: boolean;
  publicKey: string | null;
};

export async function fetchPushConfig(): Promise<PushConfig> {
  return api<PushConfig>("/push/config");
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const base64Safe = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64Safe);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function subscribeDriverPush(): Promise<boolean> {
  if (!("PushManager" in window)) return false;

  const config = await fetchPushConfig();
  if (!config.enabled || !config.publicKey) return false;

  const reg = await registerRutascoServiceWorker();
  if (!reg) return false;

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(config.publicKey),
    });
  }

  const json = sub.toJSON();
  await api("/push/subscribe", {
    method: "POST",
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: json.keys,
      contentEncoding: "aesgcm",
    }),
  });
  return true;
}

export async function unsubscribeDriverPush(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;

  const endpoint = sub.endpoint;
  try {
    await api("/push/subscribe", {
      method: "DELETE",
      body: JSON.stringify({ endpoint }),
    });
  } finally {
    await sub.unsubscribe();
  }
}
