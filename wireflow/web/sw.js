/* Upstream Wireflow service worker, scoped to the editor. */
const VERSION = "d070964335340f78";
const PRECACHE = ["/app","/apple-touch-icon.png","/editor.css","/editor.js","/favicon.ico","/graphics/article/article-1.svg","/graphics/article/article-2.svg","/graphics/article/article-3.svg","/graphics/article/article-4.svg","/graphics/article/article-5.svg","/graphics/article/article-6.svg","/graphics/blog/articles-1.svg","/graphics/blog/articles-10.svg","/graphics/blog/articles-11.svg","/graphics/blog/articles-12.svg","/graphics/blog/articles-2.svg","/graphics/blog/articles-3.svg","/graphics/blog/articles-4.svg","/graphics/blog/articles-5.svg","/graphics/blog/articles-6.svg","/graphics/blog/articles-7.svg","/graphics/blog/articles-8.svg","/graphics/blog/articles-9.svg","/graphics/e-commerce/cart-popup.svg","/graphics/e-commerce/cart.svg","/graphics/e-commerce/checkout.svg","/graphics/e-commerce/complete.svg","/graphics/e-commerce/delivery.svg","/graphics/e-commerce/item-2.svg","/graphics/e-commerce/item.svg","/graphics/e-commerce/paypal.svg","/graphics/e-commerce/products-1.svg","/graphics/e-commerce/products-2.svg","/graphics/e-commerce/products-3.svg","/graphics/e-commerce/rate.svg","/graphics/features/features-1.svg","/graphics/features/features-2.svg","/graphics/features/features-3.svg","/graphics/features/features-4.svg","/graphics/features/features-5.svg","/graphics/features/features-6.svg","/graphics/flow/email-code.svg","/graphics/flow/email-confirmed.svg","/graphics/flow/email-sent.svg","/graphics/flow/three-way-choice.svg","/graphics/flow/wizard-step-1.svg","/graphics/flow/wizard-step-2.svg","/graphics/flow/wizard-step-3.svg","/graphics/flow/yes-no.svg","/graphics/gallery/gallery-1.svg","/graphics/gallery/gallery-2.svg","/graphics/gallery/gallery-3.svg","/graphics/gallery/gallery-4.svg","/graphics/gallery/gallery-5.svg","/graphics/gallery/gallery-6.svg","/graphics/header/header-1.svg","/graphics/header/header-2.svg","/graphics/header/header-3.svg","/graphics/header/header-4.svg","/graphics/header/header-5.svg","/graphics/header/header-6.svg","/graphics/misc/404.svg","/graphics/misc/about.svg","/graphics/misc/analitycs.svg","/graphics/misc/calender.svg","/graphics/misc/cards.svg","/graphics/misc/contact.svg","/graphics/misc/counter.svg","/graphics/misc/error.svg","/graphics/misc/faqs.svg","/graphics/misc/forum.svg","/graphics/misc/loading.svg","/graphics/misc/price-1.svg","/graphics/misc/price-2.svg","/graphics/misc/progress.svg","/graphics/misc/search-results.svg","/graphics/misc/search.svg","/graphics/misc/settings.svg","/graphics/misc/sitemap.svg","/graphics/misc/socials.svg","/graphics/misc/steps.svg","/graphics/misc/subscribde.svg","/graphics/misc/tags.svg","/graphics/misc/team.svg","/graphics/misc/under-contruction.svg","/graphics/mobile/cart.svg","/graphics/mobile/chat.svg","/graphics/mobile/checkout.svg","/graphics/mobile/detail.svg","/graphics/mobile/empty-state.svg","/graphics/mobile/home.svg","/graphics/mobile/list.svg","/graphics/mobile/menu.svg","/graphics/mobile/onboarding.svg","/graphics/mobile/profile.svg","/graphics/mobile/search.svg","/graphics/mobile/settings.svg","/graphics/mobile/sign-in.svg","/graphics/mobile/sign-up.svg","/graphics/mobile/tab-bar.svg","/graphics/multimedia/files.svg","/graphics/multimedia/songs-1.svg","/graphics/multimedia/songs-2.svg","/graphics/multimedia/songs-3.svg","/graphics/multimedia/upload-files.svg","/graphics/multimedia/upload-image.svg","/graphics/multimedia/video-player-1.svg","/graphics/multimedia/video-player-2.svg","/graphics/multimedia/videos-1.svg","/graphics/multimedia/videos-2.svg","/graphics/multimedia/videos-3.svg","/graphics/multimedia/videos-4.svg","/graphics/sign-in/forgot-password-1.svg","/graphics/sign-in/forgot-password-2.svg","/graphics/sign-in/sign-in-1.svg","/graphics/sign-in/sign-in-2.svg","/graphics/sign-in/sign-up-1.svg","/graphics/sign-in/sign-up-2.svg","/graphics/socials/chat.svg","/graphics/socials/comments.svg","/graphics/socials/connection.svg","/graphics/socials/feeds.svg","/graphics/socials/profile-1.svg","/graphics/socials/profile-2.svg","/graphics/socials/profile-3.svg","/graphics/socials/profile-4.svg","/graphics/socials/user-settings-2.svg","/graphics/socials/user-settings.svg","/graphics/socials/users-2.svg","/graphics/socials/users.svg","/icon-192.png","/icon-512.png","/manifest.webmanifest"];
const SHELL = "/app";
const PREFIX = "wireflow-precache-";
const CACHE = PREFIX + VERSION;
const precached = new Set(PRECACHE);
const CONCURRENCY = 4;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const store = async (path) => {
        // Revalidate with the server: an older copy in the HTTP cache must not
        // end up in this build's cache.
        const response = await fetch(path, { cache: "no-cache" });
        if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
        // A server that answers a missing file with a page (an SPA fallback, a
        // login page) must not have that page cached as a script or a style:
        // the install fails and the browser tries again on a later visit.
        if (path !== SHELL && (response.headers.get("content-type") || "").includes("text/html")) {
          throw new Error(`${path}: got an HTML page instead of the file`);
        }
        await cache.put(path, response);
      };
      // A few files at a time, so the install doesn't crowd out the page.
      const queue = [...PRECACHE];
      const worker = async () => {
        for (let path = queue.shift(); path !== undefined; path = queue.shift()) await store(path);
      };
      try {
        await Promise.all(Array.from({ length: CONCURRENCY }, worker));
      } catch (error) {
        queue.length = 0;
        // Leave nothing half-filled behind; the browser tries again on a later visit.
        await caches.delete(CACHE);
        throw error;
      }
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })()
  );
});

// The page's "Reload" button.
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    if (url.pathname === SHELL) event.respondWith(fromCache(SHELL, request));
    return;
  }
  if (precached.has(url.pathname)) event.respondWith(fromCache(url.pathname, request));
});

async function fromCache(path, request) {
  const cached = await caches.match(path, { cacheName: CACHE });
  return cached || fetch(request);
}
