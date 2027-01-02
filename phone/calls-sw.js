// Corvus Call: the incoming-call notification's Accept / Decline buttons (user, 2026-12-28:
// "when I minimise the browser ... I need to go to that page and accept the call"). A click is
// passed to the open Calls page, which answers or declines; Accept also brings it to the front.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// Wake-up ring (user, 2026-12-29: "Though the browser is offline ... It should ring in my
// laptop"): a call came in and no Calls page was open (voice-forward.ts wakeBrowsers). The
// caller holds; Answer opens Corvus Call, which takes the call as soon as it is ready.
const cfg = new URL(self.location.href).searchParams;
self.addEventListener("push", (e) => {
  e.waitUntil(
    (async () => {
      let text = "Someone is calling Corvus Call. Answer to take the call.";
      try {
        const sub = await self.registration.pushManager.getSubscription();
        const key = cfg.get("k") || "";
        const r = await fetch(cfg.get("fn") || "", {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
          body: JSON.stringify({ action: "push-what", endpoint: sub ? sub.endpoint : "" }),
        });
        const j = await r.json();
        if (j && j.text) text = j.text;
      } catch {
        /* the plain message */
      }
      const scope = self.registration.scope;
      await self.registration.showNotification("📞 Incoming call", {
        body: text,
        tag: "call-wake",
        renotify: true,
        requireInteraction: true,
        vibrate: [400, 200, 400, 200, 400],
        icon: `${scope}icon-192.png`,
        badge: `${scope}favicon-32.png`,
        data: { callId: "wake" },
        actions: [
          { action: "accept", title: "✓ Answer" },
          { action: "decline", title: "Not now" },
        ],
      });
    })(),
  );
});

self.addEventListener("notificationclick", (e) => {
  const action = e.action || "open";
  const data = e.notification.data || {};
  e.notification.close();
  e.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const page = all.find((c) => c.url.includes("/phone/")) || all[0];
      if (page) {
        page.postMessage({ type: "corvusre-call", action, callId: data.callId || "" });
        if (action !== "decline") await page.focus().catch(() => undefined);
      } else if (action !== "decline") {
        // the wake-up ring: open Corvus Call and answer the call once it rings there
        await self.clients.openWindow(
          data.callId === "wake" ? `${self.registration.scope}?answer=1` : self.registration.scope,
        );
      }
    })(),
  );
});
