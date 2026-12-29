/* ============================================================
   festive.js — รุ่น 3.59: ธีมเทศกาลปีใหม่ (หิมะ ดอกสี่กลีบทอง พลุข้ามปี)
   - อัตโนมัติ: แสดง 20 ธ.ค. – สิ้นวันที่ 3 ม.ค. ของทุกปี แล้วหายเอง · ครูสั่งเปิด/ปิดได้ที่เมนูจัดการ (gift/cfg/snow = auto|on|off)
   - ไม่บังการกด ไม่แสดงในหน้าเกม/หน้าทับ หยุดเมื่อพับจอ และเคารพการตั้งค่า “ลดการเคลื่อนไหว” ของเครื่อง · ผู้ใช้ปิดเฉพาะเครื่องตัวเองได้
   พัฒนาโดย นายนนทพัทธ์ วงค์มูล 2026
   ============================================================ */
(function () {
  'use strict';
  const A = window.APP, M = window.MC; if (!A || !M) return;
  let CFG = {}, cv = null, g = null, raf = 0, P = [], F = [], last = 0, nextFw = 0;
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, NOW = () => window.__FNOW ? new Date(window.__FNOW) : new Date();
  const inSeason = () => { const d = NOW(), m = d.getMonth(), x = d.getDate(); return (m === 11 && x >= 20) || (m === 0 && x <= 3); };
  const isEve = () => { const d = NOW(), m = d.getMonth(), x = d.getDate(); return (m === 11 && x === 31) || (m === 0 && x === 1); };
  const season = () => CFG.snow === 'off' ? false : CFG.snow === 'on' ? true : inSeason();
  const mineOff = () => { try { return localStorage.getItem('spw_snow_off') === '1'; } catch (e) { return false; } };
  const route = () => (location.hash || '#/home').slice(2).split('/')[0] || 'home';
  const want = () => season() && !mineOff() && !['ww', 'games', 'nt'].includes(route()) && !!document.querySelector('.app') && !document.hidden;
  const yearTH = () => { const d = NOW(); return d.getFullYear() + 543 + (d.getMonth() === 11 ? 1 : 0); };

  function size() { const q = Math.min(2, window.devicePixelRatio || 1); cv.width = innerWidth * q; cv.height = innerHeight * q; g.setTransform(q, 0, 0, q, 0, 0); }
  function flake(top) { const gold = Math.random() < (window.FEST.gold ? .85 : .22); return { x: Math.random() * innerWidth, y: top ? -20 : Math.random() * innerHeight, r: gold ? 6 + Math.random() * 4 : 2.5 + Math.random() * 6, v: 14 + Math.random() * 24, w: Math.random() * 6.3, s: .4 + Math.random() * .8, a: Math.random() * 6.3, da: (Math.random() - .5) * .8, gold }; }
  function drawFlake(p) {
    g.save(); g.translate(p.x, p.y); g.rotate(p.a);
    if (p.gold) { g.fillStyle = 'rgba(217,166,80,.8)'; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -p.r * .15); g.quadraticCurveTo(p.r * .42, -p.r * .6, 0, -p.r); g.quadraticCurveTo(-p.r * .42, -p.r * .6, 0, -p.r * .15); g.fill(); } }
    else if (p.r > 5) { g.strokeStyle = 'rgba(168,146,196,.75)'; g.lineWidth = 1.1; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -p.r); g.moveTo(0, -p.r * .6); g.lineTo(p.r * .28, -p.r * .85); g.moveTo(0, -p.r * .6); g.lineTo(-p.r * .28, -p.r * .85); g.stroke(); } }
    else { g.fillStyle = 'rgba(190,172,212,.7)'; g.beginPath(); g.arc(0, 0, p.r * .6, 0, 7); g.fill(); }
    g.restore();
  }
  const COL = ['#E7B666', '#F3D08C', '#C9A2DA', '#8B4BA0', '#fff'];
  function burst(x, y, n) { if (calm) return; for (let i = 0; i < (n || 46); i++) { const a = Math.random() * 6.3, v = 50 + Math.random() * 170; F.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: 0, l: 1.1 + Math.random() * .8, c: COL[i % COL.length], r: 1.6 + Math.random() * 2 }); } run(true); }
  function ensure() { if (cv) return; cv = document.createElement('canvas'); cv.id = 'fest'; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90'; document.body.appendChild(cv); g = cv.getContext('2d'); size(); window.addEventListener('resize', () => { if (cv) size(); }); }
  function frame(t) {
    const on = want() && !calm; if (!document.body.contains(cv)) document.body.appendChild(cv);
    cv.style.zIndex = F.length ? 140 : 90;   /* พลุอยู่เหนือหน้าต่างผลจับของขวัญ */
    const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; g.clearRect(0, 0, innerWidth, innerHeight);
    if (on) { const n = innerWidth < 700 ? 22 : 40; while (P.length < n) P.push(flake(P.length > 5 && last > 3000 ? true : false)); P.length = Math.min(P.length, n);
      P.forEach((p, i) => { p.y += p.v * dt; p.w += p.s * dt; p.x += Math.sin(p.w) * 14 * dt; p.a += p.da * dt; if (p.y > innerHeight + 20) P[i] = flake(true); drawFlake(p); });
      if (isEve() && route() === 'home' && t > nextFw) { if (nextFw) burst(innerWidth * (.15 + Math.random() * .7), innerHeight * (.12 + Math.random() * .3), 40); nextFw = t + 1800 + Math.random() * 3200; } } else P.length = 0;
    F = F.filter(p => (p.t += dt) < p.l); F.forEach(p => { p.vy += 90 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .985; g.globalAlpha = 1 - p.t / p.l; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }); g.globalAlpha = 1;
    raf = on || F.length ? requestAnimationFrame(frame) : 0;
  }
  function run(force) { if (raf || !(force || (want() && !calm))) return; ensure(); last = performance.now(); raf = requestAnimationFrame(frame); }
  setInterval(run, 1500); document.addEventListener('visibilitychange', () => run()); window.addEventListener('hashchange', () => run());

  A.ACT.snowMine = () => { try { localStorage.setItem('spw_snow_off', mineOff() ? '0' : '1'); } catch (e) { /* ignore */ } A.rerender(); run(); };
  A.HOME.push({ order: 1, html: () => season() ? '<section class="card fs-hi"><button class="fs-fl" data-act="egg" data-id="home" aria-label="ดอกไม้ทอง">✿</button><div class="grow"><b>สวัสดีปีใหม่ ' + yearTH() + '</b><div class="muted">ขอให้เสียงดนตรีอยู่กับทุกคนตลอดปี</div></div><button class="btn sm ghost" data-act="snowMine">' + (mineOff() ? 'เปิดหิมะ' : 'ปิดหิมะ') + '</button>' + (window.FEST.extra ? window.FEST.extra() : '') + '</section>' : '' });
  const st = document.createElement('style'); st.textContent = '.fs-hi{display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:12px 14px;border-color:var(--gold-d)}.fs-fl{border:0;background:none;padding:4px 6px;cursor:pointer;font-size:1.9rem;line-height:1;color:var(--gold-d)}.fs-hi b{color:var(--plum)}'; document.head.appendChild(st);
  window.FEST = { burst, setCfg: c => { CFG = c || {}; window.FEST.cfg = CFG; if (window.CAROL) window.CAROL.cfg(); run(); }, season, inSeason };
})();
