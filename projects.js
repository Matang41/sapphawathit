/* ============================================================
   projects.js — โครงการเก็บเงิน/สั่งทำของ (เช่น เสื้อชมรม เข็มที่ระลึก) ใช้ซ้ำได้ทุกโครงการ
   หลัก: สมาชิกทุกคนอยู่ในรายชื่อโดยอัตโนมัติ · ครูยกเว้นได้พร้อมเหตุผล · นักเรียนยืนยันตัวเลือกได้ครั้งเดียว
        การรับเงินบันทึกพร้อมหลักฐาน แก้จำนวนไม่ได้ (ผิดให้ยกเลิกพร้อมเหตุผล) · ปิดโครงการ → ออกใบรับเงินรวม 1 ใบ
   ข้อมูล: proj/{pid} (ตั้งค่า) · projp/{pid}/{pk} (รายบุคคล) · projpay/{pid}/{pk}/{tid} (การรับเงิน) · projslip/{pid}/{pk}/{tid} (ภาพหลักฐาน)
           pk = เลขประจำตัวนักเรียน หรือ x… สำหรับบุคคลภายนอก
   ============================================================ */
(function () {
  'use strict';
  const M = window.MC, B = window.B, A = window.APP;
  const { $, esc, toast, modal, money } = M; const { ic, chip, fld, opt } = A;
  A.ICON.shirt = '<path d="M8 4L3 7l2 4 3-1v10h8V10l3 1 2-4-5-3c-.6 1.5-2.2 2.5-4 2.5S8.6 5.5 8 4z"/>';
  const st = document.createElement('style');
  st.textContent = '.pj-week-hero{background:linear-gradient(135deg,#5E3650,#76506B);color:#fff}.pj-week-hero .bal{color:#fff}.pj-week-pills{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.pj-week-pills span{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.22);border-radius:999px;padding:6px 10px;font-size:.8rem}.pj-week-row,.pj-week-ledger{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid var(--line)}.pj-week-ledger:first-of-type{border-top:0}.pj-week-amount{display:grid;justify-items:end;gap:5px}.pj-week-settings-head{display:flex;gap:12px;align-items:center;margin-bottom:12px}.pj-week-icon{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;background:#5E3650;color:#fff;font-size:22px}.pj-week-pause-list{margin:14px 0;padding:12px;border:1px solid var(--line);border-radius:12px}.pj-week-pause-item{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid var(--line);font-size:.88rem}.pj-week-pay{min-height:48px;font-size:1rem}.pj-week-status{display:flex;gap:5px;flex-wrap:wrap;margin-top:7px}.pj-week-status span{font-size:.72rem;padding:3px 7px;border-radius:8px;border:1px solid var(--line)}.pj-week-status .is-paid{background:#e8f5ed;color:#17643b}.pj-week-status .is-pending{background:#fff5df;color:#805500}.pj-week-status .is-partial{background:#f1edfb;color:#5e3650}.pj-week-status .is-unpaid{background:#fff0ef;color:#9b3029}' + '.pj-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin-bottom:12px}.pj-k>div{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 12px}.pj-k b{display:block;font-family:var(--head);font-size:1.3rem;color:var(--plum)}.pj-k span{font-size:.8rem;color:var(--mut)}' +
    '.pj-ed{display:grid;gap:6px;margin-bottom:8px}.pj-ed .r{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.pj-ed .r .in{min-width:0;flex:1 1 80px}.pj-ed .r .w2{flex:2 1 140px}.pj-ed label.ck{display:flex;gap:4px;align-items:center;font-size:.85rem;white-space:nowrap}' +
    '.pj-slip{max-width:100%;border-radius:10px;border:1px solid var(--line);margin-top:8px}.pj-pay{display:flex;gap:10px;align-items:flex-start;border-top:1px solid var(--line);padding:10px 0}.pj-pay:first-child{border-top:0}';
  document.head.appendChild(st);

  const P = { tab: 'sum', q: '', f: 'all' };
  const EX = { help: 'ครูช่วยออกค่าใช้จ่าย', have: 'มีของแล้ว', out: 'ไม่ร่วมโครงการ' };
  const PLAN = { inst: 'ผ่อนชำระ', later: 'จ่ายภายหลัง', help: 'ครูช่วยบางส่วน' };
  const KIND = { teacher: 'ครู / บุคลากร', alumni: 'ศิษย์เก่า', guest: 'บุคคลทั่วไป' };
  const T = () => A.teacher(), me = () => A.sid();
  const isoDate = ts => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
  const weekKey = ts => { const d = new Date(ts), day = (d.getDay()+6)%7; d.setDate(d.getDate()-day); d.setHours(0,0,0,0); return isoDate(d.getTime()); };
  const dateMs = iso => { const a=String(iso||'').split('-').map(Number); return a.length===3 ? new Date(a[0],a[1]-1,a[2]).getTime() : NaN; };
  const addDays = (iso,n) => { const d=new Date(dateMs(iso)); d.setDate(d.getDate()+n); return isoDate(d.getTime()); };
  function weeklyPeriods(p, through) {
    const start=p.weeklyStart||A.todayISO(), today=through||A.todayISO(), end=p.weeklyEnd&&p.weeklyEnd<today?p.weeklyEnd:today;
    if(!Number.isFinite(dateMs(start))||end<start) return [];
    let monday=weekKey(dateMs(start)), out=[]; const pauses=Array.isArray(p.pauseRanges)?p.pauseRanges:[];
    for(let guard=0;monday<=weekKey(dateMs(end))&&guard<600;guard++,monday=addDays(monday,7)){
      if(addDays(monday,6)<start||monday>end) continue;
      if(pauses.some(r=>r&&r.from&&monday>=r.from&&(!r.to||monday<=r.to))) continue;
      out.push(monday);
    } return out;
  }
  function weeklyPaused(p) { const today=A.todayISO(), ranges=Array.isArray(p.pauseRanges)?p.pauseRanges:[]; return ranges.some(r=>r&&r.from&&!r.to&&today>=r.from || r&&r.from&&r.to&&today>=r.from&&today<=r.to); }
  function weeklyDue(p) { return weeklyPeriods(p).length*(+p.weeklyAmount||0); }
  function weekAllocForPayment(p,s,pk,amount) {
    const paid={}; pays(s,pk).filter(x=>x.st!=='void').forEach(x=>{ if(x.alloc) Object.keys(x.alloc).forEach(k=>paid[k]=(paid[k]||0)+(+x.alloc[k]||0)); else if(x.weekKey) paid[x.weekKey]=(paid[x.weekKey]||0)+(+x.amt||0); });
    let left=amount,alloc={}; weeklyPeriods(p).forEach(k=>{const due=Math.max(0,(+p.weeklyAmount||0)-(paid[k]||0)),take=Math.min(left,due);if(take>0){alloc[k]=Math.round(take*100)/100;left=Math.round((left-take)*100)/100;}}); return {alloc,left};
  }
  function weeklyStatusForPerson(p,s,pk) {
    const periods=weeklyPeriods(p),due=+p.weeklyAmount||0,rows={};
    periods.forEach((k,i)=>rows[k]={key:k,no:i+1,paid:0,pending:0,due});
    /* รายการเก่าที่ไม่มี alloc ต้องจัดยอดย้อนหลังไปยังรอบค้างที่เก่าที่สุดตามลำดับรับเงินจริง */
    pays(s,pk).filter(x=>x.st==='ok'||x.st==='pending').forEach(x=>{
      const field=x.st==='ok'?'paid':'pending',keys=x.alloc&&typeof x.alloc==='object'?Object.keys(x.alloc):[];
      if(keys.length){keys.forEach(k=>{if(rows[k])rows[k][field]+=(+x.alloc[k]||0);});return;}
      let left=+x.amt||0;
      periods.forEach(k=>{if(left<=0.009)return;const r=rows[k],take=Math.min(left,Math.max(0,due-r.paid-r.pending));if(take>0){r[field]+=take;left=Math.round((left-take)*100)/100;}});
    });
    return periods.map(k=>{const r=rows[k],paid=r.paid,pending=r.pending,left=Math.max(0,r.due-paid-pending);return Object.assign({},r,{left,state:paid>=r.due?'paid':paid+pending>=r.due?'pending':paid>0||pending>0?'partial':'unpaid'});});
  }
  function weeklyTotals(p,s) {
    const out={};
    Object.keys(s.pay||{}).forEach(pk=>pays(s,pk).filter(x=>x.st==='ok').forEach(x=>{
      /* บัญชีรายรับจัดตามสัปดาห์ที่ได้รับเงินจริง ไม่ใช่สัปดาห์ที่นำไปหักยอดค้าง */
      const k=x.weekKey||weekKey(x.at||Date.now());
      out[k]=out[k]||{amount:0,count:0,people:{},holding:{held:0,transferred:0,combined:0}};
      out[k].amount+=+x.amt||0; out[k].count++; out[k].people[pk]=1; const h=['held','transferred','combined'].includes(x.holding)?x.holding:'held'; out[k].holding[h]+=+x.amt||0;
    }));
    return out;
  }
  const cid = () => M.C.club.id;
  /* proj* ไม่อยู่ใน CLUB_ROOTS ของ backend จึงต้องใช้เส้นทางเต็มของชมรม (ขึ้นต้นด้วย /) */
  const CP = () => '/c/' + cid() + '/';

  A.SUBS.push({ key: 'proj', path: () => CP() + 'proj' });
  const projs = () => Object.keys(A.D.proj || {}).map(id => Object.assign({ id }, A.D.proj[id])).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const pj = id => { const p = (A.D.proj || {})[id]; return p ? Object.assign({ id }, p) : null; };
  const arr = v => Array.isArray(v) ? v.filter(Boolean) : Object.keys(v || {}).map(k => v[k]).filter(Boolean);
  const items = p => Object.keys(p.items || {}).map(id => Object.assign({ id }, p.items[id])).sort((a, b) => (a.o || 0) - (b.o || 0));
  const can = (p, k) => T() || (!!me() && !!((p.staff || {})[me()] || {})[k]) || (k === 'pay' && A.is('treasurer'));
  const staff = p => can(p, 'pay') || can(p, 'form');

  /* ---------- สมัครรับข้อมูลรายโครงการ (ทีมงานเห็นทุกคน · นักเรียนเห็นของตัวเอง) ---------- */
  const S = {};
  function data(p) {
    const full = staff(p), key = cid() + '|' + (full ? '*' : me());
    let s = S[p.id];
    if (s && s.key !== key) { s.offs.forEach(f => f()); s = null; }
    if (!s) {
      s = S[p.id] = { key, pp: {}, pay: {}, ok: { pp: 0, pay: 0 }, offs: [] };
      const sub = (k, path) => s.offs.push(B.on(path, v => { s[k] = full ? (v || {}) : (v ? { [me()]: v } : {}); s.ok[k] = 1; A.rerender(); }, e => { s.ok[k] = 1; console.warn('read ' + path, e && e.code); }));
      const tail = full ? '' : '/' + me();
      if (full || me()) { sub('pp', CP() + 'projp/' + p.id + tail); sub('pay', CP() + 'projpay/' + p.id + tail); }
    }
    return s;
  }

  /* ---------- คำนวณ ---------- */
  const sizes = p => arr(p.sizes);
  const fields = p => arr(p.fields);
  const sizeAdd = (p, s) => +((sizes(p).find(x => x.s === s) || {}).add) || 0;
  const pays = (s, pk) => Object.keys((s.pay || {})[pk] || {}).map(id => Object.assign({ id }, s.pay[pk][id])).sort((a, b) => (a.at || 0) - (b.at || 0));
  function qtyOf(it, r) { const o = ((r.self || {}).ord || {})[it.id]; if (it.req) return Math.max(1, +o || 1); return +o || 0; }
  function lines(p, r) {
    if (r.ex && r.ex.why !== 'help') return [];
    return items(p).map(it => { const q = qtyOf(it, r), unit = (+it.price || 0) + (it.sized ? sizeAdd(p, r.size) : 0); return { it, q, unit, sum: q * unit }; }).filter(l => l.q > 0);
  }
  function calc(p, s, pk) {
    const r = (s.pp || {})[pk] || {}, ls = lines(p, r), gross = ls.reduce((a, l) => a + l.sum, 0); let due = r.ex ? 0 : gross;
    const ps = pays(s, pk), paid = ps.filter(x => x.st === 'ok').reduce((a, x) => a + (+x.amt || 0), 0), pend = ps.filter(x => x.st === 'pending').reduce((a, x) => a + (+x.amt || 0), 0);
    if (p.kind === 'weekly' && !r.ex) due = weeklyDue(p);
    const left = Math.max(0, Math.round((due - paid) * 100) / 100), conf = !!r.self, out = !!(r.ex && r.ex.why !== 'help');
    const stt = out ? ['ยกเว้น · ' + EX[r.ex.why], 'line'] : r.ex ? ['ครูช่วยออก', 'blue'] : due > 0 && paid >= due ? ['จ่ายครบ', 'ok'] : pend > 0 ? ['รอตรวจสลิป', 'gold'] : paid > 0 ? ['ค้าง ' + money(left), 'gold'] : ['ยังไม่จ่าย', 'bad'];
    return { r, ls, gross, due, paid, pend, left, conf, out, stt, ps };
  }
  /* รายชื่อ: สมาชิกปัจจุบันทุกคน + คนนอกที่เพิ่มไว้ */
  function people(p, s) {
    const mem = A.activeSids().sort(A.byClass).map(pk => ({ pk, name: A.fullName(A.members()[pk]), sub: A.cls(A.members()[pk]), mem: 1 }));
    const ext = Object.keys(s.pp || {}).filter(k => k[0] === 'x' && s.pp[k].info).map(pk => ({ pk, name: s.pp[pk].info.name, sub: KIND[s.pp[pk].info.kind] || 'บุคคลภายนอก' }));
    return mem.concat(ext.sort((a, b) => a.name.localeCompare(b.name, 'th')));
  }
  function suggest(p, m) {
    const ch = +((m || {}).chest) || 0; if (!ch) return null;
    const need = ch + (p.ease === undefined ? 2 : +p.ease || 0), list = sizes(p).filter(x => +x.chest > 0).sort((a, b) => a.chest - b.chest);
    let z = list.find(x => +x.chest >= need) || list[list.length - 1]; if (!z) return null;
    const ln = +((m || {}).len) || 0; if (ln && +z.len && +z.len < ln) { const y = list.find(x => +x.chest >= +z.chest && +x.len >= ln); if (y) z = y; }
    return z.s;
  }

  /* ---------- เมนู ---------- */
  const pendAll = () => projs().filter(p => p.status === 'open' && can(p, 'pay')).reduce((n, p) => { const s = data(p); return n + Object.keys(s.pay || {}).reduce((a, pk) => a + pays(s, pk).filter(x => x.st === 'pending').length, 0); }, 0);
  A.NAVS.push({ id: 'proj', label: 'โครงการและการเงิน', icon: 'wallet', order: 62, match: ['pj'], show: () => T() || projs().some(p => p.status === 'open' || staff(p)), badge: () => pendAll() });
  A.TODO.push(() => { const n = pendAll(); return n ? { n, label: 'สลิปรอตรวจในโครงการ', href: '#/proj' } : null; });
  A.HOME.push({ order: 58, html: () => {
    if (T() || !me()) return '';
    return projs().filter(p => p.status === 'open').map(p => {
      const s = data(p); if (!s.ok.pp) return ''; const c = calc(p, s, me()); if (c.out) return '';
      return '<a class="card rowcard" href="#/pj/' + esc(p.id) + '"><div class="grow"><div class="lb" style="margin:0">' + ic('shirt', 18) + ' ' + esc(p.name) + '</div>' +
        (c.r.ex ? '<div class="muted">ครูช่วยออกค่าใช้จ่ายให้แล้ว</div>' : '<div class="num">' + (c.left > 0 ? 'ค้าง ' + money(c.left) + ' บาท' : 'จ่ายครบแล้ว') + '</div>') +
        '</div>' + (!c.conf && fields(p).some(f => f.who === 'student') || (!c.conf && items(p).some(i => i.extra || !i.req)) ? chip('ยังไม่ยืนยันตัวเลือก', 'bad') : chip(c.stt[0], c.stt[1])) + '</a>';
    }).join('');
  } });

  /* ---------- หน้า: รายการโครงการ ---------- */
  A.V.proj = function () {
    const l = projs().filter(p => T() || p.status === 'open' || staff(p));
    let b = T() ? '<div class="row wrap" style="margin-bottom:14px"><button class="btn gold" data-act="pjNew">' + ic('plus', 18) + 'สร้างโครงการ</button></div>' : '';
    b += l.map(p => {
      const s = data(p); let sub = '';
      if (staff(p) && s.ok.pp) { const ps = people(p, s).map(x => calc(p, s, x.pk)).filter(c => !c.out); sub = 'เก็บแล้ว ' + money(ps.reduce((a, c) => a + c.paid, 0)) + ' บาท · ครบ ' + ps.filter(c => c.due > 0 && c.left <= 0).length + '/' + ps.length + ' คน'; }
      else if (s.ok.pp && me()) { const c = calc(p, s, me()); sub = c.out ? 'ยกเว้น' : c.left > 0 ? 'ค้าง ' + money(c.left) + ' บาท' : 'จ่ายครบแล้ว'; }
      return '<a class="card rowcard" href="#/pj/' + esc(p.id) + '"><div class="grow"><b>' + esc(p.name) + '</b><div class="muted">' + esc(sub || (p.desc || '')) + (p.deadline ? ' · ปิดรับ ' + esc(A.dTH(p.deadline, 'short')) : '') + '</div></div>' + (p.status === 'open' ? chip('เปิดอยู่', 'ok') : chip('ปิดแล้ว', 'line')) + '</a>';
    }).join('') || '<div class="empty">ยังไม่มีโครงการ</div>';
    return { title: 'ระบบโครงการและการจัดเก็บเงิน', body: b };
  };

  /* ---------- หน้า: โครงการเดียว ---------- */
  A.V.pj = function (pid) {
    const p = pj(pid); if (!p) return { title: 'ไม่พบโครงการ', body: '<div class="empty">ไม่พบโครงการนี้</div>', back: '#/proj' };
    const s = data(p);
    if (!s.ok.pp || !s.ok.pay) return { title: p.name, body: '<div class="empty">กำลังโหลด…</div>', back: '#/proj' };
    return { title: p.name, body: staff(p) ? staffView(p, s) : studentView(p, s), back: '#/proj' };
  };

  function studentView(p, s) {
    const c = calc(p, s, me()), open = p.status === 'open';
    if (p.kind === 'weekly') return weeklyStudentView(p,s);
    let b = '<section class="card hero"><div class="hero-sub">' + esc(p.name) + (p.deadline ? ' · ปิดรับ ' + esc(A.dTH(p.deadline, 'short')) : '') + '</div>';
    if (c.out) return b + '<div class="bal" style="font-size:1.4rem">' + esc(EX[c.r.ex.why]) + '</div><div class="hero-sub">' + esc(c.r.ex.note || 'ครูบันทึกไว้แล้ว') + '</div></section>';
    b += '<div class="bal">' + money(c.left) + '</div><div class="hero-sub">บาท ที่ต้องชำระเพิ่ม · ยอดทั้งหมด ' + money(c.due) + ' · จ่ายแล้ว ' + money(c.paid) + (c.pend ? ' · รอตรวจ ' + money(c.pend) : '') + '</div></section>';
    if (p.desc) b += '<div class="note">' + esc(p.desc) + '</div>';
    b += '<section class="card"><div class="lb">' + (p.kind === 'weekly' ? 'รายละเอียดการเก็บเงิน' : 'รายการของฉัน') + '</div>' + (p.kind === 'weekly' ? '<div class="row"><span class="grow">ค่าบำรุงชมรม</span><b>' + money(p.weeklyAmount) + ' บาท / สัปดาห์</b></div><div class="muted">เริ่มเก็บ ' + esc(A.dTH(p.weeklyStart,'short')) + (p.weeklyEnd ? ' · สิ้นสุด ' + esc(A.dTH(p.weeklyEnd,'short')) : '') + '</div>' : (c.ls.map(l => '<div class="row"><span class="grow">' + esc(l.it.name) + (l.it.sized ? ' · ไซซ์ ' + esc(c.r.size || 'รอวัดตัว') : '') + ' × ' + l.q + '</span><b>' + money(l.sum) + '</b></div>').join('') || '<div class="muted">ไม่มีรายการ</div>')) +
      (items(p).some(i => i.sized) && !c.r.size ? '<div class="muted" style="margin-top:6px">ราคาอาจเพิ่มตามไซซ์ หลังทีมงานวัดตัวแล้ว</div>' : '') + (c.r.ex ? '<div class="note">ครูช่วยออกค่าใช้จ่ายให้ ไม่ต้องจ่าย</div>' : '') + '</section>';
    const sf = fields(p).filter(f => f.who === 'student'), opts = items(p).filter(i => i.extra || !i.req);
    if (sf.length || opts.length) {
      b += '<section class="card"><div class="lb">ตัวเลือกของฉัน</div>';
      if (c.conf) b += sf.map(f => '<div class="row"><span class="grow muted">' + esc(f.label) + '</span><b>' + esc((c.r.self.opt || {})[f.id] || '-') + '</b></div>').join('') + '<div class="muted" style="margin-top:6px">ยืนยันแล้วเมื่อ ' + esc(M.thDate(c.r.self.at)) + ' · ต้องการเปลี่ยนให้แจ้งครู</div>';
      else b += open ? '<div class="note warn">ยังไม่ได้ยืนยันตัวเลือก — ยืนยันได้ครั้งเดียว ตรวจให้ดีก่อนกด</div><button class="btn gold block" data-act="pjSelf" data-p="' + esc(p.id) + '" data-k="' + esc(me()) + '">เลือกและยืนยัน</button>' : '<div class="muted">โครงการปิดรับแล้ว</div>';
      b += '</section>';
    }
    const mf = fields(p).filter(f => f.who !== 'student');
    if (mf.length || items(p).some(i => i.sized)) b += '<section class="card"><div class="lb">ขนาดตัว (' + esc(p.unit || 'นิ้ว') + ')</div>' + mf.map(f => '<div class="row"><span class="grow muted">' + esc(f.label) + '</span><b>' + esc(((c.r.m || {})[f.id]) || '-') + '</b></div>').join('') +
      '<div class="row"><span class="grow muted">ไซซ์</span><b>' + esc(c.r.size || 'ยังไม่กำหนด') + '</b></div>' + (p.selfMeasure && open ? '<button class="btn ghost block" style="margin-top:8px" data-act="pjForm" data-p="' + esc(p.id) + '" data-k="' + esc(me()) + '">กรอกขนาดตัวเอง</button>' : '') + '</section>';
    b += '<section class="card"><div class="lb">การชำระเงิน</div>' + (c.ps.map(payRow).join('') || '<div class="muted">ยังไม่มีรายการ</div>') +
      (open && c.left > 0 && !c.r.ex ? '<button class="btn gold block" style="margin-top:10px" data-act="pjPay" data-p="' + esc(p.id) + '" data-k="' + esc(me()) + '">แนบสลิปโอนเงิน</button>' : '') + '</section>';
    if (!c.r.ex && c.left > 0) b += '<div class="note">' + (c.r.plan ? 'แผนการชำระ: <b>' + esc(PLAN[c.r.plan.kind] || '') + '</b> ' + esc(c.r.plan.note || '') + '<br>' : '') + 'มีปัญหาเรื่องค่าใช้จ่าย แจ้งครูเป็นการส่วนตัวได้ที่ <a href="#/griev">ร้องทุกข์ (ครูเห็นคนเดียว)</a> ผ่อนชำระหรือขอความช่วยเหลือได้</div>';
    return b;
  }
  function weeklyStudentView(p,s) {
    const c=calc(p,s,me()), paused=weeklyPaused(p), active=weeklyPeriods(p), currentNo=active.indexOf(weekKey(Date.now()))+1;
    let b='<section class="card hero pj-week-hero"><div class="hero-sub">เงินบำรุงชมรม · '+esc(p.name)+'</div><div class="bal">'+money(c.left)+'</div><div class="hero-sub">บาทที่ยังต้องชำระ</div><div class="pj-week-pills"><span>'+active.length+' รอบที่ต้องชำระ</span><span>'+money(c.paid)+' บาทที่จ่ายแล้ว</span></div></section>';
    b+='<section class="card"><div class="lb">รอบเก็บเงินของฉัน</div><div class="pj-week-row"><span>อัตราเก็บ</span><b>'+money(p.weeklyAmount)+' บาท / สัปดาห์</b></div><div class="pj-week-row"><span>เริ่มเก็บ</span><b>'+esc(A.dTH(p.weeklyStart,'short'))+'</b></div><div class="pj-week-row"><span>สัปดาห์ปัจจุบัน</span><b>'+(currentNo>0?'สัปดาห์ที่ '+currentNo:'ยังไม่เปิดรอบ')+'</b></div>';
    if(paused)b+='<div class="note warn">ขณะนี้หยุดเก็บเงินชั่วคราว ระบบจะไม่นับรอบในช่วงที่หยุด</div>';
    if(p.weeklyEnd)b+='<div class="muted">สิ้นสุดโครงการ '+esc(A.dTH(p.weeklyEnd,'short'))+'</div>';
    b+='</section><section class="card"><div class="lb">ประวัติการชำระ</div>'+(c.ps.slice().reverse().map(payRow).join('')||'<div class="muted">ยังไม่มีรายการชำระเงิน</div>')+'</section>';
    if(p.status==='open'&&!paused&&c.left>c.pend&&!c.r.ex)b+='<button class="btn gold block pj-week-pay" data-act="pjPay" data-p="'+esc(p.id)+'" data-k="'+esc(me())+'">ชำระเงิน / แนบสลิป</button>';
    else if(p.status!=='open')b+='<div class="note">โครงการปิดรับชำระแล้ว</div>';
    else if(!paused&&c.left<=c.pend&&c.pend>0)b+='<div class="note warn">ส่งหลักฐานแล้ว '+money(c.pend)+' บาท กำลังรอครูตรวจสอบ</div>'; else if(!paused&&c.left<=0)b+='<div class="note">ยอดชำระครบแล้ว ขอบคุณครับ!</div>';
    if(c.pend)b+='<div class="muted" style="margin-top:8px">มีรายการ '+money(c.pend)+' บาทที่กำลังรอตรวจสอบ</div>';
    return b;
  }

  function payRow(x) {
    const S2 = { ok: ['รับเงินแล้ว', 'ok'], pending: ['รอตรวจ', 'gold'], void: ['ยกเลิก', 'line'] }[x.st] || ['-', ''];
    return '<div class="pj-pay"><div class="grow"><b>' + money(x.amt) + ' บาท</b> ' + chip(S2[0], S2[1]) + '<div class="muted">' + esc(new Date(x.at).toLocaleString('th-TH',{dateStyle:'medium',timeStyle:'short'})) + ' · ' + esc(x.method || '') + (x.holding ? ' · ' + esc(({held:'แยกเก็บ',transferred:'โอนเข้าบัญชีชมรม',combined:'รวมเงินส่วนกลาง',pending:'รอตรวจสอบ'})[x.holding]||x.holding) : '') + ' · บันทึกโดย ' + esc((x.by || {}).name || '') + (x.vby ? ' · ตรวจโดย ' + esc(x.vby) : '') + (x.note ? ' · ' + esc(x.note) : '') + (x.st === 'void' ? ' · เหตุผล: ' + esc(x.voidWhy || '') : '') + '</div></div>' +
      (x.slip ? '<button class="btn ghost sm" data-act="pjSlip" data-t="' + esc(x.id) + '">หลักฐาน</button>' : '') + '</div>';
  }

  function staffView(p, s) {
    const ppl = people(p, s), cs = {}; ppl.forEach(x => cs[x.pk] = calc(p, s, x.pk));
    const inn = ppl.filter(x => !cs[x.pk].out), open = p.status === 'open';
    const tabs = [['sum', 'ภาพรวม'], ['ppl', 'รายชื่อ'], ['ord', p.kind === 'weekly' ? 'รอบเก็บเงิน' : 'สรุปสั่งร้าน']].concat(T() ? [['set', 'ตั้งค่า']] : [['me', 'ของฉัน']]);
    if (!tabs.some(t => t[0] === P.tab)) P.tab = 'sum';
    let b = '<div class="tabs" role="tablist">' + tabs.map(t => '<button role="tab" aria-selected="' + (P.tab === t[0]) + '" class="' + (P.tab === t[0] ? 'on' : '') + '" data-act="pjTab" data-t="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
    if (p.kind==='weekly' && T() && open) b += '<div class="note '+(weeklyPaused(p)?'warn':'')+'">'+(weeklyPaused(p)?'หยุดเก็บเงินชั่วคราว':'กำลังเปิดรับเงินรายสัปดาห์')+' <button class="btn ghost sm" data-act="pjPause" data-p="'+esc(p.id)+'">เพิ่ม/จัดการช่วงหยุด</button>'+((p.pauseRanges||[]).some(r=>r&&r.from&&!r.to)?'<button class="btn ghost sm" data-act="pjResume" data-p="'+esc(p.id)+'">กลับมาเก็บเงิน</button>':'')+'</div>';
    if (!open) b += '<div class="note">โครงการปิดแล้ว' + (p.ledgerNo ? ' · ออกใบรับเงินรวมเลขที่ ' + esc(p.ledgerNo) + ' ในบัญชีชมรมแล้ว' : '') + '</div>';
    if (P.tab === 'sum') {
      const sm = k => inn.reduce((a, x) => a + cs[x.pk][k], 0), full = inn.filter(x => cs[x.pk].due > 0 && cs[x.pk].left <= 0).length;
      const pendN = inn.reduce((a, x) => a + cs[x.pk].ps.filter(y => y.st === 'pending').length, 0), noConf = inn.filter(x => x.mem && !cs[x.pk].conf).length, noSize = items(p).some(i => i.sized) ? inn.filter(x => !cs[x.pk].r.size).length : 0;
      b += '<div class="pj-k"><div><b>' + inn.length + '</b><span>คนในโครงการ</span></div><div><b>' + full + '</b><span>จ่ายครบ</span></div><div><b>' + money(sm('paid')) + '</b><span>เก็บแล้ว (บาท)</span></div><div><b>' + money(sm('left')) + '</b><span>ค้างรวม (บาท)</span></div>' +
        '<div><b>' + pendN + '</b><span>สลิปรอตรวจ</span></div>' + (p.kind === 'weekly' ? '' : '<div><b>' + noConf + '</b><span>ยังไม่ยืนยันตัวเลือก</span></div>' + (items(p).some(i => i.sized) ? '<div><b>' + noSize + '</b><span>ยังไม่มีไซซ์</span></div>' : '')) + '</div>';
      b += '<section class="card"><div class="lb">' + (p.kind === 'weekly' ? 'อัตราเก็บเงิน' : 'ราคา') + '</div>' + (p.kind === 'weekly' ? '<div class="row"><span class="grow">ค่าบำรุงชมรมต่อสัปดาห์</span><b>' + money(p.weeklyAmount) + ' บาท</b></div><div class="muted">เริ่ม ' + esc(A.dTH(p.weeklyStart,'short')) + (p.weeklyEnd ? ' · สิ้นสุด ' + esc(A.dTH(p.weeklyEnd,'short')) : '') + '</div>' : items(p).map(i => '<div class="row"><span class="grow">' + esc(i.name) + (i.req ? '' : ' (ไม่บังคับ)') + '</span><b>' + money(i.price) + ' บาท</b></div>').join('')) +
        (sizes(p).some(z => +z.add) ? '<div class="muted">บวกเพิ่มตามไซซ์: ' + esc(sizes(p).filter(z => +z.add).map(z => z.s + ' +' + z.add).join(' · ')) + '</div>' : '') + (p.desc ? '<div class="muted" style="margin-top:6px">' + esc(p.desc) + '</div>' : '') + '</section>';
      b += '<div class="row wrap" style="margin-bottom:14px">' + (T() && open ? (p.kind === 'weekly' ? '<button class="btn" data-act="pjRemind" data-p="' + esc(p.id) + '" data-w="pay">' + ic('bell', 18) + 'เตือนคนค้างชำระ</button>' : '<button class="btn" data-act="pjRemind" data-p="' + esc(p.id) + '" data-w="conf">' + ic('bell', 18) + 'เตือนคนยังไม่ยืนยัน</button><button class="btn" data-act="pjRemind" data-p="' + esc(p.id) + '" data-w="pay">' + ic('bell', 18) + 'เตือนคนค้างจ่าย</button>') : '') +
        '<button class="btn ghost" data-act="pjExport" data-p="' + esc(p.id) + '" data-w="status">' + ic('down', 18) + 'ส่งออกสถานะการจ่าย</button>' + (T() && open ? '<button class="btn danger" data-act="pjClose" data-p="' + esc(p.id) + '">ปิดโครงการ</button>' : '') + '</div>';
    } else if (P.tab === 'ppl') {
      const F = p.kind === 'weekly' ? [['all','ทั้งหมด'],['unpaid','ค้างชำระ'],['pend','รอตรวจ'],['ex','ยกเว้น']] : [['all', 'ทั้งหมด'], ['unpaid', 'ค้างจ่าย'], ['pend', 'รอตรวจ'], ['conf', 'ยังไม่ยืนยัน'], ['nosize', 'ไม่มีไซซ์'], ['ex', 'ยกเว้น']];
      const ok = x => { const c = cs[x.pk]; switch (P.f) { case 'unpaid': return !c.r.ex && c.left > 0; case 'pend': return c.pend > 0; case 'conf': return x.mem && !c.out && !c.conf; case 'nosize': return !c.out && !c.r.size; case 'ex': return !!c.r.ex; default: return true; } };
      const q = P.q.trim(), l = ppl.filter(ok).filter(x => !q || (x.name + ' ' + x.pk + ' ' + x.sub).includes(q));
      b += '<div class="row wrap" style="margin-bottom:10px"><input class="in" style="flex:1 1 100%" id="pjq" placeholder="ค้นหาชื่อ / เลขประจำตัว" value="' + esc(P.q) + '"><select class="in" data-pjf style="max-width:180px">' + opt(F, P.f) + '</select>' + (open && staff(p) ? '<button class="btn" data-act="pjAddX" data-p="' + esc(p.id) + '">' + ic('plus', 18) + 'เพิ่มคนนอก</button>' : '') + '</div>';
      b += '<section class="card" id="pjlist">' + (l.map(x => { const c = cs[x.pk]; const weeks=p.kind==='weekly'?weeklyStatusForPerson(p,s,x.pk):[]; const strip=p.kind==='weekly'?'<span class="pj-week-status">'+weeks.map(w=>'<span class="'+(w.state==='paid'?'is-paid':w.state==='pending'?'is-pending':w.state==='partial'?'is-partial':'is-unpaid')+'">'+(w.state==='paid'?'จ่ายแล้ว':w.state==='pending'?'รอตรวจ':w.state==='partial'?'จ่ายบางส่วน':'ยังไม่จ่าย')+' สัปดาห์ '+w.no+'</span>').join('')+'</span>':''; return '<button class="txr" data-act="pjPerson" data-p="' + esc(p.id) + '" data-k="' + esc(x.pk) + '"><span class="grow"><b>' + esc(x.name) + '</b><span class="muted">' + esc(x.sub) + (c.r.size ? ' · ไซซ์ ' + c.r.size : '') + (x.mem && !c.out ? (c.conf ? ' · ยืนยันแล้ว' : ' · ยังไม่ยืนยัน') : '') + '</span><span>' + chip(c.stt[0], c.stt[1]) + (c.r.plan ? ' ' + chip(PLAN[c.r.plan.kind], 'plum') : '') + '</span>'+strip+'</span><span style="white-space:nowrap;font-weight:600;font-size:.9rem;color:var(--plum)">' + money(c.paid) + '<br><span class="muted" style="font-weight:400">จาก ' + money(c.due) + '</span></span></button>'; }).join('') || '<div class="empty">ไม่พบรายชื่อ</div>') + '</section>';
    } else if (P.tab === 'ord') {
      if (p.kind === 'weekly') { const wt=weeklyTotals(p,s), ks=Array.from(new Set(weeklyPeriods(p).concat(Object.keys(wt)))).sort().reverse(); b += '<section class="card"><div class="lb">รอบเก็บเงินและยอดรับจริง</div>' + (ks.map(k=>{const v=wt[k]||{amount:0,count:0,people:{}}, posted=p.weeklyLedger&&p.weeklyLedger[k];return '<div class="pj-week-ledger"><div class="grow"><b>'+(weeklyPeriods(p).indexOf(k)>=0?'สัปดาห์ที่ '+(weeklyPeriods(p).indexOf(k)+1):'รอบย้อนหลัง')+' · เริ่ม '+esc(A.dTH(k,'short'))+'</b><div class="muted">'+(v.count||0)+' รายการ · '+Object.keys(v.people||{}).length+' คน</div></div><div class="pj-week-amount"><b>'+money(v.amount||0)+' บาท</b><span class="muted">เป้าหมาย '+money(inn.length*(+p.weeklyAmount||0))+' · '+(inn.length?Math.round((v.amount||0)/(inn.length*(+p.weeklyAmount||0))*100):0)+'% ของยอดรอบ</span>'+(posted?'<span class="chip">ลงบัญชีแล้ว '+esc(posted.ledgerNo||'')+'</span>':v.amount>0&&(addDays(k,6)<A.todayISO()||p.weeklyEnd&&p.weeklyEnd<=A.todayISO())?'<button class="btn gold sm" data-act="pjWeekLedger" data-p="'+esc(p.id)+'" data-week="'+esc(k)+'">ส่งเข้าการเงิน</button>':v.amount>0?'<span class="muted">รอสิ้นสุดรอบ</span>':'<span class="muted">ยังไม่มีรับเงิน</span>')+'</div></div>';}).join('')||'<div class="muted">ยังไม่มีรอบเก็บเงิน</div>')+'<div class="note">ยอดรับเงินจริงจะนับเฉพาะรายการที่ครูหรือเหรัญญิกยืนยันแล้ว · หนึ่งรอบสร้างใบรับเงินได้หนึ่งใบ</div></section>'; } else { const o = order(p, s, inn);
      b += '<section class="card"><div class="lb">จำนวนที่ต้องสั่ง</div><div class="tw"><table class="tb"><thead><tr><th>รายการ</th><th>แยกตาม</th><th>จำนวน</th></tr></thead><tbody>' + o.rows.map(r => '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td><b>' + r[2] + '</b></td></tr>').join('') + '</tbody></table></div>' +
        (o.miss ? '<div class="note warn">ยังไม่มีไซซ์ ' + o.miss + ' คน (นับเป็น “ไม่ระบุ”)</div>' : '') + '</section>';
      if (o.names.length) b += '<section class="card"><div class="lb">ข้อความที่ต้องปัก/สกรีน (' + o.names.length + ')</div><div class="muted">' + o.names.map(n => esc(n[1]) + ' — ' + esc(n[2])).join('<br>') + '</div></section>';
      b += '<button class="btn ghost" data-act="pjExport" data-p="' + esc(p.id) + '" data-w="order">' + ic('down', 18) + 'ส่งออกใบสั่งร้าน</button>'; }
    } else if (P.tab === 'me') b += studentView(p, s);
    else b += settingsHTML(p);
    return b;
  }
  function order(p, s, inn) {
    const ch = fields(p).filter(f => f.type === 'choice'), tx = fields(p).filter(f => f.type === 'text' && f.who === 'student'), cnt = {}, names = []; let miss = 0;
    inn.forEach(x => {
      const c = calc(p, s, x.pk), op = (c.r.self || {}).opt || {};
      if (c.ls.some(l => l.it.sized) && !c.r.size) miss++;
      c.ls.forEach(l => { const key = l.it.name + '|' + (l.it.sized ? 'ไซซ์ ' + (c.r.size || 'ไม่ระบุ') + ch.map(f => ' · ' + (op[f.id] || '-')).join('') : '-'); cnt[key] = (cnt[key] || 0) + l.q; });
      tx.forEach(f => { if (op[f.id]) names.push([x.pk, x.name, op[f.id]]); });
    });
    const ord = sizes(p).map(z => z.s), rk = k => { const m = /ไซซ์ (\S+)/.exec(k); const i = m ? ord.indexOf(m[1]) : -1; return i < 0 ? 99 : i; };
    const rows = Object.keys(cnt).sort((a, b) => a.split('|')[0].localeCompare(b.split('|')[0], 'th') || rk(a) - rk(b) || a.localeCompare(b, 'th')).map(k => [k.split('|')[0], k.split('|')[1], cnt[k]]);
    return { rows, names, miss };
  }

  /* ---------- ตั้งค่า (ครู) ---------- */
  const rowItem = (i = {}) => '<div class="r" data-row="it"><input class="in w2" data-f="name" placeholder="ชื่อรายการ" value="' + esc(i.name || '') + '"><input class="in" data-f="price" inputmode="decimal" placeholder="ราคา" value="' + esc(i.price === undefined ? '' : i.price) + '">' +
    '<label class="ck"><input type="checkbox" data-f="sized"' + (i.sized ? ' checked' : '') + '>มีไซซ์</label><label class="ck"><input type="checkbox" data-f="req"' + (i.req ? ' checked' : '') + '>ทุกคนได้</label><label class="ck"><input type="checkbox" data-f="extra"' + (i.extra ? ' checked' : '') + '>สั่งเพิ่มได้</label><input type="hidden" data-f="id" value="' + esc(i.id || '') + '"><button type="button" class="btn ghost sm" data-del>✕</button></div>';
  const rowSize = (z = {}) => '<div class="r" data-row="sz"><input class="in" data-f="s" placeholder="ไซซ์" value="' + esc(z.s || '') + '"><input class="in" data-f="chest" inputmode="decimal" placeholder="รอบอกเสื้อ" value="' + esc(z.chest || '') + '"><input class="in" data-f="len" inputmode="decimal" placeholder="ยาว" value="' + esc(z.len || '') + '"><input class="in" data-f="add" inputmode="decimal" placeholder="+บาท" value="' + esc(z.add || '') + '"><button type="button" class="btn ghost sm" data-del>✕</button></div>';
  const rowField = (f = {}) => '<div class="r" data-row="fd"><input class="in w2" data-f="label" placeholder="ชื่อช่อง เช่น รอบอก" value="' + esc(f.label || '') + '"><select class="in" data-f="type">' + opt([['num', 'ตัวเลข'], ['choice', 'ตัวเลือก'], ['text', 'ข้อความ']], f.type || 'num') + '</select><input class="in w2" data-f="opts" placeholder="ตัวเลือก คั่นด้วย ," value="' + esc((f.opts || []).join(',')) + '">' +
    '<select class="in" data-f="who">' + opt([['staff', 'ทีมงานกรอก'], ['student', 'นักเรียนเลือกเอง']], f.who || 'staff') + '</select><input type="hidden" data-f="id" value="' + esc(f.id || '') + '"><button type="button" class="btn ghost sm" data-del>✕</button></div>';
  function weeklySettingsHTML(p) {
    const pauses=Array.isArray(p.pauseRanges)?p.pauseRanges:[];
    return '<form class="form card pj-week-settings" id="pjset" data-p="'+esc(p.id)+'">'+
      '<div class="pj-week-settings-head"><span class="pj-week-icon">♫</span><div><b>ตั้งค่าการเก็บเงินรายสัปดาห์</b><div class="muted">ตั้งค่าเพียงไม่กี่รายการ ระบบจัดรอบให้เอง</div></div></div>'+
      fld('ชื่อโครงการ','<input class="in" name="name" required value="'+esc(p.name||'')+'">')+
      fld('รายละเอียดที่นักเรียนเห็น','<textarea class="in" name="desc" rows="2">'+esc(p.desc||'')+'</textarea>')+
      '<div class="g2">'+fld('เก็บสัปดาห์ละ (บาท)','<input class="in" name="weeklyAmount" type="number" min="1" step="0.01" required value="'+esc(p.weeklyAmount||'')+'">')+
      fld('เริ่มนับตั้งแต่','<input class="in" name="weeklyStart" type="date" required value="'+esc(p.weeklyStart||A.todayISO())+'">')+'</div>'+
      fld('วันสิ้นสุดโครงการ (ไม่บังคับ)','<input class="in" name="weeklyEnd" type="date" value="'+esc(p.weeklyEnd||'')+'">')+
      '<div class="pj-week-pause-list"><b>ช่วงหยุดเก็บเงิน / ปิดเทอม</b>'+(pauses.map((r,i)=>'<div class="pj-week-pause-item"><span>'+esc(A.dTH(r.from,'short'))+' – '+esc(r.to?A.dTH(r.to,'short'):'ยังไม่กำหนดวันกลับมา')+(r.note?' · '+esc(r.note):'')+'</span><button type="button" class="btn ghost sm danger" data-pause-del="'+i+'">ลบ</button></div>').join('')||'<div class="muted">ยังไม่มีช่วงหยุดเก็บเงิน</div>')+'</div>'+
      fld('สถานะโครงการ','<select class="in" name="status">'+opt([['open','เปิดโครงการ'],['closed','ปิดโครงการ']],p.status||'open')+'</select>')+
      '<div class="note">ระบบนับรอบวันจันทร์–อาทิตย์ และไม่นับรอบที่วันจันทร์อยู่ในช่วงหยุดเก็บเงิน</div><div class="note bad" id="pj-err" hidden></div>'+
      '<div class="row"><button class="btn gold grow">บันทึกการตั้งค่า</button><button type="button" class="btn ghost" data-act="pjPause" data-p="'+esc(p.id)+'">เพิ่มช่วงหยุดเก็บ</button></div>'+
      '<div class="row"><button type="button" class="btn ghost danger" data-act="pjDel" data-p="'+esc(p.id)+'">ลบโครงการ</button></div></form>';
  }
  function settingsHTML(p) {
    if (p.kind === 'weekly') return weeklySettingsHTML(p);
    const st = p.staff || {}, sids = A.activeSids().sort(A.byClass);
    return '<form class="form card" id="pjset" data-p="' + esc(p.id) + '">' + fld('ชื่อโครงการ', '<input class="in" name="name" required value="' + esc(p.name || '') + '">') + fld('รายละเอียด / วิธีโอนเงิน', '<textarea class="in" name="desc" rows="3">' + esc(p.desc || '') + '</textarea>') +
      '<div class="g3">' + fld('รูปแบบโครงการ', '<select class="in" name="kind">' + opt([['standard','โครงการทั่วไป / เสื้อ'],['weekly','เก็บเงินรายสัปดาห์']], p.kind || 'standard') + '</select>') + fld('ยอดเก็บต่อสัปดาห์ (บาท)', '<input class="in" name="weeklyAmount" type="number" min="0" step="0.01" value="' + esc(p.weeklyAmount || 0) + '">') + fld('เริ่มเก็บวันที่', '<input class="in" type="date" name="weeklyStart" value="' + esc(p.weeklyStart || A.todayISO()) + '">') + '</div><div class="g3">' + fld('สิ้นสุดการเก็บ (ไม่บังคับ)', '<input class="in" type="date" name="weeklyEnd" value="' + esc(p.weeklyEnd || '') + '">') + fld('ปิดรับวันที่', '<input class="in" type="date" name="deadline" value="' + esc(p.deadline || '') + '">') + fld('หน่วยวัด', '<select class="in" name="unit">' + opt([['นิ้ว','นิ้ว'],['ซม.','ซม.']], p.unit || 'นิ้ว') + '</select>') + fld('เผื่อรอบอก', '<input class="in" name="ease" inputmode="decimal" value="' + esc(p.ease === undefined ? 2 : p.ease) + '">') + '</div>' +
      '<label class="ck" style="display:flex;gap:8px;margin:6px 0 12px"><input type="checkbox" name="selfMeasure"' + (p.selfMeasure ? ' checked' : '') + '>ให้นักเรียนกรอกขนาดตัวเองได้</label>' +
      '<div class="lb">รายการและราคา</div><div class="pj-ed" data-list="it">' + items(p).map(rowItem).join('') + '</div><button type="button" class="btn ghost sm" data-add="it">+ เพิ่มรายการ</button>' +
      '<div class="lb" style="margin-top:14px">ตารางไซซ์ (' + esc(p.unit || 'นิ้ว') + ')</div><div class="muted">ใส่ตามตารางของร้าน · “+บาท” = ราคาเพิ่มของไซซ์นั้น</div><div class="pj-ed" data-list="sz">' + sizes(p).map(rowSize).join('') + '</div><button type="button" class="btn ghost sm" data-add="sz">+ เพิ่มไซซ์</button>' +
      '<div class="lb" style="margin-top:14px">ช่องข้อมูลรายคน</div><div class="muted">ช่องชื่อ “รอบอก” และ “ความยาวเสื้อ” ใช้คำนวณไซซ์แนะนำ</div><div class="pj-ed" data-list="fd">' + fields(p).map(rowField).join('') + '</div><button type="button" class="btn ghost sm" data-add="fd">+ เพิ่มช่อง</button>' +
      '<div class="lb" style="margin-top:14px">ผู้ช่วยที่ครูมอบหมาย</div><div class="muted">เหรัญญิกรับเงินได้อยู่แล้ว · “รับเงิน” = บันทึก/ตรวจสลิป · “วัดตัว” = กรอกขนาดและไซซ์</div><div class="tw" style="max-height:320px;overflow:auto"><table class="tb"><thead><tr><th>ชื่อ</th><th>รับเงิน</th><th>วัดตัว</th></tr></thead><tbody>' +
      sids.map(k => '<tr><td>' + esc(A.fullName(A.members()[k])) + ' <span class="muted">' + esc(A.cls(A.members()[k])) + '</span></td><td><input type="checkbox" data-st="pay" data-s="' + esc(k) + '"' + ((st[k] || {}).pay ? ' checked' : '') + '></td><td><input type="checkbox" data-st="form" data-s="' + esc(k) + '"' + ((st[k] || {}).form ? ' checked' : '') + '></td></tr>').join('') + '</tbody></table></div>' +
      fld('สถานะ', '<select class="in" name="status">' + opt([['open', 'เปิดรับ'], ['closed', 'ปิดแล้ว']], p.status || 'open') + '</select>') +
      '<div class="note bad" id="pj-err" hidden></div><div class="row" style="margin-top:12px"><button class="btn gold grow">บันทึกการตั้งค่า</button></div><div class="row" style="margin-top:8px"><button type="button" class="btn ghost danger" data-act="pjDel" data-p="' + esc(p.id) + '">ลบโครงการ</button></div></form>';
  }
  document.addEventListener('click', e => {
    const f = e.target.closest('#pjset'); if (!f) return;
    const pd = e.target.closest('[data-pause-del]'); if (pd) { e.preventDefault(); const p=pj(f.dataset.p), ranges=(p.pauseRanges||[]).slice(); ranges.splice(+pd.dataset.pauseDel,1); A.W(B.update(CP()+'proj/'+p.id,{pauseRanges:ranges})); toast('ลบช่วงหยุดแล้ว'); return; }
    const a = e.target.closest('[data-add]'); if (a) { e.preventDefault(); f.querySelector('[data-list="' + a.dataset.add + '"]').insertAdjacentHTML('beforeend', { it: rowItem, sz: rowSize, fd: rowField }[a.dataset.add]()); return; }
    const d = e.target.closest('[data-del]'); if (d) { e.preventDefault(); d.closest('.r').remove(); }
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('#pjset'); if (!f) return; e.preventDefault();
    const p = pj(f.dataset.p); if (!p || !T()) return;
    const err = x => { const el = $('#pj-err', f); el.textContent = x; el.hidden = false; }, num = v => { v = String(v || '').replace(/,/g, '').trim(); return v === '' ? 0 : +v; };
    const fv = n => f.elements[n].value.trim();
    if (p.kind === 'weekly') { const amount=num(fv('weeklyAmount')),start=fv('weeklyStart'),end=fv('weeklyEnd'); if(!(amount>0)||!start||(end&&end<start))return err('ตรวจสอบจำนวนเงินและวันที่ให้ถูกต้อง'); const ch={name:fv('name'),desc:fv('desc'),kind:'weekly',weeklyAmount:amount,weeklyStart:start,weeklyEnd:end||'',status:fv('status')||'open'}; if(!ch.name)return err('ใส่ชื่อโครงการ'); A.W(B.update(CP()+'proj/'+p.id,ch)); A.log('proj.set','',ch.name); toast('บันทึกการตั้งค่าแล้ว'); return; }
    const rows = k => [...f.querySelectorAll('[data-row="' + k + '"]')].map(r => { const o = {}; r.querySelectorAll('[data-f]').forEach(i => o[i.dataset.f] = i.type === 'checkbox' ? i.checked : i.value.trim()); return o; });
    const it = {}; let bad = '';
    rows('it').filter(r => r.name).forEach((r, i) => { const pr = num(r.price); if (!(pr >= 0) || isNaN(pr)) bad = 'ราคาของ ' + r.name + ' ไม่ถูกต้อง'; it[r.id || 'i' + B.uid().slice(-6)] = { name: r.name, price: pr, sized: !!r.sized, req: !!r.req, extra: !!r.extra, o: i }; });
    if (bad) return err(bad); if (!Object.keys(it).length) return err('ต้องมีรายการอย่างน้อย 1 รายการ');
    const sz = rows('sz').filter(r => r.s).map(r => { const z = { s: r.s }; ['chest', 'len', 'add'].forEach(k => { if (num(r[k])) z[k] = num(r[k]); }); return z; });
    const fd = rows('fd').filter(r => r.label).map(r => { const o = { id: r.id || 'f' + B.uid().slice(-6), label: r.label, type: r.type, who: r.who }; if (r.type === 'choice') o.opts = r.opts.split(',').map(x => x.trim()).filter(Boolean); return o; });
    if (fd.some(x => x.type === 'choice' && !(x.opts || []).length)) return err('ช่องแบบตัวเลือกต้องใส่ตัวเลือกคั่นด้วย ,');
    const staffM = {}; f.querySelectorAll('[data-st]').forEach(c => { if (c.checked) { staffM[c.dataset.s] = staffM[c.dataset.s] || {}; staffM[c.dataset.s][c.dataset.st] = true; } });
    const ch = { name: fv('name'), desc: fv('desc'), deadline: fv('deadline'), kind: fv('kind') || 'standard', weeklyAmount: num(fv('weeklyAmount')), weeklyStart: fv('weeklyStart'), weeklyEnd: fv('weeklyEnd'), unit: fv('unit'), ease: num(fv('ease')), selfMeasure: f.elements.selfMeasure.checked, status: fv('status'), items: it, sizes: sz, fields: fd, staff: staffM };
    if (!ch.name) return err('ใส่ชื่อโครงการ'); if (ch.kind === 'weekly' && (!(ch.weeklyAmount > 0) || !ch.weeklyStart || (ch.weeklyEnd && ch.weeklyEnd < ch.weeklyStart))) return err('กำหนดจำนวนเงินรายสัปดาห์และช่วงวันที่ให้ถูกต้อง');
    A.W(B.update(CP() + 'proj/' + p.id, ch)); A.log('proj.set', '', ch.name); toast('บันทึกการตั้งค่าแล้ว');
  });
  document.addEventListener('input', e => { if (e.target.id === 'pjq') { P.q = e.target.value; const pos = e.target.selectionStart; A.rerender(); const q = $('#pjq'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (er) { /* ignore */ } } } });
  document.addEventListener('change', e => { if (e.target.matches && e.target.matches('[data-pjf]')) { P.f = e.target.value; A.rerender(); } });

  const TEMPLATE = () => ({
    name: 'เสื้อและเข็มที่ระลึก ' + A.year(), desc: 'โอนเงินแล้วแนบสลิปในแอป หรือจ่ายเงินสดกับเหรัญญิก', status: 'open', unit: 'นิ้ว', ease: 2, selfMeasure: false,
    items: { shirt: { name: 'เสื้อชมรม', price: 0, sized: true, req: true, extra: true, o: 0 }, pin: { name: 'เข็มที่ระลึก', price: 0, req: true, extra: true, o: 1 } },
    sizes: [{ s: 'SS', chest: 34, len: 25 }, { s: 'S', chest: 36, len: 26 }, { s: 'M', chest: 38, len: 27 }, { s: 'L', chest: 40, len: 28 }, { s: 'XL', chest: 42, len: 29 }, { s: '2XL', chest: 44, len: 30, add: 20 }, { s: '3XL', chest: 46, len: 31, add: 40 }, { s: '4XL', chest: 48, len: 32, add: 60 }],
    fields: [{ id: 'chest', label: 'รอบอก', type: 'num', who: 'staff' }, { id: 'shoulder', label: 'ไหล่', type: 'num', who: 'staff' }, { id: 'len', label: 'ความยาวเสื้อ', type: 'num', who: 'staff' },
      { id: 'sleeve', label: 'ทรงแขน', type: 'choice', opts: ['แขนสั้น', 'แขนยาว'], who: 'student' }, { id: 'emb', label: 'ชื่อที่จะปัก', type: 'text', who: 'student' }]
  });

  /* ---------- การกระทำ ---------- */
  Object.assign(A.ACT, {
    pjTab: d => { P.tab = d.t; A.rerender(); },
    pjResume: async d => { const p=pj(d.p); if(!p||!T()||p.kind!=='weekly')return; const today=A.todayISO(),ranges=(p.pauseRanges||[]).slice(); let i=-1; for(let n=ranges.length-1;n>=0;n--) if(ranges[n]&&ranges[n].from&&!ranges[n].to){i=n;break;} if(i<0)return toast('ไม่พบช่วงหยุดที่ยังไม่กำหนดวันกลับ'); if(today<=ranges[i].from)ranges.splice(i,1);else ranges[i]=Object.assign({},ranges[i],{to:addDays(today,-1),resumedAt:Date.now(),resumedBy:A.myName()}); A.W(B.update(CP()+'proj/'+p.id,{pauseRanges:ranges})); A.log('proj.resume','',p.name); toast('กลับมาเปิดรับเงินแล้ว'); },
    pjPause: async d => { const p=pj(d.p); if(!p||!T()||p.kind!=='weekly')return; const today=A.todayISO(),w=modal('<h3>หยุดเก็บเงินชั่วคราว</h3><form class="form">'+fld('หยุดตั้งแต่วันที่','<input class="in" type="date" id="wp-from" required value="'+today+'">')+fld('กลับมาเก็บวันที่ (เว้นว่างหากยังไม่ทราบ)','<input class="in" type="date" id="wp-to">')+fld('เหตุผล','<input class="in" id="wp-note" value="ปิดภาคเรียน">')+'<div class="note warn">ระบบจะไม่นับรอบสัปดาห์ที่วันจันทร์อยู่ในช่วงหยุด และนักเรียนจะไม่สามารถส่งสลิปในช่วงหยุดได้</div><div class="row"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button class="btn gold grow">ยืนยันหยุดเก็บ</button></div></form>',{sticky:true}); $('form',w).addEventListener('submit',e=>{e.preventDefault();const from=$('#wp-from',w).value,to=$('#wp-to',w).value,note=$('#wp-note',w).value.trim();if(!from||(to&&to<from))return toast('ตรวจสอบวันที่หยุดเก็บเงิน');const ranges=(p.pauseRanges||[]).concat([{from,to,note,by:A.myName(),at:Date.now()}]);A.W(B.update(CP()+'proj/'+p.id,{pauseRanges:ranges}));A.log('proj.pause','',p.name+' '+from+' '+to);w.remove();toast('บันทึกช่วงหยุดเก็บเงินแล้ว');}); },
    pjNew: async () => {
      if (!T()) return; const w = modal('<h3>สร้างโครงการ</h3><form class="form">' + fld('ชื่อโครงการ', '<input class="in" id="pn-n" required value="' + esc(TEMPLATE().name) + '">') + fld('เริ่มจากแบบ', '<select class="in" id="pn-t">' + opt([['shirt', 'โครงการเสื้อและเข็มที่ระลึก'], ['blank', 'โครงการเก็บเงินทั่วไป'], ['weekly', 'โครงการเก็บเงินรายสัปดาห์']], 'shirt') + '</select>') +
        '<div class="muted">สร้างแล้วไปที่แท็บ “ตั้งค่า” เพื่อใส่ราคา แก้ตารางไซซ์ตามร้าน และมอบหมายผู้ช่วย</div><div class="row" style="margin-top:14px"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button class="btn gold grow">สร้าง</button></div></form>', { sticky: true });
      $('form', w).addEventListener('submit', e => { e.preventDefault(); const id = 'p' + B.uid().slice(-8), t = $('#pn-t', w).value;
        const rec = t === 'shirt' ? TEMPLATE() : t === 'weekly' ? { kind: 'weekly', weeklyAmount: 20, weeklyStart: A.todayISO(), status: 'open', desc: 'เก็บเงินสมาชิกเป็นรายสัปดาห์ ระบบสรุปยอดรับจริงแยกตามสัปดาห์', unit: 'นิ้ว', ease: 2, items: { a: { name: 'เงินบำรุงชมรมรายสัปดาห์', price: 0, req: true, o: 0 } }, sizes: [], fields: [] } : { kind: 'standard', status: 'open', unit: 'นิ้ว', ease: 2, items: { a: { name: 'ค่าใช้จ่าย', price: 0, req: true, o: 0 } }, sizes: [], fields: [] };
        Object.assign(rec, { name: $('#pn-n', w).value.trim() || rec.name, createdAt: Date.now(), by: A.myName() }); A.W(B.set(CP() + 'proj/' + id, rec)); A.log('proj.new', '', rec.name); w.remove(); P.tab = 'set'; location.hash = '#/pj/' + id; });
    },
    pjDel: async d => { const p = pj(d.p); if (!p || !T()) return; const s = data(p); if (Object.keys(s.pay || {}).length) return toast('มีการรับเงินแล้ว ลบไม่ได้ ใช้ “ปิดโครงการ” แทน', 4000);
      if (!await M.confirmBox('ลบโครงการ', 'ลบ “' + esc(p.name) + '” และข้อมูลรายคนทั้งหมด?', 'ลบ', true)) return; A.W(B.remove(CP() + 'projp/' + p.id)); A.W(B.remove(CP() + 'proj/' + p.id)); location.hash = '#/proj'; },
    pjPerson: d => personModal(d.p, d.k),
    pjAddX: d => {
      const p = pj(d.p); if (!p) return; const w = modal('<h3>เพิ่มบุคคลภายนอก</h3><form class="form">' + fld('ชื่อ-สกุล', '<input class="in" id="x-n" required>') + fld('ประเภท', '<select class="in" id="x-k">' + opt(Object.keys(KIND).map(k => [k, KIND[k]])) + '</select>') +
        '<div class="muted">ใช้สำหรับครู ศิษย์เก่า หรือผู้ที่สั่งเพิ่มตามความสมัครใจ</div><div class="row" style="margin-top:14px"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button class="btn gold grow">เพิ่ม</button></div></form>', { sticky: true });
      $('form', w).addEventListener('submit', e => { e.preventDefault(); const n = $('#x-n', w).value.trim(); if (!n) return; const pk = 'x' + B.uid().slice(-9); A.W(B.set(CP() + 'projp/' + p.id + '/' + pk + '/info', { name: n, kind: $('#x-k', w).value, at: Date.now(), by: A.myName() })); w.remove(); setTimeout(() => personModal(p.id, pk), 300); });
    },
    pjSelf: d => selfModal(d.p, d.k),
    pjForm: d => formModal(d.p, d.k),
    pjPay: d => payModal(d.p, d.k),
    pjSlip: async (d, el) => {
      const r = A.route(), pid = el.dataset.p || r.arg, pk = el.dataset.k || me(), w = modal('<h3>หลักฐานการชำระ</h3><div id="sl" class="muted">กำลังโหลด…</div><button class="btn ghost block" data-close style="margin-top:12px">ปิด</button>', { center: true });
      try { const v = await B.get(CP() + 'projslip/' + pid + '/' + pk + '/' + d.t); $('#sl', w).innerHTML = v ? '<img class="pj-slip" src="' + esc(v) + '" alt="สลิป">' : 'ไม่พบภาพ'; } catch (er) { $('#sl', w).textContent = 'เปิดไม่ได้: ' + A.errTH(er); }
    },
    pjRemind: async d => {
      const p = pj(d.p); if (!p || !T() || !window.PUSH) return; const s = data(p);
      const to = people(p, s).filter(x => x.mem).filter(x => { const c = calc(p, s, x.pk); return d.w === 'conf' ? !c.out && !c.conf : !c.r.ex && c.left > 0; }).map(x => x.pk);
      if (!to.length) return toast('ไม่มีใครต้องเตือน');
      if (!await M.confirmBox('ส่งการแจ้งเตือน', 'ส่งถึง ' + to.length + ' คน', 'ส่ง')) return;
      PUSH.notify('msg', { to, title: p.name, body: d.w === 'conf' ? 'ยังไม่ได้ยืนยันตัวเลือก เข้าแอปเพื่อเลือกและยืนยันได้เลย' : 'ยังมียอดค้างชำระ ตรวจยอดและแนบสลิปได้ในแอป มีปัญหาแจ้งครูเป็นการส่วนตัวได้', url: '#/pj/' + p.id });
      A.log('proj.remind', '', p.name + ' ' + d.w + ' ' + to.length); toast('ส่งเข้าคิวแล้ว ' + to.length + ' คน');
    },
    pjExport: d => exportX(d.p, d.w),
    pjWeekLedger: async d => {
      const p=pj(d.p); if(!p||!T()||p.kind!=='weekly') return;
      if(A.STATUS.online===false) return toast('ต้องออนไลน์จึงจะลงบัญชีได้',4000);
      const s=data(p), wt=weeklyTotals(p,s)[d.week]; if(addDays(d.week,6)>=A.todayISO()&&!(p.weeklyEnd&&p.weeklyEnd<=A.todayISO())) return toast('รอให้สิ้นสุดรอบสัปดาห์ก่อน จึงจะส่งยอดเข้าการเงินได้'); if(!wt||!(wt.amount>0)) return toast('สัปดาห์นี้ยังไม่มียอดรับเงินที่ยืนยันแล้ว');
      const saved=(p.weeklyLedger||{})[d.week]; if(saved&&saved.ledgerId) return toast('สัปดาห์นี้ลงบัญชีแล้ว '+(saved.ledgerNo||''));
      if(!await M.confirmBox('ลงบัญชีรายรับประจำสัปดาห์','ยอดรับที่ยืนยันแล้ว <b>'+money(wt.amount)+' บาท</b> จาก '+Object.keys(wt.people).length+' คน จะถูกบันทึกเป็นใบรับเงินหนึ่งใบ','ลงบัญชี',true)) return;
      try {
        const y='y/'+A.year(), id='wk'+p.id+'_'+d.week.replace(/-/g,''), old=await B.get(y+'/ledger/'+id);
        let rec=old;
        if(!rec){ const no=await B.tx(y+'/counters/in',c=>(c||0)+1); rec={kind:'in',fundType:'weekly_savings',no:'ร.'+String(no).padStart(3,'0')+'/'+A.year(),date:(p.weeklyEnd&&p.weeklyEnd<addDays(d.week,6)?p.weeklyEnd:addDays(d.week,6)),amount:Math.round(wt.amount*100)/100,party:'สมาชิกชมรม '+Object.keys(wt.people).length+' คน',title:'เงินเก็บรายสัปดาห์ '+p.name+' · สัปดาห์เริ่ม '+A.dTH(d.week,'short'),cat:'เงินเก็บรายสัปดาห์',at:Date.now(),by:A.by(),status:'approved',approvedBy:A.myName(),approvedAt:Date.now(),fundType:'weekly_savings',fundStatus:(wt.holding.held>0&&(wt.holding.transferred>0||wt.holding.combined>0)?'mixed':wt.holding.transferred>0&&wt.holding.held===0&&wt.holding.combined===0?'transferred':wt.holding.combined>0&&wt.holding.held===0&&wt.holding.transferred===0?'combined':'held'),fundBreakdown:wt.holding,fundStatusAt:Date.now(),fundStatusBy:A.myName(),note:'สรุปยอดรับเงินจริงจากระบบโครงการ '+p.id+' ประจำสัปดาห์ '+d.week}; await B.direct('set',y+'/ledger/'+id,rec); } else if(rec.fundType!=='weekly_savings'){ rec=Object.assign({},rec,{fundType:'weekly_savings',cat:'เงินเก็บรายสัปดาห์',fundStatus:'held',fundBreakdown:wt.holding||{},fundStatusAt:Date.now(),fundStatusBy:A.myName()}); await B.direct('update',y+'/ledger/'+id,{fundType:rec.fundType,cat:rec.cat,fundStatus:rec.fundStatus,fundBreakdown:rec.fundBreakdown,fundStatusAt:rec.fundStatusAt,fundStatusBy:rec.fundStatusBy}); }
        await B.direct('set',CP()+'proj/'+p.id+'/weeklyLedger/'+d.week,{ledgerId:id,ledgerNo:rec.no,amount:rec.amount,postedAt:Date.now(),fundStatus:rec.fundStatus,fundBreakdown:rec.fundBreakdown||{},fundStatusAt:rec.fundStatusAt,fundStatusBy:rec.fundStatusBy});
        if(A.finPublish) A.finPublish(Object.assign({id},rec)); A.log('proj.weekLedger', '', p.name+' '+d.week+' '+money(rec.amount)); toast('ลงบัญชีรายสัปดาห์แล้ว · '+rec.no); A.rerender();
      } catch(er){ toast('ลงบัญชีไม่สำเร็จ: '+A.errTH(er),5000); }
    },
    pjClose: async d => {
      const p = pj(d.p); if (!p || !T()) return; const s = data(p);
      if (A.STATUS.online === false) return toast('ต้องออนไลน์จึงจะปิดโครงการได้', 4000);
      const ppl = people(p, s), all = ppl.map(x => calc(p, s, x.pk)), tot = Math.round(all.reduce((a, c) => a + c.paid, 0) * 100) / 100, pend = all.reduce((a, c) => a + c.pend, 0), n = all.filter(c => c.paid > 0).length;
      const weekly = p.kind === 'weekly', wt = weekly ? weeklyTotals(p, s) : {}, weeks = Object.keys(wt).filter(k => wt[k].amount > 0), missing = weekly ? weeks.filter(k => !(p.weeklyLedger || {})[k]?.ledgerId) : [];
      if (weekly && missing.length) return toast('ยังปิดไม่ได้ กรุณาลงบัญชีรายสัปดาห์ที่ยังค้าง ' + missing.length + ' สัปดาห์ก่อน เพื่อไม่ให้ยอดตกหล่นหรือบันทึกซ้ำ', 5000);
      const prompt = weekly
        ? 'ยอดรับเงินที่ตรวจแล้ว <b>' + money(tot) + ' บาท</b> ถูกแยกลงบัญชีรายสัปดาห์ครบ ' + weeks.length + ' สัปดาห์แล้ว' + (pend ? '<br><b>ยังมีสลิปรอตรวจ ' + money(pend) + ' บาท ซึ่งจะไม่นับรวม</b>' : '') + '<br>ระบบจะปิดรับข้อมูลโดยไม่ออกใบรับเงินรวมซ้ำ'
        : 'ยอดรับเงินที่ตรวจแล้ว <b>' + money(tot) + ' บาท</b> จาก ' + n + ' คน' + (pend ? '<br><b>ยังมีสลิปรอตรวจ ' + money(pend) + ' บาท ซึ่งจะไม่นับรวม</b>' : '') + '<br>ระบบจะออกใบรับเงินรวม 1 ใบในบัญชีชมรม และปิดรับข้อมูล';
      if (!await M.confirmBox('ปิดโครงการ', prompt, 'ปิดโครงการ', true)) return;
      try {
        const ch = { status: 'closed', closedAt: Date.now(), total: tot };
        if (!weekly && tot > 0) {
          const y = 'y/' + A.year(), no = await B.tx(y + '/counters/in', c => (c || 0) + 1), id = B.uid();
          const rec = { kind: 'in', no: 'ร.' + String(no).padStart(3, '0') + '/' + A.year(), date: A.todayISO(), amount: tot, party: 'สมาชิกและผู้ร่วมโครงการ ' + n + ' คน', title: 'เงินโครงการ ' + p.name, cat: 'กิจกรรม / โครงการ', at: Date.now(), by: A.by(), status: 'approved', approvedBy: A.myName(), approvedAt: Date.now(), note: 'สรุปจากระบบโครงการ ' + p.id };
          await B.direct('set', y + '/ledger/' + id, rec); if (A.finPublish) A.finPublish(Object.assign({ id }, rec)); Object.assign(ch, { ledgerId: id, ledgerNo: rec.no, ledgerYear: A.year() });
        }
        await B.direct('update', CP() + 'proj/' + p.id, ch); A.log('proj.close', '', p.name + ' ' + money(tot)); toast(weekly ? 'ปิดโครงการแล้ว · ใช้ใบรับเงินรายสัปดาห์เดิม' : ch.ledgerNo ? 'ปิดโครงการแล้ว · ออกใบรับเงิน ' + ch.ledgerNo : 'ปิดโครงการแล้ว', 5000);
      } catch (er) { toast('ปิดไม่สำเร็จ: ' + A.errTH(er), 5000); }
    }
  });

  /* ---------- หน้าต่างรายบุคคล (ทีมงาน) ---------- */
  function personModal(pid, pk) {
    const p = pj(pid); if (!p) return; const s = data(p), x = people(p, s).find(y => y.pk === pk) || { pk, name: pk, sub: '' }, c = calc(p, s, pk), open = p.status === 'open';
    const mf = fields(p).filter(f => f.who !== 'student'), sf = fields(p).filter(f => f.who === 'student'), sg = suggest(p, c.r.m);
    let h = '<h3>' + esc(x.name) + '</h3><div class="muted">' + esc(x.sub) + ' · ' + chip(c.stt[0], c.stt[1]) + '</div>';
    h += '<div class="pj-k" style="margin-top:10px"><div><b>' + money(c.due) + '</b><span>ยอดที่ต้องจ่าย</span></div><div><b>' + money(c.paid) + '</b><span>จ่ายแล้ว</span></div><div><b>' + money(c.left) + '</b><span>คงค้าง</span></div></div>';
    h += '<div class="lb">' + (p.kind === 'weekly' ? 'การเรียกเก็บรายสัปดาห์' : 'รายการ') + '</div>' + (p.kind === 'weekly' ? '<div class="row"><span class="grow">ค่าบำรุงชมรม</span><b>' + money(p.weeklyAmount) + ' บาท / สัปดาห์</b></div>' : (c.ls.map(l => '<div class="row"><span class="grow">' + esc(l.it.name) + ' × ' + l.q + (l.it.sized ? ' (' + esc(c.r.size || 'ไม่มีไซซ์') + ')' : '') + '</span><b>' + money(l.sum) + '</b></div>').join('') || '<div class="muted">-</div>'));
    h += '<div class="lb" style="margin-top:10px">ตัวเลือก</div>' + (c.conf ? sf.map(f => '<div class="row"><span class="grow muted">' + esc(f.label) + '</span><b>' + esc((c.r.self.opt || {})[f.id] || '-') + '</b></div>').join('') + '<div class="muted">ยืนยันแล้ว ' + esc(M.thDate(c.r.self.at)) + (c.r.self.by ? ' โดย ' + esc(c.r.self.by) : '') + '</div>' : '<div class="muted">ยังไม่ยืนยัน</div>') +
      ((T() || (pk[0] === 'x' && staff(p))) && open ? '<button class="btn ghost sm" data-act="pjSelf" data-p="' + esc(pid) + '" data-k="' + esc(pk) + '">' + (c.conf ? 'แก้ตัวเลือก (ครู)' : 'กรอกตัวเลือกแทน') + '</button>' : '');
    h += '<div class="lb" style="margin-top:10px">ขนาดตัว (' + esc(p.unit || 'นิ้ว') + ')</div>' + mf.map(f => '<div class="row"><span class="grow muted">' + esc(f.label) + '</span><b>' + esc((c.r.m || {})[f.id] || '-') + '</b></div>').join('') + '<div class="row"><span class="grow muted">ไซซ์</span><b>' + esc(c.r.size || '-') + '</b>' + (sg && sg !== c.r.size ? ' <span class="muted">แนะนำ ' + esc(sg) + '</span>' : '') + '</div>' +
      (can(p, 'form') && open ? '<button class="btn ghost sm" data-act="pjForm" data-p="' + esc(pid) + '" data-k="' + esc(pk) + '">บันทึกขนาด/ไซซ์</button>' : '');
    h += '<div class="lb" style="margin-top:10px">การรับเงิน</div><div data-pays>' + (c.ps.map(y => payRow(y).replace('data-act="pjSlip"', 'data-act="pjSlip" data-p="' + esc(pid) + '" data-k="' + esc(pk) + '"') + (can(p, 'pay') && y.st !== 'void' ? '<div class="row" style="justify-content:flex-end;margin:-4px 0 8px">' + (y.st === 'pending' ? '<button class="btn gold sm" data-ok="' + esc(y.id) + '">ยืนยันรับเงิน</button>' : '') + '<button class="btn ghost sm danger" data-void="' + esc(y.id) + '">ยกเลิก</button></div>' : '')).join('') || '<div class="muted">ยังไม่มีรายการ</div>') + '</div>' +
      (can(p, 'pay') && open ? '<button class="btn gold block" style="margin-top:8px" data-act="pjPay" data-p="' + esc(pid) + '" data-k="' + esc(pk) + '">บันทึกการรับเงิน</button>' : '');
    if (T()) h += '<div class="lb" style="margin-top:14px">ครูเท่านั้น</div><form class="form" id="pj-t"><div class="g3">' + fld('ยกเว้น', '<select class="in" id="t-ex">' + opt([['', 'ไม่ยกเว้น']].concat(Object.keys(EX).map(k => [k, EX[k]])), (c.r.ex || {}).why || '') + '</select>') + fld('แผนการชำระ', '<select class="in" id="t-pl">' + opt([['', 'ปกติ']].concat(Object.keys(PLAN).map(k => [k, PLAN[k]])), (c.r.plan || {}).kind || '') + '</select>') + '</div>' +
      fld('หมายเหตุ (นักเรียนเห็น)', '<input class="in" id="t-no" value="' + esc((c.r.ex || {}).note || (c.r.plan || {}).note || '') + '">') + '<button class="btn sm">บันทึก</button></form>';
    h += '<button class="btn ghost block" data-close style="margin-top:14px">ปิด</button>';
    const w = modal(h, { wide: true });
    w.addEventListener('click', async e => {
      const ok = e.target.closest('[data-ok]'), vd = e.target.closest('[data-void]');
      if (ok) { const pay=c.ps.find(z=>z.id===ok.dataset.ok)||{}, hm=modal('<h3>ยืนยันการรับเงิน</h3><form class="form">'+fld('เงินจำนวน '+money(pay.amt||0)+' บาท จัดเก็บไว้ที่ใด','<select class="in" id="v-h">'+opt([['held','แยกเก็บไว้ในเงินเก็บ'],['transferred','โอนเข้าบัญชีชมรม'],['combined','รวมกับเงินส่วนกลางชมรม']],pay.holding==='pending'?(pay.method==='โอนเงิน'?'transferred':'held'):(pay.holding|| (pay.method==='โอนเงิน'?'transferred':'held')) )+'</select>')+'<div class="note">การยืนยันจะบันทึกชื่อผู้ตรวจและวันเวลาพร้อมสถานะการจัดเก็บเงิน</div><div class="row"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button class="btn gold grow">ยืนยันรับเงิน</button></div></form>',{sticky:true}); $('form',hm).addEventListener('submit',async ev=>{ev.preventDefault();const vat=Date.now(),holding=$('#v-h',hm).value;try{await B.direct('update',CP()+'projpay/'+pid+'/'+pk+'/'+ok.dataset.ok,{st:'ok',vby:A.myName(),vat,holding,holdingAt:vat,holdingBy:A.myName()});A.log('proj.verify',pk,p.name);hm.remove();w.remove();toast('ยืนยันรับเงินแล้ว');}catch(er){toast('ไม่สำเร็จ: '+A.errTH(er),4000);}}); }
      if (vd) { const m = modal('<h3>ยกเลิกรายการรับเงิน</h3><form class="form">' + fld('เหตุผล (จำเป็น)', '<input class="in" id="v-r" required>') + '<div class="muted">รายการยังอยู่พร้อมสถานะ “ยกเลิก”</div><div class="row" style="margin-top:14px"><button type="button" class="btn ghost grow" data-close>ไม่ยกเลิก</button><button class="btn danger grow">ยกเลิกรายการ</button></div></form>', { center: true, sticky: true });
        $('form', m).addEventListener('submit', async ev => { ev.preventDefault(); const r = $('#v-r', m).value.trim(); if (!r) return; try { await B.direct('update', CP() + 'projpay/' + pid + '/' + pk + '/' + vd.dataset.void, { st: 'void', voidWhy: r, vby: A.myName(), vat: Date.now() }); A.log('proj.void', pk, p.name + ' ' + r); m.remove(); w.remove(); toast('ยกเลิกแล้ว'); } catch (er) { toast('ไม่สำเร็จ: ' + A.errTH(er), 4000); } }); }
    });
    const tf = $('#pj-t', w); if (tf) tf.addEventListener('submit', e => { e.preventDefault(); const ex = $('#t-ex', w).value, pl = $('#t-pl', w).value, no = $('#t-no', w).value.trim(), base = CP() + 'projp/' + pid + '/' + pk;
      A.W(ex ? B.set(base + '/ex', { why: ex, note: no, by: A.myName(), at: Date.now() }) : B.remove(base + '/ex')); A.W(pl ? B.set(base + '/plan', { kind: pl, note: no, at: Date.now() }) : B.remove(base + '/plan'));
      A.log('proj.ex', pk, p.name + ' ' + (ex || '-') + '/' + (pl || '-')); w.remove(); toast('บันทึกแล้ว'); });
  }

  /* ---------- ยืนยันตัวเลือก (นักเรียนครั้งเดียว · ครูแก้ได้) ---------- */
  function selfModal(pid, pk) {
    const p = pj(pid); if (!p || p.status !== 'open') return; const s = data(p), r = (s.pp || {})[pk] || {}, old = r.self || {}, mine = pk === me() && !T();
    if (mine && r.self) return toast('ยืนยันไปแล้ว ต้องการเปลี่ยนให้แจ้งครู');
    const its = items(p).filter(i => i.extra || !i.req), sf = fields(p).filter(f => f.who === 'student');
    const w = modal('<h3>เลือกและยืนยัน</h3><form class="form">' + its.map(i => fld(esc(i.name) + (i.req ? ' (จำนวนรวมของตัวเอง)' : ' (ไม่บังคับ)') + ' · ' + money(i.price) + ' บาท/ชิ้น', '<input class="in" type="number" min="' + (i.req ? 1 : 0) + '" max="20" data-q="' + esc(i.id) + '" value="' + esc((old.ord || {})[i.id] || (i.req ? 1 : 0)) + '">')).join('') +
      sf.map(f => fld(esc(f.label), f.type === 'choice' ? '<select class="in" data-o="' + esc(f.id) + '" required><option value="">— เลือก —</option>' + opt((f.opts || []).map(o => [o, o]), (old.opt || {})[f.id]) + '</select>' : '<input class="in" data-o="' + esc(f.id) + '" maxlength="40" value="' + esc((old.opt || {})[f.id] || '') + '">')).join('') +
      '<div class="note warn" id="sf-sum"></div><div class="row" style="margin-top:14px"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button class="btn gold grow">' + (mine ? 'ยืนยัน (แก้ไม่ได้)' : 'บันทึก') + '</button></div></form>', { sticky: true, wide: true });
    const read = () => { const ord = {}, op = {}; w.querySelectorAll('[data-q]').forEach(i => { const v = Math.max(0, Math.min(20, Math.floor(+i.value || 0))); if (v) ord[i.dataset.q] = v; }); w.querySelectorAll('[data-o]').forEach(i => { if (i.value.trim()) op[i.dataset.o] = i.value.trim(); }); return { ord, opt: op }; };
    const upd = () => { const v = read(), c = lines(p, Object.assign({}, r, { self: v })), t = c.reduce((a, l) => a + l.sum, 0); $('#sf-sum', w).textContent = 'รวม ' + c.map(l => l.it.name + ' ' + l.q).join(', ') + ' = ' + money(t) + ' บาท' + (items(p).some(i => i.sized) && !r.size ? ' (ยังไม่รวมค่าไซซ์ใหญ่ถ้ามี)' : ''); };
    w.addEventListener('input', upd); upd();
    $('form', w).addEventListener('submit', async e => { e.preventDefault(); const v = read(); v.at = Date.now(); v.by = A.myName();
      if (mine && !await M.confirmBox('ยืนยันตัวเลือก', 'ยืนยันแล้วจะแก้ไขเองไม่ได้ ต้องให้ครูแก้ให้', 'ยืนยัน')) return;
      try { await B.direct('set', CP() + 'projp/' + pid + '/' + pk + '/self', v); A.log('proj.self', pk, p.name); w.remove(); toast('บันทึกแล้ว'); } catch (er) { toast('ไม่สำเร็จ: ' + A.errTH(er), 4000); } });
  }

  /* ---------- บันทึกขนาดตัว ---------- */
  function formModal(pid, pk) {
    const p = pj(pid); if (!p) return; const s = data(p), r = (s.pp || {})[pk] || {}, mf = fields(p).filter(f => f.who !== 'student');
    const w = modal('<h3>ขนาดตัว (' + esc(p.unit || 'นิ้ว') + ')</h3><form class="form"><div class="g3">' + mf.map(f => fld(esc(f.label), f.type === 'choice' ? '<select class="in" data-m="' + esc(f.id) + '"><option value=""></option>' + opt((f.opts || []).map(o => [o, o]), (r.m || {})[f.id]) + '</select>' : '<input class="in" data-m="' + esc(f.id) + '"' + (f.type === 'num' ? ' inputmode="decimal"' : '') + ' value="' + esc((r.m || {})[f.id] || '') + '">')).join('') + '</div>' +
      (sizes(p).length ? fld('ไซซ์', '<select class="in" id="m-s"><option value="">— ยังไม่กำหนด —</option>' + opt(sizes(p).map(z => [z.s, z.s + (z.chest ? ' · อก ' + z.chest : '') + (z.len ? ' ยาว ' + z.len : '') + (+z.add ? ' · +' + z.add + ' บาท' : '')]), r.size) + '</select>', '<span id="m-sg"></span>') : '') +
      '<div class="row" style="margin-top:14px"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button class="btn gold grow">บันทึก</button></div></form>', { sticky: true, wide: true });
    const read = () => { const m = {}; w.querySelectorAll('[data-m]').forEach(i => { const v = i.value.trim(); if (v) m[i.dataset.m] = /^[0-9.]+$/.test(v) ? +v : v; }); return m; };
    const keyOf = re => (mf.find(f => re.test(f.label)) || {}).id;
    const upd = () => { const m = read(), sg = suggest(p, { chest: m[keyOf(/อก/)], len: m[keyOf(/ยาว/)] }), el = $('#m-sg', w); if (el) el.innerHTML = sg ? 'แนะนำ: <b>' + esc(sg) + '</b> <button type="button" class="btn ghost sm" id="m-use">ใช้ไซซ์นี้</button>' : ''; const u = $('#m-use', w); if (u) u.onclick = () => { $('#m-s', w).value = sg; }; };
    w.addEventListener('input', upd); upd();
    $('form', w).addEventListener('submit', async e => { e.preventDefault(); const m = read(), z = $('#m-s', w) ? $('#m-s', w).value : '', base = CP() + 'projp/' + pid + '/' + pk;
      try { await B.direct('set', base + '/m', Object.keys(m).length ? m : null); await B.direct('set', base + '/size', z || null); A.log('proj.form', pk, p.name); w.remove(); toast('บันทึกแล้ว'); } catch (er) { toast('ไม่สำเร็จ: ' + A.errTH(er), 4000); } });
  }

  /* ---------- รับเงิน / แนบสลิป ---------- */
  function payModal(pid, pk) {
    const p = pj(pid); if (!p) return; const s = data(p), c = calc(p, s, pk), stf = can(p, 'pay') && !(pk === me() && !T()); if(p.kind==='weekly'&&weeklyPaused(p))return toast('ขณะนี้หยุดรับเงินชั่วคราว');
    const w = modal('<h3>' + (stf ? 'บันทึกการเก็บเงิน' : 'ส่งหลักฐานการชำระ') + '</h3><form class="form">' + (p.kind==='weekly'?'<div class="note">ยอดค้างชำระ '+money(c.left)+' บาท · ระบบจะจัดสรรยอดไปยังรอบเก่าสุดให้อัตโนมัติ</div>':'')+'<div class="g3">' + fld('จำนวนเงิน (บาท)', '<input class="in" id="py-a" inputmode="decimal" required max="' + (p.kind==='weekly'?Math.max(0,c.left-c.pend):'') + '" value="' + (p.kind==='weekly'?Math.max(0,c.left-c.pend):c.left>0?c.left:'') + '">') +
      (stf ? fld('รับชำระโดย', '<select class="in" id="py-m">' + opt([['เงินสด','เงินสด'],['โอนเงิน','โอนเงิน']]) + '</select>') + fld('สถานะการจัดเก็บเงิน', '<select class="in" id="py-h">' + opt([['held','แยกเก็บไว้ในเงินเก็บ'],['transferred','โอนเข้าบัญชีชมรม'],['combined','รวมกับเงินส่วนกลางชมรม']]) + '</select>') : '') + '</div>' +
      fld('ภาพหลักฐาน' + (stf ? ' (ถ้ามี)' : ''), '<input class="in" type="file" accept="image/*" id="py-f"' + (stf ? '' : ' required') + '>') + fld('หมายเหตุ', '<input class="in" id="py-n" maxlength="120">') +
      '<div class="muted" id="py-t"></div><div class="note warn">' + (stf ? 'บันทึกแล้วแก้จำนวนไม่ได้ ผิดให้ยกเลิกแล้วบันทึกใหม่' : 'ส่งแล้วสถานะเป็น “รอตรวจ” จนกว่าครูหรือเหรัญญิกจะยืนยัน') + '</div><div class="note bad" id="py-e" hidden></div>' +
      '<div class="row" style="margin-top:14px"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button class="btn gold grow">บันทึก</button></div></form>', { sticky: true });
    const amt = () => { const v = $('#py-a', w).value.replace(/,/g, '').trim(); return /^[0-9]+(\.[0-9]{1,2})?$/.test(v) ? +v : NaN; };
    const showT = () => { const a = amt(); $('#py-t', w).textContent = a > 0 ? '( ' + M.bahtText(a) + ' )' : ''; }; $('#py-a', w).addEventListener('input', showT); showT();
    $('form', w).addEventListener('submit', async e => {
      e.preventDefault(); const er = x => { const el = $('#py-e', w); el.textContent = x; el.hidden = false; }, a = amt(), f = $('#py-f', w).files[0];
      if (!(a > 0) || a >= 100000) return er('จำนวนเงินไม่ถูกต้อง'); if (!stf && !f) return er('แนบภาพสลิปก่อน');
      const btn = $('button.gold', w); btn.disabled = true;
      try {
        const tid = B.uid(), at = Date.now(), rec = { amt: a, at, weekKey: weekKey(at), by: A.by(), st: stf ? 'ok' : 'pending', method: stf ? $('#py-m', w).value : 'โอนเงิน', holding: stf ? $('#py-h', w).value : 'pending' }, n = $('#py-n', w).value.trim(); if(p.kind==='weekly'){const wa=weekAllocForPayment(p,s,pk,a);if(wa.left>0.009){btn.disabled=false;return er('ยอดเกินยอดค้างชำระ กรุณาตรวจสอบยอดอีกครั้ง');}rec.alloc=wa.alloc;rec.weekKey=Object.keys(wa.alloc)[0]||weekKey(at);} if (n) rec.note = n; if (stf) { rec.vby = A.myName(); rec.vat = Date.now(); rec.holdingAt = rec.vat; rec.holdingBy = A.myName(); }
        if (f) { const img = await M.fileToImage(f, 900, 0.55); await B.direct('set', CP() + 'projslip/' + pid + '/' + pk + '/' + tid, img); rec.slip = true; }
        await B.direct('set', CP() + 'projpay/' + pid + '/' + pk + '/' + tid, rec); A.log('proj.pay', pk, p.name + ' ' + money(a));
        if (!stf && window.PUSH) PUSH.notify('tx', { ref: 'สลิป ' + money(a) + ' บ. · ' + p.name });
        w.remove(); toast(stf ? 'บันทึกการรับเงินแล้ว' : 'ส่งสลิปแล้ว รอตรวจ');
      } catch (x) { btn.disabled = false; er('บันทึกไม่สำเร็จ: ' + A.errTH(x)); }
    });
  }

  /* ---------- ส่งออก ---------- */
  function exportX(pid, what) {
    const p = pj(pid); if (!p) return; const s = data(p), ppl = people(p, s);
    let head, rows, widths, al, title;
    if (what === 'order') { const o = order(p, s, ppl.filter(x => !calc(p, s, x.pk).out)); title = 'ใบสั่งร้าน ' + p.name; head = ['รายการ', 'ไซซ์ / ตัวเลือก', 'จำนวน']; rows = o.rows.map(r => [r[0], r[1], String(r[2])]).concat(o.names.length ? [['', 'ข้อความปัก/สกรีน', '']].concat(o.names.map(n => ['', n[1] + ' — ' + n[2], ''])) : []); widths = [30, 55, 15]; al = ['', '', 'c']; }
    else { const mf = fields(p).filter(f => f.who !== 'student'), sf = fields(p).filter(f => f.who === 'student'); title = 'สถานะการชำระ ' + p.name; head = ['ที่', 'ชื่อ-สกุล', 'ชั้น/ประเภท', 'ไซซ์', 'ตัวเลือก', 'ยอด', 'จ่ายแล้ว', 'สถานะ'];
      rows = ppl.map((x, i) => { const c = calc(p, s, x.pk), op = (c.r.self || {}).opt || {}; return [String(i + 1), x.name, x.sub, c.r.size || '-', sf.map(f => op[f.id]).filter(Boolean).join(' / ') + (mf.length && c.r.m ? ' [' + mf.map(f => f.label + ' ' + (c.r.m[f.id] || '-')).join(', ') + ']' : ''), money(c.due), money(c.paid), c.stt[0]]; });
      widths = [5, 22, 11, 7, 25, 9, 9, 12]; al = ['c', '', 'c', 'c', '', 'r', 'r', 'c']; }
    const sub = M.C.club.full + ' · ข้อมูล ณ ' + M.thDate(Date.now()), name = M.safeName(title);
    const w = modal('<h3>ส่งออก</h3><div class="xlist"><button class="xbtn" data-x="pdf"><b>PDF</b><span>พิมพ์ / ส่งในแชท</span></button><button class="xbtn" data-x="docx"><b>DOCX</b><span>เปิดแก้ต่อใน Word</span></button></div><div class="muted" id="x-msg" style="margin-top:10px"></div><button class="btn ghost block" data-close style="margin-top:12px">ปิด</button>', { center: true });
    w.addEventListener('click', async e => { const b = e.target.closest('[data-x]'); if (!b) return; const msg = $('#x-msg', w); msg.textContent = 'กำลังสร้างไฟล์ …';
      try { if (b.dataset.x === 'docx') await M.saveBlob(M.docxTable({ title, lines: [sub], head, rows, widths, align: al.map(a => a === 'c' ? 'center' : a === 'r' ? 'right' : 'left'), footer: ['', 'พัฒนาโดย นายนนทพัทธ์ วงค์มูล © 2026'] }), name + '.docx');
        else await M.exportPDF(A.tablePages(title, sub, head, rows, { widths, align: al, foot: 'ข้อมูล ณ ' + M.thDate(Date.now()) + ' ·' }), name + '.pdf'); msg.textContent = 'เสร็จแล้ว'; }
      catch (er) { msg.textContent = 'ส่งออกไม่สำเร็จ: ' + (er.message || er); } });
  }
  /* ยอดเก็บรายสัปดาห์ที่ยืนยันแล้วแต่ยังไม่ได้ออกใบรับเงินในบัญชีหลัก */
  function weeklyFinanceSummary() {
    const out={total:0,held:0,transferred:0,combined:0,items:0,pending:0,pendingItems:0};
    projs().filter(p=>p.kind==='weekly'&&staff(p)).forEach(p=>{
      const s=data(p); if(!s.ok.pay)return;
      const totals=weeklyTotals(p,s),posted=p.weeklyLedger||{};
      Object.keys(totals).forEach(k=>{
        if(posted[k]&&posted[k].ledgerId)return;
        const v=totals[k]; out.total+=+v.amount||0; out.items+=+v.count||0;
        ['held','transferred','combined'].forEach(h=>out[h]+=(+((v.holding||{})[h])||0));
      });
      Object.keys(s.pay||{}).forEach(pk=>pays(s,pk).filter(x=>x.st==='pending').forEach(x=>{out.pending+=(+x.amt||0);out.pendingItems++;}));
    });
    Object.keys(out).forEach(k=>{if(k!=='items'&&k!=='pendingItems')out[k]=Math.round(out[k]*100)/100;});
    return out;
  }
  A.weeklyFinanceSummary = weeklyFinanceSummary;
})();
