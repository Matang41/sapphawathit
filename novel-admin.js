/* Teacher-only novel manager. Uses existing APP, B and the selected spw club scope. */
(() => {
  'use strict';
  const A=window.APP,B=window.B,M=window.MC;
  if(!A||!B||!M)return;
  const $=M.$,esc=M.esc,toast=M.toast,modal=M.modal,CLUB='spw';
  const D={drafts:null,donations:{},comments:{},settings:{},views:{},reactions:{},copyrightEvidence:{}};
  const ready=()=>A.teacher()&&M.C._club===CLUB;
  const money=n=>(+n||0).toLocaleString('th-TH',{maximumFractionDigits:2});
  const fid=()=>B.uid().replace(/[^a-z0-9]/gi,'').slice(0,32);
  const get=p=>B.get(p),set=(p,v)=>B.direct('set',p,v),upd=(p,v)=>B.direct('update',p,v),del=p=>B.direct('remove',p);
  const dtLocal=t=>{if(!t)return'';const d=new Date(t+7*3600000);return d.toISOString().slice(0,16);};
  const parseLocal=s=>new Date(s+':00+07:00').getTime();
  const dateTH=t=>t?new Date(t).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'}):'-';
  const dayISO=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t));
  async function load(){
    if(!ready())return;
    D.loadError=null;D.loadWarning=[];
    const results=await Promise.allSettled([
      get('novelDrafts/episodes'),get('novelInbox/donations'),get('novelInbox/comments'),
      get('public/novelReader/settings'),get('public/novelReader/views'),get('public/novelReader/reactions'),get('novelDrafts/copyrightEvidence')
    ]);
    if(results[0].status==='rejected'){
      D.loadError=results[0].reason&&results[0].reason.message||String(results[0].reason||'อ่านข้อมูลตอนไม่สำเร็จ');
      throw new Error(D.loadError);
    }
    D.drafts=results[0].value||{};
    const keys=['donations','comments','settings','views','reactions','copyrightEvidence'];
    keys.forEach((key,i)=>{
      const r=results[i+1];
      if(r.status==='fulfilled')D[key]=r.value||{};
      else{D[key]={};D.loadWarning.push(key+': '+(r.reason&&r.reason.message||'อ่านข้อมูลไม่สำเร็จ'));}
    });
    await processDueNovels();
  }
  function publicEpisodeRecord(ep,pageCount,pageVersion,publishedAt){
    const cover=typeof ep.cover==='string'&&(/^https:\/\//i.test(ep.cover)||/^assets\/novel\/[a-z0-9._-]+$/i.test(ep.cover))?ep.cover:null;
    const youtubeVideoId=String(ep.youtubeVideoId||'').trim();
    if(youtubeVideoId&&!/^[A-Za-z0-9_-]{11}$/.test(youtubeVideoId))throw new Error('รหัสเพลง YouTube ไม่ถูกต้อง');
    const category=String(ep.category||'').trim().slice(0,60);
    const seriesId=String(ep.seriesId||'').trim().replace(/[^a-z0-9_-]/gi,'').slice(0,100);
    const seriesTitle=String(ep.seriesTitle||'').trim().slice(0,120);
    const continuity=['ongoing','scheduled','final'].includes(ep.continuity)?ep.continuity:'ongoing';
    const nextEpisodeAt=continuity==='scheduled'&&Number.isFinite(Number(ep.nextEpisodeAt))&&Number(ep.nextEpisodeAt)>0?Number(ep.nextEpisodeAt):null;
    const nextEpisodeTitle=continuity==='scheduled'?String(ep.nextEpisodeTitle||'').trim().slice(0,120):'';
    const hashtags=[...new Set((Array.isArray(ep.hashtags)?ep.hashtags:[]).map(x=>String(x||'').replace(/^#+/,'').trim()).filter(x=>{
      const chars=Array.from(x);
      return chars.length>0&&chars.length<=40&&chars.every(ch=>{const cp=ch.codePointAt(0);return(cp>=0x0E00&&cp<=0x0E7F)||/[A-Za-z0-9_-]/.test(ch);});
    }))].slice(0,12);
    return {
      title:String(ep.title||'').slice(0,120), synopsis:String(ep.synopsis||'').slice(0,600),
      cover, number:Number(ep.number)||1, pageCount, pageVersion,
      youtubeVideoId:youtubeVideoId||null, youtubeAutoplay:ep.youtubeAutoplay!==false,
      category:category||'ยังไม่จัดหมวดหมู่', hashtags,
      seriesId:seriesId||null,seriesTitle:seriesTitle||null,continuity,
      nextEpisodeAt,nextEpisodeTitle:nextEpisodeTitle||null,
      status:'published',publishedAt,order:Number(ep.order)||Number(ep.number)||1
    };
  }
  async function publishEpisodeNow(id,episode){
    async function sha256DataUrl(dataUrl){
      if(!window.crypto||!crypto.subtle)throw new Error('อุปกรณ์นี้ไม่รองรับการสร้างหลักฐาน SHA-256 กรุณาเปิดผ่าน HTTPS');
      const comma=dataUrl.indexOf(',');if(comma<0)throw new Error('ข้อมูลภาพต้นฉบับไม่สมบูรณ์');
      const binary=atob(dataUrl.slice(comma+1)),bytes=new Uint8Array(binary.length);
      for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
      const digest=await crypto.subtle.digest('SHA-256',bytes);
      return Array.from(new Uint8Array(digest)).map(v=>v.toString(16).padStart(2,'0')).join('');
    }
    async function loadCopyrightLogo(){
      return new Promise(resolve=>{
        const logo=new Image();logo.onload=()=>resolve(logo);logo.onerror=()=>resolve(null);logo.src='icons/logo-mark-512.png';
      });
    }
    const copyrightLogo=await loadCopyrightLogo();
    async function embedNovelCopyrightWatermark(dataUrl){
      return new Promise((resolve,reject)=>{
        const image=new Image();
        image.onerror=()=>reject(new Error('ไม่สามารถเตรียมภาพสำหรับใส่ตราสรรพวาทิตได้'));
        image.onload=()=>{
          try{
            const width=image.naturalWidth,height=image.naturalHeight;
            if(!width||!height||width*height>18000000)throw new Error('ขนาดภาพเกินขีดจำกัดสำหรับประทับตรา');
            const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
            const ctx=canvas.getContext('2d');if(!ctx)throw new Error('เบราว์เซอร์ไม่สามารถเตรียมภาพได้');
            ctx.drawImage(image,0,0,width,height);
            const pad=Math.max(8,Math.round(width*.012)),badgeH=Math.max(25,Math.round(width*.038));
            const logoSize=Math.max(18,Math.round(badgeH*.70)),badgeW=Math.max(82,logoSize+58);
            const x=width-pad-badgeW,y=height-pad-badgeH;
            ctx.fillStyle='rgba(35,20,40,.48)';ctx.fillRect(x,y,badgeW,badgeH);
            if(copyrightLogo)ctx.drawImage(copyrightLogo,x+6,y+Math.round((badgeH-logoSize)/2),logoSize,logoSize);
            ctx.font='700 '+Math.max(10,Math.round(badgeH*.43))+'px Arial,sans-serif';
            ctx.textAlign='left';ctx.textBaseline='middle';ctx.fillStyle='rgba(255,255,255,.92)';
            ctx.fillText('© SPW',x+logoSize+12,y+badgeH/2);
            let output='';
            for(const quality of [.92,.88,.84,.80,.76]){
              let candidate=canvas.toDataURL('image/webp',quality);
              if(!candidate.startsWith('data:image/webp;base64,'))candidate=canvas.toDataURL('image/jpeg',quality);
              if(candidate.length<=2200000){output=candidate;break;}
            }
            if(!output)throw new Error('ภาพหลังประทับตรายังใหญ่เกินกำหนด กรุณาลดขนาดภาพต้นฉบับ');
            resolve(output);
          }catch(error){reject(error);}
        };
        image.src=dataUrl;
      });
    }
    if(!ready())throw new Error('ต้องเข้าสู่ระบบด้วยบัญชีครูและเลือกชมรมสรรพวาทิตก่อน');
    const ep=episode||await get('novelDrafts/episodes/'+id);
    if(!ep)throw new Error('ไม่พบข้อมูลฉบับร่างของตอนนี้');
    const sourcePath=ep.pageVersion?'novelDraftPages/'+id+'/'+ep.pageVersion:'novelDraftPages/'+id;
    const source=await get(sourcePath);
    const keys=Object.keys(source||{}).filter(k=>/^\d+$/.test(k)).sort((a,b)=>Number(a)-Number(b));
    if(!keys.length||keys.length>20)throw new Error('ไม่พบภาพหน้าตอน หรือจำนวนภาพเกิน 20 หน้า');
    const pages=keys.map((key,i)=>{
      const value=source[key];
      if(typeof value!=='string'||!/^data:image\/(jpeg|png|webp);base64,/i.test(value)||value.length>2200000)throw new Error('ภาพหน้า '+(i+1)+' ไม่สมบูรณ์หรือใหญ่เกินกำหนด');
      return value;
    });
    const oldPublic=await get('public/novelReader/episodes/'+id);
    const oldEvidence=await get('novelDrafts/copyrightEvidence/'+id);
    const sourceVersion=String(ep.pageVersion||'legacy').replace(/[^a-z0-9_-]/gi,'').slice(0,44)||'legacy';
    const pageVersion='protected_'+sourceVersion+'_'+Date.now().toString(36);
    const pageBase='public/novelReader/pages/'+id+'/'+pageVersion;
    const pageEvidence=[];
    for(let i=0;i<pages.length;i++){
      const originalSha256=await sha256DataUrl(pages[i]);
      const protectedPage=await embedNovelCopyrightWatermark(pages[i]);
      const publishedSha256=await sha256DataUrl(protectedPage);
      pageEvidence.push({page:i+1,originalSha256,publishedSha256});
      await set(pageBase+'/'+String(i+1),protectedPage);
    }
    const publishedAt=Date.now();
    const publicRecord=publicEpisodeRecord(ep,pages.length,pageVersion,publishedAt);
    const evidencePath='novelDrafts/copyrightEvidence/'+id;
    const evidenceRecord={schemaVersion:1,status:'prepared',algorithm:'SHA-256',copyrightOwner:'ชมรมดนตรีไทยสรรพวาทิต โรงเรียนสรรพวิทยาคม',episodeId:id,episodeTitle:String(ep.title||''),episodeNumber:Number(ep.number)||1,seriesId:String(ep.seriesId||''),seriesTitle:String(ep.seriesTitle||''),pageCount:pages.length,sourcePath:sourcePath,sourcePageVersion:ep.pageVersion||null,publishedPageVersion:pageVersion,pages:pageEvidence,createdAt:oldEvidence&&oldEvidence.createdAt||Date.now(),recordedAt:Date.now(),publishedAt};
    await set(evidencePath,evidenceRecord);
    await set('public/novelReader/episodes/'+id,publicRecord);
    await upd('novelDrafts/episodes/'+id,{
      status:'published',publishStatus:'published',publishError:null,
      publishedAt,lastPublishAttemptAt:publishedAt,updatedAt:Date.now()
    });
    await upd(evidencePath,{status:'published',publishedAt,recordedAt:Date.now()});
    if(oldPublic&&oldPublic.pageVersion&&oldPublic.pageVersion!==pageVersion){
      try{await del('public/novelReader/pages/'+id+'/'+oldPublic.pageVersion);}catch(cleanError){console.warn('Old public novel version cleanup failed',id,cleanError);}
    }else if(oldPublic&&!oldPublic.pageVersion){
      try{const legacy=await get('public/novelReader/pages/'+id);for(const key of Object.keys(legacy||{}).filter(k=>/^[0-9]+$/.test(k)))await del('public/novelReader/pages/'+id+'/'+key);}catch(cleanError){console.warn('Legacy public novel cleanup failed',id,cleanError);}
    }
    if(D.drafts)D.drafts[id]={...ep,status:'published',publishStatus:'published',publishError:null,publishedAt,lastPublishAttemptAt:publishedAt};
    return publicRecord;
  }
  async function processDueNovels(){
    if(!ready()||!D.drafts)return;
    const due=Object.entries(D.drafts).filter(([,ep])=>ep&&ep.status==='scheduled'&&Number.isFinite(Number(ep.publishAt))&&Number(ep.publishAt)<=Date.now());
    for(const [id,ep] of due){
      try{await publishEpisodeNow(id,ep);}
      catch(error){
        const message=String(error&&error.message||error).slice(0,300);
        try{
          await upd('novelDrafts/episodes/'+id,{publishStatus:'error',publishError:message,lastPublishAttemptAt:Date.now()});
          D.drafts[id]={...ep,publishStatus:'error',publishError:message};
        }catch(writeError){console.error('Cannot record novel publish error',id,writeError);}
      }
    }
  }
  const pendingDonations=()=>Object.entries(D.donations||{}).filter(([,v])=>v&&v.status==='pending').map(([id,v])=>({...v,id}));
  function copyrightEvidenceOpen(id){
    const record=(D.copyrightEvidence||{})[id];
    if(!record)return toast('ยังไม่มีหลักฐานลิขสิทธิ์สำหรับตอนนี้ · กดเพิ่มลายน้ำ/เก็บหลักฐานก่อน');
    const pages=Array.isArray(record.pages)?record.pages:[];
    const rows=pages.map(p=>'<tr><td>'+esc(p.page)+'</td><td><code>'+esc(p.originalSha256||'-')+'</code></td><td><code>'+esc(p.publishedSha256||'-')+'</code></td></tr>').join('');
    return modal('<h3>หลักฐานลิขสิทธิ์ · '+esc(record.episodeTitle||id)+'</h3><div class="note">เจ้าของผลงาน: '+esc(record.copyrightOwner||'ชมรมสรรพวาทิต')+'<br>เรื่อง: '+esc(record.seriesTitle||'-')+' · EP.'+esc(record.episodeNumber||'-')+'<br>เผยแพร่: '+dateTH(record.publishedAt)+'<br>บันทึกหลักฐาน: '+dateTH(record.recordedAt)+'<br>อัลกอริทึม: '+esc(record.algorithm||'SHA-256')+' · '+esc(record.pageCount||pages.length)+' หน้า</div><div style="overflow:auto;max-height:52vh;margin-top:12px"><table class="table"><thead><tr><th>หน้า</th><th>Hash ต้นฉบับ</th><th>Hash ไฟล์เผยแพร่</th></tr></thead><tbody>'+rows+'</tbody></table></div><p class="muted">ค่า Hash ใช้ตรวจว่าไฟล์ตรงกับภาพต้นฉบับและไฟล์ที่เผยแพร่ที่บันทึกไว้หรือไม่ เป็นหลักฐานประกอบการระบุแหล่งที่มา ไม่ใช่การจดทะเบียนลิขสิทธิ์</p><div class="row" style="margin-top:14px"><button class="btn gold grow" data-close>ปิด</button></div>',{wide:true});
  }
  const pendingComments=()=>Object.entries(D.comments||{}).flatMap(([episode,r])=>Object.entries(r||{}).filter(([,v])=>v&&v.status==='pending').map(([id,v])=>({...v,id,episode})));
  const viewCount=()=>Object.values(D.views||{}).reduce((n,eps)=>n+Object.values(eps||{}).reduce((m,days)=>m+Object.keys(days||{}).length,0),0);
  const reactionCount=()=>Object.values(D.reactions||{}).reduce((n,eps)=>n+Object.keys(eps||{}).length,0);
  function render(){
    if(!ready())return{title:'จัดการนิยายภาพ',body:'<section class="card">หน้านี้สำหรับครูที่ปรึกษาชมรมสรรพวาทิตเท่านั้น</section>'};
    if(D.drafts===null){
      if(D.loadError)return{title:'จัดการนิยายภาพ',body:'<section class="card"><div class="lb">โหลดข้อมูลนิยายไม่สำเร็จ</div><p class="muted">'+esc(D.loadError)+'</p><button class="btn gold" data-act="novelRefresh">ลองโหลดอีกครั้ง</button></section>'};
      load().then(()=>A.rerender()).catch(()=>A.rerender());
      return{title:'จัดการนิยายภาพ',body:'<section class="card">กำลังโหลดข้อมูลนิยายภาพ…</section>'};
    }
    const eps=Object.entries(D.drafts||{}).map(([id,e])=>({...e,id})).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
    const donations=pendingDonations(),comments=pendingComments();
    let b='<section class="card"><div class="lb">ภาพรวมการอ่าน</div><div class="g3"><div><b class="num">'+money(viewCount())+'</b><div class="muted">ยอดอ่านไม่ซ้ำรายวัน</div></div><div><b class="num">'+money(reactionCount())+'</b><div class="muted">ปฏิกิริยา</div></div><div><b class="num">'+money(eps.filter(x=>x.status==="published").length)+'</b><div class="muted">ตอนที่เผยแพร่แล้ว</div></div></div></section>';
    b+='<div class="row wrap" style="margin-bottom:14px"><button class="btn gold" data-act="novelNew">เพิ่มตอนใหม่</button><button class="btn ghost" data-act="novelFeatured">จัดการการ์ดแนะนำและปก EP.1</button><button class="btn ghost" data-act="novelSettings">ตั้งค่าหน้าอ่านและ QR</button><button class="btn ghost" data-act="novelDiagnostic">ทดสอบสิทธิ์อัปโหลด</button><button class="btn ghost" data-act="novelRefresh">รีเฟรชข้อมูล</button><a class="btn ghost" href="novel.html" target="_blank" rel="noopener">เปิดหน้าอ่าน</a><a class="btn ghost" href="https://github.com/Matang41/sapphawathit/actions/workflows/publish-novels.yml" target="_blank" rel="noopener">สถานะระบบตั้งเวลา</a></div>';
    if(D.loadWarning.length)b+='<section class="card"><div class="note warn">โหลดข้อมูลบางส่วนไม่สำเร็จ: '+esc(D.loadWarning.join(' · '))+' · ตรวจสอบ Rules และการเชื่อมต่อ</div></section>';
    b+='<section class="card"><div class="lb">ตอนทั้งหมด ('+eps.length+')</div>'+(eps.map(e=>{
      const state=e.status==='published'?'เผยแพร่แล้ว':e.status==='scheduled'?'อยู่ในคิวเผยแพร่':e.status==='publishing'?'กำลังเผยแพร่':'ฉบับร่าง';
      const publishIssue=e.publishStatus==='error'?'<div class="note warn" style="margin-top:6px">เผยแพร่ไม่สำเร็จ: '+esc(e.publishError||'ไม่ทราบสาเหตุ')+'</div>':'';
      const publishHint=e.status==='scheduled'&&e.publishStatus!=='error'?'<div class="muted">ระบบจะตรวจและเผยแพร่เมื่อถึงกำหนด เมื่อครูเปิดหน้าจัดการ หรือเมื่อ Workflow ทำงาน</div>':'';
      return '<div class="mrow" style="align-items:flex-start"><span class="grow"><b>'+esc(e.title||'ไม่ระบุชื่อ')+'</b><span class="muted">'+state+(e.seriesTitle?' · '+esc(e.seriesTitle)+' · EP.'+esc(e.number||'—'):'')+' · '+(e.publishAt?dateTH(e.publishAt):'ไม่กำหนดเวลา')+' · '+(e.pageCount||0)+' หน้า'+(e.youtubeVideoId?' · มีเพลง YouTube':'')+'</span>'+publishHint+publishIssue+'</span><div class="row wrap"><button class="btn sm ghost" data-act="novelEdit" data-id="'+esc(e.id)+'">แก้ไข</button>'+(e.status==='published'?(D.copyrightEvidence&&D.copyrightEvidence[e.id]?'<button class="btn sm ghost" data-act="novelCopyrightEvidence" data-id="'+esc(e.id)+'">หลักฐานลิขสิทธิ์</button>':'<button class="btn sm ghost" data-act="novelRetryPublish" data-id="'+esc(e.id)+'">เพิ่มลายน้ำ/เก็บหลักฐาน</button>')+'<button class="btn sm ghost" data-act="novelUnpublish" data-id="'+esc(e.id)+'">ถอนเผยแพร่</button>':'')+(e.status==='scheduled'?'<button class="btn sm ghost" data-act="novelRetryPublish" data-id="'+esc(e.id)+'">ส่งเข้าคิวใหม่</button>':'')+'<button class="btn sm danger" data-act="novelDelete" data-id="'+esc(e.id)+'">ลบ</button></div></div>';
    }).join('')||'<div class="empty">ยังไม่มีตอน</div>')+'</section>';
    b+='<section class="card"><div class="lb">แจ้งบริจาครอตรวจสอบ ('+donations.length+')</div>'+(donations.map(d=>'<div class="mrow"><span class="grow"><b>'+money(d.amount)+' บาท · '+esc(d.method==='promptpay'?'พร้อมเพย์':'TrueMoney')+'</b><span class="muted">'+esc(d.name||'ไม่ประสงค์ออกนาม')+' · '+dateTH(d.transferAt)+'</span></span><button class="btn sm" data-act="novelDonationOpen" data-id="'+esc(d.id)+'">ตรวจสอบ</button></div>').join('')||'<div class="empty">ไม่มีรายการค้างตรวจ</div>')+'</section>';
    b+='<section class="card"><div class="lb">ความคิดเห็นรอตรวจสอบ ('+comments.length+')</div>'+(comments.map(c=>'<div class="mrow"><span class="grow"><b>'+esc(c.name||'ผู้สนับสนุน')+'</b><span class="muted">'+esc(c.text||'')+'</span></span><button class="btn sm" data-act="novelCommentOpen" data-id="'+esc(c.id)+'" data-episode="'+esc(c.episode)+'">ตรวจสอบ</button></div>').join('')||'<div class="empty">ไม่มีความคิดเห็นค้างตรวจ</div>')+'</section>';
    return{title:'จัดการนิยายภาพ',body:b};
  }
  A.V.novelreader=()=>({title:'คลังนิยายภาพ',body:'<section class="card"><div class="lb">ห้องอ่านนิยายภาพสรรพวาทิต</div><p>อ่านเรื่องราวและผลงานสร้างสรรค์ของชมรมสรรพวาทิตได้โดยไม่ต้องเข้าสู่ระบบ Google</p><a class="btn gold" href="novel.html" target="_blank" rel="noopener">เปิดห้องอ่านนิยายภาพ</a></section>'});
  A.V.noveladmin=render;
  A.NAVS.push({id:'novelreader',label:'นิยายภาพ',icon:'grid',order:75,show:()=>M.C._club===CLUB});
  A.NAVS.push({id:'noveladmin',label:'จัดการนิยายภาพ',icon:'grid',order:82,show:()=>A.teacher()&&M.C._club===CLUB});
  function parseYoutubeId(value){
    const s=String(value||'').trim();
    if(/^[A-Za-z0-9_-]{11}$/.test(s))return s;
    try{
      const u=new URL(s),host=u.hostname.toLowerCase().replace(/^www\./,'');
      let id='';
      if(host==='youtu.be')id=u.pathname.split('/').filter(Boolean)[0]||'';
      else if(['youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com'].includes(host)){
        id=u.searchParams.get('v')||((u.pathname.match(/\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})/)||[])[1]||'');
      }
      return /^[A-Za-z0-9_-]{11}$/.test(id)?id:'';
    }catch(e){return'';}
  }
  async function encodeFeaturedImage(file){
    let source=null,sourceWidth=0,sourceHeight=0,closeSource=false;
    if(typeof createImageBitmap==='function'){
      try{source=await createImageBitmap(file);sourceWidth=source.width;sourceHeight=source.height;closeSource=true;}catch(e){}
    }
    if(!source){
      const url=URL.createObjectURL(file);
      try{
        const img=await new Promise((resolve,reject)=>{
          const el=new Image();el.onload=()=>resolve(el);el.onerror=()=>reject(new Error('เบราว์เซอร์อ่านภาพนี้ไม่ได้ กรุณาบันทึกเป็น JPG, PNG หรือ WEBP แล้วลองอีกครั้ง'));el.src=url;
        });
        source=img;sourceWidth=img.naturalWidth;sourceHeight=img.naturalHeight;
      }finally{URL.revokeObjectURL(url);}
    }
    try{
      if(!sourceWidth||!sourceHeight)throw new Error('ภาพไม่มีขนาดที่อ่านได้');
      if(sourceWidth*sourceHeight>50000000)throw new Error('ภาพต้นฉบับมีจำนวนพิกเซลสูงเกินขีดจำกัด 50 ล้านพิกเซล');
      const presets=[{edge:4800,q:.95},{edge:4600,q:.93},{edge:4400,q:.91},{edge:4200,q:.89},{edge:4000,q:.87},{edge:3600,q:.85}];
      for(const preset of presets){
        const scale=Math.min(1,preset.edge/Math.max(sourceWidth,sourceHeight),Math.sqrt(30000000/(sourceWidth*sourceHeight)));
        const width=Math.max(1,Math.round(sourceWidth*scale)),height=Math.max(1,Math.round(sourceHeight*scale));
        const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
        const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw new Error('เบราว์เซอร์ไม่สามารถเตรียมพื้นที่แปลงภาพได้');
        ctx.drawImage(source,0,0,width,height);
        let data=canvas.toDataURL('image/webp',preset.q);
        if(!data.startsWith('data:image/webp;base64,')){
          const jpegCanvas=document.createElement('canvas');jpegCanvas.width=width;jpegCanvas.height=height;
          const jpegCtx=jpegCanvas.getContext('2d');jpegCtx.fillStyle='#fff';jpegCtx.fillRect(0,0,width,height);jpegCtx.drawImage(source,0,0,width,height);
          data=jpegCanvas.toDataURL('image/jpeg',preset.q);
        }
        if(data.length<=11500000){
          return {data,width,height,originalWidth:sourceWidth,originalHeight:sourceHeight,mime:data.slice(5,data.indexOf(';')),format:data.startsWith('data:image/webp')?'WebP':'JPEG',quality:preset.q};
        }
      }
      throw new Error('ไฟล์ยังใหญ่เกิน 8 MB หลังปรับคุณภาพ กรุณาส่งออกภาพในขนาดไม่เกิน 4,800 px หรือ JPEG/WEBP');
    }finally{if(closeSource&&source&&source.close)source.close();}
  }
  // Episode-page encoder: store each page as one reasonably sized RTDB value.
  // Separate from encodeFeaturedImage, which supports larger, chunked posters.
  async function encodeNovelImage(file){
    let source=null,width=0,height=0,closeSource=false;
    if(typeof createImageBitmap==='function'){
      try{source=await createImageBitmap(file);width=source.width;height=source.height;closeSource=true;}catch(e){}
    }
    if(!source){
      const url=URL.createObjectURL(file);
      try{
        source=await new Promise((resolve,reject)=>{
          const img=new Image();
          img.onload=()=>resolve(img);
          img.onerror=()=>reject(new Error('อ่านภาพหน้าตอนไม่ได้ กรุณาบันทึกเป็น JPG, PNG หรือ WEBP แล้วลองใหม่'));
          img.src=url;
        });
        width=source.naturalWidth;height=source.naturalHeight;
      }finally{URL.revokeObjectURL(url);}
    }
    try{
      if(!width||!height)throw new Error('ภาพไม่มีขนาดที่อ่านได้');
      if(width*height>40000000)throw new Error('ภาพหน้าตอนมีขนาดเกิน 40 ล้านพิกเซล');
      const presets=[{edge:2600,q:.88},{edge:2400,q:.84},{edge:2200,q:.80},{edge:2000,q:.76},{edge:1800,q:.72},{edge:1600,q:.68}];
      for(const preset of presets){
        const scale=Math.min(1,preset.edge/Math.max(width,height),Math.sqrt(18000000/(width*height)));
        const outW=Math.max(1,Math.round(width*scale)),outH=Math.max(1,Math.round(height*scale));
        const canvas=document.createElement('canvas');canvas.width=outW;canvas.height=outH;
        const ctx=canvas.getContext('2d',{alpha:true});
        if(!ctx)throw new Error('เบราว์เซอร์สร้างพื้นที่แปลงภาพไม่ได้');
        ctx.drawImage(source,0,0,outW,outH);
        let data=canvas.toDataURL('image/webp',preset.q);
        if(!data.startsWith('data:image/webp;base64,')){
          const jpg=document.createElement('canvas');jpg.width=outW;jpg.height=outH;
          const jctx=jpg.getContext('2d');
          if(!jctx)throw new Error('เบราว์เซอร์สร้างภาพ JPEG ไม่ได้');
          jctx.fillStyle='#fff';jctx.fillRect(0,0,outW,outH);jctx.drawImage(source,0,0,outW,outH);
          data=jpg.toDataURL('image/jpeg',preset.q);
        }
        if(data.length<=2200000)return {data,width:outW,height:outH,format:data.startsWith('data:image/webp')?'WebP':'JPEG'};
      }
      throw new Error('ภาพหน้าตอนยังใหญ่เกิน 1.6 MB หลังบีบอัด กรุณาลดขนาดภาพต้นฉบับ');
    }finally{if(closeSource&&source&&source.close)source.close();}
  }
  async function uploadFeaturedImage(imageId,encoded,onProgress){
    const base='public/novelReader/featuredImages/'+imageId,header=encoded.data.slice(0,encoded.data.indexOf(',')+1);
    const payload=encoded.data.slice(header.length),chunkSize=240000,total=Math.ceil(payload.length/chunkSize);
    await del(base);
    for(let i=0;i<total;i++){
      const piece=payload.slice(i*chunkSize,(i+1)*chunkSize);
      await set(base+'/parts/'+String(i).padStart(4,'0'),piece);
      if(onProgress)onProgress(i+1,total);
    }
    await set(base+'/meta',{
      version:2,mime:encoded.mime,width:encoded.width,height:encoded.height,
      originalWidth:encoded.originalWidth,originalHeight:encoded.originalHeight,
      parts:total,bytes:Math.round(payload.length*.75),format:encoded.format,
      updatedAt:Date.now()
    });
    return base;
  }
  async function readFeaturedImage(imageId){
    if(!imageId)return '';
    const root='public/novelReader/featuredImages/'+imageId;
    const meta=await get(root+'/meta');
    if(meta&&meta.version===2&&Number(meta.parts)>0){
      const total=Math.min(60,Number(meta.parts)),keys=Array.from({length:total},(_,i)=>String(i).padStart(4,'0')),values=[];
      for(let i=0;i<keys.length;i+=6)values.push(...await Promise.all(keys.slice(i,i+6).map(k=>get(root+'/parts/'+k))));
      if(values.some(x=>typeof x!=='string'))throw new Error('ภาพเดิมโหลดไม่ครบทุกส่วน');
      return 'data:'+(meta.mime||'image/webp')+';base64,'+values.join('');
    }
    // Backward compatibility with the previous single data-URL format.
    const legacy=await get(root);
    return typeof legacy==='string'?legacy:'';
  }
  function episodeForm(id){
    if(!ready())return;
    const old=id?(D.drafts||{})[id]:null;
    if(id&&!old)return toast('ไม่พบตอนที่ต้องการแก้ไข');
    const seriesMap=new Map();
    Object.values(D.drafts||{}).forEach(ep=>{const sid=String(ep&&ep.seriesId||'').trim();if(sid&&!seriesMap.has(sid))seriesMap.set(sid,String(ep.seriesTitle||ep.title||'เรื่องไม่ระบุชื่อ'));});
    const selectedSeriesId=String(old?.seriesId||'__new__');
    const seriesSelectHTML='<select class="in" id="na-series-select"><option value="__new__" '+(selectedSeriesId==='__new__'?'selected':'')+'>สร้างเรื่องใหม่</option>'+Array.from(seriesMap.entries()).map(([sid,title])=>'<option value="'+esc(sid)+'" data-title="'+esc(title)+'" '+(sid===selectedSeriesId?'selected':'')+'>'+esc(title)+'</option>').join('')+'</select>';
    const continuityValue=['ongoing','scheduled','final'].includes(old?.continuity)?old.continuity:(old?.nextEpisodeAt?'scheduled':'ongoing');
    let requestedStatus='draft';
    const oldYoutube=old?.youtubeVideoId?'https://youtu.be/'+old.youtubeVideoId:'';
    const oldHashtags=(Array.isArray(old?.hashtags)?old.hashtags:[]).map(x=>'#'+String(x).replace(/^#+/,'')).join(' ')||'#รักวุ่นวายนายสรรพวาทิต';
    const w=modal('<h3>'+(old?'แก้ไขตอน':'เพิ่มตอนใหม่')+'</h3><form class="form">'+
      A.fld('ชื่อตอน','<input class="in" id="na-title" maxlength="120" required value="'+esc(old?.title||'')+'">')+
      A.fld('เลขตอน / ลำดับ','<input class="in" id="na-number" type="number" min="1" step="1" value="'+esc(old?.number||1)+'">','เลขตอนจะเรียงภายในเรื่องที่เลือก')+
      A.fld('เรื่อง / ชุดนิยาย',seriesSelectHTML,'เลือกเรื่องเดิมเพื่อเชื่อมตอนเข้าด้วยกัน หรือสร้างเรื่องใหม่ · ระบบจะเชื่อมเฉพาะตอนที่มีรหัสเรื่องเดียวกัน')+
      A.fld('ชื่อเรื่องหลัก','<input class="in" id="na-series-title" maxlength="120" value="'+esc(old?.seriesTitle||'')+'" '+(old?.seriesId?'readonly':'')+' placeholder="เช่น รักวุ่นวายนายสรรพวาทิต">','ชื่อเรื่องที่ใช้แสดงกับทุกตอนในชุดนี้')+
      A.fld('สถานะหลังจบตอนนี้','<select class="in" id="na-continuity"><option value="ongoing" '+(continuityValue==='ongoing'?'selected':'')+'>ยังมีตอนต่อไป · กำลังจัดทำ</option><option value="scheduled" '+(continuityValue==='scheduled'?'selected':'')+'>กำหนดวันเผยแพร่ตอนถัดไปแล้ว</option><option value="final" '+(continuityValue==='final'?'selected':'')+'>ตอนนี้เป็นตอนสุดท้าย · จบบริบูรณ์</option></select>','ใช้กำหนดข้อความท้ายตอน หากมีตอนถัดไปเผยแพร่แล้ว ระบบจะแสดงปุ่มอ่านตอนถัดไปก่อนสถานะนี้')+
      '<div id="na-next-schedule" '+(continuityValue==='scheduled'?'':'hidden')+'>'+A.fld('วันและเวลาเผยแพร่ตอนถัดไป (เวลาไทย)','<input class="in" id="na-next-time" type="datetime-local" value="'+dtLocal(old?.nextEpisodeAt||null)+'">')+A.fld('ชื่อตอนถัดไป (ไม่บังคับ)','<input class="in" id="na-next-title" maxlength="120" value="'+esc(old?.nextEpisodeTitle||'')+'" placeholder="ชื่อ EP. ถัดไปถ้าต้องการแสดง">')+'</div>'+
      A.fld('เรื่องย่อ','<textarea class="in" id="na-synopsis" rows="3" maxlength="600">'+esc(old?.synopsis||'')+'</textarea>')+
      A.fld('หมวดหมู่เรื่อง','<input class="in" id="na-category" maxlength="60" value="'+esc(old?.category||'')+'" placeholder="เช่น โรแมนติก, ชีวิตในชมรม, มิตรภาพ">','ตอนที่อยู่หมวดหมู่เดียวกันจะแสดงรวมเป็นกลุ่มในคลังนิยายภาพ')+
      A.fld('แฮชแท็ก','<input class="in" id="na-hashtags" maxlength="300" value="'+esc(oldHashtags)+'" placeholder="#รักวุ่นวายนายสรรพวาทิต #ดนตรีไทย #BL">','ใส่ # นำหน้าแต่ละคำ คั่นด้วยเว้นวรรคหรือจุลภาคได้ สูงสุด 12 แท็ก ผู้อ่านกดแท็กเพื่อค้นหาเรื่องที่เกี่ยวข้อง')+
      A.fld('ภาพปก URL (เว้นว่างเพื่อใช้ค่าเริ่มต้นของ EP.1)','<input class="in" id="na-cover" type="text" value="'+esc(old?.cover||'')+'" placeholder="https://… หรือ assets/novel/…">')+
      A.fld('เพลงประกอบตอนจาก YouTube (ไม่บังคับ)','<input class="in" id="na-youtube" type="url" value="'+esc(oldYoutube)+'" placeholder="วางลิงก์ YouTube ของเพลงประกอบ">','รองรับลิงก์ youtube.com/watch, youtu.be, Shorts หรือรหัสวิดีโอ 11 ตัวอักษร')+
      A.fld('การเล่นเพลง','<label class="ck"><input type="checkbox" id="na-autoplay" '+(old?.youtubeAutoplay!==false?'checked':'')+'><span>พยายามเริ่มเพลงอัตโนมัติเมื่อเปิดตอน</span></label>','เบราว์เซอร์มือถืออาจเริ่มได้เฉพาะแบบปิดเสียง ผู้อ่านสามารถแตะปุ่มเปิดเสียงได้')+
      A.fld('กำหนดเผยแพร่ (เวลาไทย)','<input class="in" id="na-time" type="datetime-local" value="'+dtLocal(old?.publishAt||Date.now())+'">','ไม่ต้องกำหนดเวลาก็ได้เมื่อบันทึกเป็นฉบับร่าง')+
      A.fld('ภาพหน้าตอน (เลือกได้หลายภาพ)','<input class="in" id="na-pages" type="file" accept="image/*" multiple>','สูงสุด 20 หน้า · คงสัดส่วนและรายละเอียดภาพ · บีบอัดเป็น WebP คุณภาพสูง · บันทึกทีละหน้าเพื่อป้องกันการส่งข้อมูลก้อนใหญ่ หากไม่เลือกภาพใหม่จะเก็บภาพเดิม')+
      '<div id="na-progress" class="note" style="margin-top:10px">ยังไม่ได้เลือกภาพใหม่</div>'+
      '<div class="note">ภาพจะเก็บความละเอียดเดิมเท่าที่ขนาดไฟล์รองรับ โดยไม่ย่อเหลือ 1,400 พิกเซลเหมือนระบบเดิม · สูงสุดประมาณ 1.6 MB ต่อหน้า</div>'+
      '<div class="note">เผยแพร่ทันที: ระบบจะอัปโหลดภาพและเผยแพร่ตรงผ่านบัญชีครู · ตั้งเวลา: ระบบจะเผยแพร่เมื่อถึงกำหนดโดย Workflow หรือเมื่อครูเปิดหน้าจัดการ</div>'+
      '<div class="row wrap" style="margin-top:14px"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button type="submit" class="btn ghost grow" data-status="draft">บันทึกร่าง</button><button type="submit" class="btn ghost grow" data-status="scheduled">ตั้งเวลา</button><button type="submit" class="btn gold grow" data-status="now">เผยแพร่ทันที</button></div></form>',{sticky:true,wide:true});
    const form=$('form',w),fileInput=$('#na-pages',w),progress=$('#na-progress',w);
    const seriesSelect=$('#na-series-select',w),seriesTitleInput=$('#na-series-title',w),continuitySelect=$('#na-continuity',w),nextSchedule=$('#na-next-schedule',w);
    function syncSeriesFields(){const opt=seriesSelect.options[seriesSelect.selectedIndex];const isNew=seriesSelect.value==='__new__';seriesTitleInput.readOnly=!isNew;if(!isNew)seriesTitleInput.value=opt?.dataset.title||'';}
    function syncNextSchedule(){nextSchedule.hidden=continuitySelect.value!=='scheduled';}
    seriesSelect.addEventListener('change',()=>{syncSeriesFields();if(seriesSelect.value==='__new__'){if(!old)$('#na-number',w).value='1';}else if(seriesSelect.value!==String(old?.seriesId||'')){const nums=Object.values(D.drafts||{}).filter(ep=>ep&&String(ep.seriesId||'')===seriesSelect.value).map(ep=>Number(ep.number)||0);$('#na-number',w).value=String(Math.max(0,...nums)+1);}});
    continuitySelect.addEventListener('change',syncNextSchedule);
    syncSeriesFields();syncNextSchedule();
    w.querySelectorAll('button[data-status]').forEach(btn=>btn.addEventListener('click',()=>{requestedStatus=btn.dataset.status;}));
    fileInput.addEventListener('change',()=>{
      const files=Array.from(fileInput.files||[]);
      progress.textContent=files.length?('เลือกแล้ว '+files.length+' ภาพ · '+(files.reduce((n,f)=>n+f.size,0)/1024/1024).toFixed(2)+' MB · ระบบจะบีบอัดและบันทึกทีละหน้า'):'ยังไม่ได้เลือกภาพใหม่ · คงภาพเดิมไว้';
    });
    form.addEventListener('submit',async ev=>{
      ev.preventDefault();
      const status=requestedStatus,nextStatus=status==='now'?'publishing':status;
      const title=$('#na-title',w).value.trim(),synopsis=$('#na-synopsis',w).value.trim(),cover=$('#na-cover',w).value.trim();
      const timeValue=$('#na-time',w).value;
      const publishAt=status==='now'?Date.now():(timeValue?parseLocal(timeValue):null);
      const number=Number($('#na-number',w).value);
      const seriesChoice=seriesSelect.value,seriesOption=seriesSelect.options[seriesSelect.selectedIndex];
      const seriesId=seriesChoice==='__new__'?'series_'+String(M.uid()).replace(/[^a-z0-9_-]/gi,'').slice(0,80):seriesChoice;
      const seriesTitle=(seriesChoice==='__new__'?seriesTitleInput.value:seriesOption?.dataset.title||seriesTitleInput.value).trim().slice(0,120);
      const continuity=continuitySelect.value;
      const nextTimeValue=$('#na-next-time',w).value;
      const nextEpisodeAt=continuity==='scheduled'&&nextTimeValue?parseLocal(nextTimeValue):null;
      const nextEpisodeTitle=$('#na-next-title',w).value.trim().slice(0,120);
      const youtubeInput=$('#na-youtube',w).value.trim(),youtubeVideoId=youtubeInput?parseYoutubeId(youtubeInput):null;
      const category=$('#na-category',w).value.trim().slice(0,60);
      const rawHashtags=$('#na-hashtags',w).value.split(/[ ,]+/).map(x=>x.replace(/^#+/,'').trim()).filter(Boolean);
      if(rawHashtags.some(x=>{const chars=Array.from(x);return chars.length>40||!chars.every(ch=>{const cp=ch.codePointAt(0);return (cp>=0x0E00&&cp<=0x0E7F)||/[A-Za-z0-9_-]/.test(ch);});}))return toast('แฮชแท็กใช้ตัวอักษรไทย/อังกฤษ ตัวเลข ขีดกลาง หรือ _ เท่านั้น');
      const hashtags=[...new Set(rawHashtags)].slice(0,12);
      const youtubeAutoplay=$('#na-autoplay',w).checked;
      if(!title)return toast('กรอกชื่อตอนก่อน');
      if(!Number.isInteger(number)||number<1)return toast('เลขตอนต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป');
      if(!seriesTitle)return toast('กรุณากรอกชื่อเรื่องหลัก หรือเลือกเรื่องที่มีอยู่');
      if(!/^[a-z0-9_-]{4,100}$/i.test(seriesId))return toast('รหัสเรื่องไม่ถูกต้อง กรุณาเลือกเรื่องใหม่อีกครั้ง');
      const duplicateEpisode=Object.entries(D.drafts||{}).some(([otherId,ep])=>otherId!==id&&ep&&String(ep.seriesId||'')===seriesId&&Number(ep.number)===number);
      if(duplicateEpisode)return toast('เรื่องนี้มี EP.'+number+' อยู่แล้ว กรุณาใช้เลขตอนอื่น');
      if(continuity==='scheduled'&&(!Number.isFinite(nextEpisodeAt)||nextEpisodeAt<=Date.now()))return toast('กรุณากำหนดวันและเวลาตอนถัดไปในอนาคต');
      if(nextStatus==='scheduled'&&!Number.isFinite(publishAt))return toast('กรุณากำหนดวันและเวลาเผยแพร่');
      if(cover&&!(/^https:\/\//i.test(cover)||/^assets\/novel\/[a-z0-9._-]+$/i.test(cover)))return toast('ภาพปกต้องเป็น URL https:// หรือไฟล์ใน assets/novel/');
      if(youtubeInput&&!youtubeVideoId)return toast('ลิงก์ YouTube ไม่ถูกต้อง กรุณาวางลิงก์วิดีโอหรือรหัส YouTube 11 ตัวอักษร');
      const files=Array.from(fileInput.files||[]);
      if(files.length>20)return toast('หนึ่งตอนเลือกภาพได้ไม่เกิน 20 หน้า');
      if(files.some(f=>!String(f.type||'').startsWith('image/')))return toast('เลือกเฉพาะไฟล์ภาพเท่านั้น');
      if(files.some(f=>f.size>25*1024*1024))return toast('ไฟล์ต้นฉบับต้องไม่เกิน 25 MB ต่อภาพ');
      if(!old&&!files.length)return toast('เลือกภาพหน้าตอนอย่างน้อยหนึ่งภาพ');
      const buttons=Array.from(w.querySelectorAll('button[data-status]'));
      buttons.forEach(btn=>btn.disabled=true);
      const selected=buttons.find(btn=>btn.dataset.status===status);
      if(selected)selected.textContent='กำลังบันทึก…';
      let newVersion=null,activeEpisodeId=id||null,draftSaved=false;
      try{
        const episodeId=activeEpisodeId||M.uid();
        activeEpisodeId=episodeId;
        let pageCount=Number(old?.pageCount)||0,pageVersion=old?.pageVersion||null,totalChars=0;
        if(files.length){
          newVersion=M.uid().replace(/[^a-z0-9_-]/gi,'').slice(0,40);
          for(let i=0;i<files.length;i++){
            progress.textContent='กำลังแปลงภาพหน้า '+(i+1)+'/'+files.length+' เป็น WebP ความละเอียดสูง…';
            const optimized=await encodeNovelImage(files[i]);
            totalChars+=optimized.data.length;
            if(totalChars>36000000)throw new Error('ภาพรวมทั้งตอนเกิน 27 MB หลังบีบอัด กรุณาแบ่งเป็นหลายตอน');
            progress.textContent='กำลังบันทึกหน้า '+(i+1)+'/'+files.length+' ('+optimized.width+' × '+optimized.height+' px · '+optimized.format+')…';
            await set('novelDraftPages/'+episodeId+'/'+newVersion+'/'+(i+1),optimized.data);
          }
          pageCount=files.length;pageVersion=newVersion;
        }
        if(!pageCount)throw new Error('ไม่พบภาพหน้าตอน');
        const rec={
          title,synopsis,cover:cover|| (number===1?'assets/novel/ep1-cover.webp':old?.cover||null),
          number,pageCount,pageVersion:pageVersion||null,youtubeVideoId,youtubeAutoplay,
          category,hashtags,seriesId,seriesTitle,continuity,
          nextEpisodeAt:continuity==='scheduled'?nextEpisodeAt:null,
          nextEpisodeTitle:continuity==='scheduled'?(nextEpisodeTitle||null):null,
          publishAt:(nextStatus==='scheduled'||nextStatus==='publishing')?publishAt:null,status:nextStatus,
          publishStatus:nextStatus==='scheduled'?'queued':nextStatus==='publishing'?'processing':null,publishError:null,
          createdAt:old?.createdAt||Date.now(),updatedAt:Date.now(),order:number
        };
        progress.textContent='ภาพครบแล้ว กำลังบันทึกข้อมูลตอน…';
        await set('novelDrafts/episodes/'+episodeId,rec);
        draftSaved=true;
        if(status==='now'){
          progress.textContent='ภาพครบแล้ว กำลังเผยแพร่ไปยังหน้าสาธารณะ…';
          await publishEpisodeNow(episodeId,rec);
        }
        if(files.length&&old){
          try{
            if(old.pageVersion)await del('novelDraftPages/'+episodeId+'/'+old.pageVersion);
            else{
              const previous=await get('novelDraftPages/'+episodeId);
              for(const key of Object.keys(previous||{}).filter(k=>/^\d+$/.test(k)))await del('novelDraftPages/'+episodeId+'/'+key);
            }
          }catch(cleanError){console.warn('Old novel image cleanup failed',cleanError);}
        }
        progress.textContent='บันทึกเรียบร้อย';
        toast(status==='now'?'เผยแพร่ตอนสำเร็จแล้ว':nextStatus==='scheduled'?'บันทึกเข้าคิวแล้ว · ระบบจะเผยแพร่เมื่อถึงกำหนด':'บันทึกร่างเรียบร้อย');
        w.remove();await load();A.rerender();
      }catch(e){
        const msg=e&&e.message?e.message:String(e);
        if(draftSaved&&status==='now'){
          try{await upd('novelDrafts/episodes/'+activeEpisodeId,{status:'scheduled',publishStatus:'error',publishError:msg.slice(0,300),publishAt:Date.now(),lastPublishAttemptAt:Date.now()});}catch(markError){console.error('Cannot save publish error state',markError);}
        }
        if(newVersion&&!draftSaved){try{await del('novelDraftPages/'+activeEpisodeId+'/'+newVersion);}catch(cleanError){}}
        progress.textContent=(draftSaved?'บันทึกภาพแล้ว แต่เผยแพร่ไม่สำเร็จ: ':'บันทึกไม่สำเร็จ: ')+msg;
        toast('บันทึกไม่สำเร็จ: '+msg,8000);
        buttons.forEach(btn=>btn.disabled=false);
        if(selected)selected.textContent=status==='draft'?'บันทึกร่าง':status==='now'?'เผยแพร่ทันที':'ตั้งเวลา';
      }
    });
  }

  function readFeaturedCards(){
    const saved=D.settings&&D.settings.featuredCards;
    if(Array.isArray(saved))return saved.filter(Boolean);
    if(saved&&typeof saved==='object')return Object.values(saved).filter(Boolean);
    return [{id:'ep1-featured',title:'รักวุ่นวายนายสรรพวาทิต',eyebrow:'เรื่องแรก · SAPPHAWATHIT BL SERIES',subtitle:'EP.1 · เพื่อนสนิท...คิดไม่ซื่อ',description:'เรื่องราวความสัมพันธ์ที่เริ่มต้นจากคำว่าเพื่อน ในบรรยากาศชมรมดนตรีไทยสรรพวาทิต',buttonText:'อ่านเรื่องนี้',episodeId:'',imageId:'ep1',imageFit:'cover',imagePosition:'center',visible:true,order:1}];
  }
  function featuredManager(){
    if(!ready())return;
    const cards=readFeaturedCards().slice().sort((x,y)=>(+x.order||0)-(+y.order||0));
    const w=modal('<h3>จัดการการ์ดแนะนำหน้าแรก</h3><p class="muted">แก้ไขข้อความ ภาพโปสเตอร์ EP.1 ลิงก์ไปยังตอน และลำดับการแสดงได้</p><div class="row wrap" style="margin-bottom:14px"><button class="btn gold" id="nf-add">เพิ่มการ์ดแนะนำ</button><button class="btn ghost" data-close>ปิด</button></div>'+(cards.map((c,i)=>'<div class="mrow"><span class="grow"><b>'+esc(c.title||'การ์ดไม่มีชื่อ')+'</b><span class="muted">'+(c.visible===false?'ซ่อน':'แสดง')+' · ลำดับ '+(c.order||i+1)+'</span></span><button class="btn sm ghost" data-edit="'+esc(c.id)+'">แก้ไข</button><button class="btn sm danger" data-delete="'+esc(c.id)+'">ลบ</button></div>').join('')||'<div class="empty">ยังไม่มีการ์ดแนะนำ</div>'),{wide:true});
    $('#nf-add',w).onclick=()=>featuredCardForm(null,()=>{w.remove();featuredManager();});
    w.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>featuredCardForm(b.dataset.edit,()=>{w.remove();featuredManager();}));
    w.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{
      const id=b.dataset.delete,card=cards.find(x=>x.id===id);
      if(!await M.confirmBox('ลบการ์ดแนะนำ','ลบการ์ด “'+esc(card?.title||'')+'” หรือไม่','ลบการ์ด',true))return;
      try{await set('public/novelReader/settings/featuredCards',cards.filter(x=>x.id!==id));if(card?.imageId&&card.imageId!=='ep1')await del('public/novelReader/featuredImages/'+card.imageId);await load();w.remove();featuredManager();A.rerender();toast('ลบการ์ดแนะนำแล้ว');}
      catch(e){toast('ลบการ์ดไม่สำเร็จ: '+(e.message||e),8000);}
    });
  }
  function featuredCardForm(id,onDone){
    if(!ready())return;
    const cards=readFeaturedCards(),old=cards.find(x=>x.id===id)||null;
    const cardId=id||('feature_'+M.uid()),eps=Object.entries(D.drafts||{}).map(([key,e])=>({id:key,...e}));
    const options='<option value="">— ลิงก์ไปคลังนิยาย —</option>'+eps.map(e=>'<option value="'+esc(e.id)+'" '+(old?.episodeId===e.id?'selected':'')+'>'+esc('EP.'+(e.number||'?')+' · '+(e.title||'ไม่มีชื่อ'))+'</option>').join('');
    const defaults={layout:'split',theme:'plum',imageAspect:'16/9',imageFit:'cover',imageX:50,imageY:50,textAlign:'left'};
    const val=(key)=>old&&old[key]!==undefined?old[key]:defaults[key];
    const ratios=[['16/9','16:9 แนวนอน'],['3/2','3:2 กว้าง'],['4/5','4:5 แนวตั้ง'],['1/1','1:1 สี่เหลี่ยม'],['auto','ตามภาพต้นฉบับ']];
    const w=modal('<h3>'+(old?'ปรับแต่งการ์ดแนะนำ':'สร้างการ์ดแนะนำ')+'</h3>'+
      '<p class="muted">แก้ภาพและหน้าตาการ์ดได้โดยดูตัวอย่างสดก่อนกดบันทึก การเปลี่ยนภาพจะไม่แทนที่ภาพเดิมจนกว่าจะอัปโหลดครบและบันทึกสำเร็จ</p>'+
      '<div class="nf-editor-grid"><div class="nf-editor-fields"><form class="form">'+
      A.fld('หัวข้อหลัก','<input class="in" id="nf-title" maxlength="120" required value="'+esc(old?.title||'')+'">')+
      A.fld('ข้อความเล็กด้านบน','<input class="in" id="nf-eyebrow" maxlength="100" value="'+esc(old?.eyebrow||'')+'">')+
      A.fld('ป้ายกำกับ / Badge','<input class="in" id="nf-badge" maxlength="36" value="'+esc(old?.badge||'')+'" placeholder="เช่น ORIGINAL SERIES">')+
      A.fld('ชื่อบท / คำโปรยสั้น','<input class="in" id="nf-subtitle" maxlength="120" value="'+esc(old?.subtitle||'')+'">')+
      A.fld('รายละเอียด','<textarea class="in" id="nf-description" rows="3" maxlength="600">'+esc(old?.description||'')+'</textarea>')+
      A.fld('ข้อความบนปุ่ม','<input class="in" id="nf-button" maxlength="40" value="'+esc(old?.buttonText||'อ่านเรื่องนี้')+'">')+
      A.fld('ลิงก์ไปยังตอน','<select class="in" id="nf-episode">'+options+'</select>')+
      A.fld('หรือใส่ลิงก์ภายนอก (https://)','<input class="in" id="nf-url" type="url" value="'+esc(old?.customUrl||'')+'" placeholder="https://…">')+
      A.fld('ลำดับการแสดง','<input class="in" id="nf-order" type="number" min="1" value="'+esc(old?.order||cards.length+1)+'">')+
      A.fld('ภาพปก / โปสเตอร์ความละเอียดสูง','<input class="in" id="nf-image" type="file" accept="image/*">','รองรับภาพต้นฉบับขนาดใหญ่ สูงสุด 50 ล้านพิกเซล · คงความละเอียดได้ถึง 4,800 px · WebP คุณภาพสูง · อัปโหลดแยกเป็นชิ้นเพื่อป้องกันการบันทึกก้อนใหญ่')+
      '<div class="nf-upload-status" id="nf-status">ภาพเดิมจะยังคงใช้งานจนกว่าภาพใหม่จะอัปโหลดครบ</div>'+
      '<div class="nf-section-label">รูปแบบการ์ด</div>'+
      A.fld('การจัดวาง','<select class="in" id="nf-layout"><option value="split" '+(val('layout')==='split'?'selected':'')+'>ภาพซ้าย · ข้อความขวา</option><option value="top" '+(val('layout')==='top'?'selected':'')+'>ภาพบน · ข้อความล่าง</option><option value="overlay" '+(val('layout')==='overlay'?'selected':'')+'>ภาพเต็ม · ข้อความซ้อน</option></select>')+
      A.fld('สัดส่วนภาพ','<select class="in" id="nf-ratio">'+ratios.map(([v,t])=>'<option value="'+v+'" '+(val('imageAspect')===v?'selected':'')+'>'+t+'</option>').join('')+'</select>')+
      A.fld('การแสดงภาพ','<select class="in" id="nf-fit"><option value="cover" '+(val('imageFit')==='cover'?'selected':'')+'>เต็มกรอบ (Cover)</option><option value="contain" '+(val('imageFit')==='contain'?'selected':'')+'>เห็นภาพครบ (Contain)</option></select>')+
      '<div class="nf-section-label">ปรับตำแหน่งภาพ</div>'+
      '<label class="nf-range-label">ตำแหน่งแนวนอน <output id="nf-x-value">'+val('imageX')+'%</output></label><input class="in nf-range" id="nf-x" type="range" min="0" max="100" value="'+val('imageX')+'">'+
      '<label class="nf-range-label">ตำแหน่งแนวตั้ง <output id="nf-y-value">'+val('imageY')+'%</output></label><input class="in nf-range" id="nf-y" type="range" min="0" max="100" value="'+val('imageY')+'">'+
      '<div class="nf-section-label">โทนและตัวอักษร</div>'+
      A.fld('ธีมสี','<select class="in" id="nf-theme"><option value="plum" '+(val('theme')==='plum'?'selected':'')+'>ม่วงพลัม · ทอง</option><option value="cream" '+(val('theme')==='cream'?'selected':'')+'>ครีมสว่าง</option><option value="rose" '+(val('theme')==='rose'?'selected':'')+'>ชมพูอมม่วง</option><option value="dark" '+(val('theme')==='dark'?'selected':'')+'>กลางคืน</option></select>')+
      A.fld('จัดข้อความ','<select class="in" id="nf-align"><option value="left" '+(val('textAlign')==='left'?'selected':'')+'>ชิดซ้าย</option><option value="center" '+(val('textAlign')==='center'?'selected':'')+'>กึ่งกลาง</option></select>')+
      '<label class="ck"><input type="checkbox" id="nf-visible" '+(old?.visible!==false?'checked':'')+'><span>แสดงการ์ดนี้บนหน้าอ่าน</span></label>'+
      '<div class="row wrap" style="margin-top:16px"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button type="submit" class="btn gold grow">บันทึกการ์ด</button></div></form></div>'+
      '<aside class="nf-preview-panel"><b>ตัวอย่างการแสดงผล</b><div id="nf-live-preview" class="nf-preview-canvas"></div><p class="muted">ตัวอย่างนี้จำลองสัดส่วนและตำแหน่งภาพบนหน้าอ่าน</p></aside></div>',{sticky:true,wide:true});
    const form=$('form',w),file=$('#nf-image',w),status=$('#nf-status',w),preview=$('#nf-live-preview',w);
    let previewUrl=null;
    const selectedImage=old?.imageId==='ep1'?'assets/novel/ep1-cover.webp':'';
    const escapeValue=v=>esc(String(v||''));
    function drawPreview(){
      const layout=$('#nf-layout',w).value,theme=$('#nf-theme',w).value,align=$('#nf-align',w).value;
      const ratio=$('#nf-ratio',w).value.replace('/',' / '),fit=$('#nf-fit',w).value;
      const x=$('#nf-x',w).value,y=$('#nf-y',w).value;
      $('#nf-x-value',w).textContent=x+'%';$('#nf-y-value',w).textContent=y+'%';
      preview.innerHTML='<article class="nr-featured nr-feature-card nr-layout-'+layout+' nr-theme-'+theme+' nr-align-'+align+'"><div class="nr-feature-media" style="--nr-feature-ratio:'+ratio+';--nr-feature-fit:'+fit+';--nr-feature-x:'+x+'%;--nr-feature-y:'+y+'%"><img id="nf-preview-photo" src="'+(previewUrl||selectedImage)+'" alt=""></div><div class="nr-featured-copy"><div class="nr-kicker">'+escapeValue($('#nf-eyebrow',w).value||'SAPPHAWATHIT')+'</div>'+(($('#nf-badge',w).value.trim())?'<span class="nr-feature-badge">'+escapeValue($('#nf-badge',w).value)+'</span>':'')+'<h2>'+escapeValue($('#nf-title',w).value||'ชื่อเรื่องแนะนำ')+'</h2><p class="nr-featured-episode">'+escapeValue($('#nf-subtitle',w).value||'ชื่อบท / คำโปรย')+'</p><p class="nr-muted">'+escapeValue($('#nf-description',w).value||'เรื่องย่อของนิยายภาพจะแสดงตรงนี้')+'</p><span class="nr-btn gold">'+escapeValue($('#nf-button',w).value||'อ่านเรื่องนี้')+'</span></div></article>';
    }
    drawPreview();
    if(old?.imageId&&old.imageId!=='ep1'){
      readFeaturedImage(old.imageId).then(data=>{if(data&&!previewUrl){previewUrl=data;drawPreview();}}).catch(()=>{});
    }
    form.querySelectorAll('input,textarea,select').forEach(el=>{
      if(el.id==='nf-image')return;
      el.addEventListener('input',drawPreview);el.addEventListener('change',drawPreview);
    });
    file.addEventListener('change',()=>{
      const picked=file.files&&file.files[0];
      if(previewUrl&&previewUrl.startsWith('blob:'))URL.revokeObjectURL(previewUrl);
      previewUrl=null;
      if(picked){
        if(!String(picked.type||'').startsWith('image/')){status.textContent='ไฟล์ที่เลือกไม่ใช่ภาพ';return;}
        previewUrl=URL.createObjectURL(picked);
      }
      status.textContent=picked?'เลือก '+picked.name+' · '+(picked.size/1048576).toFixed(2)+' MB · จะแปลงภาพความละเอียดสูงและอัปโหลดเป็นชิ้นเล็ก':'คงภาพเดิม';
      drawPreview();
    });
    form.addEventListener('submit',async ev=>{
      ev.preventDefault();
      const btn=form.querySelector('button[type="submit"]');btn.disabled=true;btn.textContent='กำลังบันทึก…';
      let newImageId=null,settingsSaved=false;
      try{
        let imageId=old?.imageId||null;
        const image=file.files&&file.files[0];
        if(image){
          status.textContent='กำลังอ่านและแปลงภาพต้นฉบับ…';
          const encoded=await encodeFeaturedImage(image);
          status.textContent='ภาพ '+encoded.originalWidth+' × '+encoded.originalHeight+' px → '+encoded.width+' × '+encoded.height+' px ('+encoded.format+')';
          newImageId=cardId+'_img_'+M.uid().replace(/[^a-z0-9_-]/gi,'').slice(0,36);
          await uploadFeaturedImage(newImageId,encoded,(done,total)=>{
            status.textContent='กำลังอัปโหลดภาพความละเอียดสูง '+done+'/'+total+' ส่วน…';
          });
          imageId=newImageId;
        }
        const customUrl=$('#nf-url',w).value.trim();
        if(customUrl&&!/^https:\/\//i.test(customUrl))throw new Error('ลิงก์ภายนอกต้องขึ้นต้นด้วย https://');
        const card={
          id:cardId,title:$('#nf-title',w).value.trim(),eyebrow:$('#nf-eyebrow',w).value.trim(),
          badge:$('#nf-badge',w).value.trim(),subtitle:$('#nf-subtitle',w).value.trim(),
          description:$('#nf-description',w).value.trim(),buttonText:$('#nf-button',w).value.trim()||'อ่านเรื่องนี้',
          episodeId:$('#nf-episode',w).value||'',customUrl,
          imageId,imageFit:$('#nf-fit',w).value==='contain'?'contain':'cover',
          imageAspect:['16/9','3/2','4/5','1/1','auto'].includes($('#nf-ratio',w).value)?$('#nf-ratio',w).value:'16/9',
          imageX:Math.min(100,Math.max(0,Number($('#nf-x',w).value)||0)),
          imageY:Math.min(100,Math.max(0,Number($('#nf-y',w).value)||0)),
          layout:['split','top','overlay'].includes($('#nf-layout',w).value)?$('#nf-layout',w).value:'split',
          theme:['plum','cream','rose','dark'].includes($('#nf-theme',w).value)?$('#nf-theme',w).value:'plum',
          textAlign:$('#nf-align',w).value==='center'?'center':'left',
          visible:$('#nf-visible',w).checked,order:Math.max(1,Number($('#nf-order',w).value)||1),updatedAt:Date.now()
        };
        const next=old?cards.map(x=>x.id===cardId?card:x):cards.concat(card);
        status.textContent='บันทึกข้อมูลการ์ด…';
        await set('public/novelReader/settings/featuredCards',next);
        settingsSaved=true;
        if(newImageId&&old?.imageId&&old.imageId!=='ep1'){
          try{await del('public/novelReader/featuredImages/'+old.imageId);}catch(cleanError){console.warn('Old featured image cleanup failed',cleanError);}
        }
        await load();if(previewUrl&&previewUrl.startsWith('blob:'))URL.revokeObjectURL(previewUrl);
        w.remove();if(onDone)onDone();A.rerender();toast('บันทึกการ์ดแนะนำพร้อมภาพแล้ว');
      }catch(e){
        if(newImageId&&!settingsSaved){try{await del('public/novelReader/featuredImages/'+newImageId);}catch(cleanError){}}
        btn.disabled=false;btn.textContent='บันทึกการ์ด';
        status.textContent='บันทึกไม่สำเร็จ: '+(e.message||e);
        toast('บันทึกการ์ดไม่สำเร็จ: '+(e.message||e),10000);
      }
    });
  }
  async function firebaseDiagnostic(){
    if(!ready())return;
    const id='health_'+M.uid(),p='novelDraftPages/_diagnostics/'+id,payload={check:'novel-upload',at:Date.now()};
    try{await set(p,payload);const v=await get(p);if(!v||v.check!==payload.check)throw new Error('เขียนได้แต่ตรวจข้อมูลกลับไม่ตรง');await del(p);toast('Firebase ผ่าน: สิทธิ์อ่าน/เขียน/ลบภาพใช้งานได้');}
    catch(e){toast('Firebase ไม่ผ่าน: '+(e.message||e)+' · ตรวจ Rules v27, บัญชีครู และเลือกชมรมสรรพวาทิต',10000);}
  }
  function settingsForm(){
    if(!ready())return;const s=D.settings||{};
    const w=modal('<h3>ตั้งค่าห้องอ่านและบริจาค</h3><form class="form">'+
      A.fld('URL ภาพ QR TrueMoney','<input class="in" id="ns-true" type="url" value="'+esc(s.trueMoneyQr||'assets/novel/qr-truemoney.webp')+'" placeholder="https://…">')+
      A.fld('URL ภาพ QR PromptPay','<input class="in" id="ns-prompt" type="url" value="'+esc(s.promptPayQr||'assets/novel/qr-promptpay.webp')+'" placeholder="https://…">')+
      A.fld('ข้อความวัตถุประสงค์','<textarea class="in" id="ns-purpose" rows="3">'+esc(s.donationPurpose||'เงินที่ได้จากการบริจาคของท่านเราจะจัดเข้ากองทุนของชมรมสรรพวาทิต เพื่อสนับสนุนกิจกรรมของพวกเราชาวสรรพวาทิต')+'</textarea>')+
      '<label class="ck"><input type="checkbox" id="ns-reactions" '+(s.reactionsEnabled!==false?'checked':'')+'><span>เปิดให้กดอีโมจิ</span></label><label class="ck"><input type="checkbox" id="ns-comments" '+(s.commentsEnabled!==false?'checked':'')+'><span>เปิดรับความคิดเห็น (ต้องตรวจสอบก่อนแสดง)</span></label><div class="note">QR Code ยังไม่ได้ตั้งค่า ระบบจะแสดงช่องรอเพิ่ม QR จนกว่าจะใส่ URL ภาพจริง</div><div class="row" style="margin-top:14px"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button class="btn gold grow">บันทึก</button></div></form>',{sticky:true});
    $('form',w).addEventListener('submit',async ev=>{ev.preventDefault();const t=$('#ns-true',w).value.trim(),p=$('#ns-prompt',w).value.trim();if((t&&!(/^https:\/\//i.test(t)||/^assets\/novel\/[a-z0-9._-]+$/i.test(t)))||(p&&!(/^https:\/\//i.test(p)||/^assets\/novel\/[a-z0-9._-]+$/i.test(p))))return toast('ภาพ QR ต้องเป็น URL https:// หรือไฟล์ใน assets/novel/');try{await set('public/novelReader/settings',{...s,trueMoneyQr:t||null,promptPayQr:p||null,donationPurpose:$('#ns-purpose',w).value.trim(),reactionsEnabled:$('#ns-reactions',w).checked,commentsEnabled:$('#ns-comments',w).checked,updatedAt:Date.now()});w.remove();toast('บันทึกการตั้งค่าแล้ว');await load();A.rerender();}catch(e){toast('บันทึกไม่สำเร็จ: '+(e.message||e));}});
  }
  function donationOpen(id){
    const d=pendingDonations().find(x=>x.id===id);if(!d)return;
    const w=modal('<h3>ตรวจสอบการบริจาค</h3><div><b>'+money(d.amount)+' บาท</b><p>ช่องทาง: '+esc(d.method==='promptpay'?'PromptPay':'TrueMoney')+'<br>ชื่อ: '+esc(d.name||'ไม่ระบุ')+'<br>เวลาโอน: '+dateTH(d.transferAt)+'<br>เลขอ้างอิง: '+esc(d.transactionRef||'-')+'</p><div class="note warn">ตรวจสอบยอดและรายการเงินจริงในบัญชีรับเงินก่อนกดยืนยัน ระบบจะลงบัญชีเมื่อครูกดยืนยันเท่านั้น</div></div><div class="row wrap" style="margin-top:14px"><button class="btn ghost grow" data-close>ปิด</button><button class="btn danger grow" id="nd-reject">ปฏิเสธ</button><button class="btn gold grow" id="nd-approve">ยืนยันและลงบัญชี</button></div>',{center:true,wide:true});
    $('#nd-reject',w).onclick=async()=>{if(!confirm('ปฏิเสธรายการแจ้งบริจาคนี้?'))return;await upd('novelInbox/donations/'+id,{status:'rejected',reviewedAt:Date.now(),reviewedBy:A.myName()});w.remove();await load();A.rerender();};
    $('#nd-approve',w).onclick=async()=>{
      const btn=$('#nd-approve',w);btn.disabled=true;
      try{
        const current=await get('novelInbox/donations/'+id);if(!current)throw new Error('ไม่พบรายการแจ้งบริจาค');if(current.status==='verified'){toast('รายการนี้ยืนยันไปแล้ว');w.remove();return;}if(current.status!=='pending')throw new Error('รายการนี้ไม่ได้อยู่ในสถานะรอตรวจสอบ');
        const year=A.year(),key='novel_'+id,ledgerPath='y/'+year+'/ledger/'+key;
        let rec=await get(ledgerPath);
        if(!rec){
          const no=await B.tx('y/'+year+'/counters/in',n=>(n||0)+1),now=Date.now();
          rec={kind:'in',no:'ร.'+String(no).padStart(3,'0')+'/'+year,date:dayISO(current.transferAt),amount:+current.amount,party:current.name||'ผู้สนับสนุนไม่ประสงค์ออกนาม',title:'เงินบริจาคสนับสนุนกองทุนชมรมสรรพวาทิต',cat:'เงินบริจาค',note:'รับแจ้งผ่านห้องอ่านนิยายภาพ · ช่องทาง '+(current.method==='promptpay'?'PromptPay':'TrueMoney')+(current.transactionRef?' · อ้างอิง '+current.transactionRef:''),at:now,by:A.by(),status:'approved',approvedBy:A.myName(),approvedAt:now,donationId:id};
          await B.direct('set',ledgerPath,rec);
        }
        await B.direct('update','novelInbox/donations/'+id,{status:'verified',reviewedAt:Date.now(),reviewedBy:A.myName(),financeTxId:key});
        const ledger=await get('y/'+year+'/ledger')||{},list=Object.values(ledger);
        const sum={bal:0,inSum:0,outSum:0,months:{},n:0,at:Date.now()};
        list.filter(x=>x&&x.status==='approved').forEach(x=>{const k=String(x.date||'').slice(0,7),a=+x.amount||0;if(!k)return;sum.months[k]=sum.months[k]||{in:0,out:0};if(x.kind==='in'){sum.inSum+=a;sum.months[k].in+=a;}else if(x.kind==='out'){sum.outSum+=a;sum.months[k].out+=a;}sum.n++;});
        sum.inSum=Math.round(sum.inSum*100)/100;sum.outSum=Math.round(sum.outSum*100)/100;sum.bal=Math.round((sum.inSum-sum.outSum)*100)/100;
        await B.direct('set','y/'+year+'/finsum',sum);
        if(A.log)A.log('fin.new','','รับบริจาค '+rec.no+' '+money(current.amount));
        toast('ยืนยันและออกใบรับเงิน '+rec.no+' แล้ว');w.remove();await load();A.rerender();
      }catch(e){btn.disabled=false;toast('ยืนยันไม่สำเร็จ: '+(e.message||e),6000);}
    };
  }
  function commentOpen(id,episode){
    const item=((D.comments||{})[episode]||{})[id];if(!item)return;
    const w=modal('<h3>ตรวจความคิดเห็น</h3><p><b>'+esc(item.name||'ผู้สนับสนุน')+'</b></p><div class="note">'+esc(item.text||'')+'</div><div class="row" style="margin-top:14px"><button class="btn ghost grow" data-close>ปิด</button><button class="btn danger grow" id="nc-reject">ไม่เผยแพร่</button><button class="btn gold grow" id="nc-approve">อนุมัติแสดง</button></div>',{center:true});
    $('#nc-reject',w).onclick=async()=>{await del('novelInbox/comments/'+episode+'/'+id);w.remove();await load();A.rerender();};
    $('#nc-approve',w).onclick=async()=>{try{await set('public/novelReader/comments/'+episode+'/'+id,{name:item.name||'ผู้สนับสนุน',text:item.text,at:item.at||Date.now()});await del('novelInbox/comments/'+episode+'/'+id);w.remove();toast('เผยแพร่ความคิดเห็นแล้ว');await load();A.rerender();}catch(e){toast('ทำรายการไม่สำเร็จ: '+(e.message||e));}};
  }
  async function unpublishEpisode(id){
    const ep=(D.drafts||{})[id];if(!ep)return toast('ไม่พบตอนนี้');
    const ok=await M.confirmBox('ถอนเผยแพร่ตอน','ตอน “'+esc(ep.title||'')+'” จะถูกนำออกจากหน้าสาธารณะ แต่ยังเก็บฉบับร่างและภาพไว้','ถอนเผยแพร่',true);
    if(!ok)return;
    try{
      await B.direct('update','',{
        ['public/novelReader/episodes/'+id]:null,
        ['public/novelReader/pages/'+id]:null,
        ['novelDrafts/episodes/'+id+'/status']:'draft',
        ['novelDrafts/episodes/'+id+'/publishStatus']:'unpublished',
        ['novelDrafts/episodes/'+id+'/publishError']:null,
        ['novelDrafts/episodes/'+id+'/publishedAt']:null,
        ['novelDrafts/episodes/'+id+'/updatedAt']:Date.now()
      });
      toast('ถอนเผยแพร่แล้ว · เก็บต้นฉบับไว้ในฉบับร่าง');await load();A.rerender();
    }catch(e){toast('ถอนเผยแพร่ไม่สำเร็จ: '+(e.message||e),8000);}
  }
  async function deleteEpisode(id){
    const ep=(D.drafts||{})[id];if(!ep)return toast('ไม่พบตอนนี้');
    const ok=await M.confirmBox('ลบตอนและไฟล์ทั้งหมด','ยืนยันลบ “'+esc(ep.title||'')+'” รวมทั้งภาพต้นฉบับ ภาพที่เผยแพร่ ปฏิกิริยา ความคิดเห็น และสถิติการอ่าน รายการนี้กู้คืนไม่ได้','ลบถาวร',true);
    if(!ok)return;
    try{
      const paths=[
        'novelDrafts/episodes/'+id,'novelDraftPages/'+id,
        'public/novelReader/episodes/'+id,'public/novelReader/pages/'+id,
        'public/novelReader/comments/'+id,'public/novelReader/reactions/'+id,
        'public/novelReader/views/'+id,'novelInbox/comments/'+id
      ];
      const patch={};paths.forEach(p=>{patch[p]=null;});
      await B.direct('update','',patch);
      toast('ลบตอนและไฟล์ที่เกี่ยวข้องแล้ว');await load();A.rerender();
    }catch(e){toast('ลบไม่สำเร็จ: '+(e.message||e),8000);}
  }
  Object.assign(A.ACT,{
    novelDiagnostic:()=>firebaseDiagnostic(),
    novelFeatured:()=>featuredManager(),
    novelFeaturedEdit:d=>featuredCardForm(d.id),
    novelRefresh:async()=>{D.drafts=null;D.loadError=null;try{await load();}catch(e){}A.rerender();},
    novelNew:()=>episodeForm(null),
    novelEdit:d=>episodeForm(d.id),
    novelSettings:settingsForm,
    novelDonationOpen:d=>donationOpen(d.id),
    novelCopyrightEvidence:d=>copyrightEvidenceOpen(d.id),
    novelCommentOpen:d=>commentOpen(d.id,d.episode),
    novelUnpublish:d=>unpublishEpisode(d.id),
    novelDelete:d=>deleteEpisode(d.id),
    novelRetryPublish:async d=>{
      try{
        const ep=(D.drafts||{})[d.id];if(!ep)throw new Error('ไม่พบตอนที่ต้องการเผยแพร่');
        await upd('novelDrafts/episodes/'+d.id,{status:'publishing',publishStatus:'processing',publishError:null,publishAt:Date.now(),updatedAt:Date.now()});
        await publishEpisodeNow(d.id,{...ep,status:'publishing'});
        toast('เผยแพร่ตอนสำเร็จแล้ว');await load();A.rerender();
      }catch(e){
        const message=String(e&&e.message||e).slice(0,300);
        try{await upd('novelDrafts/episodes/'+d.id,{status:'scheduled',publishStatus:'error',publishError:message,lastPublishAttemptAt:Date.now()});}catch(markError){}
        toast('เผยแพร่ไม่สำเร็จ: '+message,10000);await load().catch(()=>{});A.rerender();
      }
    }
  });
})();