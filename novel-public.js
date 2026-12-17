/* Public reader for Sapphawathit. Anonymous writes are validated by database.rules.json. */
(() => {
  'use strict';
  const root = document.getElementById('nr-app');
  const C = window.APP_CONFIG, CLUB = 'spw';
  const BASE = 'c/' + CLUB + '/public/novelReader';
  const INBOX = 'c/' + CLUB + '/novelInbox';
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clean = s => String(s || '').trim();
  const fmt = t => t ? new Date(t).toLocaleDateString('th-TH',{year:'numeric',month:'short',day:'numeric',timeZone:'Asia/Bangkok'}) : '';
  const fmtDateTime = t => t ? new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'long',timeStyle:'short'}).format(new Date(t)) : '';
  const dayKey = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).replace(/-/g,'');
  let db, guestAuth, visitor = null, settings = {}, episodes = {}, current = null, selectedAmount = 50;
  let activeCategory = '', activeTag = '';
  const ref = p => db.ref(p);
  const path = (...p) => BASE + '/' + p.join('/');
  const val = async p => (await ref(p).once('value')).val();
  async function throttle(action,cooldown){
    if(!visitor)throw new Error('ระบบยืนยันผู้เยี่ยมชมยังไม่พร้อม');
    const result=await ref(INBOX+'/rateLimit/'+visitor+'/'+action).transaction(last=>{
      const now=Date.now();if(last&&now-last<cooldown)return;return now;
    });
    if(!result.committed)throw new Error('ส่งรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่');
  }
  const safeImage = url => { const v=String(url||''); return /^https:\/\//i.test(v) ? esc(v) : (/^assets\/novel\/[a-z0-9._-]+$/i.test(v) ? esc(v) : (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(v) ? v : '')); };
  function showError(msg){root.innerHTML='<div class="nr-empty">'+esc(msg)+'</div>';}
  function pageShell(){
    return '<section class="nr-hero"><div class="nr-kicker">SAPPHAWATHIT · VISUAL STORY LIBRARY</div><h1>เรื่องเล่าของพวกเรา<br>ชาวสรรพวาทิต</h1><p>พื้นที่รวบรวมเรื่องราว จินตนาการ และผลงานนิยายภาพของชมรมดนตรีไทย โรงเรียนสรรพวิทยาคม</p><div class="nr-row" style="margin-top:22px"><a class="nr-btn gold" href="#library">เลือกอ่านเรื่อง</a><a class="nr-btn ghost" href="#support">ร่วมสนับสนุนชมรม</a><button class="nr-btn ghost" id="nr-share-site" type="button">แชร์ห้องอ่าน</button></div></section><section class="nr-featured-wrap" aria-label="เรื่องแนะนำ"><div id="nr-featured-cards" class="nr-featured-list"></div></section><section id="library"><div class="nr-section-head"><div><h2>คลังนิยายภาพ</h2><p>เลือกเรื่องที่สนใจ แล้วอ่านได้โดยไม่ต้องสมัครสมาชิก</p></div></div><div id="nr-library-filters" class="nr-library-filters"></div><div id="nr-series" class="nr-grid"></div></section><section id="support"><div class="nr-section-head"><div><h2>ร่วมสนับสนุนสรรพวาทิต</h2><p>ทุกการสนับสนุนเป็นกำลังใจให้พวกเราได้สร้างสรรค์ผลงานต่อไป</p></div></div>'+supportHTML()+'</section>';
  }
  function supportHTML(){
    const note=settings.donationPurpose||'เงินสนับสนุนทุกบาทจะเข้าสู่กองทุนชมรมสรรพวาทิต เพื่อใช้เป็นทุนในการสร้างสรรค์ผลงาน จัดหาอุปกรณ์และวัสดุ รวมถึงสนับสนุนกิจกรรมของชมรม';
    const levels=[[20,'ส่งกำลังใจ'],[50,'ร่วมเติมทุน'],[100,'ช่วยสร้างผลงาน'],[200,'สนับสนุนอุปกรณ์'],[500,'ผู้สนับสนุนพิเศษ']];
    return '<section class="nr-support-card"><div class="nr-kicker">SUPPORT SAPPHAWATHIT</div><h2>ช่วยให้เรื่องเล่าของพวกเราไปต่อ</h2><p>'+esc(note)+'</p><div class="nr-support-levels">'+levels.map(([amount,label])=>'<button type="button" class="nr-support-level" data-open-donation data-amount="'+amount+'"><b>฿'+amount+'</b><span>'+label+'</span></button>').join('')+'</div><div class="nr-row"><button class="nr-btn gold" id="nr-donation-open" type="button">ร่วมสนับสนุนกองทุนชมรม</button><span class="nr-small">อ่านฟรีทุกตอน · สนับสนุนตามกำลัง</span></div><div class="nr-support-transparency">เงินที่ได้รับจะนำเข้ากองทุนชมรมและตรวจสอบก่อนบันทึกบัญชีทุกครั้ง</div><div id="nr-donation-form"></div></section>';
  }
  async function renderFeatured(){
    const host=document.getElementById('nr-featured-cards');if(!host)return;
    let cards=settings.featuredCards;
    if(Array.isArray(cards))cards=cards.filter(Boolean);
    else if(cards&&typeof cards==='object')cards=Object.values(cards).filter(Boolean);
    else{
      const ep=Object.entries(episodes||{}).find(([,x])=>Number(x.number)===1);
      cards=[{id:'ep1-featured',title:'รักวุ่นวายนายสรรพวาทิต',eyebrow:'เรื่องแรก · SAPPHAWATHIT BL SERIES',subtitle:'EP.1 · เพื่อนสนิท...คิดไม่ซื่อ',description:'เรื่องราวความสัมพันธ์ที่เริ่มต้นจากคำว่าเพื่อน ในบรรยากาศชมรมดนตรีไทยสรรพวาทิต',buttonText:'อ่านเรื่องนี้',episodeId:ep?ep[0]:'',imageId:'ep1',visible:true,order:1}];
    }
    cards=cards.filter(c=>c&&c.visible!==false).sort((x,y)=>(+x.order||0)-(+y.order||0));
    if(!cards.length){host.innerHTML='';return;}
    const allowed=v=>['split','top','overlay'].includes(v)?v:'split';
    const theme=v=>['plum','cream','rose','dark'].includes(v)?v:'plum';
    const ratio=v=>['16/9','3/2','4/5','1/1','auto'].includes(v)?v:'16/9';
    host.innerHTML='<div class="nr-section-head"><div><h2>เรื่องแนะนำ</h2><p>เลือกอ่านผลงานที่อยากแนะนำจากชมรมสรรพวาทิต</p></div></div><div class="nr-featured-grid">'+cards.map(c=>{
      const episode=episodes[c.episodeId],external=typeof c.customUrl==='string'&&/^https:\/\//i.test(c.customUrl);
      const href=external?c.customUrl:(episode&&episode.status==='published'?'#episode='+encodeURIComponent(c.episodeId):'#library');
      const layout=allowed(c.layout),cardTheme=theme(c.theme),aspect=ratio(c.imageAspect);
      const fit=c.imageFit==='contain'?'contain':'cover',x=Math.min(100,Math.max(0,Number(c.imageX??50))),y=Math.min(100,Math.max(0,Number(c.imageY??50)));
      const targetAttrs=external?' target="_blank" rel="noopener noreferrer"':'';
      return '<article class="nr-featured nr-feature-card nr-layout-'+layout+' nr-theme-'+cardTheme+' nr-align-'+(c.textAlign==='center'?'center':'left')+'"><div class="nr-feature-media" data-feature-image="'+esc(c.id)+'" style="--nr-feature-ratio:'+(aspect==='auto'?'auto':aspect.replace('/',' / '))+';--nr-feature-fit:'+fit+';--nr-feature-x:'+x+'%;--nr-feature-y:'+y+'%"><img src="assets/novel/ep1-cover.webp" alt="'+esc(c.title||'การ์ดแนะนำ')+'" loading="lazy"></div><div class="nr-featured-copy"><div class="nr-kicker">'+esc(c.eyebrow||'สรรพวาทิต')+'</div>'+(c.badge?'<span class="nr-feature-badge">'+esc(c.badge)+'</span>':'')+'<h2>'+esc(c.title||'')+'</h2><p class="nr-featured-episode">'+esc(c.subtitle||'')+'</p><p class="nr-muted">'+esc(c.description||'')+'</p><a class="nr-btn gold" href="'+href+'"'+targetAttrs+'>'+esc(c.buttonText||'อ่านเรื่องนี้')+'</a></div></article>';
    }).join('')+'</div>';
    await Promise.all(cards.map(async c=>{
      const media=Array.from(host.querySelectorAll('[data-feature-image]')).find(el=>el.dataset.featureImage===c.id);if(!media)return;
      try{
        const image=await loadFeaturedImage(c.imageId);
        if(image)media.querySelector('img').src=safeImage(image)||'assets/novel/ep1-cover.webp';
      }catch(e){console.warn('Featured image unavailable',c.id,e);media.classList.add('nr-image-error');}
    }));
  }
  async function loadFeaturedImage(imageId){
    if(!imageId)return '';
    if(imageId==='ep1')return 'assets/novel/ep1-cover.webp';
    const base=path('featuredImages',imageId),meta=await val(path('featuredImages',imageId,'meta'));
    if(meta&&meta.version===2&&Number(meta.parts)>0){
      const total=Math.min(60,Number(meta.parts)),keys=Array.from({length:total},(_,i)=>String(i).padStart(4,'0')),parts=[];
      for(let i=0;i<keys.length;i+=6)parts.push(...await Promise.all(keys.slice(i,i+6).map(k=>val(path('featuredImages',imageId,'parts',k)))));
      if(parts.some(part=>typeof part!=='string'))throw new Error('โหลดภาพปกไม่ครบทุกส่วน');
      return 'data:'+(meta.mime||'image/webp')+';base64,'+parts.join('');
    }
    // Backward compatibility with old single data-URL images.
    const legacy=await val(base);
    return typeof legacy==='string'?legacy:'';
  }
  function tagsForEpisode(e){
    return Array.isArray(e&&e.hashtags)?e.hashtags.map(x=>String(x||'').replace(/^#+/,'').trim()).filter(x=>{
      const chars=Array.from(x);
      return chars.length>0&&chars.length<=40&&chars.every(ch=>{
        const cp=ch.codePointAt(0);
        return (cp>=0x0E00&&cp<=0x0E7F)||/[A-Za-z0-9_-]/.test(ch);
      });
    }).slice(0,12):[];
  }
  function categoryForEpisode(e){
    return String(e&&e.category||'ยังไม่จัดหมวดหมู่').trim().slice(0,60)||'ยังไม่จัดหมวดหมู่';
  }
  function episodeShareUrl(id){
    const u=new URL(window.location.href);u.hash='episode='+encodeURIComponent(id);return u.toString();
  }
  function systemShareUrl(){
    const u=new URL(window.location.href);u.hash='';return u.toString();
  }
  async function shareLink(url,title){
    const data={title:title||'ห้องอ่านนิยายภาพสรรพวาทิต',text:title||'ชวนมาอ่านนิยายภาพของชมรมสรรพวาทิต',url};
    if(navigator.share){
      try{await navigator.share(data);return;}
      catch(e){if(e&&e.name==='AbortError')return;}
    }
    try{
      if(navigator.clipboard&&navigator.clipboard.writeText){
        await navigator.clipboard.writeText(url);
        alert('คัดลอกลิงก์เรียบร้อยแล้ว สามารถนำไปส่งต่อได้เลย');
        return;
      }
    }catch(e){}
    window.prompt('คัดลอกลิงก์นี้เพื่อแชร์',url);
  }
  function tagMarkup(tag){
    return '<a class="nr-tag" href="#tag='+encodeURIComponent(tag)+'">#'+esc(tag)+'</a>';
  }
  function renderList(){
    const all=Object.entries(episodes||{}).map(([key,e])=>({...e,id:key}))
      .filter(e=>e.status==='published'&&(+e.publishedAt||0)<=Date.now())
      .sort((a,b)=>(a.order||0)-(b.order||0)||(+b.publishedAt||0)-(+a.publishedAt||0));
    const host=document.getElementById('nr-series'),filterHost=document.getElementById('nr-library-filters');
    if(!host)return;
    const categories=[...new Set(all.map(categoryForEpisode))].sort((a,b)=>a.localeCompare(b,'th'));
    const tags=[...new Set(all.flatMap(tagsForEpisode))].sort((a,b)=>a.localeCompare(b,'th'));
    let shown=all;
    if(activeCategory)shown=shown.filter(e=>categoryForEpisode(e)===activeCategory);
    if(activeTag)shown=shown.filter(e=>tagsForEpisode(e).includes(activeTag));
    if(filterHost){
      filterHost.innerHTML='<div class="nr-filter-line"><b>หมวดหมู่</b><a class="nr-chip '+(!activeCategory?'active':'')+'" href="#library">ทั้งหมด</a>'+categories.map(c=>'<a class="nr-chip '+(activeCategory===c?'active':'')+'" href="#category='+encodeURIComponent(c)+'">'+esc(c)+'</a>').join('')+'</div>'+
        (tags.length?'<div class="nr-filter-line"><b>แฮชแท็ก</b>'+tags.slice(0,30).map(t=>tagMarkup(t).replace('class="nr-tag"','class="nr-chip nr-hashtag '+(activeTag===t?'active':'')+'"')).join('')+'</div>':'')+
        ((activeCategory||activeTag)?'<div class="nr-filter-current">กำลังกรอง: '+(activeCategory?'<span>'+esc(activeCategory)+'</span>':'')+(activeTag?'<span>#'+esc(activeTag)+'</span>':'')+' <a href="#library">ล้างตัวกรอง</a></div>':'');
    }
    if(!all.length){host.innerHTML='<div class="nr-empty" style="grid-column:1/-1">ยังไม่มีตอนที่เผยแพร่ในขณะนี้<br><span class="nr-small">ติดตามผลงานของชมรมสรรพวาทิตได้ที่นี่</span></div>';return;}
    if(!shown.length){host.innerHTML='<div class="nr-empty" style="grid-column:1/-1">ยังไม่พบตอนในหมวดหมู่หรือแฮชแท็กนี้</div>';return;}
    const grouped=new Map();
    shown.forEach(e=>{const category=categoryForEpisode(e);if(!grouped.has(category))grouped.set(category,[]);grouped.get(category).push(e);});
    host.innerHTML=[...grouped.entries()].map(([category,items])=>
      '<section class="nr-category-group"><div class="nr-category-heading"><h3>'+esc(category)+'</h3><span>'+items.length+' ตอน</span></div><div class="nr-grid">'+items.map(e=>{
        const cover=e.cover||(Number(e.number)===1?'assets/novel/ep1-cover.webp':'');
        const tags=tagsForEpisode(e);
        return '<article class="nr-card"><a href="#episode='+encodeURIComponent(e.id)+'" style="text-decoration:none;color:inherit">'+
          (safeImage(cover)?'<img class="nr-cover" loading="lazy" src="'+safeImage(cover)+'" alt="">':'<div class="nr-cover nr-cover-empty">SPW</div>')+
          '<div class="nr-card-body"><div class="nr-kicker">EPISODE '+esc(e.number||'—')+'</div>'+(e.seriesTitle?'<div class="nr-small">'+esc(e.seriesTitle)+'</div>':'')+'<h3>'+esc(e.title)+'</h3><p class="nr-muted">'+esc(e.synopsis||'')+'</p><span class="nr-small">เผยแพร่ '+fmt(e.publishedAt)+'</span></div></a>'+
          (tags.length?'<div class="nr-card-tags">'+tags.map(tagMarkup).join('')+'</div>':'')+
          '<div class="nr-card-actions"><button type="button" class="nr-share-episode" data-share-episode="'+esc(e.id)+'">↗ แชร์ลิงก์ตอนนี้</button></div></article>';
      }).join('')+'</div></section>'
    ).join('');
    host.querySelectorAll('[data-share-episode]').forEach(btn=>btn.addEventListener('click',()=>shareLink(episodeShareUrl(btn.dataset.shareEpisode),'EP.'+(shown.find(e=>e.id===btn.dataset.shareEpisode)?.number||'')+' · '+(shown.find(e=>e.id===btn.dataset.shareEpisode)?.title||'นิยายภาพสรรพวาทิต'))));
  }
  async function openEpisode(eid){
    const e=episodes[eid];if(!e||e.status!=='published'||(+e.publishedAt||0)>Date.now()){location.hash='#library';return;}
    current={...e,id:eid};root.innerHTML='<div class="nr-loading"><span class="nr-spinner"></span>กำลังโหลดตอน…</div>';
    try{
      const pagesPath=e.pageVersion?path('pages',eid,e.pageVersion):path('pages',eid);
      const [pages,reactions,comments]=await Promise.all([val(pagesPath),settings.reactionsEnabled===false?Promise.resolve(null):val(path('reactions',eid)),settings.commentsEnabled===false?Promise.resolve(null):val(path('comments',eid))]);
      if(!pages)throw new Error('ตอนนี้ยังไม่มีภาพให้อ่าน');
      current.pages=Object.keys(pages).sort((a,b)=>Number(a)-Number(b)).map(k=>pages[k]);current.reactions=reactions||{};current.comments=comments||{};
      if(visitor)ref(path('views',eid,dayKey(),visitor)).set(true).catch(()=>{});
      renderEpisode();
    }catch(e){showError(e.message||'โหลดตอนนี้ไม่สำเร็จ');}
  }
  function nextPublishedEpisode(episode){
    const seriesId=String(episode&&episode.seriesId||'').trim();
    if(!seriesId)return null;
    return Object.entries(episodes||{}).map(([id,ep])=>({...ep,id}))
      .filter(ep=>ep.id!==episode.id&&ep.status==='published'&&Number(ep.publishedAt)<=Date.now()&&String(ep.seriesId||'').trim()===seriesId&&Number(ep.number)>Number(episode.number))
      .sort((a,b)=>(Number(a.number)-Number(b.number))||((Number(a.publishedAt)||0)-(Number(b.publishedAt)||0)))[0]||null;
  }
  function seriesNavigationHTML(episode){
    const seriesTitle=esc(episode.seriesTitle||'เรื่องนี้');
    const next=nextPublishedEpisode(episode);
    if(next){
      return '<section class="nr-series-nav nr-series-next"><div class="nr-kicker">CONTINUE READING</div><p class="nr-series-eyebrow">เรื่อง '+seriesTitle+'</p><h2>อ่านตอนต่อไปได้เลย</h2><p class="nr-series-next-title">EP.'+esc(next.number||'—')+' · '+esc(next.title||'ตอนถัดไป')+'</p><a class="nr-btn gold" href="#episode='+encodeURIComponent(next.id)+'">อ่านตอนต่อไป <span aria-hidden="true">→</span></a></section>';
    }
    if(episode.continuity==='final'){
      return '<section class="nr-series-nav nr-series-final"><div class="nr-kicker">THE END</div><h2>จบบริบูรณ์</h2><p>คุณได้อ่านเรื่อง '+seriesTitle+' จนจบแล้ว ขอบคุณที่ติดตามเรื่องราวของพวกเรา</p><a class="nr-btn ghost" href="#library">กลับไปเลือกอ่านเรื่องอื่น</a></section>';
    }
    const nextAt=Number(episode.nextEpisodeAt)||0;
    if(episode.continuity==='scheduled'&&nextAt>Date.now()){
      return '<section class="nr-series-nav nr-series-upcoming"><div class="nr-kicker">COMING NEXT</div><p class="nr-series-eyebrow">เรื่อง '+seriesTitle+'</p><h2>ตอนต่อไปกำลังจะมา</h2>'+(episode.nextEpisodeTitle?'<p class="nr-series-next-title">'+esc(episode.nextEpisodeTitle)+'</p>':'')+'<p>กำหนดเผยแพร่ '+esc(fmtDateTime(nextAt))+'</p><span class="nr-series-note">โปรดติดตามตอนต่อไป</span></section>';
    }
    if(episode.continuity==='scheduled'&&nextAt){
      return '<section class="nr-series-nav nr-series-upcoming"><div class="nr-kicker">COMING NEXT</div><h2>ตอนต่อไปกำลังเตรียมเผยแพร่</h2><p>กำหนดเผยแพร่เดิม '+esc(fmtDateTime(nextAt))+' · โปรดกลับมาติดตามอีกครั้ง</p></section>';
    }
    return '<section class="nr-series-nav nr-series-ongoing"><div class="nr-kicker">TO BE CONTINUED</div><h2>โปรดติดตามตอนต่อไป</h2><p>'+(episode.seriesId?'ตอนต่อไปของเรื่อง '+seriesTitle+' กำลังอยู่ระหว่างการจัดทำ':'ขอบคุณที่อ่านตอนนี้ โปรดติดตามการอัปเดตจากห้องอ่านนิยายภาพสรรพวาทิต')+'</p></section>';
  }
  function readerToolbarHTML(episode,hasMusic,hasCommunity){
    const count=Object.keys(episode.comments||{}).length;
    return '<div class="nr-reader-toolbar"><a class="nr-reader-back" href="#library" aria-label="กลับคลังนิยายภาพ">← <span>คลังเรื่อง</span></a><div class="nr-reader-title"><span>EP.'+esc(episode.number||'—')+'</span><b>'+esc(episode.seriesTitle||episode.title||'ห้องอ่านนิยายภาพ')+'</b></div><div class="nr-reader-actions">'+(hasCommunity?'<button type="button" class="nr-tool-btn" id="nr-open-comments" aria-label="ความคิดเห็น">☰ <span>คุยกัน</span>'+(count?'<i>'+count+'</i>':'')+'</button>':'')+'<button type="button" class="nr-tool-btn nr-tool-donate" id="nr-open-donation">♡ <span>สนับสนุน</span></button><button type="button" class="nr-tool-btn" id="nr-reader-fullscreen" aria-label="เต็มจอ">⛶ <span>เต็มจอ</span></button></div></div>';
  }
  function donationTeaserHTML(){
    const levels=[[20,'ส่งกำลังใจ'],[50,'ร่วมเติมทุน'],[100,'ช่วยสร้างผลงาน']];
    return '<section class="nr-donation-teaser"><div class="nr-kicker">KEEP THE STORIES ALIVE</div><h2>เรื่องราวนี้เกิดขึ้นได้ เพราะมีคนช่วยกันสนับสนุน</h2><p>ทุกการสนับสนุนจะเข้าสู่กองทุนชมรม เพื่อเป็นทุนสร้างผลงานและทำกิจกรรมของพวกเรา · ไม่บริจาคก็อ่านได้ฟรีเสมอ</p><div class="nr-teaser-levels">'+levels.map(([amount,label])=>'<button type="button" data-open-donation data-amount="'+amount+'"><b>฿'+amount+'</b><span>'+label+'</span></button>').join('')+'</div><button type="button" class="nr-btn gold" data-open-donation>สนับสนุนผลงานของชมรม</button></section>';
  }
  function readerMusicPlayerHTML(episode){
    const youtubeId=/^[A-Za-z0-9_-]{11}$/.test(String(episode.youtubeVideoId||''))?episode.youtubeVideoId:'';
    if(!youtubeId)return '';
    const src='https://www.youtube-nocookie.com/embed/'+youtubeId+'?playsinline=1&rel=0&controls=0&enablejsapi=1&origin='+encodeURIComponent(location.origin)+'&autoplay=1&mute=1';
    return '<div class="nr-music-player-host" id="nr-music-player-host" aria-label="เครื่องเล่นเพลงประกอบ"><iframe id="nr-youtube-player" src="'+esc(src)+'" title="เพลงประกอบ '+esc(episode.title)+'" width="200" height="200" loading="eager" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>';
  }
  function readerMusicSheetHTML(episode){
    const youtubeId=/^[A-Za-z0-9_-]{11}$/.test(String(episode.youtubeVideoId||''))?episode.youtubeVideoId:'';
    if(!youtubeId)return '';
    return '<section class="nr-reader-sheet" id="nr-music-sheet" hidden><button class="nr-sheet-backdrop" type="button" data-close-sheet aria-label="ปิดแผงเพลง"></button><div class="nr-sheet-panel"><div class="nr-sheet-head"><div><div class="nr-kicker">SOUNDTRACK</div><h3>เพลงประกอบตอนนี้</h3><p>'+esc(episode.title)+'</p></div><button type="button" class="nr-sheet-close" data-close-sheet aria-label="ปิด">×</button></div><p class="nr-music-status" id="nr-music-status">ระบบเริ่มเพลงอัตโนมัติแบบปิดเสียง เพื่อไม่รบกวนผู้อ่าน · แตะปุ่มด้านล่างเพื่อเปิดเสียง</p><div class="nr-music-actions"><button type="button" class="nr-btn gold" id="nr-music-unmute">เปิดเสียงเพลง</button><button type="button" class="nr-btn ghost" id="nr-music-pause">หยุดเพลง</button></div><p class="nr-small">ปิดแผงนี้ได้ เพลงจะเล่นต่อในเบื้องหลังของห้องอ่าน</p><a class="nr-small" href="https://www.youtube.com/watch?v='+youtubeId+'" target="_blank" rel="noopener noreferrer">เปิดเพลงนี้บน YouTube</a></div></section>';
  }
  function sendMusicCommand(command){
    const frame=document.getElementById('nr-youtube-player');
    if(!frame||!frame.contentWindow)return;
    const payload=JSON.stringify({event:'command',func:command,args:[]});
    frame.contentWindow.postMessage(payload,'https://www.youtube-nocookie.com');
    // The iframe may still be initializing when the reader taps the music control.
    [180,650,1300].forEach(delay=>window.setTimeout(()=>{
      const active=document.getElementById('nr-youtube-player');
      if(active&&active.contentWindow)active.contentWindow.postMessage(payload,'https://www.youtube-nocookie.com');
    },delay));
  }
  function setImageMusicButton(active){
    const button=document.getElementById('nr-image-music-toggle');
    if(!button)return;
    button.setAttribute('aria-pressed',String(active));
    button.textContent=active?'♫ ปิดเพลง':'♫ เปิดเสียงเพลง';
  }
  function enableMusicSound(){
    sendMusicCommand('unMute');
    sendMusicCommand('playVideo');
    setImageMusicButton(true);
    const status=document.getElementById('nr-music-status');
    if(status)status.textContent='ส่งคำสั่งเปิดเสียงแล้ว หากยังไม่ได้ยิน ให้แตะปุ่มเล่นใน YouTube หรือเปิดเพลงบน YouTube';
  }
  function pauseMusic(){
    sendMusicCommand('pauseVideo');
    setImageMusicButton(false);
    const status=document.getElementById('nr-music-status');
    if(status)status.textContent='หยุดเพลงแล้ว · กดเปิดเสียงเพลงเพื่อเล่นต่อ';
  }
  function toggleImageMusic(){
    const button=document.getElementById('nr-image-music-toggle');
    if(button&&button.getAttribute('aria-pressed')==='true')pauseMusic();
    else enableMusicSound();
  }
  function installComicImageGuards(){
    const blockImageMenu=event=>{
      const target=event.target;
      if(target&&typeof target.closest==='function'&&target.closest('img.nr-page'))event.preventDefault();
    };
    document.addEventListener('contextmenu',blockImageMenu,true);
    document.addEventListener('dragstart',blockImageMenu,true);
  }
  function readerCommentsSheetHTML(episode){
    const e=episode,counts={};
    Object.values(e.reactions||{}).forEach(x=>{if(x&&x.emoji)counts[x.emoji]=(counts[x.emoji]||0)+1;});
    const my=visitor&&e.reactions[visitor]?e.reactions[visitor].emoji:'',emoji=['😍','💜','👏','😂','🥹'];
    const reactions=settings.reactionsEnabled===false?'':'<section class="nr-panel"><h3>ตอนนี้ทำให้คุณรู้สึกอย่างไร?</h3>'+(visitor?'<div class="nr-reacts">'+emoji.map(x=>'<button class="nr-react" data-emoji="'+x+'" aria-pressed="'+(my===x)+'" title="แสดงความรู้สึก '+x+'">'+x+' <small>'+((counts[x]||0)||'')+'</small></button>').join('')+'</div>':'<p class="nr-muted">ระบบแสดงความรู้สึกยังไม่พร้อม</p>')+'</section>';
    const comments=settings.commentsEnabled===false?'':'<section class="nr-panel"><h3>ความคิดเห็นของผู้อ่าน</h3><p class="nr-muted">ความคิดเห็นจะแสดงหลังผู้ดูแลตรวจสอบแล้ว</p>'+(visitor?'<form id="nr-comment-form"><div class="nr-field"><label for="nr-comment-name">ชื่อที่แสดง (ไม่บังคับ)</label><input id="nr-comment-name" maxlength="40" placeholder="ไม่ระบุชื่อก็ได้"></div><div class="nr-field"><label for="nr-comment-text">เขียนความคิดเห็น</label><textarea id="nr-comment-text" maxlength="500" required placeholder="แบ่งปันความรู้สึกหลังอ่านเรื่องนี้"></textarea></div><button class="nr-btn" type="submit">ส่งความคิดเห็น</button><p class="nr-form-feedback" id="nr-comment-feedback" aria-live="polite"></p></form>':'<p class="nr-muted">ระบบความคิดเห็นยังไม่พร้อม</p>')+'<div id="nr-comments">'+Object.values(e.comments||{}).sort((a,b)=>(b.at||0)-(a.at||0)).map(c=>'<div class="nr-comment"><b>'+esc(c.name||'ผู้สนับสนุน')+'</b><div>'+esc(c.text||'')+'</div><div class="nr-small">'+fmt(c.at)+'</div></div>').join('')+'</div></section>';
    return '<section class="nr-reader-sheet" id="nr-comments-sheet" hidden><button class="nr-sheet-backdrop" type="button" data-close-sheet aria-label="ปิดความคิดเห็น"></button><div class="nr-sheet-panel nr-community-panel"><div class="nr-sheet-head"><div><div class="nr-kicker">COMMUNITY</div><h3>ความรู้สึกและความคิดเห็น</h3></div><button type="button" class="nr-sheet-close" data-close-sheet aria-label="ปิด">×</button></div>'+reactions+comments+'</div></section>';
  }
  function openReaderSheet(id){
    const sheet=document.getElementById(id);if(!sheet)return;
    sheet.hidden=false;document.body.classList.add('nr-sheet-open');
  }
  function closeReaderSheet(sheet){
    if(!sheet)return;
    // Closing the music drawer only hides its controls. The persistent player keeps running.
    sheet.hidden=true;
    if(!document.querySelector('.nr-reader-sheet:not([hidden]),.nr-donation-overlay'))document.body.classList.remove('nr-sheet-open');
  }
  function syncFullscreenButton(){
    const button=document.getElementById('nr-reader-fullscreen');if(!button)return;
    const active=!!document.fullscreenElement||document.body.classList.contains('nr-reader-fullscreen');
    button.innerHTML=active?'⛶ <span>ย่อหน้าจอ</span>':'⛶ <span>เต็มจอ</span>';
    button.setAttribute('aria-pressed',String(active));
  }
  async function toggleReaderFullscreen(){
    const shell=document.querySelector('.nr-shell');
    if(document.fullscreenElement){
      try{await document.exitFullscreen();}catch(error){}
      document.body.classList.remove('nr-reader-fullscreen');syncFullscreenButton();return;
    }
    if(shell&&typeof shell.requestFullscreen==='function'){
      try{await shell.requestFullscreen({navigationUI:'hide'});document.body.classList.add('nr-reader-fullscreen');syncFullscreenButton();return;}catch(error){}
    }
    document.body.classList.toggle('nr-reader-fullscreen');syncFullscreenButton();
  }
  function renderEpisode(){
    document.body.classList.add('nr-reading-mode');
    const e=current,hasMusic=/^[A-Za-z0-9_-]{11}$/.test(String(current.youtubeVideoId||'')),hasCommunity=settings.commentsEnabled!==false||settings.reactionsEnabled!==false;
    const pageHTML=(e.pages||[]).map((src,i)=>{
      const image='<img class="nr-page" draggable="false" loading="'+(i<2?'eager':'lazy')+'" src="'+safeImage(src)+'" alt="'+esc(e.title)+' หน้า '+(i+1)+'">';
      return i===0&&hasMusic?'<div class="nr-first-page-wrap">'+image+'<button type="button" class="nr-image-music-btn" id="nr-image-music-toggle" aria-pressed="false" aria-label="เปิดหรือปิดเพลงประกอบ">♫ เปิดเสียงเพลง</button></div>':image;
    }).join('');
    const musicPrompt=hasMusic?'<div class="nr-music-prompt">♫ อย่าลืมเปิดเสียงเพลง เพื่อเพิ่มอรรถรสในการอ่าน</div>':'';
    const category=categoryForEpisode(e),episodeTags=tagsForEpisode(e);
    const taxonomy='<div class="nr-taxonomy"><a class="nr-chip" href="#category='+encodeURIComponent(category)+'">'+esc(category)+'</a>'+episodeTags.map(tagMarkup).join('')+'</div>';
    root.innerHTML=readerToolbarHTML(e,hasMusic,hasCommunity)+'<div class="nr-reader-content"><header class="nr-episode-head"><div class="nr-kicker">SAPPHAWATHIT · EPISODE '+esc(e.number||'')+'</div><h1>'+esc(e.title)+'</h1><p class="nr-muted">'+esc(e.synopsis||'')+'</p>'+taxonomy+'<button class="nr-share-episode" type="button" id="nr-share-episode">↗ แชร์ลิงก์ตอนนี้</button></header><div class="nr-pages">'+musicPrompt+pageHTML+'</div><div class="nr-copyright-note">© สงวนลิขสิทธิ์ · ชมรมดนตรีไทยสรรพวาทิต โรงเรียนสรรพวิทยาคม</div>'+seriesNavigationHTML(e)+donationTeaserHTML()+'</div>'+readerMusicSheetHTML(e)+readerCommentsSheetHTML(e)+readerMusicPlayerHTML(e)+'<div id="nr-donation-form"></div>';
    root.querySelectorAll('[data-emoji]').forEach(btn=>btn.addEventListener('click',()=>sendReaction(btn.dataset.emoji)));
    root.querySelectorAll('[data-close-sheet]').forEach(btn=>btn.addEventListener('click',()=>closeReaderSheet(btn.closest('.nr-reader-sheet'))));
    const imageMusicButton=document.getElementById('nr-image-music-toggle');if(imageMusicButton)imageMusicButton.addEventListener('click',toggleImageMusic);
    const unmuteButton=document.getElementById('nr-music-unmute');if(unmuteButton)unmuteButton.addEventListener('click',enableMusicSound);
    const pauseMusicButton=document.getElementById('nr-music-pause');if(pauseMusicButton)pauseMusicButton.addEventListener('click',pauseMusic);
    const commentsButton=document.getElementById('nr-open-comments');if(commentsButton)commentsButton.addEventListener('click',()=>openReaderSheet('nr-comments-sheet'));
    const donateButton=document.getElementById('nr-open-donation');if(donateButton)donateButton.addEventListener('click',()=>donationForm());
    root.querySelectorAll('[data-open-donation]').forEach(btn=>btn.addEventListener('click',()=>donationForm(Number(btn.dataset.amount)||null)));
    const fullscreenButton=document.getElementById('nr-reader-fullscreen');if(fullscreenButton)fullscreenButton.addEventListener('click',toggleReaderFullscreen);
    const shareButton=document.getElementById('nr-share-episode');if(shareButton)shareButton.addEventListener('click',()=>shareLink(episodeShareUrl(e.id),'EP.'+(e.number||'')+' · '+e.title));
    const form=document.getElementById('nr-comment-form');if(form)form.addEventListener('submit',sendComment);
    syncFullscreenButton();
  }
  async function sendReaction(emoji){
    if(!visitor||!current||settings.reactionsEnabled===false)return;
    const p=path('reactions',current.id,visitor);
    try{
      await throttle('reaction',2000);const old=await val(p);
      if(old&&old.emoji===emoji)await ref(p).remove();else await ref(p).set({emoji,at:firebase.database.ServerValue.TIMESTAMP});
      current.reactions=await val(path('reactions',current.id))||{};
      const counts={};Object.values(current.reactions).forEach(item=>{if(item&&item.emoji)counts[item.emoji]=(counts[item.emoji]||0)+1;});
      document.querySelectorAll('[data-emoji]').forEach(button=>{const value=button.dataset.emoji;button.setAttribute('aria-pressed',String(!!visitor&&current.reactions[visitor]&&current.reactions[visitor].emoji===value));const small=button.querySelector('small');if(small)small.textContent=counts[value]||'';});
    }
    catch(e){alert('ส่งปฏิกิริยาไม่สำเร็จ: '+(e.message||e));}
  }
  async function sendComment(ev){
    ev.preventDefault();if(!visitor||!current||settings.commentsEnabled===false)return;
    const name=clean(document.getElementById('nr-comment-name').value).slice(0,40)||'ผู้สนับสนุน',text=clean(document.getElementById('nr-comment-text').value).slice(0,500);
    if(!text)return;
    const feedback=document.getElementById('nr-comment-feedback');
    try{await throttle('comment',30000);const key=ref(INBOX+'/comments/'+current.id).push().key;await ref(INBOX+'/comments/'+current.id+'/'+key).set({episodeId:current.id,name,text,at:firebase.database.ServerValue.TIMESTAMP,status:'pending'});if(feedback)feedback.textContent='ส่งความคิดเห็นแล้ว ขอบคุณที่ร่วมแบ่งปันความรู้สึก ความคิดเห็นจะแสดงหลังผู้ดูแลตรวจสอบ';document.getElementById('nr-comment-form').reset();}
    catch(e){if(feedback)feedback.textContent='ส่งความคิดเห็นไม่สำเร็จ: '+(e.message||e);}
  }
  function donationForm(initialAmount){
    const host=document.getElementById('nr-donation-form');if(!host)return;
    if(Number(initialAmount)>0)selectedAmount=Number(initialAmount);
    const purpose=settings.donationPurpose||'เงินสนับสนุนทุกบาทจะเข้าสู่กองทุนชมรมสรรพวาทิต เพื่อใช้เป็นทุนในการสร้างสรรค์ผลงาน จัดหาอุปกรณ์และวัสดุ รวมถึงสนับสนุนกิจกรรมของชมรม';
    const trueQr=settings.trueMoneyQr||'assets/novel/qr-truemoney.webp',promptQr=settings.promptPayQr||'assets/novel/qr-promptpay.webp';
    const levels=[[20,'ส่งกำลังใจ'],[50,'ร่วมเติมทุน'],[100,'ช่วยสร้างผลงาน'],[200,'สนับสนุนอุปกรณ์'],[500,'ผู้สนับสนุนพิเศษ']];
    const localNow=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);
    host.innerHTML='<div class="nr-donation-overlay"><button type="button" class="nr-sheet-backdrop" data-close-donation aria-label="ปิดหน้าสนับสนุน"></button><section class="nr-donation-sheet"><div class="nr-sheet-head"><div><div class="nr-kicker">SUPPORT THE CLUB</div><h3>ร่วมเป็นกำลังใจให้สรรพวาทิต</h3><p>ทุกจำนวนมีความหมาย และเลือกสนับสนุนตามกำลังของคุณได้</p></div><button type="button" class="nr-sheet-close" data-close-donation aria-label="ปิด">×</button></div><p class="nr-donation-purpose">'+esc(purpose)+'</p><div class="nr-giving-levels">'+levels.map(([amount,label])=>'<button type="button" class="nr-giving-level" data-amount="'+amount+'" aria-pressed="'+(selectedAmount===amount)+'"><b>฿'+amount+'</b><span>'+label+'</span></button>').join('')+'</div><form class="nr-donation-form" id="nr-donation-submit"><div class="nr-field"><label for="nr-amount">จำนวนเงินที่ต้องการสนับสนุน (บาท)</label><input id="nr-amount" type="number" min="1" max="100000" step="0.01" value="'+selectedAmount+'" required></div><div class="nr-field"><label for="nr-method">เลือกช่องทางสนับสนุน</label><select id="nr-method"><option value="promptpay">พร้อมเพย์ (PromptPay)</option><option value="truemoney">TrueMoney Wallet</option></select></div><div id="nr-donation-qr" class="nr-donation-qr"></div><div class="nr-field"><label for="nr-transfer-at">วันและเวลาโอน</label><input id="nr-transfer-at" type="datetime-local" value="'+localNow+'" required></div><div class="nr-field"><label for="nr-name">ชื่อผู้สนับสนุน (ไม่บังคับ)</label><input id="nr-name" maxlength="60" placeholder="ไม่ประสงค์ออกนาม"></div><div class="nr-field"><label for="nr-ref">เลขอ้างอิงรายการ (ถ้ามี)</label><input id="nr-ref" maxlength="80" placeholder="ไม่ต้องกรอกเลขบัญชีหรือข้อมูลลับ"></div><div class="nr-alert">หลังโอนแล้วกดแจ้งรายการ เพื่อให้ครูตรวจสอบยอดเงินจริงก่อนบันทึกเข้าบัญชีกองทุน · อ่านนิยายภาพได้ฟรีทุกตอน ไม่จำเป็นต้องบริจาค</div><button class="nr-btn gold nr-donation-submit" type="submit">แจ้งการสนับสนุน</button></form></section></div>';
    document.body.classList.add('nr-sheet-open');
    function updateQr(){
      const method=document.getElementById('nr-method').value,qr=method==='promptpay'?promptQr:trueQr,label=method==='promptpay'?'พร้อมเพย์ (PromptPay)':'TrueMoney Wallet',qrHost=document.getElementById('nr-donation-qr'),image=safeImage(qr);
      qrHost.innerHTML='<div class="nr-qr-card"><b>'+label+'</b>'+(image?'<img src="'+image+'" alt="QR Code '+label+'">':'<div class="nr-qr-placeholder">ยังไม่มี QR Code สำหรับช่องทางนี้</div>')+'<span class="nr-small">ตรวจสอบชื่อผู้รับก่อนยืนยันการโอน</span></div>';
    }
    updateQr();
    host.querySelectorAll('[data-amount]').forEach(button=>button.addEventListener('click',()=>{
      selectedAmount=Number(button.dataset.amount)||50;
      document.getElementById('nr-amount').value=selectedAmount;
      host.querySelectorAll('[data-amount]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    }));
    document.getElementById('nr-amount').addEventListener('input',event=>{
      selectedAmount=Number(event.target.value)||0;
      host.querySelectorAll('[data-amount]').forEach(item=>item.setAttribute('aria-pressed',String(Number(item.dataset.amount)===selectedAmount)));
    });
    document.getElementById('nr-method').addEventListener('change',updateQr);
    host.querySelectorAll('[data-close-donation]').forEach(button=>button.addEventListener('click',()=>{
      host.innerHTML='';document.body.classList.remove('nr-sheet-open');
    }));
    document.getElementById('nr-donation-submit').addEventListener('submit',submitDonation);
  }
  async function submitDonation(ev){
    ev.preventDefault();const form=ev.currentTarget,btn=form.querySelector('button[type=submit]');btn.disabled=true;
    try{
      const amount=Number(document.getElementById('nr-amount').value),method=document.getElementById('nr-method').value,transferAt=new Date(document.getElementById('nr-transfer-at').value).getTime();
      const name=clean(document.getElementById('nr-name').value).slice(0,60),transactionRef=clean(document.getElementById('nr-ref').value).slice(0,80);
      if(!(amount>0&&amount<=100000&&Number.isFinite(transferAt)))throw new Error('ตรวจสอบจำนวนเงินและวันเวลาอีกครั้ง');
      await throttle('donation',60000);const key=ref(INBOX+'/donations').push().key;
      await ref(INBOX+'/donations/'+key).set({amount,method,transferAt,name:name||'ไม่ประสงค์ออกนาม',transactionRef,at:firebase.database.ServerValue.TIMESTAMP,status:'pending'});
      form.innerHTML='<div class="nr-donation-thanks"><div class="nr-kicker">THANK YOU</div><h3>ขอบคุณที่ช่วยสนับสนุนสรรพวาทิต 💜</h3><p>ส่งแจ้งรายการเรียบร้อยแล้ว รายการจะถูกนับเป็นยอดบริจาคเมื่อครูตรวจสอบและยืนยันยอดเงินจริงเท่านั้น</p></div>';
    }catch(e){alert('ส่งรายการไม่สำเร็จ: '+(e.message||e));btn.disabled=false;}
  }
  function route(){
    document.body.classList.remove('nr-reading-mode','nr-reader-fullscreen','nr-sheet-open');
    if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{});
    const hash=location.hash||'';
    if(hash.startsWith('#episode=')){openEpisode(decodeURIComponent(hash.slice(9)));return;}
    activeCategory='';activeTag='';
    if(hash.startsWith('#category='))activeCategory=decodeURIComponent(hash.slice(10));
    if(hash.startsWith('#tag='))activeTag=decodeURIComponent(hash.slice(5)).replace(/^#+/,'');
    root.innerHTML=pageShell();renderList();renderFeatured().catch(e=>console.warn('Featured cards could not be loaded',e));
    const donate=document.getElementById('nr-donation-open');if(donate)donate.onclick=()=>donationForm();
    root.querySelectorAll('[data-open-donation]').forEach(button=>button.addEventListener('click',()=>donationForm(Number(button.dataset.amount)||null)));
    const share=document.getElementById('nr-share-site');if(share)share.onclick=()=>shareLink(systemShareUrl(),'ห้องอ่านนิยายภาพสรรพวาทิต');
  }
  async function boot(){
    try{
      if(!C||!C.firebase||!C.firebase.databaseURL)throw new Error('ยังไม่ได้ตั้งค่า Firebase');
      const guestApp=firebase.apps.find(x=>x.name==='spw-novel-reader')||firebase.initializeApp(C.firebase,'spw-novel-reader');
      db=guestApp.database();guestAuth=guestApp.auth();
      try{if(!guestAuth.currentUser)await guestAuth.signInAnonymously();visitor=guestAuth.currentUser&&guestAuth.currentUser.uid;}catch(authErr){console.warn('Anonymous sign-in is not enabled for public feedback.',authErr);}
      const [s,e]=await Promise.all([val(path('settings')),val(path('episodes'))]);settings=s||{};episodes=e||{};route();
      db.ref(path('episodes')).on('value',snap=>{episodes=snap.val()||{};if(!(location.hash||'').startsWith('#episode='))route();});
      db.ref(path('settings')).on('value',snap=>{settings=snap.val()||{};if(!(location.hash||'').startsWith('#episode='))route();});
      window.addEventListener('hashchange',route);
    }catch(e){showError('เปิดห้องอ่านไม่สำเร็จ: '+(e.message||e));}
  }
  document.addEventListener('DOMContentLoaded',()=>{installComicImageGuards();document.addEventListener('fullscreenchange',syncFullscreenButton);boot();});
})();