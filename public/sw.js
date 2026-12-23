const CACHE = "croute-" + (new URL(self.location.href).searchParams.get("v") || "v19");
const SHELL = [
  "/", "/tokens.css", "/fonts/bungee-latin-400-normal.woff2", "/style.css", "/catalog.css", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/google.svg", "/qr.svg",
  "/ecran", "/ecran.css", "/js/ecran/ecran.js",
  "/js/version.js", "/js/errors.js", "/js/arrive.js", "/js/boot.js", "/js/shared/store.js", "/js/shared/format.js", "/js/shared/palette.js", "/js/shared/local.js", "/js/shared/timeout.js", "/js/shared/banner.js", "/js/shared/pseudo.js",
  "/js/game/field.js", "/js/game/projectiles.js", "/js/game/attacks.js", "/js/game/solver.js", "/js/game/sim.js",
  "/js/app/api.js", "/js/app/audio.js", "/js/app/catalog.js", "/js/app/input.js", "/js/app/sprites.js", "/js/app/scene.js", "/js/app/planets.js", "/js/app/screens.js", "/js/app/inapp.js", "/js/app/move.js", "/js/app/install.js", "/js/app/settings.js", "/js/app/notifs.js", "/js/app/party.js", "/js/app/achievements.js", "/js/app/toppings.js", "/js/app/gear.js", "/js/app/profile.js", "/js/app/account.js", "/js/app/guide.js", "/js/app/icons.js", "/js/app/diag.js", "/js/app/loader.js", "/js/app/state.js", "/js/app/over.js", "/js/app/run.js", "/js/app/pages.js", "/js/app/back.js", "/js/app/main.js",
  "/js/app/art/auras.js", "/js/app/art/breads.js", "/js/app/art/cutlery.js", "/js/app/art/hats.js", "/js/app/art/kit.js", "/js/app/art/sides.js", "/js/app/art/spreads.js", "/js/app/art/stamps.js",
  "/js/app/sky/backdrop.js", "/js/app/sky/cans.js", "/js/app/sky/cheese.js", "/js/app/sky/classic.js", "/js/app/sky/egg.js", "/js/app/sky/kit.js", "/js/app/sky/melies.js", "/js/app/sky/music.js", "/js/app/sky/pancake.js", "/js/app/sky/pirate.js", "/js/app/sky/pumpkin.js", "/js/app/sky/santa.js", "/js/app/sky/toaster.js", "/js/app/sky/tung.js", "/js/app/sky/vehicles.js", "/js/app/sky/worlds.js"
];
const SFX = ["/sfx/start.mp3", "/sfx/near.mp3", "/sfx/death.mp3", "/sfx/record.mp3", "/sfx/first.mp3"];
const NET_MS = 3000;

/** @param {Cache} cache @param {string} url */
function keep(cache, url) {
  return fetch(url).then((res) => {
    if (res.ok) return cache.put(url, res);
    if (res.body) res.body.cancel().catch(() => {});
    throw new Error(url);
  });
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) => Promise.all([...SHELL, ...SFX].map((url) => keep(cache, url).catch(() => keep(cache, url)).catch(() => {})))).catch(() => {}));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {}
  const text = (v) => (typeof v === "string" ? v : "");
  event.waitUntil(self.registration.showNotification(text(data.title) || "Croûte que Croûte", { body: text(data.body), tag: text(data.tag) || undefined, icon: "/icons/icon-192.png", lang: "fr" }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const game = list.find((c) => new URL(c.url).pathname === "/");
      return game ? game.focus() : self.clients.openWindow("/");
    })
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/music/") || url.pathname.startsWith("/admin") || url.pathname.startsWith("/js/admin/")) return;

  let settled = false;
  const net = fetch(req, { cache: "no-cache" }).then((res) => {
    settled = true;
    if (res.ok) {
      const copy = res.clone();
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {}));
    }
    return res;
  });
  const saved = () => caches.match(req, { ignoreSearch: true });
  const slow = new Promise((resolve) => setTimeout(resolve, NET_MS)).then(() => (settled ? net : saved().then((hit) => hit || net)));
  event.waitUntil(net.catch(() => {}));
  event.respondWith(Promise.race([net, slow]).catch(() => saved().then((hit) => hit || (req.mode === "navigate" && url.pathname === "/" ? caches.match("/") : Response.error()))));
});
