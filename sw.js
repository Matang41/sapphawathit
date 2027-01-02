/* Service worker: ให้แอปเปิดได้แม้ไม่มีสัญญาณ
   ★ ทุกครั้งที่ออกรุ่นใหม่ ให้เปลี่ยนเลขใน CACHE (เช่น spw-v2) เพื่อให้เครื่องผู้ใช้โหลดไฟล์ใหม่ */
const CACHE = 'spw-v129';
const SHELL = ['./', 'index.html', 'style.css', 'config.js', 'core.js', 'backend.js', 'app.js', 'practice.js', 'behave.js', 'join.js', 'events.js', 'consent.js', 'finance.js', 'projects.js', 'missions.js', 'court.js', 'court2.js', 'court3.js', 'werewolf.js', 'vote.js', 'alumni.js', 'registry.js', 'honor.js', 'library.js', 'games.js', 'usage.js', 'musicskill.js', 'games/khong-wong.html', 'games/klong-khaek.html', 'games/natab.js', 'games/thaisound.js', 'games/thaisound2.js', 'games/thaisound4.js', 'games/notation.html', 'games/metronome.html', 'games/pisat.html', 'games/p1/dlc.js', 'games/p1/free.js', 'games/p1/life.js', 'games/khaotaen.js', 'games/songbook.js', 'games/skill.js', 'games/pujae.html', 'games/pujae_chart.js', 'games/kl_chart.js', 'games/audio/pujae_ruam.mp3', 'games/audio/pujae_demo.mp3', 'games/audio/klongluang_ms.mp3', 'games/p1/ports2.js', 'games/p1/life2.js', 'games/thaiinst.js', 'games/help.js', 'games/band.html', 'games/play.html', 'games/hoo.html', 'games/tuner.html', 'games/klongscan.html', 'games/klongluang.html', 'games/pisat2.html', 'games/p2/core.js', 'games/p2/battle.js', 'games/p2/art.js', 'games/p2/stages.js', 'games/p2/ui.js', 'pixel.js', 'about.js', 'clubinfo.js', 'report.js', 'guardian.js', 'signature.js', 'push.js', 'manual.js', 'extras.js', 'icons/rules-poster.jpg', 'kaewthip.html', 'manifest.webmanifest', 'manifest-kt.webmanifest', 'icons/kt-logo-256.png', 'icons/kt-logo-1024.jpg', 'icons/kt-icon-192.png',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png', 'icons/logo-256.png', 'emblem-320.png', 'icons/logo-1024.jpg', 'icons/school-logo.png', 'novel.html', 'novel.webmanifest', 'icons/logo-mark-512.png', 'novel.css', 'novel-public.js', 'novel-admin.js', 'assets/novel/ep1-cover.webp', 'assets/novel/qr-truemoney.webp', 'assets/novel/qr-promptpay.webp', 'news.js', 'gift.js', 'festive.js', 'carol.js', 'soundlib.js', 'evt-doom.js', 'evt.js', 'evt-ghost.js', 'toys.js', 'structure.js'];
const CDN = ['cdnjs.cloudflare.com', 'www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
// หมายเหตุ: ไม่แคชคำขอ Firebase/Google Sign-in (ต้องสดเสมอ)

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === location.origin, cdn = CDN.includes(url.hostname);
  if (!same && !cdn) return; // Firebase ฯลฯ ไม่ยุ่ง
  if (cdn) { // cache-first สำหรับไลบรารี/ฟอนต์
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); return res; })));
    return;
  }
  // ไฟล์ของแอป: network-first (ได้รุ่นใหม่ทันทีเมื่อออนไลน์ · ออฟไลน์ใช้ของที่แคชไว้)
  e.respondWith(caches.open(CACHE).then(c => fetch(req, { cache: 'no-cache' }).then(res => { if (res && res.ok) c.put(req, res.clone()); return res; }).catch(() => c.match(req, { ignoreSearch: true }))));
});
