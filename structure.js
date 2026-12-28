/* Sapphawathit IA v3.54 — navigation hubs; legacy routes remain unchanged. */
(function () {
  'use strict';
  const A = window.APP, M = window.MC;
  if (!A || !M) return;
  const { esc } = M, { ic } = A;

  const groups = [
    { id:'hubAction', title:'งานที่ต้องทำ', icon:'bell', desc:'ศูนย์รวมงานค้าง การแจ้งเตือน และข่าวสารของชมรม', routes:['inbox','news'] },
    { id:'hubMission', title:'ภารกิจของฉัน', icon:'star', desc:'ติดตามภารกิจ ระดับฝีมือ สมุดต่อเพลง และพัฒนาการ', routes:['mis','rep','mskill','behave'] },
    { id:'hubFinance', title:'ระบบการเงิน', icon:'wallet', desc:'บัญชีชมรม โครงการจัดเก็บเงิน และการกระทบยอด', routes:['finance','proj'] },
    { id:'hubKnowledge', title:'คลังความรู้และเครื่องมือ', icon:'book', desc:'คลังความรู้ คลังหน้าทับ โน้ต และเครื่องมือฝึก', routes:['library','nt'] },
    { id:'hubAwards', title:'รางวัลและเกียรติบัตร', icon:'badge', desc:'ประกาศยกย่อง ทำเนียบเกียรติยศ และทะเบียนเกียรติบัตร', routes:['honor','certs'] },
    { id:'hubCalendar', title:'ปฏิทินกลาง', icon:'cal', desc:'ตารางซ้อม กิจกรรม นัดหมาย และเอกสารอนุญาต', routes:['practice','events','bands','consent'] },
    { id:'hubRegistry', title:'แผนกทะเบียนสมาชิก', icon:'users', desc:'ทะเบียนกลาง สมาชิก ใบสมัคร และแผนผังชมรม', routes:['members','chart','people','join'] },
    { id:'hubAlumni', title:'ทำเนียบศิษย์เก่าและอดีตกรรมการ', icon:'users', desc:'ประวัติศิษย์เก่าและคณะกรรมการแต่ละรุ่น', routes:['alumni'] },
    { id:'hubLeisure', title:'นันทนาการ', icon:'game', desc:'พื้นที่กิจกรรมผ่อนคลาย เกมฝึกดนตรี และนิยายภาพสรรพวาทิต', routes:['gift','games','novelreader'], sub:['ww'] },
    { id:'gallery', title:'ห้องภาพ', icon:'cam', desc:'อัลบั้มภาพกิจกรรมและผลงานที่เผยแพร่โดยชมรม', routes:[] },
    { id:'hubGovernance', title:'การปกครองและดูแลสมาชิก', icon:'lock', desc:'การมีส่วนร่วม ระเบียบ การดูแล และช่องทางคุ้มครองสมาชิก', routes:['vote','griev','court','club','guardian'] },
    { id:'hubSettings', title:'ตั้งค่าและเครื่องมือระบบ', icon:'cog', desc:'การช่วยเหลือ การตั้งค่าส่วนบุคคล และเครื่องมือผู้ดูแล', routes:['manual','about','usage','manage','newsadmin','noveladmin','me'] }
  ];

  const findNav = id => A.NAVS.find(n => n.id === id);
  const allowed = id => {
    const n = findNav(id);
    if (!n) return true;
    try { return !n.show || !!n.show(); } catch (e) { return false; }
  };
  const labels = {
    news:'ข่าวสารชมรม', chart:'แผนผังองค์กร', members:'ทะเบียนสมาชิก', me:'โปรไฟล์ของฉัน',
    games:'เกมฝึกดนตรี', novelreader:'นิยายภาพสรรพวาทิต', noveladmin:'จัดการนิยายภาพ',
    newsadmin:'จัดการข่าวสาร', gallery:'ห้องภาพ', manage:'พื้นที่ผู้ดูแล',
    usage:'วิเคราะห์การเข้าใช้งาน', certs:'ทะเบียนเกียรติบัตร'
  };
  const descriptions = {
    inbox:'ติดตามข้อความและรายการแจ้งเตือน',
    news:'อ่านข่าว กิจกรรม และประกาศที่เผยแพร่',
    mis:'ภารกิจและความก้าวหน้าของสมาชิก',
    rep:'เพลงที่กำลังฝึกและสมุดต่อเพลง',
    mskill:'ทักษะดนตรีจากกิจกรรมฝึก',
    behave:'พฤติกรรมและคุณลักษณะ',
    finance:'บัญชีหลัก รายรับ รายจ่าย และเอกสารการเงิน',
    proj:'บัญชีย่อยและโครงการจัดเก็บเงิน',
    library:'คลังความรู้และเอกสารประกอบ',
    nt:'คลังหน้าทับและบันทึกโน้ต',
    honor:'ประกาศยกย่องและทำเนียบเกียรติยศ',
    certs:'ทะเบียนและรายการเกียรติบัตร',
    practice:'การซ้อม การเช็กชื่อ และการลา',
    events:'ปฏิทินกิจกรรมและประกาศ',
    bands:'การจัดผังวงและตำแหน่งบรรเลง',
    consent:'แบบฟอร์มขออนุญาตเข้าร่วมกิจกรรม',
    people:'ทะเบียนบุคคลกลางของโรงเรียน',
    join:'ใบสมัครและการรับสมาชิกใหม่',
    alumni:'ศิษย์เก่าและอดีตกรรมการ',
    games:'เข้าเล่นเกมฝึกดนตรีและดูผลการเล่น',
    novelreader:'เปิดห้องอ่านนิยายภาพ',
    gift:'ลงทะเบียนของขวัญ จับพร้อมกัน และดูผล',
    noveladmin:'จัดการตอนและการเผยแพร่นิยายภาพ',
    vote:'ร่วมลงคะแนนและแสดงความคิดเห็น',
    griev:'แจ้งปัญหาส่วนตัวถึงครูที่ปรึกษา',
    court:'กระบวนการวินัยและพิจารณากรณี',
    club:'ข้อมูล กฎ และข้อตกลงของชมรม',
    guardian:'จัดการลิงก์ติดตามข้อมูลสำหรับผู้ปกครอง',
    manual:'วิธีใช้งานระบบ',
    about:'เวอร์ชันและประวัติการอัปเดต',
    usage:'ภาพรวมการใช้ระบบสำหรับผู้ดูแล',
    manage:'ตั้งค่าและงานบริหารระบบ',
    newsadmin:'เพิ่ม แก้ไข และเผยแพร่ข่าวสาร',
    me:'ข้อมูลบัญชีและการตั้งค่าส่วนบุคคล'
  };

  /* Keep the existing mobile shortcuts; the full IA appears in the desktop sidebar and More. */
  const mobileCore = new Set(['home','members','more']);
  const mobileExtra = { practice: 20, games: 30 };   /* แถบล่างมือถือ: หน้าหลัก · การซ้อม · เกม · สมาชิก · เพิ่มเติม */
  const todoCount = () => { let n = 0; (A.TODO || []).forEach(fn => { try { const x = fn(); (Array.isArray(x) ? x : [x]).forEach(v => { if (v && (v.n > 0 || v.badge)) n++; }); } catch (e) { /* ignore */ } }); return n; };
  const badgeOf = id => { const n = findNav(id); try { return allowed(id) && n && n.badge ? +n.badge() || 0 : 0; } catch (e) { return 0; } };
  const groupBadge = g => g.id === 'hubAction' ? todoCount() : g.routes.reduce((s, id) => s + badgeOf(id), 0);
  A.NAVS.forEach(n => {
    if (!mobileCore.has(n.id)) {
      n.tabOnly = true;
      Object.defineProperty(n, 'tab', { configurable:true, enumerable:true, writable:true, value: mobileExtra[n.id] ? 1 : 0 });
      if (mobileExtra[n.id]) n.order = mobileExtra[n.id];
    }
  });
  const orderBase = 20;
  groups.forEach((g, i) => {
    if (g.id === 'gallery') return; // gallery is a functional module, not a generic hub
    A.NAVS.push({
      id:g.id, label:g.title, icon:g.icon, order:orderBase + i,
      match:g.routes.concat(g.sub || [], ...g.routes.map(id => (findNav(id) || {}).match || [])),
      badge: () => groupBadge(g)
    });
    A.V[g.id] = function () {
      const links = g.routes.filter(allowed).map(id => {
        const nav = findNav(id);
        const label = labels[id] || (nav && nav.label) || id;
        const badge = nav && nav.badge ? nav.badge() : 0;
        return '<a class="more-i" href="#/' + esc(id) + '">' + ic((nav && nav.icon) || 'book', 24) +
          '<span><b>' + esc(label) + '</b><small>' + esc(descriptions[id] || '') + '</small></span>' +
          (badge ? '<i class="bdg">' + esc(badge) + '</i>' : '') + '</a>';
      }).join('');
      let extra = '';
      if (g.id === 'hubAction') {
        const todo = [];
        (A.TODO || []).forEach(fn => { try { const x=fn(); (Array.isArray(x)?x:[x]).forEach(v=>{ if(v && (v.n>0 || v.badge)) todo.push(v); }); } catch(e) {} });
        extra = '<section class="card"><div class="lb">รายการที่ต้องดำเนินการ</div>' +
          (todo.length ? todo.slice(0,10).map(x=>'<a class="todo" href="' + esc(x.href || '#/inbox') + '"><b>' + esc(x.badge || x.n) + '</b><span class="grow">' + esc(x.label || 'งานที่รอดำเนินการ') + '</span>' + ic('right',18) + '</a>').join('') : '<div class="muted">ขณะนี้ไม่มีรายการค้างที่ต้องดำเนินการ</div>') + '</section>';
      }
      return { title:g.title, body:'<section class="card"><p class="muted" style="margin-top:0">' + esc(g.desc) + '</p><div class="morelist">' + (links || '<div class="empty">ยังไม่มีรายการที่เปิดให้บัญชีนี้ใช้งาน</div>') + '</div></section>' + extra };
    };
  });

  /* Dedicated photo library is a primary destination, not an item hidden in More. */
  const galleryNav = findNav('gallery');
  if (galleryNav) { galleryNav.tabOnly = false; galleryNav.tab = 0; galleryNav.order = orderBase + 9; }
  const oldMore = A.V.more;
  A.V.more = function () {
    const cards = groups.map(g => '<a class="more-i" href="#/' + esc(g.id) + '">' + ic(g.icon,26) +
      '<span><b>' + esc(g.title) + '</b><small>' + esc(g.desc) + '</small></span>' + (groupBadge(g) ? '<i class="bdg">' + groupBadge(g) + '</i>' : '') + ic('right',18) + '</a>').join('');
    return { title:'เมนูระบบ', body:'<section class="card"><div class="lb">พื้นที่ทำงานของชมรม</div><div class="morelist">' + cards + '</div></section>' };
  };

  /* Routes stay intact. Only their menu placement changes; permissions stay on each original nav entry. */
  A.IA = { version:'10+2', groups, oldMore };
})();
