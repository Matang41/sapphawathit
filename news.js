/* Sapphawathit public news + gallery, v3.54.
   Publicly readable records are intentionally limited to approved news and albums.
   Google Drive files must be shared as "Anyone with the link — Viewer". */
(function () {
  'use strict';
  const M = window.MC, B = window.B, A = window.APP, C = M.C;
  if (!M || !B || !A) return;
  const { $, esc, toast, modal } = M;
  const cid = () => C._club || 'spw';
  const path = key => '/c/' + cid() + '/' + key;
  const isTeacher = () => !!(A.teacher && A.teacher());
  const now = () => Date.now();
  const uid = () => now().toString(36) + Math.random().toString(36).slice(2, 9);
  const dateText = n => n ? new Date(n).toLocaleDateString('th-TH', { year:'numeric', month:'short', day:'numeric' }) : '';

  function driveImage(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    let id = '';
    const a = raw.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    const b = raw.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (a) id = a[1]; else if (/drive\.google\.com/.test(raw) && b) id = b[1];
    if (id) return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w1600';
    try { const u = new URL(raw); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (e) { return ''; }
  }
  const external = value => { try { const u = new URL(String(value || '')); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (e) { return ''; } };
  const newsMap = () => Object.assign({}, A.D.newsPublic || {}, isTeacher() ? (A.D.newsDrafts || {}) : {});
  const galleryMap = () => A.D.galleryPublic || {};
  const newsItems = () => Object.keys(newsMap()).map(id => Object.assign({id}, newsMap()[id] || {}))
    .filter(x => x.id && x.title && x.status === 'published')
    .sort((a,b) => (b.publishedAt || b.updatedAt || 0) - (a.publishedAt || a.updatedAt || 0));
  const galleryItems = () => Object.keys(galleryMap()).map(id => Object.assign({id}, galleryMap()[id] || {}))
    .filter(x => x.id && x.title && x.status === 'published')
    .sort((a,b) => (b.date || b.updatedAt || 0) - (a.date || a.updatedAt || 0));

  A.SUBS.push({ key:'newsPublic', path:() => path('newsPublic') });
  A.SUBS.push({ key:'newsDrafts', path:() => isTeacher() ? path('newsDrafts') : null });
  A.SUBS.push({ key:'galleryPublic', path:() => path('galleryPublic') });
  A.NAVS.push(
    { id:'newsadmin', label:'จัดการข่าวสาร', icon:'doc', order:91, show:() => isTeacher() },
    { id:'gallery', label:'ห้องภาพ', icon:'cam', order:48 }
  );

  function image(url, cls, alt) {
    const u = driveImage(url);
    return u ? '<img class="' + (cls || '') + '" src="' + esc(u) + '" alt="' + esc(alt || '') + '" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : '';
  }
  function newsCard(x, compact) {
    return '<article class="nw-card">' +
      (x.cover ? image(x.cover, 'nw-cover', x.title) : '') +
      '<div class="nw-card-in"><div class="nw-meta">' + esc(x.category || 'ข่าวสาร') + ' · ' + esc(dateText(x.publishedAt || x.updatedAt)) + '</div>' +
      '<h3>' + esc(x.title) + '</h3>' +
      (x.summary ? '<p>' + esc(x.summary) + '</p>' : '') +
      (compact ? '<a class="btn sm ghost" href="#/news/' + esc(x.id) + '">อ่านข่าว</a>' : '<div class="nw-body">' + esc(x.body || '').replace(/\n/g, '<br>') + '</div>' +
        (Array.isArray(x.images) && x.images.length ? '<div class="nw-photo-grid">' + x.images.map(p => '<figure>' + image(p.url, 'nw-photo', p.caption) + (p.caption ? '<figcaption>' + esc(p.caption) + '</figcaption>' : '') + '</figure>').join('') + '</div>' : '') +
        (x.links && x.links.length ? '<div class="row wrap">' + x.links.map(l => external(l.url) ? '<a class="btn sm ghost" href="' + esc(external(l.url)) + '" target="_blank" rel="noopener">' + esc(l.label || 'เปิดลิงก์ที่เกี่ยวข้อง') + '</a>' : '').join('') + '</div>' : '')) +
      '</div></article>';
  }

  A.HOME.push({ order:2, html:() => {
    const latest = newsItems().slice(0,3);
    return '<section class="card nw-home"><div class="row"><div class="grow"><div class="lb">กระดานข่าวสารสรรพวาทิต</div><div class="muted">ข่าว กิจกรรม และผลงานของชมรม</div></div><a class="btn sm ghost" href="#/news">ข่าวทั้งหมด</a></div>' +
      (latest.length ? '<div class="nw-grid">' + latest.map(x => newsCard(x,true)).join('') + '</div>' : '<div class="empty">ยังไม่มีข่าวที่เผยแพร่</div>') +
      '<div class="row wrap" style="margin-top:10px"><a class="muted" href="?visit=1">เปิดหน้าเยี่ยมชมสำหรับบุคคลภายนอก ↗</a></div></section>';
  } });

  A.V.news = function (id) {
    const list = newsItems();
    if (id) {
      const x = list.find(v => v.id === id);
      return { title:x ? x.title : 'ไม่พบข่าว', body:x ? newsCard(x,false) + '<div class="row"><a class="btn ghost" href="#/news">← ข่าวทั้งหมด</a></div>' : '<section class="card"><div class="empty">ข่าวนี้อาจถูกถอนเผยแพร่แล้ว</div></section>' };
    }
    return { title:'ข่าวสารชมรม', body:'<section class="card"><div class="lb">ข่าวสารและประชาสัมพันธ์</div><p class="muted">ติดตามกิจกรรม ผลงาน และความเคลื่อนไหวของชมรมดนตรีไทยสรรพวาทิต</p>' +
      (list.length ? '<div class="nw-grid">' + list.map(x => newsCard(x,true)).join('') + '</div>' : '<div class="empty">ยังไม่มีข่าวที่เผยแพร่</div>') + '</section>' };
  };

  function galleryCard(x) {
    const imgs = Array.isArray(x.images) ? x.images : [];
    return '<a class="nw-album" href="#/gallery/' + esc(x.id) + '">' +
      (image(x.cover || (imgs[0] || {}).url, 'nw-cover', x.title) || '<span class="nw-cover nw-cover-empty">ห้องภาพ</span>') +
      '<span class="nw-album-in"><b>' + esc(x.title) + '</b><small>' + esc(dateText(x.date || x.updatedAt)) + ' · ' + imgs.length + ' ภาพ</small></span></a>';
  }
  A.V.gallery = function (id) {
    const items = galleryItems();
    if (id) {
      const x = items.find(v => v.id === id);
      if (!x) return { title:'ไม่พบอัลบั้ม', body:'<section class="card"><div class="empty">อัลบั้มนี้อาจถูกถอนเผยแพร่แล้ว</div><a class="btn ghost" href="#/gallery">กลับห้องภาพ</a></section>' };
      const imgs = Array.isArray(x.images) ? x.images : [];
      return { title:x.title, body:'<section class="card"><div class="row"><div class="grow"><div class="lb">' + esc(x.title) + '</div><div class="muted">' + esc(dateText(x.date || x.updatedAt)) + '</div></div>' + (isTeacher() ? '<div class="row wrap"><button class="btn sm ghost" data-act="galleryEdit" data-id="' + esc(x.id) + '">แก้ไข</button><button class="btn sm ghost danger" data-act="galleryDelete" data-id="' + esc(x.id) + '">ลบ</button></div>' : '') + '</div>' +
        (x.description ? '<p>' + esc(x.description) + '</p>' : '') + '<div class="nw-photo-grid">' + imgs.map(p => '<figure>' + image(p.url,'nw-photo',p.caption) + (p.caption ? '<figcaption>' + esc(p.caption) + '</figcaption>' : '') + '</figure>').join('') + '</div><a class="btn ghost" href="#/gallery">← กลับห้องภาพ</a></section>' };
    }
    return { title:'ห้องภาพ', body:'<section class="card"><div class="row"><div class="grow"><div class="lb">ภาพกิจกรรมและผลงาน</div><p class="muted">บันทึกความทรงจำและความภาคภูมิใจของชมรม</p></div>' + (isTeacher() ? '<button class="btn gold" data-act="galleryNew">เพิ่มอัลบั้ม</button>' : '') + '</div>' +
      (items.length ? '<div class="nw-gallery-grid">' + items.map(galleryCard).join('') + '</div>' : '<div class="empty">ยังไม่มีอัลบั้มภาพ</div>') + '</section>' };
  };

  function newsForm(id) {
    if (!isTeacher()) return;
    const old = id ? newsMap()[id] : null;
    const w = modal('<h3>' + (old ? 'แก้ไขข่าวสาร' : 'เพิ่มข่าวสาร') + '</h3><form class="form" id="nw-form">' +
      '<div class="fld"><span>หัวข้อข่าว</span><input class="in" id="nw-title" maxlength="160" required value="' + esc(old && old.title || '') + '"></div>' +
      '<div class="fld"><span>หมวดข่าว</span><select class="in" id="nw-cat"><option>กิจกรรม</option><option>ผลงาน</option><option>ประชาสัมพันธ์</option><option>ประกาศ</option></select></div>' +
      '<div class="fld"><span>คำโปรย</span><textarea class="in" id="nw-summary" rows="2" maxlength="500">' + esc(old && old.summary || '') + '</textarea></div>' +
      '<div class="fld"><span>เนื้อหาข่าว</span><textarea class="in" id="nw-body" rows="6" maxlength="12000">' + esc(old && old.body || '') + '</textarea></div>' +
      '<div class="fld"><span>ลิงก์ภาพปกจาก Google Drive</span><input class="in" id="nw-cover" type="url" placeholder="https://drive.google.com/file/d/..." value="' + esc(old && old.cover || '') + '"></div>' +
      '<div class="fld"><span>ภาพประกอบข่าว (หนึ่งภาพต่อบรรทัด: URL | คำบรรยาย)</span><textarea class="in" id="nw-images" rows="4" placeholder="https://drive.google.com/file/d/... | ภาพบรรยากาศกิจกรรม">' + esc((old && old.images || []).map(p => p.url + (p.caption ? ' | ' + p.caption : '')).join('\\n')) + '</textarea></div>' +
      '<div class="fld"><span>ลิงก์ประกอบ (หนึ่งรายการต่อบรรทัด: ชื่อ | URL)</span><textarea class="in" id="nw-links" rows="3">' + esc((old && old.links || []).map(l => (l.label || '') + ' | ' + l.url).join('\n')) + '</textarea></div>' +
      '<div class="fld"><span>การเผยแพร่</span><select class="in" id="nw-status"><option value="published">เผยแพร่สาธารณะ</option><option value="draft">บันทึกเป็นฉบับร่าง</option></select></div>' +
      '<div class="note warn">ข่าวที่เผยแพร่จะมองเห็นได้โดยบุคคลภายนอกด้วย ห้ามใส่ข้อมูลส่วนตัวของนักเรียนหรือภาพที่ยังไม่ได้รับอนุญาต และตรวจสิทธิ์ Google Drive ให้ผู้ชมที่มีลิงก์เปิดดูได้</div>' +
      '<div class="row"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button class="btn gold grow">บันทึก</button></div></form>', {center:true,wide:true});
    if (old) { $('#nw-cat',w).value = old.category || 'กิจกรรม'; $('#nw-status',w).value = old.status || 'draft'; }
    $('#nw-form',w).addEventListener('submit', async e => {
      e.preventDefault();
      const title = $('#nw-title',w).value.trim(), cover = $('#nw-cover',w).value.trim();
      if (!title) return toast('กรุณาระบุหัวข้อข่าว');
      if (cover && !driveImage(cover)) return toast('ลิงก์ภาพปกไม่ถูกต้อง');
      const links = $('#nw-links',w).value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean).map(s=>{const p=s.split('|');return {label:(p[0]||'').trim(),url:external((p.slice(1).join('|')||p[0]||'').trim())};}).filter(x=>x.url).slice(0,8);
      const images = $('#nw-images',w).value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean).map(s=>{const p=s.split('|');return {url:driveImage(p[0]),caption:(p.slice(1).join('|')||'').trim()};}).filter(p=>p.url).slice(0,20);
      if ($('#nw-images',w).value.trim() && !images.length) return toast('ไม่พบลิงก์ภาพประกอบที่ถูกต้อง');
      const rec = { title, category:$('#nw-cat',w).value, summary:$('#nw-summary',w).value.trim(), body:$('#nw-body',w).value.trim(),
        cover:cover ? driveImage(cover) : '', images, links, status:$('#nw-status',w).value,
        createdAt:old && old.createdAt || now(), updatedAt:now(), publishedAt:$('#nw-status',w).value==='published' ? (old && old.publishedAt || now()) : null,
        by:A.ME && A.ME.email || '' };
      try {
        const key = id || uid(), target = rec.status === 'published' ? 'newsPublic' : 'newsDrafts', other = target === 'newsPublic' ? 'newsDrafts' : 'newsPublic';
        await B.set(path(target) + '/' + key, rec);
        await B.remove(path(other) + '/' + key);
        w.remove(); toast(rec.status === 'published' ? 'เผยแพร่ข่าวแล้ว' : 'บันทึกฉบับร่างแล้ว');
      }
      catch (err) { toast('บันทึกข่าวไม่สำเร็จ: ' + A.errTH(err),6000); }
    });
  }

  function galleryForm(id) {
    if (!isTeacher()) return;
    const old = id ? galleryMap()[id] : null;
    const lines = (old && old.images || []).map(p => p.url + (p.caption ? ' | ' + p.caption : '')).join('\n');
    const w = modal('<h3>' + (old ? 'แก้ไขอัลบั้ม' : 'เพิ่มอัลบั้มภาพ') + '</h3><form class="form" id="ga-form">' +
      '<div class="fld"><span>ชื่ออัลบั้ม</span><input class="in" id="ga-title" maxlength="160" required value="' + esc(old && old.title || '') + '"></div>' +
      '<div class="fld"><span>รายละเอียด</span><textarea class="in" id="ga-desc" rows="3" maxlength="1200">' + esc(old && old.description || '') + '</textarea></div>' +
      '<div class="fld"><span>ภาพปก Google Drive (ไม่บังคับ)</span><input class="in" id="ga-cover" type="url" value="' + esc(old && old.cover || '') + '" placeholder="https://drive.google.com/file/d/..."></div>' +
      '<div class="fld"><span>ภาพในอัลบั้ม (หนึ่งภาพต่อบรรทัด: URL | คำบรรยาย)</span><textarea class="in" id="ga-images" rows="8" placeholder="https://drive.google.com/file/d/... | ชื่อกิจกรรม">' + esc(lines) + '</textarea></div>' +
      '<div class="note warn">อัลบั้มที่เผยแพร่จะเปิดให้บุคคลภายนอกดูได้ ตรวจสอบความยินยอมและสิทธิ์การเข้าถึงไฟล์ภาพก่อนบันทึก</div>' +
      '<div class="row"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button class="btn gold grow">บันทึกอัลบั้ม</button></div></form>',{center:true,wide:true});
    $('#ga-form',w).addEventListener('submit',async e=>{
      e.preventDefault();
      const title=$('#ga-title',w).value.trim(), cover=$('#ga-cover',w).value.trim();
      const images=$('#ga-images',w).value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean).map(s=>{const p=s.split('|');return {url:driveImage(p[0]),caption:(p.slice(1).join('|')||'').trim()};}).filter(p=>p.url).slice(0,40);
      if(!title)return toast('กรุณาระบุชื่ออัลบั้ม');
      if(cover&&!driveImage(cover))return toast('ลิงก์ภาพปกไม่ถูกต้อง');
      if($('#ga-images',w).value.trim()&&!images.length)return toast('ไม่พบลิงก์ภาพที่ถูกต้อง');
      const rec={title,description:$('#ga-desc',w).value.trim(),cover:cover?driveImage(cover):'',images,status:'published',
        date:old&&old.date||now(),createdAt:old&&old.createdAt||now(),updatedAt:now(),by:A.ME&&A.ME.email||''};
      try{await A.W(B.set(path('galleryPublic')+'/'+(id||uid()),rec));w.remove();toast('บันทึกอัลบั้มแล้ว');}
      catch(err){toast('บันทึกอัลบั้มไม่สำเร็จ: '+A.errTH(err),6000);}
    });
  }

  A.V.newsadmin = function () {
    if (!isTeacher()) { location.hash='#/home'; return null; }
    const all=Object.keys(newsMap()).map(id=>Object.assign({id},newsMap()[id]||{})).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
    return {title:'จัดการข่าวสาร',body:'<section class="card"><div class="row"><div class="grow"><div class="lb">กระดานข่าวสาร</div><div class="muted">ข่าวที่เผยแพร่จะแสดงบนหน้าหลักและหน้าเยี่ยมชม</div></div><button class="btn gold" data-act="newsNew">เพิ่มข่าว</button></div>'+
      (all.map(x=>'<div class="mrow"><span class="grow"><b>'+esc(x.title)+'</b><span class="muted">'+esc(x.category||'ข่าวสาร')+' · '+(x.status==='published'?'เผยแพร่สาธารณะ':'ฉบับร่าง')+' · '+esc(dateText(x.updatedAt))+'</span></span><span class="mrow-act"><button class="btn sm ghost" data-act="newsEdit" data-id="'+esc(x.id)+'">แก้ไข</button><button class="btn sm ghost danger" data-act="newsDelete" data-id="'+esc(x.id)+'">ลบ</button></span></div>').join('')||'<div class="empty">ยังไม่มีข่าว</div>')+'</section>';
  };

  A.ACT.newsNew=()=>newsForm(null);
  A.ACT.newsEdit=d=>newsForm(d.id);
  A.ACT.newsDelete=async d=>{
    if(!isTeacher())return;
    if(!(await M.confirmBox('ลบข่าวสาร','ลบ “'+esc((newsMap()[d.id]||{}).title||'ข่าวนี้')+'” หรือไม่ การลบจะนำข่าวออกจากหน้าเยี่ยมชมด้วย','ลบข่าว',true)))return;
    await B.remove(path('newsPublic')+'/'+d.id);
    await B.remove(path('newsDrafts')+'/'+d.id);
    toast('ลบข่าวแล้ว');
  };
  A.ACT.galleryNew=()=>galleryForm(null);
  A.ACT.galleryEdit=d=>galleryForm(d.id);
  A.ACT.galleryDelete=async d=>{
    if(!isTeacher())return;
    if(!(await M.confirmBox('ลบอัลบั้มภาพ','อัลบั้มนี้จะหายจากห้องภาพและหน้าเยี่ยมชม','ลบอัลบั้ม',true)))return;
    await A.W(B.remove(path('galleryPublic')+'/'+d.id));toast('ลบอัลบั้มแล้ว');
  };
  A.V.newsadmin && (A.NAVS.find(n=>n.id==='newsadmin').show=()=>isTeacher());

  /* Public visitor mode: only /newsPublic and /galleryPublic are read without sign-in. */
  const previousPublic = window.APP_PUBLIC;
  window.APP_PUBLIC = async function () {
    if (new URLSearchParams(location.search).get('visit') !== '1') return previousPublic ? previousPublic() : false;
    const root=$('#root'), club=(C.clubs||[]).find(x=>x.id==='spw')||(C.clubs||[])[0], publicCid=club?club.id:'spw';
    const page=h=>{root.innerHTML='<div class="pub"><div class="pub-in">'+h+'</div></div>';};
    page('<div class="empty">กำลังโหลดข่าวสารชมรม…</div>');
    try {
      await B.init();
      const [rawNews,rawGallery]=await Promise.all([B.get('/c/'+publicCid+'/newsPublic'),B.get('/c/'+publicCid+'/galleryPublic')]);
      const list=Object.keys(rawNews||{}).map(id=>Object.assign({id},rawNews[id]||{})).filter(x=>x.title&&x.status==='published').sort((a,b)=>(b.publishedAt||b.updatedAt||0)-(a.publishedAt||a.updatedAt||0));
      const albums=Object.keys(rawGallery||{}).map(id=>Object.assign({id},rawGallery[id]||{})).filter(x=>x.title&&x.status==='published').sort((a,b)=>(b.date||b.updatedAt||0)-(a.date||a.updatedAt||0));
      page('<header class="nw-public-head"><img src="icons/logo-256.png" alt=""><div><b>สรรพวาทิต</b><span>ชมรมดนตรีไทย โรงเรียนสรรพวิทยาคม</span></div></header>'+
        '<section class="nw-public-intro"><div class="nw-public-kicker">SAPPAWATHIT · THAI MUSIC CLUB</div><h1>ข่าวสารและกิจกรรมของชมรม</h1><p>พื้นที่เผยแพร่ข่าวสาร ผลงาน และความเคลื่อนไหวของชมรมสรรพวาทิต</p></section>'+
        '<section class="card"><div class="lb">ข่าวสารล่าสุด</div>'+(list.length?'<div class="nw-grid">'+list.map(x=>newsCard(x,false)).join('')+'</div>':'<div class="empty">ยังไม่มีข่าวที่เผยแพร่</div>')+'</section>' +
        '<section class="card"><div class="lb">ห้องภาพกิจกรรม</div>'+(albums.length?'<div class="nw-gallery-grid">'+albums.map(x=>'<article class="nw-album">'+(image(x.cover||(x.images&&x.images[0]||{}).url,'nw-cover',x.title)||'')+'<span class="nw-album-in"><b>'+esc(x.title)+'</b><small>'+esc(dateText(x.date||x.updatedAt))+'</small>'+(x.description?'<small>'+esc(x.description)+'</small>':'')+'</span><div class="nw-photo-grid">'+(Array.isArray(x.images)?x.images.slice(0,12).map(p=>'<figure>'+image(p.url,'nw-photo',p.caption)+(p.caption?'<figcaption>'+esc(p.caption)+'</figcaption>':'')+'</figure>').join(''):'')+'</div></article>').join(''):'<div class="empty">ยังไม่มีอัลบั้มภาพ</div>')+'</section>'+
        '<section class="card"><div class="row wrap"><a class="btn ghost" href="novel.html">อ่านนิยายภาพสรรพวาทิต</a><a class="btn ghost" href="'+esc(location.pathname)+'">เข้าสู่ระบบสมาชิก</a></div></section>'+
        '<div class="muted" style="text-align:center;padding:12px">สรรพวาทิต · โรงเรียนสรรพวิทยาคม</div>');
    } catch (e) {
      page('<section class="card"><div class="lb">ยังไม่สามารถเปิดหน้าเยี่ยมชมได้</div><p class="muted">ระบบข่าวสารสาธารณะยังไม่ได้เปิดสิทธิ์การอ่านใน Firebase หรือเครือข่ายขัดข้อง กรุณาแจ้งผู้ดูแลระบบ</p><a class="btn ghost" href="'+esc(location.pathname)+'">กลับสู่หน้าเข้าสู่ระบบ</a></section>');
    }
    return true;
  };
})();
