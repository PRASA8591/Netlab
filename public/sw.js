/* PrasaTek NetLab Service Worker
 * Carefully caches ONLY public static app-shell assets for fast repeat loads
 * and graceful offline startup. NEVER caches /api/*, /admin/*, authenticated
 * headers, or Firebase/Google Auth/Firestore traffic.
 */

const CACHE_VERSION = 'netlab-static-v1';
const APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/site.webmanifest',
  '/favicon.ico',
  '/favicon.svg',
  '/apple-touch-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/404.html',
  '/500.html',
];

const BYPASS_HOST_PATTERNS = [
  'googleapis.com',
  'firebaseio.com',
  'firebaseapp.com',
  'identitytoolkit',
  'securetoken',
  'script.google.com',
  'script.googleusercontent.com',
];

function shouldBypass(request) {
  if (request.method !== 'GET') return true;
  if (request.headers.get('authorization')) return true;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return true;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

  // Never cache Firebase, Auth, Firestore, or Google Apps Script traffic
  for (const hostPart of BYPASS_HOST_PATTERNS) {
    if (url.hostname.includes(hostPart) || url.href.includes(hostPart)) {
      return true;
    }
  }

  // Same-origin exclusions: never cache APIs or private admin console routes
  if (url.origin === self.location.origin) {
    if (
      url.pathname.startsWith('/api/') ||
      url.pathname === '/api' ||
      url.pathname.startsWith('/admin/') ||
      url.pathname === '/admin' ||
      url.pathname === '/sw.js'
    ) {
      return true;
    }
  }

  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.allSettled(
          APP_SHELL_ASSETS.map((asset) => cache.add(new Request(asset, { cache: 'reload' })))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('netlab-static-') && key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (shouldBypass(request)) return;

  const url = new URL(request.url);

  // Navigation requests: Network-First so users always receive fresh releases
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && url.origin === self.location.origin) {
            const copy = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match('/index.html');
          if (cached) return cached;
          const offlineFallback = await caches.match('/');
          return offlineFallback || new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
        })
    );
    return;
  }

  // Same-origin public static assets: Stale-While-Revalidate
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === 'basic') {
              const copy = response.clone();
              caches.open(CACHE_VERSION).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkFetch;
      })
    );
  }
});
