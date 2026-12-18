/* ============================================================
   character-consent.js — Sapphawathit Character Consent
   แยก Master Registry ออกจาก Consent Records
   ข้อมูลบุคคลจริงนำเข้าผ่านบัญชีครูเท่านั้น ไม่เก็บรายชื่อไว้ใน source code
   ============================================================ */
(function () {
  'use strict';
  const M = window.MC, B = window.B, A = window.APP;
  if (!M || !B || !A) return;
  const { $, esc, toast, modal } = M;
  const PREFIX = 'SAP-', FORM_VERSION = '1.0';
  const isSapphawathit = () => !!(M.C && M.C.club && M.C.club.id === 'spw');
  const SCOPE_FIELDS = [
    ['store_reference', 'อนุญาตให้เก็บภาพอ้างอิงใน Character Bible'],
    ['ai_generation', 'อนุญาตให้ใช้ภาพอ้างอิงสร้างภาพด้วย AI'],
    ['webtoon', 'อนุญาตให้ใช้ในนิยายภาพและ WEBTOON'],
    ['social_media', 'อนุญาตให้เผยแพร่ผ่านสื่อสังคมออนไลน์'],
    ['school_publication', 'อนุญาตให้ใช้ในสื่อประชาสัมพันธ์ของโรงเรียน']
  ];
  const STATUS = ['PENDING', 'ACTIVE', 'SUSPENDED', 'LEGAL_HOLD', 'WITHDRAWN'];
  const STATUS_TEXT = {
    PENDING: 'รอตรวจสอบ', ACTIVE: 'อนุมัติแล้ว', SUSPENDED: 'ระงับการใช้',
    LEGAL_HOLD: 'พักไว้เนื่องจากข้อพิพาท', WITHDRAWN: 'ถอนความยินยอม'
  };
  const STATUS_CLASS = { PENDING: 'gold', ACTIVE: 'ok', SUSPENDED: 'bad', LEGAL_HOLD: 'bad', WITHDRAWN: 'bad' };
  const linkCache = {};
  const studentRecordCache = {};
  let studentLoadSid = '';

  const isTeacher = () => A.teacher();
  const currentSid = () => A.sid();
  const registry = () => A.D.characterRegistry || {};
  const consents = () => A.D.characterConsents || {};
  const padImage = id => {
    const cv = document.getElementById(id);
    if (!cv || !cv.dataset.drawn || cv.dataset.drawn === '0') return '';
    return cv.toDataURL('image/png');
  };
  const stamp = n => n ? new Date(n).toLocaleString('th-TH', { dateStyle: 'long', timeStyle: 'short' }) : '—';
  const makeId = n => PREFIX + String(n).padStart(3, '0');
  const randomToken = () => {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    return Array.from(bytes).map(x => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join('');
  };
  const tokenUrl = token => location.origin + location.pathname + '?cc=' + encodeURIComponent(token);
  const actor = () => ({ name: A.myName(), email: (A.ME && A.ME.email) || '', sid: currentSid() || null, at: Date.now() });
  const eventId = () => B.uid ? B.uid() : (Date.now().toString(36) + Math.random().toString(36).slice(2, 8));

  A.SUBS.push({
    key: 'characterRegistry',
    path: () => isSapphawathit() && isTeacher() ? '/characterRegistry' : null,
    norm: v => v || {}
  });
  A.SUBS.push({
    key: 'characterConsents',
    path: () => isSapphawathit() && isTeacher() ? '/characterConsents' : null,
    norm: v => v || {}
  });
  A.SUBS.push({
    key: 'characterAssignment',
    path: () => isSapphawathit() && !isTeacher() && currentSid() ? '/characterAssignments/' + currentSid() : null,
    norm: v => v || {}
  });

  function initPad(id) {
    const cv = document.getElementById(id);
    if (!cv || cv.dataset.bound === '1') return;
    cv.dataset.bound = '1';
    cv.dataset.drawn = '0';
    const ctx = cv.getContext('2d');
    let down = false;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#211725';
    const point = e => {
      const r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height];
    };
    cv.addEventListener('pointerdown', e => {
      e.preventDefault(); down = true; cv.setPointerCapture(e.pointerId);
      const p = point(e); ctx.beginPath(); ctx.moveTo(p[0], p[1]);
    });
    cv.addEventListener('pointermove', e => {
      if (!down) return;
      e.preventDefault(); const p = point(e); ctx.lineTo(p[0], p[1]); ctx.stroke();
      cv.dataset.drawn = '1';
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(k => cv.addEventListener(k, () => { down = false; }));
    const clear = document.querySelector('[data-clear-pad="' + id + '"]');
    if (clear) clear.addEventListener('click', () => { ctx.clearRect(0, 0, cv.width, cv.height); cv.dataset.drawn = '0'; });
  }
  function bindPads() {
    setTimeout(() => {
      ['cc-student-sign', 'cc-teacher-sign'].forEach(initPad);
    }, 0);
  }
  function scopeInputs(prefix, initial) {
    return SCOPE_FIELDS.map(([key, label]) =>
      '<label class="ck wide"><input type="checkbox" name="' + prefix + '-' + key + '"' + (initial && initial[key] === true ? ' checked' : '') + '><span>' + label + '</span></label>'
    ).join('');
  }
  function readScopes(prefix) {
    const out = {};
    SCOPE_FIELDS.forEach(([key]) => {
      const el = document.querySelector('input[name="' + prefix + '-' + key + '"]');
      out[key] = !!(el && el.checked);
    });
    return out;
  }
  function scopesHTML(scopes) {
    return SCOPE_FIELDS.map(([key, label]) =>
      '<div class="kv"><span>' + esc(label) + '</span><b>' + (scopes && scopes[key] === true ? 'อนุญาต' : 'ไม่อนุญาต') + '</b></div>'
    ).join('');
  }
  function guardianConsentStatus(rec, parentResponse) {
    if (rec && rec.guardianRequired === false) return 'not_applicable';
    if (!parentResponse) return 'pending';
    return SCOPE_FIELDS.some(([key]) => parentResponse.scopes && parentResponse.scopes[key] === true) ? 'approved' : 'declined';
  }
  const GUARDIAN_STATUS_TEXT = { pending: 'รอผู้ปกครอง', approved: 'ผู้ปกครองอนุญาตบางขอบเขต', declined: 'ผู้ปกครองไม่อนุญาตทุกขอบเขต', not_applicable: 'ไม่ต้องใช้ความยินยอมผู้ปกครองตามที่ครูบันทึกเหตุผล' };
  function statusOf(rec, parentResponse) {
    if (!rec) return 'PENDING';
    if (rec.status === 'LEGAL_HOLD') return 'LEGAL_HOLD';
    if (rec.withdrawalRequest || rec.status === 'WITHDRAWN') return 'WITHDRAWN';
    if (rec.status === 'SUSPENDED') return 'SUSPENDED';
    if (!rec.studentResponse) return 'PENDING';
    if (rec.guardianRequired !== false && !parentResponse) return 'PENDING';
    const reviewedAt = Number(rec.reviewedAt || 0);
    if ((rec.studentResponse.signedAt || 0) > reviewedAt) return 'PENDING';
    if (parentResponse && (parentResponse.signedAt || 0) > reviewedAt) return 'PENDING';
    return rec.status === 'ACTIVE' ? 'ACTIVE' : 'PENDING';
  }
  function allowed(rec, parentResponse, scope) {
    if (!rec || statusOf(rec, parentResponse) !== 'ACTIVE') return false;
    if (!SCOPE_FIELDS.some(x => x[0] === scope)) return false;
    if (!rec.studentResponse || !rec.studentResponse.scopes || rec.studentResponse.scopes[scope] !== true) return false;
    if (rec.guardianRequired !== false) {
      if (!parentResponse || !parentResponse.scopes || parentResponse.scopes[scope] !== true) return false;
    }
    return true;
  }
  async function sha256(value) {
    if (!crypto.subtle || !crypto.subtle.digest) return 'unavailable';
    const bytes = new TextEncoder().encode(value);
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hash)).map(x => x.toString(16).padStart(2, '0')).join('');
  }
  async function appendAudit(charId, action, detail) {
    const item = Object.assign({ action, detail: detail || '', formVersion: FORM_VERSION }, actor());
    await B.set('/characterConsentAudit/' + charId + '/' + eventId(), item);
  }
  async function readEvidence(file) {
    if (!file) return null;
    if (file.size > 220000) throw new Error('ไฟล์หลักฐานต้องมีขนาดไม่เกิน 220 KB');
    if (!['image/png', 'image/jpeg', 'application/pdf'].includes(file.type)) throw new Error('รองรับเฉพาะ PDF, PNG และ JPG');
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('อ่านไฟล์หลักฐานไม่สำเร็จ'));
      reader.readAsDataURL(file);
    });
    return { name: file.name.slice(0, 120), type: file.type, size: file.size, data };
  }
  function recordLink(rec) {
    const token = rec && rec.guardianLink && rec.guardianLink.token;
    return token ? linkCache[token] : null;
  }
  function loadLink(token) {
    if (!token || linkCache[token] !== undefined) return;
    linkCache[token] = null;
    B.get('/characterConsentLinks/' + token).then(v => {
      linkCache[token] = v || false;
      A.rerender();
    }).catch(() => { linkCache[token] = false; A.rerender(); });
  }
  function loadStudentRecord(force) {
    const sid = currentSid();
    if (!sid) return;
    const assignment = A.D.characterAssignment || {};
    const charId = assignment.characterId;
    if (!charId) { studentLoadSid = sid; return; }
    if (force) delete studentRecordCache[charId];
    if (studentRecordCache[charId] !== undefined) {
      const old = studentRecordCache[charId];
      if (old && old.guardianLink && old.guardianLink.token) loadLink(old.guardianLink.token);
      return;
    }
    studentRecordCache[charId] = null;
    B.get('/characterConsents/' + charId).then(rec => {
      studentRecordCache[charId] = rec || {};
      if (rec && rec.guardianLink && rec.guardianLink.token) loadLink(rec.guardianLink.token);
      A.rerender();
    }).catch(() => {
      studentRecordCache[charId] = false;
      A.rerender();
    });
  }

  function teacherPanel() {
    const regs = Object.keys(registry()).sort((a, b) => a.localeCompare(b));
    const members = A.members() || {};
    const active = A.activeSids ? A.activeSids() : Object.keys(members).filter(s => members[s] && members[s].status === 'active');
    const body = [];
    body.push('<section class="card"><div class="lb">ทะเบียนตัวละครกลาง</div><p class="muted">ทะเบียน SAP เป็นข้อมูลต้นฉบับ ส่วนคำตอบและสถานะความยินยอมจัดเก็บแยกต่างหาก การปฏิเสธหรือถอนความยินยอมไม่เปลี่ยนสถานะสมาชิกชมรม</p>');
    body.push('<div class="row wrap"><button class="btn" data-act="cc-import-prompt">นำเข้าทะเบียน JSON</button><button class="btn ghost" data-act="cc-new">เพิ่มตัวละคร (ออก SAP อัตโนมัติ)</button></div></section>');
    if (!regs.length) {
      body.push('<section class="card"><div class="empty">ยังไม่มีทะเบียนตัวละคร กรุณานำเข้าไฟล์ JSON ที่จัดทำไว้สำหรับชมรม</div></section>');
    } else {
      regs.forEach(id => {
        const x = registry()[id] || {};
        const sid = x.accountSid || '';
        const member = members[sid];
        const rec = (consents()[id] || {});
        const token = rec.guardianLink && rec.guardianLink.token;
        if (token) loadLink(token);
        const link = token ? linkCache[token] : null;
        const guardian = link && link.guardianResponse;
        const st = statusOf(rec, guardian);
        const options = ['<option value="">— ยังไม่ผูกบัญชี —</option>'].concat(active.map(s => {
          const m = members[s] || {};
          return '<option value="' + esc(s) + '"' + (s === sid ? ' selected' : '') + '>' + esc(s + ' · ' + A.fullName(m)) + '</option>';
        })).join('');
        const assignment = '<div class="fld"><span>บัญชีสมาชิกที่ครูกำหนด</span><select class="in" id="cc-assign-' + esc(id) + '">' + options + '</select><div class="muted">นักเรียนไม่มีสิทธิ์เปลี่ยนรหัส SAP หรือผูกบัญชีของบุคคลอื่น</div></div>';
        body.push('<section class="card"><div class="row"><div class="grow"><b>' + esc(id) + ' · ' + esc(x.name || '') + '</b><div class="muted">' + esc(x.role || 'สมาชิก') + (x.instrument ? ' · ' + esc(x.instrument) : '') + '</div></div><span class="chip ' + STATUS_CLASS[st] + '">' + STATUS_TEXT[st] + '</span></div>');
        body.push(assignment + '<div class="row wrap"><button class="btn sm" data-act="cc-assign" data-id="' + esc(id) + '">บันทึกการผูกบัญชี</button>' +
          (sid ? '<button class="btn sm ghost" data-act="cc-send-student" data-id="' + esc(id) + '">ส่งแบบฟอร์มให้นักเรียนรายคน</button>' : '') +
          (sid ? '<button class="btn sm ghost" data-act="cc-parent-link" data-id="' + esc(id) + '">สร้างลิงก์ผู้ปกครอง</button>' : '') +
          (rec.studentResponse ? '<button class="btn sm ghost" data-act="cc-pdf" data-id="' + esc(id) + '">ส่งออก PDF</button>' : '') +
          (sid ? '<button class="btn sm ghost" data-act="cc-review" data-id="' + esc(id) + '">ตรวจและลงนาม</button>' : '') + '</div>');
        if (token) {
          const linkLabel = link === null ? 'กำลังตรวจคำตอบผู้ปกครอง…' : link && link.guardianResponse ? 'ผู้ปกครองส่งคำตอบแล้ว' : link ? 'รอผู้ปกครองลงนาม' : 'ลิงก์หมดอายุหรือไม่พบ';
          body.push('<div class="note">' + esc(linkLabel) + '<br><button class="btn sm ghost" data-act="cc-refresh-link" data-id="' + esc(id) + '">ตรวจคำตอบล่าสุด</button>' + (link && !link.guardianResponse ? '<button class="btn sm ghost" data-act="cc-copy-parent" data-id="' + esc(id) + '">คัดลอกลิงก์ผู้ปกครอง</button>' : '') + '</div>');
        }
        body.push('<div class="fld"><span>ต้องมีความยินยอมผู้ปกครอง</span><select class="in" id="cc-greq-' + esc(id) + '"><option value="true"' + (rec.guardianRequired !== false ? ' selected' : '') + '>ต้องมี</option><option value="false"' + (rec.guardianRequired === false ? ' selected' : '') + '>ไม่ต้องมี (ครูต้องบันทึกเหตุผล)</option></select></div><button class="btn sm ghost" data-act="cc-save-greq" data-id="' + esc(id) + '">บันทึกเงื่อนไขผู้ปกครอง</button>');
        if (rec.studentResponse) body.push('<div class="note">นักเรียนลงนามเมื่อ ' + esc(stamp(rec.studentResponse.signedAt)) + ' · ' + esc(rec.studentResponse.signerName || '') + '<br>' + SCOPE_FIELDS.filter(z => rec.studentResponse.scopes && rec.studentResponse.scopes[z[0]]).length + ' ขอบเขตที่นักเรียนอนุญาต' + (rec.studentResponse.evidence ? '<br><button class="btn sm ghost" data-act="cc-evidence" data-id="' + esc(id) + '" data-party="student">ดาวน์โหลดหลักฐานนักเรียน</button>' : '') + '</div>');
        if (link && link.guardianResponse) body.push('<div class="note">ผู้ปกครอง: ' + esc(link.guardianResponse.signerName || '') + ' · ' + esc(link.guardianResponse.relation || '') + ' · โทร ' + esc(link.guardianResponse.phone || '-') + ' · ' + esc(GUARDIAN_STATUS_TEXT[guardianConsentStatus(rec, link.guardianResponse)]) + ' · ลงนาม ' + esc(stamp(link.guardianResponse.signedAt)) + (link.guardianResponse.evidence ? '<br><button class="btn sm ghost" data-act="cc-evidence" data-id="' + esc(id) + '" data-party="guardian">ดาวน์โหลดหลักฐานผู้ปกครอง</button>' : '') + '</div>');
        if (rec.withdrawalRequest) body.push('<div class="note bad">มีคำขอถอนความยินยอม การอนุญาตถูกปิดทันที</div>');
        if (rec.status === 'LEGAL_HOLD') body.push('<div class="note bad">ระเบียนนี้อยู่ในสถานะ Legal Hold ห้ามใช้ภาพจนกว่าครู/ผู้มีอำนาจจะปลดสถานะ</div>');
        if (sid) body.push('<div class="row wrap"><button class="btn sm ghost" data-act="cc-status" data-id="' + esc(id) + '" data-status="SUSPENDED">ระงับ</button><button class="btn sm ghost" data-act="cc-status" data-id="' + esc(id) + '" data-status="LEGAL_HOLD">Legal Hold</button><button class="btn sm ghost danger" data-act="cc-status" data-id="' + esc(id) + '" data-status="WITHDRAWN">ทำเครื่องหมายถอน</button></div>');
        body.push('</section>');
      });
    }
    return {
      title: 'ความยินยอมใช้ภาพอ้างอิง',
      body: body.join('') + '<section class="card"><div class="lb">หลักการอนุญาต</div><div class="muted">สิทธิ์แต่ละประเภทตรวจแยกกัน: เก็บภาพ · ใช้ AI · WEBTOON · สื่อสังคมออนไลน์ · สื่อโรงเรียน การอนุญาตหนึ่งข้อไม่เปิดสิทธิ์ข้ออื่น</div></section>'
    };
  }

  function studentPanel() {
    const sid = currentSid();
    const assignment = A.D.characterAssignment || {};
    if (!sid) return { title: 'ความยินยอมใช้ภาพอ้างอิง', body: '<section class="card">กรุณาเข้าสู่ระบบด้วยบัญชีนักเรียน</section>' };
    if (studentLoadSid !== sid) {
      studentLoadSid = sid;
      Object.keys(studentRecordCache).forEach(k => delete studentRecordCache[k]);
    }
    if (!assignment.characterId) {
      return { title: 'ความยินยอมใช้ภาพอ้างอิง', body: '<section class="card"><div class="lb">ยังไม่ได้กำหนดรหัสตัวละคร</div><p>ครูที่ปรึกษาจะเป็นผู้ผูกบัญชีสมาชิกกับรหัส SAP นักเรียนไม่สามารถเลือกหรือแก้ไขรหัสของบุคคลอื่นได้</p></section>' };
    }
    const id = assignment.characterId;
    loadStudentRecord(false);
    const rec = studentRecordCache[id];
    const reg = registry()[id] || null;
    if (rec === undefined || rec === null) return { title: 'ความยินยอมใช้ภาพอ้างอิง', body: '<section class="card">กำลังโหลดระเบียนความยินยอม…</section>' };
    if (rec === false) return { title: 'ความยินยอมใช้ภาพอ้างอิง', body: '<section class="card note bad">อ่านข้อมูลไม่สำเร็จ กรุณาเปิดใหม่หรือติดต่อครู</section>' };
    const link = rec && rec.guardianLink ? linkCache[rec.guardianLink.token] : null;
    const parent = link && link.guardianResponse;
    const st = statusOf(rec, parent);
    let html = '<section class="card"><div class="row"><div class="grow"><div class="lb">รหัสตัวละครของคุณ</div><h3>' + esc(id) + ' · ' + esc(assignment.characterName || reg && reg.name || 'ตัวละครของฉัน') + '</h3><div class="muted">' + esc(assignment.instrument || reg && reg.instrument || '') + '</div></div><span class="chip ' + STATUS_CLASS[st] + '">' + STATUS_TEXT[st] + '</span></div><p class="muted">การตอบแบบฟอร์มนี้เป็นทางเลือก ไม่ส่งผลต่อการเป็นสมาชิก การเข้าซ้อม การเข้าร่วมกิจกรรม หรือสิทธิประโยชน์ของชมรม</p></section>';
    if (rec && rec.withdrawalRequest) {
      html += '<section class="card note bad">ระบบระงับสิทธิ์การใช้ภาพตามคำขอถอนแล้วเมื่อ ' + esc(stamp(rec.withdrawalRequest.at)) + ' ติดต่อครูหากต้องการสอบถามการจัดการข้อมูลเดิม</section>';
    } else {
      const response = rec && rec.studentResponse;
      html += '<section class="card"><div class="lb">แบบแสดงเจตนาและความยินยอมของนักเรียน</div><p>โปรดพิจารณาเป็นรายข้อ คุณสามารถไม่อนุญาตทุกข้อและส่งแบบฟอร์มได้ตามปกติ</p>';
      html += '<form id="cc-student-form" class="form">' +
        '<div class="fld"><span>ขอบเขตการใช้ภาพ (เลือกแยกกัน)</span><div class="checks">' + scopeInputs('stu', response && response.scopes) + '</div></div>' +
        '<div class="fld"><span>ชื่อ-สกุลผู้ลงนาม</span><input class="in" id="cc-student-name" required maxlength="120" value="' + esc(response && response.signerName || A.fullName(A.members()[sid] || {})) + '"></div>' +
        '<label class="ck wide"><input type="checkbox" id="cc-student-identity" required><span>ข้าพเจ้ายืนยันว่าข้อมูลและตัวตนที่ระบุเป็นของข้าพเจ้า</span></label>' +
        '<label class="ck wide"><input type="checkbox" id="cc-student-esign" required><span>ข้าพเจ้ายินยอมใช้ลายมือชื่ออิเล็กทรอนิกส์และยืนยันว่าลายมือชื่อที่วาดเป็นของข้าพเจ้า</span></label>' +
        '<div class="fld"><span>ลายมือชื่อนักเรียน (ใช้นิ้วหรือเมาส์ลงนาม)</span><canvas id="cc-student-sign" class="sig" width="640" height="220"></canvas><button type="button" class="btn ghost sm" data-clear-pad="cc-student-sign">ล้างลายมือชื่อ</button></div>' +
        '<div class="fld"><span>หลักฐานประกอบ (ถ้ามี · PDF/PNG/JPG ไม่เกิน 220 KB)</span><input class="in" type="file" id="cc-student-evidence" accept=".pdf,image/png,image/jpeg"></div>' +
        '<button class="btn gold block lg" type="submit">บันทึกคำตอบและลงนาม</button></form>' +
        '<div class="muted">เมื่อแก้ไขคำตอบหลังครูอนุมัติ ระบบจะกลับเป็น “รอตรวจสอบ” จนกว่าครูจะตรวจและลงนามอีกครั้ง</div></section>';
      if (rec && rec.studentResponse) html += '<section class="card"><div class="lb">คำตอบล่าสุดของคุณ</div><div class="muted">ลงนามเมื่อ ' + esc(stamp(rec.studentResponse.signedAt)) + ' ผ่านบัญชี ' + esc(rec.studentResponse.accountEmail || '') + '</div>' + scopesHTML(rec.studentResponse.scopes) + '</section>';
      if (rec && rec.guardianLink && rec.guardianLink.token) {
        loadLink(rec.guardianLink.token);
        html += '<section class="card"><div class="lb">ความยินยอมผู้ปกครอง</div>' + (parent
          ? '<div class="note">ผู้ปกครอง: ' + esc(GUARDIAN_STATUS_TEXT[guardianConsentStatus(rec, parent)]) + ' · ' + esc(stamp(parent.signedAt)) + '<br>' + esc(parent.signerName || '') + '</div>' + scopesHTML(parent.scopes)
          : '<div class="note warn">รอผู้ปกครองตรวจสอบและลงนาม</div><button class="btn ghost" data-act="cc-copy-parent-self">คัดลอกลิงก์ให้ผู้ปกครอง</button>') + '<button class="btn sm ghost" data-act="cc-refresh-link-self">ตรวจคำตอบล่าสุด</button></section>';
      } else html += '<section class="card"><div class="lb">ผู้ปกครอง</div><p class="muted">ครูจะสร้างลิงก์แยกให้ผู้ปกครองลงนามเมื่อจำเป็น</p></section>';
      if (response) html += '<section class="card"><button class="btn ghost danger" data-act="cc-withdraw">ถอนความยินยอม / ไม่ประสงค์ให้ใช้ภาพต่อไป</button></section>';
    }
    bindPads();
    return { title: 'ความยินยอมใช้ภาพอ้างอิง', body: html };
  }

  async function teacherReview(id) {
    const rec = consents()[id] || {};
    const reg = registry()[id] || {};
    const token = rec.guardianLink && rec.guardianLink.token;
    let link = null;
    if (token) {
      try { link = await B.get('/characterConsentLinks/' + token); linkCache[token] = link || false; }
      catch (e) { link = null; }
    }
    const parent = link && link.guardianResponse;
    if (token && !link) return toast('อ่านข้อมูลผู้ปกครองไม่สำเร็จ กรุณาตรวจสอบอีกครั้งก่อนอนุมัติ');
    if (!rec.studentResponse) return toast('ยังไม่มีคำตอบจากนักเรียน');
    if (rec.guardianRequired !== false && !parent) return toast('ยังไม่มีลายมือชื่อผู้ปกครอง');
    const html = '<h3>ตรวจสอบและลงนามโดยครู</h3><div class="note">ตัวละคร ' + esc(id + ' · ' + reg.name) + '<br>โปรดตรวจชื่อผู้ปกครอง หลักฐาน และขอบเขตการอนุญาตก่อนอนุมัติ</div>' +
      '<form id="cc-teacher-review-form" class="form"><div class="fld"><span>ชื่อครูผู้ตรวจสอบ</span><input id="cc-teacher-name" class="in" required maxlength="120" value="' + esc(A.myName()) + '"></div>' +
      '<div class="fld"><span>หมายเหตุการตรวจสอบ / ช่องทางตรวจสอบผู้ปกครอง</span><textarea id="cc-teacher-note" class="in" rows="3" maxlength="500" placeholder="เช่น ตรวจหลักฐานฉบับจริงและติดต่อยืนยันกับผู้ปกครองแล้ว"></textarea></div>' +
      '<label class="ck wide"><input type="checkbox" id="cc-teacher-confirm" required><span>ข้าพเจ้าได้ตรวจเอกสาร คำตอบ และหลักฐานที่แนบแล้ว</span></label>' +
      '<label class="ck wide"><input type="checkbox" id="cc-teacher-esign" required><span>ข้าพเจ้ายืนยันลายมือชื่ออิเล็กทรอนิกส์ของผู้ตรวจสอบ</span></label>' +
      '<div class="fld"><span>ลายมือชื่อครูผู้ตรวจสอบ</span><canvas id="cc-teacher-sign" class="sig" width="640" height="220"></canvas><button type="button" class="btn ghost sm" data-clear-pad="cc-teacher-sign">ล้างลายมือชื่อ</button></div>' +
      '<div class="row wrap"><button type="button" class="btn ghost grow" data-close>ยกเลิก</button><button class="btn gold grow" type="submit">อนุมัติและบันทึก</button></div></form>';
    const w = modal(html, { center: true, wide: true, sticky: true });
    setTimeout(() => initPad('cc-teacher-sign'), 0);
    const form = $('#cc-teacher-review-form', w);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const name = $('#cc-teacher-name', w).value.trim();
      const signature = padImage('cc-teacher-sign');
      if (!name || !signature) return toast('กรุณากรอกชื่อและลงลายมือชื่อครู');
      const now = Date.now();
      try {
        const digest = await sha256(JSON.stringify({ id, studentResponse: rec.studentResponse, guardianResponse: parent || null, formVersion: FORM_VERSION }));
        const patch = {
          status: 'ACTIVE', reviewedBy: name, reviewedEmail: A.ME.email, reviewedAt: now,
          reviewSignature: signature, reviewNote: $('#cc-teacher-note', w).value.trim(),
          recordHash: digest
        };
        await B.update('/characterConsents/' + id, patch);
        await appendAudit(id, 'REVIEW_APPROVED', { reviewer: name, recordHash: digest });
        w.remove(); toast('อนุมัติแล้ว — สิทธิ์จะเปิดเฉพาะขอบเขตที่ทั้งสองฝ่ายอนุญาต'); A.rerender();
      } catch (er) { toast('บันทึกไม่สำเร็จ: ' + (er.message || er), 5000); }
    });
  }

  async function makeGuardianLink(id) {
    const reg = registry()[id] || {};
    if (!reg.accountSid) return toast('กรุณาผูกบัญชีนักเรียนก่อน');
    const sid = reg.accountSid, member = A.members()[sid] || {};
    const old = consents()[id] || {};
    if (old.guardianLink && old.guardianLink.token) {
      try { await B.remove('/characterConsentLinks/' + old.guardianLink.token); } catch (e) { /* old token may already be absent */ }
    }
    const token = randomToken(), now = Date.now(), expiresAt = now + 30 * 86400000;
    const payload = {
      token, characterId: id, studentName: A.fullName(member), club: M.C.club.long,
      school: M.C.school, formVersion: FORM_VERSION, createdAt: now, expiresAt,
      purpose: 'ความยินยอมการเก็บ ใช้ สร้าง และเผยแพร่ภาพอ้างอิงตามขอบเขตที่เลือก'
    };
    const link = { token, createdAt: now, expiresAt };
    try {
      await B.set('/characterConsentLinks/' + token, payload);
      await B.update('/characterConsents/' + id, {
        guardianRequired: old.guardianRequired !== false,
        guardianLink: link,
        status: 'PENDING'
      });
      await appendAudit(id, 'GUARDIAN_LINK_CREATED', { expiresAt });
      try { await navigator.clipboard.writeText(tokenUrl(token)); toast('สร้างลิงก์ผู้ปกครองและคัดลอกแล้ว'); }
      catch (e) { modal('<h3>ลิงก์ผู้ปกครอง</h3><textarea class="in" rows="3" readonly>' + esc(tokenUrl(token)) + '</textarea><button class="btn ghost block" data-close>ปิด</button>', { center: true }); }
      A.rerender();
    } catch (er) { toast('สร้างลิงก์ไม่สำเร็จ: ' + (er.message || er), 5000); }
  }

  function promptStatus(id, next) {
    if (next === 'ACTIVE') return teacherReview(id);
    if (!STATUS.includes(next)) return;
    const w = modal('<h3>เปลี่ยนสถานะความยินยอม</h3><p>' + esc(id + ' → ' + STATUS_TEXT[next]) + '</p><form id="cc-status-form" class="form"><div class="fld"><span>เหตุผล / รายละเอียดประกอบ (จำเป็น)</span><textarea class="in" id="cc-status-reason" rows="3" required maxlength="500"></textarea></div><div class="row"><button class="btn ghost grow" type="button" data-close>ยกเลิก</button><button class="btn danger grow">บันทึกสถานะ</button></div></form>', { center: true });
    $('#cc-status-form', w).addEventListener('submit', async e => {
      e.preventDefault(); const reason = $('#cc-status-reason', w).value.trim(); if (!reason) return;
      try {
        const now = Date.now();
        await B.update('/characterConsents/' + id, { status: next, statusChangedAt: now, statusChangedBy: A.myName(), statusReason: reason });
        await appendAudit(id, 'STATUS_' + next, { reason });
        w.remove(); toast('เปลี่ยนสถานะแล้ว'); A.rerender();
      } catch (er) { toast('บันทึกไม่สำเร็จ: ' + (er.message || er), 5000); }
    });
  }

  async function assignAccount(id) {
    if (!isTeacher()) return;
    const sid = ($('#cc-assign-' + id) || {}).value || '';
    const regs = registry(), rec = regs[id] || {};
    if (sid && Object.keys(regs).some(other => other !== id && regs[other] && regs[other].accountSid === sid)) {
      return toast('บัญชีนี้ผูกกับรหัส SAP อื่นแล้ว');
    }
    const updates = {};
    if (rec.accountSid && rec.accountSid !== sid) updates['/characterAssignments/' + rec.accountSid] = null;
    updates['/characterRegistry/' + id + '/accountSid'] = sid || null;
    if (sid) updates['/characterAssignments/' + sid] = { characterId: id, characterName: rec.name || '', instrument: rec.instrument || null, assignedAt: Date.now(), assignedBy: A.myName() };
    updates['/characterConsents/' + id] = Object.assign({}, consents()[id] || {}, { status: (consents()[id] && consents()[id].status) || 'PENDING', guardianRequired: true });
    try {
      await B.update('', updates);
      await appendAudit(id, 'ACCOUNT_ASSIGNED', { sid: sid || null });
      toast(sid ? 'ผูกบัญชีแล้ว' : 'ยกเลิกการผูกบัญชีแล้ว'); A.rerender();
    } catch (er) { toast('ผูกบัญชีไม่สำเร็จ: ' + (er.message || er), 5000); }
  }

  async function importRegistry() {
    const file = ($('#cc-import-file') || {}).files && $('#cc-import-file').files[0];
    if (!file) return toast('เลือกไฟล์ทะเบียน JSON ก่อน');
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.characters)) throw new Error('ไม่พบรายการ characters ในไฟล์');
      const current = registry(), add = {};
      parsed.characters.forEach(x => {
        if (!x || !/^SAP-[0-9]{3,6}$/.test(x.id || '') || !String(x.name || '').trim()) throw new Error('ข้อมูลรหัสหรือชื่อไม่ถูกต้อง');
        if (current[x.id] || add[x.id]) return;
        add[x.id] = {
          id: x.id, name: String(x.name).trim(), role: String(x.role || 'สมาชิกชมรม'),
          instrument: x.instrument || null, accountSid: null, active: true,
          createdAt: Date.now(), createdBy: A.myName(), updatedAt: Date.now()
        };
      });
      if (!Object.keys(add).length) return toast('ไม่มีรายการใหม่ (อาจนำเข้าครบแล้ว)');
      await B.update('/characterRegistry', add);
      const max = parsed.characters.reduce((n, x) => Math.max(n, +(String(x.id).split('-')[1] || 0)), 0);
      await B.set('/characterRegistryMeta/nextNumber', Math.max(Number(parsed.next_character_number) || 15, max + 1));
      toast('นำเข้าเพิ่ม ' + Object.keys(add).length + ' ตัวละคร'); A.rerender();
    } catch (er) { toast('นำเข้าไม่สำเร็จ: ' + (er.message || er), 5000); }
  }

  function newCharacterForm() {
    const w = modal('<h3>เพิ่มตัวละครใหม่</h3><form id="cc-new-form" class="form"><div class="fld"><span>ชื่อตัวละคร / ชื่อที่ใช้ใน Character Bible</span><input class="in" id="cc-new-name" required maxlength="100"></div><div class="fld"><span>บทบาท</span><input class="in" id="cc-new-role" value="สมาชิกชมรม" maxlength="120"></div><div class="fld"><span>เครื่องดนตรี</span><input class="in" id="cc-new-inst" maxlength="100"></div><div class="row"><button class="btn ghost grow" type="button" data-close>ยกเลิก</button><button class="btn grow">สร้างรหัส SAP</button></div></form>', { center: true });
    $('#cc-new-form', w).addEventListener('submit', async e => {
      e.preventDefault(); const name = $('#cc-new-name', w).value.trim(); if (!name) return;
      try {
        const existingMax = Object.keys(registry()).reduce((n, id) => Math.max(n, +(id.split('-')[1] || 0)), 14);
        const allocatedNext = await B.tx('/characterRegistryMeta/nextNumber', n => Math.max(Number(n) || 15, existingMax + 1) + 1);
        const number = allocatedNext - 1, id = makeId(number), now = Date.now();
        await B.set('/characterRegistry/' + id, {
          id, name, role: $('#cc-new-role', w).value.trim() || 'สมาชิกชมรม',
          instrument: $('#cc-new-inst', w).value.trim() || null, accountSid: null, active: true,
          createdAt: now, createdBy: A.myName(), updatedAt: now
        });
        await B.set('/characterConsents/' + id, { status: 'PENDING', guardianRequired: true, createdAt: now, createdBy: A.myName() });
        await appendAudit(id, 'CHARACTER_CREATED', { allocatedNumber: number });
        w.remove(); toast('สร้าง ' + id + ' แล้ว'); A.rerender();
      } catch (er) { toast('สร้างรหัสไม่สำเร็จ: ' + (er.message || er), 5000); }
    });
  }

  async function submitStudent(e) {
    e.preventDefault();
    const assignment = A.D.characterAssignment || {}, id = assignment.characterId;
    if (!id || !currentSid()) return;
    const name = ($('#cc-student-name') || {}).value.trim();
    const identity = !!($('#cc-student-identity') || {}).checked;
    const esign = !!($('#cc-student-esign') || {}).checked;
    const signature = padImage('cc-student-sign');
    if (!name || !identity || !esign || !signature) return toast('กรุณายืนยันตัวตนและลงลายมือชื่อให้ครบ');
    const file = ($('#cc-student-evidence') || {}).files[0];
    const btn = $('#cc-student-form button[type=submit]'); if (btn) { btn.disabled = true; btn.textContent = 'กำลังบันทึก…'; }
    try {
      const evidence = await readEvidence(file);
      if (evidence) evidence.sha256 = await sha256(evidence.data);
      const response = {
        signerName: name, identityConfirmed: identity, electronicSignatureConfirmed: esign,
        signature, scopes: readScopes('stu'), signedAt: Date.now(), accountEmail: A.ME.email,
        accountSid: currentSid(), evidence: evidence || null, formVersion: FORM_VERSION
      };
      response.contentHash = await sha256(JSON.stringify(response));
      await B.set('/characterConsents/' + id + '/studentResponse', response);
      await appendAudit(id, 'STUDENT_RESPONSE', { contentHash: response.contentHash, scopes: response.scopes });
      studentRecordCache[id] = Object.assign({}, studentRecordCache[id] || {}, { studentResponse: response, status: 'PENDING' });
      toast('ส่งคำตอบแล้ว — รอครูและผู้ปกครองตรวจสอบ'); A.rerender();
    } catch (er) {
      if (btn) { btn.disabled = false; btn.textContent = 'บันทึกคำตอบและลงนาม'; }
      toast('ส่งไม่สำเร็จ: ' + (er.message || er), 5000);
    }
  }

  async function requestWithdrawal() {
    const id = (A.D.characterAssignment || {}).characterId;
    if (!id) return;
    if (!(await M.confirmBox('ถอนความยินยอม', 'ระบบจะระงับการใช้ภาพในอนาคตทันทีเมื่อบันทึกคำขอ', 'ยืนยันถอน', true))) return;
    try {
      const request = Object.assign({ reason: 'ผู้ใช้ไม่ประสงค์ให้ใช้ภาพต่อไป' }, actor());
      await B.set('/characterConsents/' + id + '/withdrawalRequest', request);
      await appendAudit(id, 'WITHDRAWAL_REQUESTED', { by: actor() });
      if (window.PUSH) PUSH.notify('consent', { ref: id });
      studentRecordCache[id] = Object.assign({}, studentRecordCache[id] || {}, { withdrawalRequest: request });
      toast('บันทึกคำขอถอนแล้ว — ปิดสิทธิ์การใช้ภาพทันที'); A.rerender();
    } catch (er) { toast('ถอนความยินยอมไม่สำเร็จ: ' + (er.message || er), 5000); }
  }

  async function saveGuardianRequired(id) {
    const val = ($('#cc-greq-' + id) || {}).value === 'false' ? false : true;
    const rec = consents()[id] || {};
    let reason = '';
    if (!val) {
      const w = modal('<h3>บันทึกเหตุผลการไม่ขอความยินยอมผู้ปกครอง</h3><p class="muted">ครูต้องตรวจสอบข้อกฎหมายและอำนาจของผู้ลงนามก่อนเลือกตัวเลือกนี้</p><form id="cc-greq-form" class="form"><div class="fld"><span>เหตุผลและฐานอำนาจที่ตรวจสอบแล้ว (จำเป็น)</span><textarea id="cc-greq-reason" class="in" rows="4" required maxlength="700"></textarea></div><div class="row"><button class="btn ghost grow" type="button" data-close>ยกเลิก</button><button class="btn danger grow">บันทึก</button></div></form>', { center: true });
      return $('#cc-greq-form', w).addEventListener('submit', async e => {
        e.preventDefault(); reason = $('#cc-greq-reason', w).value.trim(); if (reason.length < 12) return toast('กรุณาระบุเหตุผลให้ชัดเจน');
        w.remove(); await persist();
      });
    }
    await persist();
    async function persist() {
      try {
        const now = Date.now();
        await B.update('/characterConsents/' + id, {
          guardianRequired: val, guardianRequirementReason: val ? null : reason,
          status: 'PENDING', guardianRequirementChangedAt: now, guardianRequirementChangedBy: A.myName()
        });
        await appendAudit(id, 'GUARDIAN_REQUIREMENT_CHANGED', { guardianRequired: val, previous: rec.guardianRequired !== false, reason });
        toast('บันทึกเงื่อนไขผู้ปกครองแล้ว'); A.rerender();
      } catch (er) { toast('บันทึกไม่สำเร็จ: ' + (er.message || er)); }
    }
  }

  function buildPdfPage(id, rec, parent) {
    const reg = registry()[id] || {};
    const member = A.members()[reg.accountSid] || {};
    const name = rec.studentResponse && rec.studentResponse.signerName || A.fullName(member);
    const row = (title, scopes) => '<h4>' + title + '</h4>' + scopesHTML(scopes);
    const student = rec.studentResponse || {}, guardian = parent || {}, teacherSig = rec.reviewSignature || '';
    const img = (src, label) => src && /^data:image\/png;base64,/.test(src) ? '<img style="max-width:240px;max-height:88px;object-fit:contain" src="' + src + '" alt="' + label + '">' : '<div>........................................................</div>';
    const pg = document.createElement('div');
    pg.className = 'rp-page';
    pg.style.cssText = 'padding:46px 52px;color:#201923;font:16px/1.55 "Sarabun","Tahoma",sans-serif;background:#fff;position:relative';
    pg.innerHTML = '<div style="text-align:center;font-weight:700;font-size:20px">แบบแสดงความยินยอมการใช้ภาพอ้างอิงบุคคล</div>' +
      '<div style="text-align:center">' + esc(M.C.school) + ' · ' + esc(M.C.club.long) + '</div>' +
      '<p>รหัสตัวละคร: <b>' + esc(id) + ' · ' + esc(reg.name || '') + '</b></p>' +
      '<p>ชื่อ-สกุลนักเรียน: <b>' + esc(name) + '</b> · บัญชีสมาชิก: ' + esc(reg.accountSid || '-') + '</p>' +
      '<p>วัตถุประสงค์: เก็บรักษาภาพอ้างอิงและใช้ตามขอบเขตที่ผู้ลงนามเลือกไว้เท่านั้น โดยไม่ถือว่าการอนุญาตข้อหนึ่งครอบคลุมข้ออื่น</p>' +
      row('1. คำตอบและลายมือชื่อนักเรียน', student.scopes) +
      '<p>ผู้ลงนาม: ' + esc(student.signerName || '-') + ' · ลงนามเมื่อ ' + esc(stamp(student.signedAt)) + '</p>' + img(student.signature, 'ลายมือชื่อนักเรียน') +
      (student.evidence ? '<p>หลักฐานนักเรียน: ' + esc(student.evidence.name) + ' (' + esc(student.evidence.type) + ') · SHA-256: ' + esc(student.evidence.sha256 || '-') + '</p>' : '') +
      '<hr><h4>2. คำตอบและลายมือชื่อผู้ปกครอง</h4>' +
      (parent ? row('ขอบเขตที่ผู้ปกครองอนุญาต', parent.scopes) + '<p>ผู้ลงนาม: ' + esc(parent.signerName || '-') + ' · ความสัมพันธ์: ' + esc(parent.relation || '-') + ' · ลงนามเมื่อ ' + esc(stamp(parent.signedAt)) + '</p>' + img(parent.signature, 'ลายมือชื่อผู้ปกครอง') + (parent.evidence ? '<p>แนบหลักฐาน: ' + esc(parent.evidence.name) + ' (' + esc(parent.evidence.type) + ') · SHA-256: ' + esc(parent.evidence.sha256 || '-') + '</p>' : '') : '<p>ยังไม่มีลายมือชื่อผู้ปกครอง</p>') +
      '<hr><h4>3. ผลการตรวจสอบของครูที่ปรึกษา</h4><p>สถานะ: <b>' + esc(statusOf(rec, parent)) + '</b> · ผู้ตรวจสอบ: ' + esc(rec.reviewedBy || '-') + ' · เมื่อ ' + esc(stamp(rec.reviewedAt)) + '</p>' +
      (rec.reviewNote ? '<p>หมายเหตุ: ' + esc(rec.reviewNote) + '</p>' : '') + img(teacherSig, 'ลายมือชื่อครูผู้ตรวจสอบ') +
      '<div style="margin-top:18px;font-size:12px">เวอร์ชันแบบฟอร์ม ' + FORM_VERSION + ' · ค่า Hash (SHA-256): ' + esc(rec.recordHash || student.contentHash || '-') + '</div>' +
      '<div style="margin-top:12px;font-size:11px;color:#555">เอกสารนี้เป็นสำเนาข้อมูลและบันทึกการแสดงเจตนาจากระบบชมรม ต้องเก็บรักษาร่วมกับข้อมูลการตรวจสอบตัวตนและหลักฐานต้นฉบับ</div>';
    return pg;
  }
  async function downloadEvidence(id, party) {
    if (!isTeacher()) return;
    const rec = consents()[id] || {};
    let ev = rec.studentResponse && rec.studentResponse.evidence;
    if (party === 'guardian') {
      const token = rec.guardianLink && rec.guardianLink.token;
      if (token) loadLink(token);
      const link = token ? linkCache[token] : null;
      ev = link && link.guardianResponse && link.guardianResponse.evidence;
    }
    if (!ev || !ev.data) return toast('ไม่พบไฟล์หลักฐาน');
    const a = document.createElement('a');
    a.href = ev.data;
    a.download = id + '-' + party + '-' + M.safeName(ev.name || 'evidence');
    document.body.appendChild(a); a.click(); a.remove();
    await appendAudit(id, 'EVIDENCE_DOWNLOADED', { party, name: ev.name || '', sha256: ev.sha256 || null });
    toast('ดาวน์โหลดไฟล์หลักฐานแล้ว');
  }

  async function exportConsentPdf(id) {
    const rec = consents()[id] || {};
    const token = rec.guardianLink && rec.guardianLink.token;
    let link = null;
    if (token) {
      try { link = await B.get('/characterConsentLinks/' + token); linkCache[token] = link || false; }
      catch (e) { link = null; }
    }
    const parent = link && link.guardianResponse;
    if (token && !link) return toast('อ่านข้อมูลผู้ปกครองไม่สำเร็จ จึงยังไม่สร้าง PDF');
    const root = document.createElement('div'); root.appendChild(buildPdfPage(id, rec, parent));
    const msg = 'Character-Consent-' + id + '.pdf';
    try {
      await M.exportPDF(root, msg);
      await appendAudit(id, 'PDF_EXPORTED', { fileName: msg, hash: rec.recordHash || (rec.studentResponse && rec.studentResponse.contentHash) || null });
    } catch (er) { toast('ส่งออก PDF ไม่สำเร็จ: ' + (er.message || er), 5000); }
  }

  A.NAVS.push({
    id: 'character-consent', label: 'ความยินยอมใช้ภาพ', icon: 'doc', order: 34,
    show: () => isSapphawathit() && (isTeacher() || !!currentSid())
  });
  A.V['character-consent'] = function () {
    if (!isSapphawathit()) return { title: 'ความยินยอมใช้ภาพ', body: '<section class="card">โมดูลนี้ใช้เฉพาะชมรมสรรพวาทิต</section>' };
    return isTeacher() ? teacherPanel() : studentPanel();
  };

  Object.assign(A.ACT, {
    'cc-import-prompt': () => {
      const w = modal('<h3>นำเข้าทะเบียนตัวละคร</h3><p class="muted">เลือกไฟล์ JSON จากครูผู้ดูแล ข้อมูลจะถูกเพิ่มใน Firebase โดยไม่เขียนรายชื่อลงใน source code ของแอป</p><input class="in" id="cc-import-file" type="file" accept="application/json,.json"><div class="row" style="margin-top:14px"><button class="btn ghost grow" data-close>ยกเลิก</button><button class="btn grow" data-act="cc-import">นำเข้า</button></div>', { center: true });
    },
    'cc-import': async () => { if (isTeacher()) await importRegistry(); },
    'cc-new': () => { if (isTeacher()) newCharacterForm(); },
    'cc-assign': d => { if (isTeacher()) assignAccount(d.id); },
    'cc-send-student': d => {
      if (!isTeacher()) return;
      const reg = registry()[d.id]; if (!reg || !reg.accountSid) return;
      if (!window.PUSH) return toast('โมดูลแจ้งเตือนไม่พร้อม กรุณาแจ้งนักเรียนผ่านช่องทางปกติ');
      PUSH.notify('ctreq', {
        to: [reg.accountSid], title: 'แบบแสดงความยินยอมใช้ภาพอ้างอิง',
        body: 'กรุณาเปิดแอปชมรมเพื่ออ่านและส่งคำตอบของตนเอง', url: '#/character-consent'
      });
      toast('บันทึกคำขอแจ้งเตือนรายบุคคลแล้ว — การส่งถึงเครื่องขึ้นกับการตั้งค่า Push Relay และการเปิดรับแจ้งเตือนของผู้รับ');
    },
    'cc-parent-link': d => { if (isTeacher()) makeGuardianLink(d.id); },
    'cc-refresh-link': d => {
      if (!isTeacher()) return;
      const rec = consents()[d.id] || {}, token = rec.guardianLink && rec.guardianLink.token;
      if (!token) return toast('ยังไม่มีลิงก์ผู้ปกครอง');
      delete linkCache[token]; loadLink(token); toast('กำลังตรวจคำตอบผู้ปกครองล่าสุด');
    },
    'cc-refresh-link-self': () => {
      const id = (A.D.characterAssignment || {}).characterId, rec = studentRecordCache[id] || {}, token = rec.guardianLink && rec.guardianLink.token;
      if (!token) return toast('ยังไม่มีลิงก์ผู้ปกครอง');
      delete linkCache[token]; loadLink(token); toast('กำลังตรวจคำตอบผู้ปกครองล่าสุด');
    },
    'cc-copy-parent': d => {
      const rec = consents()[d.id] || {}, token = rec.guardianLink && rec.guardianLink.token;
      if (!token) return;
      const l = tokenUrl(token);
      navigator.clipboard && navigator.clipboard.writeText(l).then(() => toast('คัดลอกลิงก์แล้ว')).catch(() => modal('<textarea class="in" rows="3" readonly>' + esc(l) + '</textarea><button class="btn ghost block" data-close>ปิด</button>'));
    },
    'cc-copy-parent-self': () => {
      const id = (A.D.characterAssignment || {}).characterId, rec = studentRecordCache[id] || {}, token = rec.guardianLink && rec.guardianLink.token;
      if (!token) return;
      const l = tokenUrl(token);
      navigator.clipboard && navigator.clipboard.writeText(l).then(() => toast('คัดลอกลิงก์แล้ว')).catch(() => modal('<textarea class="in" rows="3" readonly>' + esc(l) + '</textarea><button class="btn ghost block" data-close>ปิด</button>'));
    },
    'cc-review': d => { if (isTeacher()) teacherReview(d.id); },
    'cc-status': d => { if (isTeacher()) promptStatus(d.id, d.status); },
    'cc-save-greq': d => { if (isTeacher()) saveGuardianRequired(d.id); },
    'cc-pdf': d => { if (isTeacher()) exportConsentPdf(d.id); },
    'cc-evidence': d => { if (isTeacher()) downloadEvidence(d.id, d.party); },
    'cc-withdraw': () => requestWithdrawal()
  });

  document.addEventListener('submit', e => {
    if (e.target && e.target.id === 'cc-student-form') submitStudent(e);
  });

  /* Public parent page: token is unguessable; it grants access to this one form only. */
  async function publicGuardianPage(token) {
    const root = $('#root');
    const page = h => { root.innerHTML = '<div class="pub"><div class="pub-in">' + h + '</div></div>'; };
    if (!/^[a-z2-9]{32,48}$/.test(token)) { page('<h1>ลิงก์ไม่ถูกต้อง</h1>'); return true; }
    try { await B.init(); } catch (er) { page('<h1>เชื่อมต่อระบบไม่สำเร็จ</h1><p>ตรวจอินเทอร์เน็ตแล้วลองใหม่</p>'); return true; }
    let link = null;
    try { link = await B.get('/characterConsentLinks/' + token); } catch (er) { link = null; }
    if (!link || link.token !== token) { page('<h1>ไม่พบแบบฟอร์มนี้</h1><p>กรุณาติดต่อครูที่ปรึกษาชมรม</p>'); return true; }
    if (link.expiresAt && Date.now() > link.expiresAt) { page('<h1>ลิงก์หมดอายุ</h1><p>กรุณาติดต่อครูเพื่อออกลิงก์ใหม่</p>'); return true; }
    const done = link.guardianResponse;
    if (done) {
      page('<h1>บันทึกคำตอบแล้ว</h1><p>ขอบคุณสำหรับการตรวจสอบและลงนามในแบบแสดงความยินยอมของ ' + esc(link.studentName) + '</p><div class="note">ลายมือชื่อและคำตอบถูกจัดเก็บแล้ว หากต้องการเปลี่ยนแปลงหรือถอนคำตอบ กรุณาติดต่อครูที่ปรึกษาชมรม</div>');
      return true;
    }
    page('<div class="lt scr"><h2>แบบแสดงความยินยอมผู้ปกครอง</h2><p>' + esc(link.club || 'ชมรมดนตรีไทย') + ' · ' + esc(link.school || '') + '</p><p>เรื่อง: การเก็บ ใช้ สร้าง และเผยแพร่ภาพอ้างอิงของ <b>' + esc(link.studentName) + '</b> (' + esc(link.characterId) + ')</p><p>โปรดเลือกอนุญาตแยกเป็นรายข้อ ท่านสามารถไม่อนุญาตทุกข้อและส่งแบบฟอร์มได้ โดยไม่กระทบสิทธิการเป็นสมาชิกชมรมของนักเรียน</p></div>' +
      '<form id="cc-parent-form" class="form">' +
      '<div class="fld"><span>ขอบเขตการอนุญาตของผู้ปกครอง</span><div class="checks">' + scopeInputs('par', null) + '</div></div>' +
      '<div class="fld"><span>ชื่อ-สกุลผู้ปกครอง</span><input class="in" id="cc-parent-name" required maxlength="120" autocomplete="name"></div>' +
      '<div class="fld"><span>เกี่ยวข้องเป็น</span><select class="in" id="cc-parent-relation"><option>บิดา</option><option>มารดา</option><option>ผู้ใช้อำนาจปกครอง</option><option>ผู้ปกครองตามคำสั่งศาล</option><option>อื่น ๆ</option></select></div>' +
      '<div class="fld"><span>เบอร์ติดต่อ (เพื่อให้ครูตรวจสอบคำตอบ)</span><input class="in" id="cc-parent-phone" class="in" inputmode="tel" autocomplete="tel" maxlength="20" required></div>' +
      '<label class="ck wide"><input type="checkbox" id="cc-parent-identity" required><span>ข้าพเจ้ายืนยันว่าตนเป็นผู้ปกครองหรือผู้มีอำนาจให้ความยินยอมแทนนักเรียนตามกฎหมาย</span></label>' +
      '<label class="ck wide"><input type="checkbox" id="cc-parent-esign" required><span>ข้าพเจ้ายินยอมใช้ลายมือชื่ออิเล็กทรอนิกส์และรับรองลายมือชื่อที่วาดนี้</span></label>' +
      '<div class="fld"><span>ลายมือชื่อผู้ปกครอง (ใช้นิ้วหรือเมาส์ลงนาม)</span><canvas id="cc-parent-sign" class="sig" width="640" height="220"></canvas><button type="button" class="btn ghost sm" id="cc-parent-clear">ล้างลายมือชื่อ</button></div>' +
      '<div class="fld"><span>แนบหลักฐานประกอบ (PDF/PNG/JPG ไม่เกิน 220 KB)</span><input class="in" type="file" id="cc-parent-evidence" accept=".pdf,image/png,image/jpeg"></div>' +
      '<div class="note">ระบบจะบันทึกวันเวลา รายละเอียดแบบฟอร์ม ลายมือชื่อ และหลักฐานที่แนบ ครูจะตรวจสอบก่อนเปิดใช้งานภาพ ลายมือชื่ออิเล็กทรอนิกส์ต้องอาศัยการตรวจสอบตัวตนและพฤติการณ์แวดล้อมเพิ่มเติม</div>' +
      '<div class="note bad" id="cc-parent-error" hidden></div><button class="btn gold block lg" type="submit">ยืนยันคำตอบและลงนาม</button></form>');
    const cv = $('#cc-parent-sign'), ctx = cv.getContext('2d');
    cv.dataset.drawn = '0';
    let down = false;
    ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#211725';
    const point = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.addEventListener('pointerdown', e => { e.preventDefault(); down = true; cv.setPointerCapture(e.pointerId); const p = point(e); ctx.beginPath(); ctx.moveTo(p[0], p[1]); });
    cv.addEventListener('pointermove', e => { if (!down) return; e.preventDefault(); const p = point(e); ctx.lineTo(p[0], p[1]); ctx.stroke(); cv.dataset.drawn = '1'; });
    ['pointerup', 'pointercancel'].forEach(k => cv.addEventListener(k, () => { down = false; }));
    $('#cc-parent-clear').addEventListener('click', () => { ctx.clearRect(0, 0, cv.width, cv.height); cv.dataset.drawn = '0'; });
    $('#cc-parent-form').addEventListener('submit', async e => {
      e.preventDefault();
      const err = msg => { const el = $('#cc-parent-error'); el.hidden = false; el.textContent = msg; };
      const name = $('#cc-parent-name').value.trim(), phone = $('#cc-parent-phone').value.trim();
      if (name.length < 4 || phone.replace(/[\\s+()-]/g, '').length < 9 || !$('#cc-parent-identity').checked || !$('#cc-parent-esign').checked || cv.dataset.drawn !== '1') return err('กรุณากรอกชื่อ เบอร์ติดต่อ ยืนยันสถานะผู้ปกครอง และลงลายมือชื่อให้ครบ');
      const file = $('#cc-parent-evidence').files[0];
      const btn = $('#cc-parent-form button[type=submit]'); btn.disabled = true;
      try {
        const evidence = await readEvidence(file);
        if (evidence) evidence.sha256 = await sha256(evidence.data);
        const response = {
          signerName: name, relation: $('#cc-parent-relation').value, phone,
          identityConfirmed: true, electronicSignatureConfirmed: true,
          signature: cv.toDataURL('image/png'), scopes: readScopes('par'),
          signedAt: Date.now(), evidence, formVersion: FORM_VERSION
        };
        response.contentHash = await sha256(JSON.stringify(response));
        await B.direct('set', '/characterConsentLinks/' + token + '/guardianResponse', response);
        link.guardianResponse = response;
        page('<h1>บันทึกคำตอบแล้ว</h1><p>ขอบคุณสำหรับการตรวจสอบและลงนามในแบบแสดงความยินยอมของ ' + esc(link.studentName) + '</p><div class="note">ระบบได้รับคำตอบและหลักฐานแล้ว ครูที่ปรึกษาจะตรวจสอบก่อนเปิดใช้งานภาพ</div>');
      } catch (er) {
        btn.disabled = false;
        err('ส่งไม่สำเร็จ: ' + (er.message || er) + ' — อาจมีการใช้ลิงก์นี้แล้ว');
      }
    });
    return true;
  }

  const oldPublic = window.APP_PUBLIC;
  window.APP_PUBLIC = async function () {
    const token = new URLSearchParams(location.search).get('cc');
    if (token) return publicGuardianPage(token);
    return oldPublic ? oldPublic() : false;
  };

  /* Public API: ระบบอื่นต้องเรียกตรวจสิทธิ์ก่อนนำภาพไปแสดง ใช้ AI หรือเผยแพร่ */
  window.CharacterConsent = {
    version: FORM_VERSION,
    scopes: SCOPE_FIELDS.map(x => ({ key: x[0], label: x[1] })),
    async canUse(characterId, scope) {
      if (!isSapphawathit()) return false;
      try {
        const rec = await B.get('/characterConsents/' + characterId);
        if (!rec) return false;
        let parent = null;
        const token = rec.guardianLink && rec.guardianLink.token;
        if (token) {
          const link = await B.get('/characterConsentLinks/' + token);
          parent = link && link.guardianResponse;
        }
        return allowed(rec, parent, scope);
      } catch (e) { return false; }
    },
    explainStatus: status => STATUS_TEXT[status] || STATUS_TEXT.PENDING,
    statusOf,
    allowed
  };
})();