/* Teacher-only novel manager. Uses existing APP, B and the selected spw club scope. */
(() => {
  'use strict';
  const A=window.APP,B=window.B,M=window.MC;
  if(!A||!B||!M)return;
  const $=M.$,esc=M.esc,toast=M.toast,modal=M.modal,CLUB='spw';
  const D={drafts:null,donations:{},comments:{},settings:{},views:{},reactions:{}};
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
    const [drafts,donations,comments,settings,views,reactions]=await Promise.all([
      get('novelDrafts/episodes'),get('novelInbox/donations'),get('novelInbox/comments'),
      get('public/novelReader/settings'),get('public/novelReader/views'),get('public/novelReader/reactions')
    ]);
    D.drafts=drafts||{};D.donations=donations||{};D.comments=comments||{};D.settings=settings||{};D.views=views||{};D.reactions=reactions||{};
  }
  const pendingDonations=()=>Object.entries(D.donations||{}).filter(([,v])=>v&&v.status==='pending').map(([id,v])=>({...v,id}));
  const pendingComments=()=>Object.entries(D.comments||{}).flatMap(([episode,r])=>Object.entries(r||{}).filter(([,v])=>v&&v.status==='pending').map(([id,v])=>({...v,id,episode})));
  const viewCount=()=>Object.values(D.views||{}).reduce((n,eps)=>n+Object.values(eps||{}).reduce((m,days)=>m+Object.keys(days||{}).length,0),0);
  const reactionCount=()=>Object.values(D.reactions||{}).reduce((n,eps)=>n+Object.keys(eps||{}).length,0);
  function render(){
    if(!ready())return{title:'จัดการนิยายภาพ',body:'<section class="card">หน้านี้สำหรับครูที่ปรึกษาชมรมสรรพวาทิตเท่านั้น</section>'};
    if(D.drafts===null){load().then(()=>A.rerender()).catch(e=>{D.drafts={};toast('โหลดข้อมูลไม่สำเร็จ: '+(e.message||e));});return{title:'จัดการนิยายภาพ',body:'<section class="card">กำลังโหลดข้อมูล…</section>'};}
    const eps=Object.entries(D.drafts||{}).map(([id,e])=>({...e,id})).sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0)),donations=pendingDonations(),comments=pendingComments();
    let b='<section class="card"><div class="lb">ภาพรวมการอ่าน</div><div class="g3"><div><b class="num">'+money(viewCount())+'</b><div class="muted">ยอดอ่านไม่ซ้ำรายวัน</div></div><div><b class="num">'+money(reactionCount())+'</b><div class="muted">ปฏิกิริยา</div></div><div><b class="num">'+money(eps.filter(x=>x.status==="published").length)+'</b><div class="muted">ตอนที่เผยแพร่แล้ว</div></div></div></section>';
    b+='<div class="row wrap" style="margin-bottom:14px"><button class="btn gold" data-act="novelNew">เพิ่มตอนใหม่</button><button class="btn ghost" data-act="novelSettings">ตั้งค่าหน้าอ่านและ QR</button><button class="btn ghost" data-act="novelRefresh">รีเฟรชข้อมูล</button><a class="btn ghost" href="novel.html" target="_blank" rel="noopener">เปิดหน้าอ่าน</a></div>';
    b+='<section class="card"><div class="lb">ตอนทั้งหมด ('+eps.length+')</div>'+(eps.map(e=>'<div class="mrow"><span class="grow"><b>'+esc(e.title||'ไม่ระบุชื่อ')+'</b><span class="muted">'+(e.status==='published'?'เผยแพร่แล้ว':e.status==='scheduled'?'ตั้งเวลาเผยแพร่':'ฉบับร่าง')+' · '+(e.publishAt?dateTH(e.publishAt):'ยังไม่กำหนดเวลา')+' · '+(e.pageCount||0)+' หน้า</span></span><button class="btn sm ghost" data-act="novelEdit" data-id="'+esc(e.id)+'">แก้ไข</button>'+(e.status==='published'?'<button class="btn sm ghost" data-act="novelUnpublish" data-id="'+esc(e.id)+'">ถอนเผยแพร่</button>':'')+'</div>').join('')||'<div class="empty">ยังไม่มีตอน</div>')+'</section>';
    b+='<section class="card"><div class="lb">แจ้งบริจาครอตรวจสอบ ('+donations.length+')</div>'+(donations.map(d=>'<div class="mrow"><span class="grow"><b>'+money(d.amount)+' บาท · '+esc(d.method==='promptpay'?'พร้อมเพย์':'TrueMoney')+'</b><span class="muted">'+esc(d.name||'ไม่ประสงค์ออกนาม')+' · '+dateTH(d.transferAt)+'</span></span><button class="btn sm" data-act="novelDonationOpen" data-id="'+esc(d.id)+'">ตรวจสอบ</button></div>').join('')||'<div class="empty">ไม่มีรายการค้างตรวจ</div>')+'</section>';
    b+='<section class="card"><div class="lb">ความคิดเห็นรอตรวจสอบ ('+comments.length+')</div>'+(comments.map(c=>'<div class="mrow"><span class="grow"><b>'+esc(c.name||'ผู้สนับสนุน')+'</b><span class="muted">'+esc(c.text||'')+'</span></span><button class="btn sm" data-act="novelCommentOpen" data-id="'+esc(c.id)+'" data-episode="'+esc(c.episode)+'">ตรวจสอบ</button></div>').join('')||'<div class="empty">ไม่มีความคิดเห็นค้างตรวจ</div>')+'</section>';
    return{title:'จัดการนิยายภาพ',body:b};
  }
  A.V.novelreader=()=>({title:'คลังนิยายภาพ',body:'<section class="card"><div class="lb">ห้องอ่านนิยายภาพสรรพวาทิต</div><p>อ่านเรื่องราวและผลงานสร้างสรรค์ของชมรมสรรพวาทิตได้โดยไม่ต้องเข้าสู่ระบบ Google</p><a class="btn gold" href="novel.html" target="_blank" rel="noopener">เปิดห้องอ่านนิยายภาพ</a></section>'});
  A.V.noveladmin=render;
  A.NAVS.push({id:'novelreader',label:'นิยายภาพ',icon:'grid',order:75,show:()=>M.C._club===CLUB});
  A.NAVS.push({id:'noveladmin',label:'จัดการนิยายภาพ',icon:'grid',order:82,show:()=>A.teacher()&&M.C._club===CLUB});
  function episodeForm(id){
    if(!ready())return;
    const old=id?(D.drafts||{})[id]:null;
    if(id&&!old)return toast('ไม่พบตอนที่ต้องการแก้ไข');
    let requestedStatus='draft';
    const w=modal('<h3>'+(old?'แก้ไขตอน':'เพิ่มตอนใหม่')+'</h3><form class="form">'+
      A.fld('ชื่อตอน','<input class="in" id="na-title" maxlength="120" required value="'+esc(old?.title||'')+'">')+
      A.fld('เลขตอน / ลำดับ','<input class="in" id="na-number" type="number" min="1" value="'+esc(old?.number||Object.keys(D.drafts||{}).length+1)+'">')+
      A.fld('เรื่องย่อ','<textarea class="in" id="na-synopsis" rows="3" maxlength="600">'+esc(old?.synopsis||'')+'</textarea>')+
      A.fld('ภาพปก URL (เว้นว่างเพื่อใช้ค่าเริ่มต้นของ EP.1)','<input class="in" id="na-cover" type="url" value="'+esc(old?.cover||'')+'" placeholder="https://… หรือเว้นว่าง">')+
      A.fld('กำหนดเผยแพร่ (เวลาไทย)','<input class="in" id="na-time" type="datetime-local" value="'+dtLocal(old?.publishAt||Date.now())+'" required>')+
      A.fld('ภาพหน้าตอน (เลือกได้หลายภาพ)','<input class="in" id="na-pages" type="file" accept="image/*" multiple>','รองรับ JPG, PNG และ WEBP สูงสุด 20 หน้า ระบบจะย่อ/บีบอัดภาพให้อัตโนมัติ หากไม่เลือกภาพใหม่ ระบบจะเก็บภาพเดิมไว้')+
      '<div id="na-progress" class="note" style="margin-top:10px">ยังไม่ได้เลือกภาพใหม่</div>'+
      '<div class="note warn">ฉบับร่างจะยังไม่เปิดให้สาธารณะเห็น ส่วนตั้งเวลาเผยแพร่จะเข้าคิวเมื่อระบบ GitHub Actions พร้อมใช้งาน</div>'+
      '<div class="row wrap" style="margin-top:14px"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button type="submit" class="btn ghost grow" data-status="draft">บันทึกร่าง</button><button type="submit" class="btn gold grow" data-status="scheduled">ตั้งเวลา</button></div></form>',{sticky:true,wide:true});
    const form=$('form',w),fileInput=$('#na-pages',w),progress=$('#na-progress',w);
    w.querySelectorAll('button[data-status]').forEach(btn=>btn.addEventListener('click',()=>{requestedStatus=btn.dataset.status;}));
    fileInput.addEventListener('change',()=>{
      const files=Array.from(fileInput.files||[]);
      progress.textContent=files.length?('เลือกแล้ว '+files.length+' ภาพ · '+(files.reduce((n,f)=>n+f.size,0)/1024/1024).toFixed(2)+' MB (จะบีบอัดก่อนบันทึก)'):'ยังไม่ได้เลือกภาพใหม่ · คงภาพเดิมไว้';
    });
    form.addEventListener('submit',async ev=>{
      ev.preventDefault();
      const status=requestedStatus,title=$('#na-title',w).value.trim(),synopsis=$('#na-synopsis',w).value.trim(),cover=$('#na-cover',w).value.trim(),publishAt=parseLocal($('#na-time',w).value),number=Number($('#na-number',w).value)||1;
      if(!title)return toast('กรอกชื่อตอนก่อน');
      if(!Number.isFinite(publishAt))return toast('กำหนดวันเวลาไม่ถูกต้อง');
      if(cover&&!/^https:\/\//i.test(cover))return toast('ภาพปกต้องเป็น URL https://');
      const files=Array.from(fileInput.files||[]);
      if(files.length>20)return toast('หนึ่งตอนเลือกภาพได้ไม่เกิน 20 หน้า');
      if(!old&&!files.length)return toast('เลือกภาพหน้าตอนอย่างน้อยหนึ่งภาพ');
      const submitButtons=Array.from(w.querySelectorAll('button[data-status]'));
      submitButtons.forEach(btn=>btn.disabled=true);
      const selectedButton=submitButtons.find(btn=>btn.dataset.status===status);
      if(selectedButton)selectedButton.textContent='กำลังบันทึก…';
      try{
        const episodeId=id||M.uid();
        let pageCount=Number(old?.pageCount)||0;
        if(files.length){
          if(files.some(f=>!/^image\//i.test(f.type)))throw new Error('มีไฟล์ที่ไม่ใช่ภาพ กรุณาเลือก JPG, PNG หรือ WEBP');
          const pages={};let totalChars=0;
          for(let i=0;i<files.length;i++){
            progress.textContent='กำลังย่อภาพหน้า '+(i+1)+'/'+files.length+'…';
            let src='';
            const presets=[[1400,.76],[1200,.68],[1000,.60],[850,.52]];
            for(const [max,q] of presets){
              try{src=await M.fileToImage(files[i],max,q);}catch(err){throw new Error('อ่านภาพหน้า '+(i+1)+' ไม่ได้ กรุณาแปลงเป็น JPG หรือ PNG แล้วลองใหม่');}
              if(src.length<=850000)break;
            }
            if(!/^data:image\/(jpeg|png);base64,/i.test(src))throw new Error('แปลงภาพหน้า '+(i+1)+' ไม่สำเร็จ');
            if(src.length>850000)throw new Error('ภาพหน้า '+(i+1)+' ยังใหญ่เกินไป แม้ระบบบีบอัดแล้ว กรุณาลดขนาดภาพก่อนเลือกใหม่');
            pages[String(i+1)]=src;totalChars+=src.length;
            if(totalChars>9000000)throw new Error('ภาพรวมทั้งตอนใหญ่เกิน 9 MB กรุณาแบ่งเป็นหลายตอนหรือลดจำนวนภาพ');
          }
          progress.textContent='บีบอัดภาพครบแล้ว กำลังบันทึกภาพ '+files.length+' หน้า…';
          await set('novelDraftPages/'+episodeId,pages);
          pageCount=files.length;
        }
        if(!pageCount)throw new Error('ไม่พบภาพหน้าตอน หากเป็นการแก้ไข ให้เลือกภาพใหม่อย่างน้อยหนึ่งภาพ');
        const defaultCover=number===1?'assets/novel/ep1-cover.webp':(old?.cover||null);
        const rec={title,synopsis,cover:cover||defaultCover,number,pageCount,publishAt,status,createdAt:old?.createdAt||Date.now(),updatedAt:Date.now(),order:number};
        progress.textContent='บันทึกข้อมูลตอน…';
        await set('novelDrafts/episodes/'+episodeId,rec);
        if(status!=='published'){
          await del('public/novelReader/episodes/'+episodeId);
          await del('public/novelReader/pages/'+episodeId);
        }
        progress.textContent='บันทึกเรียบร้อย';
        toast(status==='scheduled'?'บันทึกเข้าคิวเผยแพร่แล้ว':'บันทึกร่างแล้ว');
        w.remove();await load();A.rerender();
      }catch(e){
        const msg=e&&e.message?e.message:String(e);
        progress.textContent='บันทึกไม่สำเร็จ: '+msg;
        toast('บันทึกไม่สำเร็จ: '+msg,7000);
        submitButtons.forEach(btn=>btn.disabled=false);
        if(selectedButton)selectedButton.textContent=status==='draft'?'บันทึกร่าง':'ตั้งเวลา';
      }
    });
  }
  function settingsForm(){
    if(!ready())return;const s=D.settings||{};
    const w=modal('<h3>ตั้งค่าห้องอ่านและบริจาค</h3><form class="form">'+
      A.fld('URL ภาพ QR TrueMoney','<input class="in" id="ns-true" type="url" value="'+esc(s.trueMoneyQr||'assets/novel/qr-truemoney.webp')+'" placeholder="https://…">')+
      A.fld('URL ภาพ QR PromptPay','<input class="in" id="ns-prompt" type="url" value="'+esc(s.promptPayQr||'assets/novel/qr-promptpay.webp')+'" placeholder="https://…">')+
      A.fld('ข้อความวัตถุประสงค์','<textarea class="in" id="ns-purpose" rows="3">'+esc(s.donationPurpose||'เงินที่ได้จากการบริจาคของท่านเราจะจัดเข้ากองทุนของชมรมสรรพวาทิต เพื่อสนับสนุนกิจกรรมของพวกเราชาวสรรพวาทิต')+'</textarea>')+
      '<label class="ck"><input type="checkbox" id="ns-reactions" '+(s.reactionsEnabled!==false?'checked':'')+'><span>เปิดให้กดอีโมจิ</span></label><label class="ck"><input type="checkbox" id="ns-comments" '+(s.commentsEnabled!==false?'checked':'')+'><span>เปิดรับความคิดเห็น (ต้องตรวจสอบก่อนแสดง)</span></label><div class="note">QR Code ยังไม่ได้ตั้งค่า ระบบจะแสดงช่องรอเพิ่ม QR จนกว่าจะใส่ URL ภาพจริง</div><div class="row" style="margin-top:14px"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button class="btn gold grow">บันทึก</button></div></form>',{sticky:true});
    $('form',w).addEventListener('submit',async ev=>{ev.preventDefault();const t=$('#ns-true',w).value.trim(),p=$('#ns-prompt',w).value.trim();if((t&&!(/^https:\/\//i.test(t)||/^assets\/novel\/[a-z0-9._-]+$/i.test(t)))||(p&&!(/^https:\/\//i.test(p)||/^assets\/novel\/[a-z0-9._-]+$/i.test(p))))return toast('ภาพ QR ต้องเป็น URL https:// หรือไฟล์ใน assets/novel/');try{await set('public/novelReader/settings',{trueMoneyQr:t||null,promptPayQr:p||null,donationPurpose:$('#ns-purpose',w).value.trim(),reactionsEnabled:$('#ns-reactions',w).checked,commentsEnabled:$('#ns-comments',w).checked,updatedAt:Date.now()});w.remove();toast('บันทึกการตั้งค่าแล้ว');await load();A.rerender();}catch(e){toast('บันทึกไม่สำเร็จ: '+(e.message||e));}});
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
  Object.assign(A.ACT,{
    novelRefresh:async()=>{D.drafts=null;await load();A.rerender();},
    novelNew:()=>episodeForm(null),
    novelEdit:d=>episodeForm(d.id),
    novelSettings:settingsForm,
    novelDonationOpen:d=>donationOpen(d.id),
    novelCommentOpen:d=>commentOpen(d.id,d.episode),
    novelUnpublish:async d=>{if(!confirm('ถอนเผยแพร่ตอนนี้?'))return;await del('public/novelReader/episodes/'+d.id);await del('public/novelReader/pages/'+d.id);await upd('novelDrafts/episodes/'+d.id,{status:'draft',updatedAt:Date.now()});await load();A.rerender();toast('ถอนเผยแพร่แล้ว');}
  });
})();