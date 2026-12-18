/* Service worker: keeps the app screen available offline and sends pending bills in the background. */
importScripts("/vendor/dexie.min.js", "/js/outbox.js");

const CACHE = "pos-shell-v3";
const SHELL = [
    "/",
    "/vendor/bootstrap/bootstrap.min.css",
    "/vendor/bootstrap/bootstrap.bundle.min.js",
    "/vendor/dexie.min.js",
    "/vendor/fontawesome/css/fontawesome.min.css",
    "/vendor/fontawesome/css/solid.min.css",
    "/vendor/fontawesome/webfonts/fa-solid-900.woff2",
    "/vendor/fonts/inter-latin-wght-normal.woff2",
    "/vendor/fonts/inter-latin-ext-wght-normal.woff2",
    "/css/pos.css",
    "/js/outbox.js",
    "/js/pos.js",
    "/manifest.webmanifest",
    "/icons/icon-192.png",
    "/icons/icon-512.png",
    "/icons/icon.svg",
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches
            .open(CACHE)
            .then((c) => c.addAll(SHELL))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((k) => k !== CACHE)
                        .map((k) => caches.delete(k)),
                ),
            )
            .then(() => self.clients.claim()),
    );
});

const OFFLINE_PAGE =
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<body style="font-family:sans-serif;padding:2rem"><h3>You are offline</h3>' +
    '<p>This page needs the internet. <a href="/">Back to the POS</a></p></body>';

self.addEventListener("fetch", (event) => {
    const req = event.request;
    const url = new URL(req.url);
    if (
        req.method !== "GET" ||
        url.origin !== location.origin ||
        url.pathname.startsWith("/api/")
    )
        return;

    // Pages: network first, so online users always see the latest; cached copy when offline.
    if (req.mode === "navigate") {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    if (res.ok) {
                        const copy = res.clone();
                        caches.open(CACHE).then((c) => c.put(req, copy));
                    }
                    return res;
                })
                .catch(
                    async () =>
                        (await caches.match(req)) ||
                        (url.pathname === "/"
                            ? await caches.match("/")
                            : null) ||
                        new Response(OFFLINE_PAGE, {
                            status: 503,
                            headers: { "Content-Type": "text/html" },
                        }),
                ),
        );
        return;
    }

    // CSS / JS: serve the cached copy at once and refresh it in the background.
    if (
        url.pathname.startsWith("/vendor/") ||
        url.pathname.startsWith("/js/") ||
        url.pathname.startsWith("/css/") ||
        url.pathname.startsWith("/icons/") ||
        url.pathname === "/manifest.webmanifest"
    ) {
        event.respondWith(
            caches.match(req).then((hit) => {
                const fresh = fetch(req)
                    .then((res) => {
                        if (res.ok) {
                            const copy = res.clone();
                            caches.open(CACHE).then((c) => c.put(req, copy));
                        }
                        return res;
                    })
                    .catch(() => hit);
                return hit || fresh;
            }),
        );
    }
});

// Background Sync (Chrome / Edge, needs localhost or HTTPS): sends bills even if the tab was closed.
self.addEventListener("sync", (event) => {
    if (event.tag !== "sync-orders") return;
    event.waitUntil(
        flushOrders().then(async () => {
            const clients = await self.clients.matchAll();
            clients.forEach((c) => c.postMessage("synced"));
            if (await db.orders.where("status").equals("pending").count())
                throw new Error("still pending"); // browser retries later
        }),
    );
});
