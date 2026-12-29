const CACHE = 'easy-check-shell-netlify-v2';
const FILES = ['./','./index.html','./style.css','./app.mjs','./model.mjs','./push-client.mjs','./manifest.webmanifest','./icons/icon.svg','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => (k.startsWith('daymark-shell-') || k.startsWith('easy-check-shell-')) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('push', event => {
  let data={};
  try { data=event.data?.json() ?? {}; } catch {}
  event.waitUntil(self.registration.showNotification(data.title || 'Easy Check reminder',{
    body:data.body || 'Your scheduled reminder is due.',
    icon:'./icons/icon-192.png',badge:'./icons/icon-192.png',tag:'easy-check-reminder'
  }));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request)));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({type:'window', includeUncontrolled:true}).then(async windows => {
    const url = new URL('./', self.registration.scope).href;
    const existing = windows.find(w => w.url.startsWith(self.registration.scope));
    if (existing) return existing.focus();
    return self.clients.openWindow(url);
  }));
});


