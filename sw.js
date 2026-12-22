/* نادي نبراس — تخزين المنصة على الجهاز.
   الصفحة نفسها: من الشبكة أولًا (عشان التحديثات توصل فورًا) ولو النت مقطوع نعرض المحفوظة.
   الملفات اللي معها ?v= : من الذاكرة مباشرة، لأن رقم الإصدار يتغيّر مع كل تحديث.
   الإصدار يتحدّث تلقائيًا مع version.txt عبر build.sh */
const VERSION = '13';
const CACHE = 'nebras-v' + VERSION;
const SHELL = [
  './', 'index.html?v=' + VERSION,
  'style.min.css?v=' + VERSION, 'app.min.js?v=' + VERSION, 'plan.min.js?v=' + VERSION, 'firebase-config.js?v=' + VERSION,
  'manifest.webmanifest',
  'assets/img/logo-color.webp', 'assets/img/logo-white.webp', 'assets/img/symbol-white.webp', 'assets/img/emblem.webp',
  'assets/fonts/plex-arabic-400.woff2', 'assets/fonts/plex-arabic-700.woff2', 'assets/img/symbol-color.webp'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('nebras-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;            // Firebase والخطوط الخارجية: المتصفح يتصرف
  if (u.pathname.endsWith('/version.txt') || u.pathname.endsWith('/sw.js')) return; // فحص التحديث دايم من الشبكة
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put('./', cp)); return res; })
      .catch(() => caches.match('./').then(m => m || caches.match('index.html?v=' + VERSION))));
    return;
  }
  if (u.searchParams.has('v') || /\/assets\//.test(u.pathname)) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; })));
    return;
  }
  e.respondWith(caches.match(r).then(m => { const net = fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; }).catch(() => m); return m || net; }));
});
