// Service Worker per NeoPatente

// Evento di installazione
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

// Evento di attivazione
self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim());
});

// Intercettazione delle richieste di rete
self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});