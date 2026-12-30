/* ============================================================
   evt-doom.js — ธีม “ศึกจอมมาร ศูนย์ ร มส” (ชุดข้อมูลของ evt.js)
   ตัวละครและเรื่องแต่งขึ้นใหม่ทั้งหมด ไม่ได้อ้างถึงสมาชิกคนใด และไม่ใช้ข้อมูลผลการเรียนของใคร
   ใช้เป็นต้นแบบของธีมใหม่ได้: คัดลอกไฟล์นี้ เปลี่ยน id ชื่อ สี ภาพ บทพูด เสียง
   พัฒนาโดย นายนนทพัทธ์ วงค์มูล 2026
   ============================================================ */
(function () {
  'use strict';
  const NAME = 'จอมมาร ศูนย์ ร มส';
  /* ---------- ภาพจอมมาร (ออกแบบใหม่: หัวโขนยักษ์ไม้ดำ มงกุฎเลข ๐ ผ้าคลุมจากใบงานที่ไม่เคยส่ง ถือปากกาแดง) ---------- */
  const sheet = (x, y, r, w, h, t) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><path d="M0 0H' + w + 'L' + (w - 5) + ' ' + h + 'L' + w * .62 + ' ' + (h - 9) + 'L' + w * .34 + ' ' + (h + 5) + 'L4 ' + (h - 4) + 'Z" fill="url(#dmP)" stroke="#5B5148" stroke-width="1.5"/>' + [18, 30, 42, 54, 66, 78, 90].filter(q => q < h - 14).map(q => '<path d="M10 ' + q + 'H' + (w - 14) + '" stroke="#9A8F80" stroke-width="1.6"/>').join('') + (t ? '<ellipse cx="' + w / 2 + '" cy="' + h * .45 + '" rx="' + (t.length > 1 ? 26 : 19) + '" ry="18" fill="none" stroke="#C3272F" stroke-width="3.5"/><text x="' + w / 2 + '" y="' + (h * .45 + 10) + '" text-anchor="middle" font-size="28" font-weight="700" fill="#C3272F">' + t + '</text>' : '') + '</g>';
  const half = s => '<g transform="' + (s < 0 ? 'translate(400 0) scale(-1 1)' : '') + '">' +
    '<path d="M142 150c-24-8-38-28-40-54 15 9 24 9 32 2-6 18 2 30 18 34Z" fill="#C79A4B" stroke="#6B4A17" stroke-width="2"/><path d="M137 196c-24 2-42-10-50-32 17 5 28 2 36-6-2 16 6 24 20 24Z" fill="#A87C34" stroke="#6B4A17" stroke-width="2"/>' +
    '<path d="M190 190c-14-13-38-17-54-5-5-14 6-28 22-28 15 0 27 13 32 33Z" fill="#D9AE5E"/><path d="M134 186c-9-3-13-12-9-21 5 8 11 11 19 10Z" fill="#D9AE5E"/>' +
    '<ellipse cx="164" cy="207" rx="21" ry="16" fill="#F3EADB" stroke="#0E0A0C" stroke-width="4"/><circle cx="168" cy="209" r="9.5" fill="#C3272F" class="dm-eye"/><circle cx="168" cy="209" r="4" fill="#1A0507"/>' +
    '<path d="M196 262c-16-9-38-7-54 7 3 17 15 27 30 29 10 1 19-1 28-4Z" fill="#3A0A10" stroke="#0E0A0C" stroke-width="3"/><path d="M150 271l5-17 9 14Zm24 23-4 15-8-17Z" fill="#F6EEDC"/><path d="M146 274c-9-2-15-14-11-32 6 10 13 16 22 19Z" fill="#F6EEDC" stroke="#8C7F6A" stroke-width="1.5"/>' +
    '<path d="M146 240c-7 6-10 14-9 24" stroke="#C79A4B" stroke-width="3" fill="none"/></g>';
  const ART = () => '<svg viewBox="0 0 400 470" class="dm-art" role="img" aria-label="' + NAME + ' สวมหน้ากากยักษ์ มงกุฎเลขศูนย์ ผ้าคลุมทำจากใบงาน"><defs><linearGradient id="dmP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EDE3CF"/><stop offset="1" stop-color="#8F836F"/></linearGradient><linearGradient id="dmF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3C2F33"/><stop offset="1" stop-color="#150E11"/></linearGradient><radialGradient id="dmG"><stop offset="0" stop-color="#C3272F" stop-opacity=".55"/><stop offset="1" stop-color="#C3272F" stop-opacity="0"/></radialGradient></defs>' +
    '<circle cx="200" cy="190" r="190" fill="url(#dmG)"/><ellipse cx="200" cy="96" rx="78" ry="88" fill="none" stroke="#6B4A17" stroke-width="25"/><ellipse cx="200" cy="96" rx="78" ry="88" fill="none" stroke="#C79A4B" stroke-width="17"/><ellipse cx="200" cy="96" rx="78" ry="88" fill="none" stroke="#F0D08B" stroke-width="2.5" stroke-dasharray="3 13"/><path d="M262 32l10 15-14 7 12 16" stroke="#1A0F12" stroke-width="4" fill="none"/>' +
    '<path d="M60 470c4-92 52-140 140-140s136 48 140 140Z" fill="#241A1E"/>' + sheet(38, 372, -16, 92, 104, '') + sheet(268, 348, 15, 96, 108, '') + sheet(74, 346, -9, 88, 100, 'ร') + sheet(236, 350, 8, 92, 104, 'มส') + sheet(152, 354, 1, 94, 104, '0') +
    '<path d="M122 338c20-22 46-32 78-32s58 10 78 32l-22 26c-16-13-34-19-56-19s-40 6-56 19Z" fill="#7A1A22" stroke="#C79A4B" stroke-width="4"/>' +
    '<path d="M200 134c44 0 70 28 70 74 0 26-6 48-18 68-13 22-30 36-52 36s-39-14-52-36c-12-20-18-42-18-68 0-46 26-74 70-74Z" fill="url(#dmF)" stroke="#0E0A0C" stroke-width="4"/>' + half(1) + half(-1) +
    '<path d="M200 186c-6 18-11 34-22 44 6 9 14 11 22 7 8 4 16 2 22-7-11-10-16-26-22-44Z" fill="#4A3A3F" stroke="#0E0A0C" stroke-width="2.5"/><path d="M200 150c-9 9-9 20 0 31 9-11 9-22 0-31Z" fill="#C3272F" stroke="#D9AE5E" stroke-width="3"/>' +
    '<path d="M132 150c14-17 38-26 68-26s54 9 68 26l-7 12c-16-11-36-16-61-16s-45 5-61 16Z" fill="#C79A4B" stroke="#6B4A17" stroke-width="2.5"/><path d="M158 128c6-10 20-16 42-16s36 6 42 16M170 110c6-7 16-11 30-11s24 4 30 11" stroke="#C79A4B" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M200 26c-8 28-17 46-22 72h44c-5-26-14-44-22-72Z" fill="#D9AE5E" stroke="#6B4A17" stroke-width="2.5"/><path d="M200 48c-3 16-8 28-10 44h20c-2-16-7-28-10-44Z" fill="#7A1A22"/>' +
    '<g transform="rotate(14 340 330)"><rect x="330" y="196" width="17" height="230" rx="6" fill="#C3272F" stroke="#4A0D12" stroke-width="2.5"/><rect x="330" y="240" width="17" height="12" fill="#D9AE5E"/><path d="M330 196l8.5-30 8.5 30Z" fill="#E9DEC9" stroke="#4A0D12" stroke-width="2"/><path d="M335.5 178h6l-3-12Z" fill="#C3272F"/></g><path d="M300 392c10-18 30-22 46-13 10 6 12 19 4 28-10 11-32 12-46 3Z" fill="#2A1F23" stroke="#C79A4B" stroke-width="3"/><path d="M318 384c-3 9-3 17 0 25m13-28c-2 9-2 19 1 28" stroke="#C79A4B" stroke-width="2.5" fill="none"/></svg>';
  const TALK = [
    ['ใกล้สิ้นเทอมแล้วสินะ… งานที่บอกว่า “เดี๋ยวค่อยทำ” ทำหรือยัง', 'ยังไม่เคลียร์ก็ดี กลับมาอยู่กับข้า ที่นี่ไม่มีใครต้องซ้อม ไม่มีใครต้องส่งงาน และไม่มีใครเรียนจบ'],
    ['ข้าคือศูนย์ ข้าคือ ร ข้าคือ มส ทุกครั้งที่เจ้าผัดวัน ข้าก็ตัวโตขึ้น', 'ปล่อยงานไว้อย่างนั้นแหละ อีกนิดเดียวเจ้าก็จะเป็นพวกข้าโดยสมบูรณ์'],
    ['ติดตามงานหรือยัง หรือแค่หวังว่าครูจะลืม', 'ครูไม่ลืมหรอก แต่ข้าหวังว่าเจ้าจะลืม แล้วมาอยู่กับข้าตลอดไป'],
    ['ร ตัวแรกเจ้าบอกว่านิดเดียว ตัวที่สองเจ้าก็บอกว่านิดเดียว', 'ข้าชอบคำนั้นที่สุด สะสมไปเรื่อย ๆ เถิด ประตูของข้าเปิดรอเสมอ']
  ];
  const TIPS = ['ร แก้ได้ด้วยการส่งงานที่ค้าง ถามครูประจำวิชาว่าขาดชิ้นไหน', 'ติด 0 ต้องยื่นขอสอบแก้ตัวตามกำหนด อย่ารอให้เลยช่วง', 'มส เกิดจากเวลาเรียนไม่ถึงร้อยละ 80 รีบคุยกับครูประจำวิชาเรื่องเรียนเพิ่มให้ครบ', 'งานค้างหลายชิ้นไม่ต้องทำพร้อมกัน เลือกชิ้นที่เล็กที่สุดแล้วส่งวันนี้หนึ่งชิ้น'];
  function sound(E) { const th = (n, v) => (t, o) => window.TS2.that(n, t, v, o);
    const e = []; for (let b = 0; b < 4; b++) { const q = b * 4;[[0, 1, .9], [1.5, 1, .6], [2, 0, .8], [3, 1, .6], [3.5, 0, .5]].forEach(x => e.push([q + x[0], th(x[1], x[2])])); e.push([q, E.pc('mong', 0, .7)]);[1, 1, 3, 1, 4, 3, 1, -1].forEach((i, n) => e.push([q + n * .5, E.nt(i + (b === 3 ? 2 : 0), 'thum', .4, .7)])); } return { ev: e, len: 16, bpm: 116 }; }
  (window.EVT = window.EVT || {}).doom = { id: 'doom', name: NAME, title: 'ศึก' + NAME, about: 'หน้าจอมืดและร้าว เตือนให้เคลียร์งานค้าง เขย่าเพื่อขับไล่', go: 'ไม่ยอม! ช่วยกันขับไล่', fab: '⚔ ขับไล่จอมมาร', bye: 'ข้าจะกลับมา ถ้าเจ้ายังมีงานค้าง',
    alarm: ['⚠️ แอปชมรมโดนยึดแล้ว!', NAME + ' บุกเข้ามา เข้าแอปด่วน มาช่วยกันขับไล่'], talk: TALK, tips: TIPS, art: ART, sound,
    css: { tint: '#1F4A3C', mul: '#8FB3A0', edge: '#07140F', crack: '#B3202A', btn: '#A3202A', bg: 'radial-gradient(ellipse at 50% 32%,#24483C,#0C1D18 58%,#050B09)' } };
})();
