/* 매일 단어 — 오프라인 캐시
   인터넷이 되면 항상 최신 파일을 받고, 안 되면 저장해 둔 파일로 열어요.
   그래서 파일을 업데이트해도 따로 버전을 바꿀 필요가 없어요. */
const CACHE = "maeil-danbi";
const FILES = ["./", "index.html", "style.css", "app.js", "manifest.webmanifest",
  "data/jp.json", "data/en.json", "data/toeic.json", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok && new URL(e.request.url).origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
