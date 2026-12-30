/* ============================================================
   soundlib.js — รุ่น 3.62: คลังเสียงและคลังเพลงของครู (จัดการ › คลังเสียงและคลังเพลง · #/sounds)
   ฟังทดสอบอย่างเดียว ไม่แก้ไฟล์เสียงและไม่บันทึกอะไรลงฐานข้อมูล · ใช้ตัวเล่นเดียวกับ carol.js
   พัฒนาโดย นายนนทพัทธ์ วงค์มูล 2026
   ============================================================ */
(function () {
  'use strict';
  const A = window.APP, M = window.MC, C = window.CAROL; if (!A || !M || !C || !C.eng) return;
  const E = C.eng, esc = M.esc, T = () => A.teacher(), REAL = 'อัดจริง', SYN = 'สังเคราะห์';
  let NOW = '', SEQ = [], BUS = null, INS = 'ranad';
  const T2 = () => window.TS2, F = n => window.TI.freq(n), seq = (a, b, f) => Array.from({ length: b - a + 1 }, (_, k) => f(a + k));
  const nm = n => { const d = ((n - 3) % 7 + 7) % 7, o = Math.floor((n - 3) / 7); return 'ดรมฟซลท'[d] + (o < 0 ? 'ฺ' : o === 1 ? 'ํ' : o > 1 ? 'ํํ' : ''); };
  /* เครื่องทำนอง: k = รายการเสียง [ป้าย, ฟังก์ชัน(เวลา, ช่องเสียง)] */
  const ti = (inst, a, b, d) => () => seq(a, b, n => [nm(n), (t, o) => window.TI.note(inst, n, t, 1, d, o)]);
  const MEL = [
    ['ranad', 'ระนาดเอก', REAL, ti('ranad', -7, 13, .4)], ['thum', 'ระนาดทุ้ม', 'ปรับจากระนาดเอกที่อัดจริง', ti('thum', -9, 7, .4)],
    ['khong', 'ฆ้องวงใหญ่', SYN + 'ตามเสียงจริง', ti('khong', -2, 13, 1)], ['khongS', 'ฆ้องวงเล็ก', SYN, ti('khongS', 3, 20, 1)],
    ['khlui', 'ขลุ่ยเพียงออ', REAL, ti('khlui', 3, 17, .9)], ['sor', 'ซอด้วง', REAL, ti('sor', 7, 21, .9)],
    ['sorou', 'ซออู้', REAL, () => seq(-4, 4, n => [nm(n), (t, o) => T2().sorou(F(n), t, .9, 1, o)])],
    ['pinae', 'ปี่แน', SYN, () => T2().PINAEF.map((f, k) => [k + 1, (t, o) => T2().pinae(f, t, .8, 1, o)])],
    ['harp', 'เตหน่ากู', SYN + 'จากเสียงที่วัดจริง', () => seq(0, 9, k => ['สาย ' + (k + 1), (t, o) => T2().harp(k, t, 1, o)])]
  ];
  const pc = (k, n, v) => (t, o) => window.TI.perc(k, n, t, v || 1, o), t2 = (f, k) => (t, o) => T2()[f](k, t, 1, o);
  const PER = [
    ['ฉิ่ง', REAL, [['ฉิ่ง', pc('ching', 1)], ['ฉับ', pc('ching', 0)]]], ['ฉาบ', REAL, [0, 1, 2].map(k => ['แบบ ' + (k + 1), pc('chab', k)])],
    ['โทน–รำมะนา', REAL, ['ติง', 'จ๊ง', 'ทั่ม', 'จ๊ะ'].map((n, k) => [n, pc('thon', k)])], ['กลองแขก', SYN, ['ติง', 'โจ๊ะ', 'ทั่ม', 'จ๊ะ'].map((n, k) => [n, pc('drum', k)])],
    ['ตะโพน', REAL, ['หน้าใหญ่เปิด 1', 'หน้าใหญ่เปิด 2', 'หน้าใหญ่อุด', 'หน้าเล็ก'].map((n, k) => [n, t2('taphon', k)])], ['กลองทัด', REAL, [['เสียงก้อง', t2('that', 0)], ['เสียงทุ้ม', t2('that', 1)]]],
    ['วงกลองหลวงแม่สอด', 'กลองอัดจริง ฉาบและฆ้องสร้างจากคลิปซ้อม', [['กลอง 1', pc('klong', 0)], ['กลอง 2', pc('klong', 1)], ['กลอง 3', pc('klong', 2)], ['ฉาบเปิด', pc('klchab', 0)], ['ฉาบปิด', pc('klchab', 1)], ['ฆ้อง', pc('mong', 0)]]],
    ['วงกลองปู่เจ่', REAL, [['ตึ้ง', pc('pujae', 0)], ['เป้ง', pc('pujae', 1)], ['ปิ๊ก', pc('pujae', 2)], ['ฉาบเปิด', pc('pjchab', 0)], ['ฉาบปิด', pc('pjchab', 1)], ['ฆ้องราว', pc('khongrao', 0)]]],
    ['กลองสะบัดชัย', REAL, [['หน้ากลอง', pc('sabat', 0)], ['ขอบกลอง', pc('sabat', 1)]]], ['เสียงร้อง', REAL, [['โน้ตเดียว', t2('voice', 'note')], ['ทำนอง 25 วินาที', t2('voice', 'phrase')]]]
  ];
  const FXS = [['lobby', 'ก่อนเริ่ม', 'เพลงคลอเบา ๆ วนไปเรื่อย ๆ'], ['call', 'เรียกคิว', 'เปิดตัวแล้ววนจังหวะลุ้น'], ['spin', 'ชื่อวิ่งและเฉลย', 'เร่งขึ้น 4 วินาที แล้วต่อเพลงแลกของ'], ['party', 'ระหว่างแลกของ', 'เพลงสนุกวนไปเรื่อย ๆ'], ['all', 'ฟังทั้งลำดับ', 'เรียกคิว 8 วินาที → ลุ้น → เฉลย → แลกของ']];
  const FILES = [['games/audio/pujae_ruam.mp3', 'วงกลองปู่เจ่ บรรเลงรวม'], ['games/audio/pujae_demo.mp3', 'วงกลองปู่เจ่ ตัวอย่าง'], ['games/audio/klongluang_ms.mp3', 'กลองหลวงแม่สอด']];
  const clubSongs = () => { const L = A.D.library || {}; return Object.keys(L).filter(k => L[k] && L[k].kind === 'song' && L[k].song).sort((a, b) => (L[b].at || 0) - (L[a].at || 0)).map(k => [k, L[k]]); };

  /* ---------- เล่น / หยุด ---------- */
  let AU = null; const mark = k => { NOW = k; A.rerender(); };
  function silence() { SEQ.forEach(clearTimeout); SEQ = []; E.stop(); if (AU) { AU.pause(); AU = null; } if (BUS) { const b = BUS; BUS = null; b.gain.setTargetAtTime(0, E.ac().currentTime, .04); setTimeout(() => b.disconnect(), 400); } }
  function stop() { silence(); if (NOW) mark(''); }
  async function ready() { try { if (!window.TI) M.toast('กำลังโหลดเสียงเครื่องดนตรี…', 4000); C.halt(); await C.fx.load(); return true; } catch (e) { M.toast('โหลดเสียงไม่สำเร็จ ลองใหม่เมื่อมีสัญญาณ'); return false; } }
  const start = async (k, f) => { if (NOW === k) return stop(); const r = SEQ_ID = {}; if (!(await ready()) || r !== SEQ_ID || !here()) return; silence(); try { f(); } catch (e) { console.error(e); return M.toast('เล่นรายการนี้ไม่ได้'); } mark(k); };
  let SEQ_ID = null; const here = () => (location.hash || '').slice(2).split('/')[0] === 'sounds', end = () => mark('');
  /* โน้ตเพลงของชมรม: 1 ช่อง = 1 จังหวะ · เล่นทั้งสองมือ พร้อมฉิ่งและหน้าทับตามที่จดไว้ */
  function clubEv(song, inst) { const tl = window.TI.timeline(song), ev = []; tl.slots.forEach((s, n) => { const d = inst === 'khlui' || inst === 'sor' ? .9 : .4;
    [s.R, s.L].concat([s.S]).forEach((e, h) => { if (!e || (h && ['khlui', 'sor'].includes(inst))) return; const G = Array.isArray(e) ? [e] : (e.g || []), sp = Array.isArray(e) ? 1 : (e.span || 1); G.forEach((g, j) => g.forEach(i => ev.push([n + j * sp / G.length, E.nt(i, inst, d * sp / G.length, h === 2 ? .4 : .85)]))); });
    if (s.ch && !s.pch) ev.push([n, E.pc('ching', s.ch === 1 ? 1 : 0, .8)]); if (!s.pd) (s.dl || []).forEach(l => ev.push([n, E.pc('thon', l, .7)])); });
    return { ev, len: tl.slots.length + 2, bpm: tl.bpm }; }
  Object.assign(A.ACT, {
    slTab: d => { silence(); NOW = ''; A.UI.slTab = d.v; A.rerender(); }, slStop: stop,
    slSong: d => start('s' + d.n, () => { const s = C.SONGS[+d.n], b = C.build(s); E.run(b[0], b[1], s.bpm, null, end); }),
    slFx: d => start('f' + d.k, () => { if (d.k !== 'all') return C.fx[d.k](4200); C.fx.call(); SEQ.push(setTimeout(() => C.fx.spin(4200), 8000)); }),
    slClub: d => start('c' + d.id, () => { const x = (A.D.library || {})[d.id], q = clubEv(x.song, INS); if (!q.ev.length) throw new Error('empty'); E.run(q.ev, q.len, q.bpm, null, end); }),
    slFile: d => start('m' + d.n, () => { const a = AU = new Audio(FILES[+d.n][0]); a.onended = () => { if (AU === a) { AU = null; end(); } }; a.onerror = () => { if (AU === a) { AU = null; end(); M.toast('เปิดไฟล์นี้ไม่ได้'); } }; a.play().catch(() => { }); }),
    slRun: d => start('r' + d.k, () => { const k = MEL.find(x => x[0] === d.k)[3](); const s = ['khlui', 'sor', 'sorou', 'pinae'].includes(d.k) ? .95 : .38; E.run(k.map((x, n) => [n * s, x[1]]), k.length * s + 1, 60, null, end); }),
    slHit: async d => { if (!window.TI || !E.ac() || !E.ready()) { if (!(await ready())) return; } if (NOW) stop(); C.halt(); const L = d.m ? MEL.find(x => x[0] === d.m)[3]() : PER[+d.p][2]; if (!BUS) { BUS = E.ac().createGain(); BUS.connect(E.out()); } if (E.ac().state !== 'running') E.ac().resume(); L[+d.n][1](E.ac().currentTime, BUS); }
  });
  document.addEventListener('change', e => { if (e.target.id === 'slIns') { INS = e.target.value; if (NOW) stop(); } });
  window.addEventListener('hashchange', () => { if (!here()) { SEQ_ID = null; if (NOW || BUS) { silence(); NOW = ''; } } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && NOW) stop(); });

  /* ---------- หน้าจอ ---------- */
  const item = (act, attr, key, a, b) => { const on = NOW === key; return '<button class="ca-i' + (on ? ' on' : '') + '" data-act="' + act + '" ' + attr + ' aria-label="' + (on ? 'หยุด ' : 'เล่น ') + esc(a) + '"><i>' + (on ? '■' : '▶') + '</i><span><b>' + esc(a) + '</b><small>' + esc(b) + '</small></span></button>'; };
  const card = (t, sub, h) => '<section class="card"><div class="lb">' + t + '</div>' + (sub ? '<div class="muted" style="margin-bottom:10px">' + sub + '</div>' : '') + h + '</section>', list = h => '<div class="sl-l">' + h + '</div>';
  const TABS = { song: 'เพลง', fx: 'เสียงลุ้น', mel: 'เครื่องทำนอง', per: 'เครื่องจังหวะ' };
  A.V.sounds = function () {
    if (!T()) return { title: 'คลังเสียง', body: '<div class="empty">หน้านี้สำหรับครู</div>', back: '#/home' };
    const tb = A.UI.slTab || 'song'; let h = '<div class="sl-t"><div class="seg">' + Object.keys(TABS).map(k => '<button class="' + (tb === k ? 'on' : '') + '" data-act="slTab" data-v="' + k + '">' + TABS[k] + '</button>').join('') + '</div>' + '<button class="btn sl-x' + (NOW ? ' gold' : '') + '" data-act="slStop">■ หยุด</button>' + '</div>';
    if (tb === 'song') { const L = clubSongs();
      h += card('เพลงเทศกาล', '', list(C.SONGS.map((s, n) => item('slSong', 'data-n="' + n + '"', 's' + n, s.n, s.d + (s.x ? ' · ปลดล็อกเมื่อเก็บกระดิ่งครบ' : ''))).join('')));
      h += card('โน้ตเพลงของชมรม (' + L.length + ')', L.length ? 'เล่นจากโน้ตในคลังความรู้ พร้อมฉิ่งและหน้าทับที่จดไว้' : '', L.length ? '<label class="sl-s">บรรเลงด้วย <select class="in" id="slIns">' + A.opt([['ranad', 'ระนาดเอก'], ['khong', 'ฆ้องวงใหญ่'], ['thum', 'ระนาดทุ้ม'], ['khlui', 'ขลุ่ยเพียงออ'], ['sor', 'ซอด้วง']], INS) + '</select></label>' + list(L.map(x => item('slClub', 'data-id="' + esc(x[0]) + '"', 'c' + x[0], x[1].title || 'เพลง', x[1].by ? 'จดโดย ' + x[1].by : 'โน้ตของชมรม')).join('')) : '<div class="muted">ยังไม่มีโน้ตเพลงในคลังความรู้</div>');
      h += card('ไฟล์บันทึกเสียงวง', '', list(FILES.map((f, n) => item('slFile', 'data-n="' + n + '"', 'm' + n, f[1], 'ไฟล์ที่ใช้ในเกมกลอง')).join('')));
    } else if (tb === 'fx') h += card('เสียงลุ้นของหน้าจับของขวัญ', 'เสียงที่วนจะเล่นไปจนกว่าจะกดหยุด', list(FXS.map(x => item('slFx', 'data-k="' + x[0] + '"', 'f' + x[0], x[1], x[2])).join('')));
    else if (tb === 'mel') h += MEL.map(x => { const n = NOTES[x[0]]; return card(esc(x[1]), esc(x[2]), '<div class="sl-p">' + n.map((a, k) => '<button data-act="slHit" data-m="' + x[0] + '" data-n="' + k + '">' + a + '</button>').join('') + '</div>' + '<button class="btn sm ' + (NOW === 'r' + x[0] ? '' : 'ghost') + '" data-act="slRun" data-k="' + x[0] + '" style="margin-top:10px">' + (NOW === 'r' + x[0] ? '■ หยุด' : '▶ ไล่เสียงทั้งหมด') + '</button>'); }).join('');
    else h += PER.map((x, p) => card(esc(x[0]), esc(x[1]), '<div class="sl-p w">' + x[2].map((a, k) => '<button data-act="slHit" data-p="' + p + '" data-n="' + k + '">' + a[0] + '</button>').join('') + '</div>')).join('');
    return { title: 'คลังเสียงและคลังเพลง', body: h, back: '#/manage' };
  };
  /* ป้ายโน้ตแสดงได้ก่อนโหลดไฟล์เสียง */
  const NOTES = { ranad: seq(-7, 13, nm), thum: seq(-9, 7, nm), khong: seq(-2, 13, nm), khongS: seq(3, 20, nm), khlui: seq(3, 17, nm), sor: seq(7, 21, nm), sorou: seq(-4, 4, nm), pinae: seq(1, 14, k => k), harp: seq(1, 10, k => 'สาย ' + k) };
  A.MANAGE.push(() => T() ? '<section class="card"><div class="lb">คลังเสียงและคลังเพลง</div><div class="row" style="gap:10px"><div class="grow muted">ฟังทดสอบเพลง เสียงลุ้น และเสียงเครื่องดนตรีทุกชิ้นในแอป</div><a class="btn gold" href="#/sounds">เปิดฟัง</a></div></section>' : '');
  const st = document.createElement('style'); st.textContent = '.sl-t{display:flex;align-items:center;gap:10px;padding:8px 0;overflow-x:auto}.sl-t .seg{flex:none}.sl-t .seg button{padding:0 12px;white-space:nowrap}.sl-x{position:fixed;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:85}@media(min-width:900px){.sl-x{bottom:18px}}.sl-l{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px}.sl-s{display:flex;align-items:center;gap:8px;margin-bottom:10px}.sl-s .in{width:auto}.sl-p{display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:6px}.sl-p.w{grid-template-columns:repeat(auto-fill,minmax(104px,1fr))}.sl-p button{min-height:48px;padding:4px 6px;border:1px solid var(--gold-d);border-radius:10px;background:var(--plum-l);color:var(--plum);font:inherit;font-weight:600;cursor:pointer;touch-action:manipulation}.sl-p button:active{background:var(--plum);color:#fff}'; document.head.appendChild(st);
})();
