/* ============================================================
   carol.js — รุ่น 3.61: เพลงเทศกาลด้วยเสียงเครื่องดนตรีไทยของชมรม · เสียงประกอบตอนจับของขวัญ · กระดิ่งทอง 6 ใบ
   - ใช้เสียงจากห้องดนตรีของชมรม (games/thaisound*.js, thaiinst.js) โหลดเมื่อกดเล่นครั้งแรกเท่านั้น
   - ทำนองเทศกาลเป็นเพลงเก่าที่หมดลิขสิทธิ์แล้ว ส่วนเสียงประกอบแต่งขึ้นใหม่ · โน้ต i: 3 = ด … 10 = ดํ
   - ทั้งหมดแสดงเฉพาะช่วงเทศกาล (FEST.season) · กระดิ่งที่พบเก็บในเครื่องของแต่ละคน ไม่มีคะแนนหรืออันดับ
   พัฒนาโดย นายนนทพัทธ์ วงค์มูล 2026
   ============================================================ */
(function () {
  'use strict';
  const A = window.APP, M = window.MC, FX = window.FEST; if (!A || !M || !FX) return;
  let AC = null, OUT = null, LD = null, CUR = null, NOW = -1, BUSY = false, AUTO = false;
  const add = s => new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'games/' + s + '.js'; e.onload = ok; e.onerror = () => { e.remove(); no(new Error('โหลดเสียงไม่สำเร็จ')); }; document.head.appendChild(e); });
  /* เพลงที่เล่นเองเคารพโหมดเงียบของ iPhone ส่วนที่กดเล่นเองดังตามปกติ */
  function wake(soft) { try { if (navigator.audioSession) navigator.audioSession.type = soft ? 'ambient' : 'playback'; } catch (e) { /* ignore */ } if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); OUT = AC.createDynamicsCompressor(); OUT.threshold.value = -9; OUT.ratio.value = 3; OUT.release.value = .12; const g = AC.createGain(); g.gain.value = .6; OUT.connect(g); g.connect(AC.destination); } if (AC.state !== 'running') AC.resume(); }
  function load(soft) { wake(soft); if (!LD) LD = (async () => { for (const s of ['natab', 'thaisound', 'thaisound2', 'thaisound4', 'thaiinst']) await add(s); await window.TI.init(AC, OUT); })().catch(e => { LD = null; throw e; }); return LD; }
  const nt = (i, inst, d, v) => (t, o, s) => window.TI.note(inst, i, t, v, d * s, o), pc = (k, n, v) => (t, o) => window.TI.perc(k, n, t, v, o);
  /* ev = [จังหวะ, ฟังก์ชัน] · จัดคิวล่วงหน้า 1.6 วินาที เสียงจึงไม่ขาดแม้หน้าจอกำลังวาดหรือแท็บอยู่เบื้องหลัง · lp = ท่อนวน {ev, len, bpm} ต่อจากท่อนแรกทันทีไม่มีช่องว่าง */
  function run(ev, len, bpm, lp, end, tag) { stop(); const o = AC.createGain(), me = { o, tag }; o.connect(OUT); let c = { ev, len, bpm }, k = 0, t0 = AC.currentTime + .05; [c, lp].forEach(x => x && x.ev.sort((a, b) => a[0] - b[0])); CUR = me;
    const step = () => { const now = AC.currentTime; while (true) { const s = 60 / c.bpm; if (k >= c.ev.length) { if (!lp) break; if (t0 + c.len * s > now + 1.6) return; t0 += c.len * s; c = lp; k = 0; if (t0 < now - 1) t0 = now + .05; continue; } const t = t0 + c.ev[k][0] * s; if (t > now + 1.6) return; if (t > now - .3) c.ev[k][1](Math.max(t, now), o, s); k++; } if (now > t0 + c.len * 60 / c.bpm) { stop(); if (end) end(); } };
    me.id = setInterval(step, 120); step(); }
  function stop() { const c = CUR; CUR = null; if (!c) return; clearInterval(c.id); c.o.gain.setTargetAtTime(0, AC.currentTime, .09); setTimeout(() => c.o.disconnect(), 700); }

  /* ---------- เพลง ---------- */
  const rd = s => s.trim().split(/\s+/).map(x => { const a = x.split(':'); return [+a[0], +(a[1] || 1)]; });
  const JV = '0 5 4 3 0:3 0:.5 0:.5 0 5 4 3 1:4 1 6 5 4 2:4 7 7 6 4 5:4 0 5 4 3 0:4 0 5 4 3 1:3 1 1 6 5 4 7 7 7 7 8 7 6 4 3:2 7:2',
    JC = '5 5 5:2 5 5 5:2 5 7 3:1.5 4:.5 5:4 6 6 6:1.5 6:.5 6 5 5 5:.5 5:.5 5 4 4 5 4:2 7:2 5 5 5:2 5 5 5:2 5 7 3:1.5 4:.5 5:4 6 6 6:1.5 6:.5 6 5 5 5:.5 5:.5 7 7 6 4 3:4';
  const SONGS = [
    { n: 'Jingle Bells', d: 'ระนาดเอก ฉิ่ง โทน', bpm: 168, b: 4, m: JV + ' ' + JC, l: [['ranad', 0, 1], ['thum', 0, .55]], p: 'thon' },
    { n: 'We Wish You a Merry Christmas', d: 'ฆ้องวง ระนาดเอก ฉิ่ง', bpm: 150, b: 3, up: 1, m: '0 3 3:.5 4:.5 3:.5 2:.5 1 1 1 4 4:.5 5:.5 4:.5 3:.5 2 0 0 5 5:.5 6:.5 5:.5 4:.5 3 1 0:.5 0:.5 1 4 2 3:2 0 3 3 3 2:2 2 3 2 1 0:2 4 5 4 3 7 0 0:.5 0:.5 1 4 2 3:3', l: [['khong', 0, .9], ['ranad', 7, .7]], p: 'ching' },
    { n: 'Silent Night', d: 'ขลุ่ย ซอด้วง', bpm: 92, b: 3, m: '7:1.5 8:.5 7 5:3 7:1.5 8:.5 7 5:3 11:2 11 9:3 10:2 10 7:3 8:2 8 10:1.5 9:.5 8 7:1.5 8:.5 7 5:3 8:2 8 10:1.5 9:.5 8 7:1.5 8:.5 7 5:3 11:2 11 13:1.5 11:.5 9 10:3 12:3 10:1.5 7:.5 5 7:1.5 6:.5 4 3:6', l: [['khlui', 0, 1], ['sor', 7, .4]], p: 'soft' },
    { n: 'Auld Lang Syne · สามัคคีชุมนุม', d: 'ทั้งวง', bpm: 104, b: 4, up: 1, m: '0 3:1.5 3:.5 3 5 4:1.5 3:.5 4 5 3:1.5 3:.5 5 7 8:3 8 7:1.5 5:.5 5 3 4:1.5 3:.5 4 5 3:1.5 1:.5 1 0 3:3 8 7:1.5 5:.5 5 3 4:1.5 3:.5 4 8 7:1.5 5:.5 5 7 8:3 10 7:1.5 5:.5 5 3 4:1.5 3:.5 4 5 3:1.5 1:.5 1 0 3:3', l: [['khlui', 7, .8], ['sor', 7, .4], ['ranad', 0, .75], ['khong', 0, .6]], p: 'thon' },
    { n: 'Jingle Bells · วงใหญ่', d: 'เพลงพิเศษ', bpm: 192, b: 4, x: 1, m: JC + ' ' + JC, l: [['ranad', 7, .8], ['khong', 0, .7], ['thum', 0, .5], ['khlui', 7, .5]], p: 'big' }
  ];
  function build(s) { const ev = []; let t = 0; rd(s.m).forEach(([i, d]) => { s.l.forEach(([ins, sh, v]) => { if (ins === 'ranad' && d >= 2) { for (let q = 0, n = 0; q < d - .3; q += .25, n++) ev.push([t + q, nt(i + sh - (n % 2 ? 7 : 0), ins, .2, v * (n ? .5 : 1))]); } else ev.push([t, nt(i + sh, ins, d * .95, v)]); }); t += d; });
    let bar = 0; for (let q = s.up || 0; q < t - .5; q += s.b, bar++) {
      if (s.b === 4) { ev.push([q, pc('ching', 1, .7)], [q + 2, pc('ching', 0, .7)]); if (s.p !== 'ching') [[0, 2], [1, 3], [1.5, 0], [2, 2], [3, 3], [3.5, 1]].forEach(x => ev.push([q + x[0], pc('thon', x[1], .55)])); }
      else ev.push([q, pc('ching', bar % 2 ? 0 : 1, s.p === 'soft' ? .35 : .7)]);
      if (s.p === 'big') { [[0, 0], [1, 1], [2, 0], [2.5, 0], [3, 1], [3.5, 2]].forEach(x => ev.push([q + x[0], pc('pujae', x[1], .7)])); ev.push([q, pc('khongrao', 0, .45)], [q + 2, pc('pjchab', 0, .35)]); } }
    return [ev, t + 1.5]; }
  const OFF = 'spw_song_off', day = () => new Date().toDateString(), rest = on => { try { if (on) localStorage.setItem(OFF, day()); else localStorage.removeItem(OFF); } catch (e) { /* ignore */ } };
  async function play(n, auto) { if (BUSY) return; if (!auto && NOW === n) return quit(); BUSY = true; if (!auto) { rest(false); if (!window.TI) M.toast('กำลังโหลดเสียงเครื่องดนตรี…', 4000); } try { await load(auto); } catch (e) { BUSY = false; return auto ? null : M.toast('โหลดเสียงไม่สำเร็จ ลองใหม่เมื่อมีสัญญาณ', 4000); } BUSY = false; if (auto && (busyZone() || FX.cfg.song === 'off' || (CUR && NOW < 0))) return;
    AUTO = !!auto; const s = SONGS[n], b = build(s); run(b[0], b[1], s.bpm, null, () => { NOW = -1; if (AUTO && n < 3) play(n + 1, true); else fab(); A.rerender(); }); NOW = n; fab(); A.rerender(); }
  function halt() { const w = NOW >= 0; NOW = -1; if (w) stop(); fab(); if (w) A.rerender(); }
  function quit() { rest(true); halt(); }
  /* เล่นเองเมื่อแตะจอครั้งแรกหลังเปิดแอป (เบราว์เซอร์ไม่ให้ส่งเสียงก่อนแตะ) · กดหยุดแล้ววันนั้นไม่เล่นเองอีก · ครูปิดทั้งชมรมได้ที่ จัดการ › โหมดเทศกาล */
  const busyZone = () => document.hidden || !!document.querySelector('.gf-ov,.dm,.gh,.ty') || ['games', 'nt', 'ww', 'court', 'griev', 'sounds'].includes((location.hash || '').slice(2).split('/')[0]);
  function first() { let off = false; try { off = localStorage.getItem(OFF) === day(); } catch (e) { /* ignore */ } if (off || NOW >= 0) return document.removeEventListener('click', first, true); if (!FX.cfg || FX.cfg.song === 'off' || !FX.season() || !document.querySelector('.app') || busyZone()) return; document.removeEventListener('click', first, true); wake(true); setTimeout(() => { if (NOW < 0 && !BUSY) play(0, true); }, 250); }
  document.addEventListener('click', first, true);
  function fab() { let b = document.getElementById('caFab'); if (NOW < 0) { if (b) b.remove(); return; } if (!b) { b = document.createElement('button'); b.id = 'caFab'; b.onclick = e => { e.stopPropagation(); quit(); }; document.body.appendChild(b); } b.innerHTML = '<i>♪</i> หยุดเพลง'; b.setAttribute('aria-label', 'หยุดเพลง ' + SONGS[NOW].n); }

  /* ---------- เสียงประกอบจับของขวัญ (แต่งใหม่ ใช้กลองปู่เจ่ กลองสะบัดชัย ฆ้องราว ระนาด ฉิ่ง) ---------- */
  /* ท่อนวน: ทำนอง 8 โน้ตต่อห้อง + ฉิ่ง กลองปู่เจ่ ฆ้องรับจังหวะ จึงมีเสียงต่อเนื่องตลอด */
  const PJ = [[0, 0], [.75, 1], [1.5, 0], [2, 1], [2.75, 0], [3, 1], [3.5, 2]];
  function groove(mel, bpm, v, dr) { const ev = []; mel.forEach((m, b) => { const q = b * 4; if (dr) PJ.forEach(x => ev.push([q + x[0], pc('pujae', x[1], dr)])); ev.push([q, pc('ching', 1, .5 * v)], [q + 2, pc('ching', 0, .5 * v)], [q, nt(m[0] % 7, 'khong', 1.8, .55 * v)], [q + 2, nt(m[4] % 7, 'khong', 1.8, .4 * v)]); m.forEach((i, n) => ev.push([q + n * .5, nt(i, 'ranad', .3, (n % 4 ? .62 : .85) * v)])); if (b % 4 === 0) ev.push([q, pc('khongrao', 0, .3 * v)]); }); return { ev, len: mel.length * 4, bpm }; }
  const TENSE = [[1, 3, 5, 3, 1, 3, 5, 7], [1, 3, 5, 3, 1, 3, 5, 7], [4, 5, 7, 5, 4, 5, 7, 8], [5, 7, 8, 10, 8, 7, 5, 4]],
    JOY = [[3, 5, 7, 5, 8, 7, 5, 7], [10, 8, 7, 8, 7, 5, 4, 5], [4, 5, 7, 8, 7, 5, 4, 3], [4, 5, 4, 3, 1, 3, 4, 7], [3, 5, 7, 5, 8, 7, 8, 10], [12, 11, 10, 8, 10, 8, 7, 5], [7, 8, 7, 5, 4, 5, 7, 4], [3, 7, 5, 4, 3, 3, 3, 5]];
  const okFx = tag => window.TI && AC && RDY && !(tag && CUR && CUR.tag === tag), bed = (tag, l) => { if (okFx(tag)) run(l.ev, l.len, l.bpm, l, null, tag); };
  let RDY = false; const fx = {
    load: () => load().then(() => { RDY = true; }), stop,
    lobby: () => bed('lobby', groove(JOY, 104, .6, 0)), party: () => bed('party', groove(JOY, 126, .7, .5)),
    call() { if (!okFx()) return; const e = [[0, pc('khongrao', 0, .6)], [0, pc('sabat', 0, .9)], [2.5, pc('pjchab', 0, .5)], [2.5, pc('sabat', 0, .9)]]; [3, 4, 5, 7, 8, 10, 11, 12].forEach((i, n) => e.push([.5 + n * .25, nt(i, 'ranad', .2, .7 + n * .04)])); [2.5, 2.75, 3, 3.25, 3.5, 3.75].forEach((q, n) => e.push([q, nt(n % 2 ? 5 : 12, 'ranad', .2, .7)])); run(e, 4, 132, groove(TENSE, 132, .9, .7), null, 'call'); },
    spin(ms) { if (!okFx()) return; const T = ms / 1000, e = []; let t = 0, n = 0; while (t < T - .06) { const k = t / T, up = 1 + Math.floor(k * 10); e.push([t, nt(n % 2 ? up - 7 : up, 'ranad', .1, .6 + k * .3)]); if (n % 2 === 0) e.push([t, pc('pujae', n % 4 ? 1 : 0, .55 + k * .3)]); if (k > .55) e.push([t, pc('sabat', 1, .2 + k * .3)]); t += .19 - k * .115; n++; }
      e.push([T, pc('khongrao', 0, .7)], [T, pc('sabat', 0, .9)], [T, pc('pjchab', 0, .6)]);
      /* ท่อนเฉลย: ระนาด ฆ้อง และขลุ่ยรับพร้อมกัน แล้วต่อด้วยเพลงสนุกระหว่างแลกของ */
      [[.12, 10, .2], [.32, 10, .2], [.52, 10, .4], [.92, 7, .2], [1.12, 8, .2], [1.32, 10, .4], [1.72, 12, .9]].forEach(x => { e.push([T + x[0], nt(x[1], 'ranad', x[2], .95)], [T + x[0], nt(x[1], 'khlui', x[2], .7)], [T + x[0], nt(x[1] - 7, 'khong', x[2], .7)], [T + x[0], pc('pujae', x[0] > 1.7 ? 0 : 1, .8)]); });
      for (let q = 0; q < 8; q++) e.push([T + 1.82 + q * .1, nt(q % 2 ? 12 : 5, 'ranad', .1, .7 - q * .03)]);
      e.push([T + 1.72, pc('khongrao', 0, .6)], [T + 1.72, pc('pjchab', 0, .5)]); run(e, T + 2.67, 60, groove(JOY, 126, .7, .5), null, 'party'); }
  };

  /* ---------- กระดิ่งทอง 6 ใบ ---------- */
  const EK = 'spw_eggs', egg = () => { try { return JSON.parse(localStorage.getItem(EK) || '[]'); } catch (e) { return []; } };
  const EGGS = [['home', 'หน้าหลัก', 'ดอกไม้ทองในการ์ดนี้แตะได้นะ'], ['practice', 'ฉิ่งใส่หมวก', 'ที่ที่เรามาฝึกฝีมือทุกเย็น'], ['members', 'ตุ๊กตาหิมะ', 'ที่รวมรายชื่อเพื่อนทั้งชมรม'], ['library', 'กล่องความรู้', 'ที่เก็บความรู้และเอกสาร'], ['gallery', 'ดาวตก', 'ที่เก็บภาพความทรงจำ'], ['hubLeisure', 'ระนาดจิ๋ว', 'โซนพักผ่อนของชมรม']];
  const full = () => EGGS.every(e => egg().includes(e[0])); FX.gold = full();
  function found(id) { const l = egg(); if (l.includes(id)) return; l.push(id); try { localStorage.setItem(EK, JSON.stringify(l)); } catch (e) { /* ignore */ } FX.gold = full(); if (FX.gold) { [0, 400, 800].forEach((d, i) => setTimeout(() => FX.burst(innerWidth * (.2 + i * .3), innerHeight * .3, 60), d)); M.toast('🔔 ครบ 6 ใบแล้ว! ปลดล็อกหิมะสีทองและเพลงวงใหญ่ที่หน้าหลัก', 6000); } else M.toast('🔔 พบกระดิ่งทอง ' + l.length + '/6', 3000); setTimeout(A.rerender, 1400); }
  const svg = (b, l) => '<svg viewBox="0 0 64 64" aria-hidden="true">' + b + (l ? '<g class="eg-b" fill="#D9A650"><path d="M50 40c-5 0-6 4-6 8l-2 4h16l-2-4c0-4-1-8-6-8Z"/><circle cx="50" cy="54" r="2.4"/></g>' : '') + '</svg>';
  const ART = {
    practice: '<path d="M10 44c2-12 10-16 20-16s18 4 20 16Z" fill="#E7B666"/><ellipse cx="30" cy="44" rx="21" ry="5" fill="#B8812F"/><path d="M17 29 32 8l12 20Z" fill="#B3343F"/><path d="M14 30h32" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="32" cy="8" r="4" fill="#fff"/>',
    members: '<g stroke="#B9A3D0" stroke-width="1.5" fill="#fff"><circle cx="28" cy="44" r="15"/><circle cx="28" cy="21" r="10.5"/></g><circle cx="24" cy="19" r="1.6"/><circle cx="32" cy="19" r="1.6"/><path d="M28 22l8 2-8 1.5Z" fill="#D9853F"/><path d="M18 31q10 5 20 0" stroke="#4A1458" stroke-width="4" fill="none"/><path d="M40 40 54 24" stroke="#8A5A2B" stroke-width="2.5"/><circle cx="55" cy="22" r="4" fill="#4A1458"/>',
    library: '<rect x="10" y="28" width="40" height="26" rx="3" fill="#4A1458"/><rect x="7" y="20" width="46" height="10" rx="3" fill="#6B2A78"/><path d="M27 20h6v34h-6Z" fill="#E7B666"/><path d="M30 20C22 6 12 10 18 17c3 3 8 3 12 3 4 0 9 0 12-3 6-7-4-11-12 3Z" fill="none" stroke="#E7B666" stroke-width="3"/>',
    gallery: '<path d="M38 12l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1Z" fill="#E7B666"/><path d="M24 36 8 52M20 28 6 42M32 42 20 56" stroke="#C9A2DA" stroke-width="2.5" stroke-linecap="round"/>'
  };
  const TIPS = ['ผืนระนาดเอกของชมรมมี 21 ลูก ลูกต่ำสุดเรียกว่าลูกทวน ลูกสูงสุดเรียกว่าลูกยอด', 'ฉิ่งให้สองเสียง เสียงเปิดคือ “ฉิ่ง” เสียงปิดคือ “ฉับ” ทำหน้าที่บอกจังหวะให้ทั้งวง', 'บันไดเสียงไทยแบ่งช่วงเสียงไม่เหมือนสากล เพลงฝรั่งที่เล่นด้วยระนาดจึงมีสำเนียงของเราเอง', 'Auld Lang Syne ที่ฝรั่งร้องข้ามปี คือทำนองเดียวกับเพลงสามัคคีชุมนุมที่เราคุ้นหู'];
  let tip = 0; const FXE = {
    home: () => { run([3, 5, 7, 10].map((i, n) => [n * .5, nt(i, 'ranad', .3, .9)]), 4, 200); FX.burst(innerWidth / 2, innerHeight * .4, 60); },
    practice: () => run([[0, pc('ching', 1, 1)], [1, pc('ching', 0, 1)], [2, pc('ching', 1, 1)], [3, pc('ching', 0, 1)]], 5, 130),
    members: () => { const e = []; for (let n = 0; n < 24; n++) e.push([n * .25, nt([3, 4, 5, 7, 8, 10][Math.floor(n / 4)] - (n % 2 ? 7 : 0), 'ranad', .1, .8)]); run(e, 9, 170); },
    library: () => { run([[0, nt(7, 'khong', 1, .9)], [1, nt(10, 'khong', 1, .9)]], 4, 140); M.modal('<h3>🎁 เกร็ดดนตรีไทย</h3><p>' + TIPS[tip++ % TIPS.length] + '</p><button class="btn gold block" data-close>ปิด</button>', { center: true }); },
    gallery: () => { run([[12, .5], [11, .5], [10, .5], [8, .5], [7, 2]].reduce((a, x) => { a.e.push([a.t, nt(x[0], 'khlui', x[1], .9)]); a.t += x[1]; return a; }, { t: 0, e: [] }).e, 6, 100); FX.burst(innerWidth * .75, innerHeight * .2, 50); }
  };
  const spot = id => id === 'hubLeisure' ? '<div class="eg-r"><div>' + [3, 4, 5, 6, 7, 8, 9, 10].map((i, n) => '<button data-act="eggKey" data-i="' + i + '" style="height:' + (92 - n * 5) + 'px" aria-label="ลูกระนาด ' + 'ดรมฟซลทด'[n] + '">' + 'ดรมฟซลทด'[n] + '</button>').join('') + '</div></div>' : '<div class="eg-w"><button class="eg' + (egg().includes(id) ? ' ok' : '') + '" data-act="egg" data-id="' + id + '" aria-label="ของเล่นเทศกาล">' + svg(ART[id], 1) + '</button></div>';
  ['practice', 'members', 'library', 'gallery', 'hubLeisure'].forEach(id => { const f = A.V[id]; if (!f) return; A.V[id] = function (a, r) { const o = f.apply(this, arguments); if (o && typeof o.body === 'string' && !a && FX.season()) o.body += spot(id); return o; }; });
  const go = async f => { try { if (!window.TI) M.toast('กำลังโหลดเสียงเครื่องดนตรี…', 3000); await load(); f(); } catch (e) { M.toast('โหลดเสียงไม่สำเร็จ ลองใหม่เมื่อมีสัญญาณ'); } };
  Object.assign(A.ACT, {
    egg: d => { if (!FXE[d.id]) return; NOW = -1; fab(); go(FXE[d.id]).then(() => found(d.id)); },
    eggKey: d => { go(() => window.TI.note('ranad', +d.i, AC.currentTime, 1, .4)).then(() => found('hubLeisure')); },
    caPlay: d => play(+d.n), caOpen: () => { A.UI.caOpen = !A.UI.caOpen; A.rerender(); }
  });
  FX.extra = () => { const l = egg(), nx = EGGS.find(e => !l.includes(e[0])), S = SONGS.filter(s => !s.x || full()); const op = !!A.UI.caOpen; return '<div class="ca"><button class="ca-i" data-act="caOpen" aria-expanded="' + op + '"><i>♪</i><span><b>เพลงเทศกาลจากเครื่องดนตรีของชมรม</b></span><i style="margin-left:auto">' + (op ? '▴' : '▾') + '</i></button>' + (op ? S : []).map(s => { const n = SONGS.indexOf(s), on = NOW === n; return '<button class="ca-i' + (on ? ' on' : '') + '" data-act="caPlay" data-n="' + n + '" aria-label="' + (on ? 'หยุด ' : 'เล่น ') + s.n + '"><i>' + (on ? '■' : '▶') + '</i><span><b>' + s.n + '</b><small>' + s.d + '</small></span></button>'; }).join('') + '<div class="ca-e"><b>🔔 กระดิ่งทอง ' + l.length + '/6</b><span class="muted">' + (nx ? 'คำใบ้: ' + nx[2] : 'ครบแล้ว หิมะเป็นสีทองทั้งแอป') + '</span></div></div>'; };
  const away = () => { if (NOW >= 0 && busyZone()) halt(); };
  document.addEventListener('visibilitychange', away); window.addEventListener('hashchange', away);
  const st = document.createElement('style'); st.textContent = '#caFab{position:fixed;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:85;min-height:40px;padding:6px 14px;border:1px solid var(--gold-d);border-radius:20px;background:var(--plum);color:#fff;font:inherit;font-size:.9rem;cursor:pointer}#caFab i{font-style:normal;color:var(--gold)}@media(min-width:900px){#caFab{bottom:18px}}.ca{flex-basis:100%;border-top:1px solid var(--line);padding-top:10px;display:grid;gap:6px}.ca-i{display:flex;align-items:center;gap:10px;min-height:44px;padding:5px 10px;border:1px solid var(--line);border-radius:12px;background:none;text-align:left;font:inherit;color:inherit;cursor:pointer}.ca-i i{font-style:normal;color:var(--plum);width:18px}.ca-i span{display:grid;line-height:1.35}.ca-i small{color:var(--mut)}.ca-i.on{border-color:var(--gold-d);background:var(--plum-l)}.ca-e{display:flex;gap:4px 10px;flex-wrap:wrap;padding-top:4px}' +
    '.eg-w{display:flex;justify-content:center;padding:6px 0 14px}.eg{border:0;background:none;padding:4px;width:72px;height:72px;cursor:pointer}.eg svg{width:100%;height:100%;overflow:visible}.eg-b{transform-box:fill-box;transform-origin:50% 0;animation:egb 4s ease-in-out infinite}.eg.ok .eg-b{animation:none;opacity:.45}@keyframes egb{0%,70%,100%{transform:rotate(0)}76%{transform:rotate(16deg)}82%{transform:rotate(-14deg)}88%{transform:rotate(9deg)}94%{transform:rotate(-5deg)}}' +
    '.eg-r{display:flex;justify-content:center;padding:4px 0 16px}.eg-r>div{display:flex;align-items:center;gap:4px;padding:8px 12px;border-radius:12px;background:var(--plum)}.eg-r button{width:32px;border:0;border-radius:6px;background:#D9A650;color:#33093E;font-weight:700;cursor:pointer;touch-action:manipulation}.eg-r button:active{background:#FDF5EA}@media(prefers-reduced-motion:reduce){.eg-b{animation:none}}'; document.head.appendChild(st);
  window.CAROL = { eng: { run, stop, nt, pc, ac: () => AC, out: () => OUT, ready: () => RDY }, fx, halt, cfg: () => { if (AUTO && NOW >= 0 && FX.cfg.song === 'off') halt(); }, SONGS, build, play };
})();
