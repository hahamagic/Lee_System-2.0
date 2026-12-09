'use strict';
// 离线缓存：仅缓存本应用自身的静态文件；API 请求一律走网络，不做缓存。
const VERSION = 'ou-lab-2.0-v6';
const SHELL = ['./', './index.html', './styles.css', './engine.js', './teams-zh.js', './calendar.js', './app.js', './flows.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    // 优先网络（保证更新后立即生效），离线时回退到缓存
    fetch(req).then(res => {
      if (res && res.ok && url.origin === self.location.origin) {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put(req, copy)).catch(() => null);
      }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(cached => cached || Response.error()))
  );
});
