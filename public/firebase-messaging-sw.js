importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

let messagingReady = null;
function ensureMessaging() {
  if (messagingReady) return messagingReady;
  messagingReady = fetch("/api/firebase-web-config", { cache: "no-store" })
    .then(response => response.json())
    .then(config => {
      if (!config || config.configured !== true || !config.firebase_config) { messagingReady = null; return null; }
      if (!firebase.apps.length) firebase.initializeApp(config.firebase_config);
      const messaging = firebase.messaging();
      messaging.onBackgroundMessage(payload => {
        // FCM displays notification-payload messages automatically in the background.
        // Only data-only messages need a manual browser notification here.
        if (payload && payload.notification) return;
        const data = payload?.data || {};
        const title = String(data.title || "Leaf Earn");
        const body = String(data.body || "");
        const route = String(data.route || data.target_route || "/?tab=home");
        return self.registration.showNotification(title, {
          body,
          icon: "/assets/leaf-coin-gold.webp",
          data: { route, notification_id: String(data.notification_id || "") }
        });
      });
      return messaging;
    })
    .catch(error => {
      messagingReady = null;
      console.warn("Firebase messaging service worker setup failed", error);
      return null;
    });
  return messagingReady;
}

self.addEventListener("message", event => { if (event.data?.type === "LEAF_EARN_INIT_FCM") event.waitUntil(ensureMessaging()); });
self.addEventListener("install", event => event.waitUntil(ensureMessaging()));
self.addEventListener("activate", event => event.waitUntil(ensureMessaging()));

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const route = String(event.notification?.data?.route || "/?tab=home");
  let destination = "/";
  try {
    const parsed = new URL(route, self.location.origin);
    if (parsed.origin === self.location.origin) destination = parsed.href;
  } catch (_) {}
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clientsList) {
      if ("focus" in client) {
        await client.focus();
        if ("navigate" in client) await client.navigate(destination);
        return;
      }
    }
    await self.clients.openWindow(destination);
  })());
});