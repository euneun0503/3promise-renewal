/**
 * 고객정보 보관기간 관리
 *  - 마지막 활동일 기준 보관기간(기본 90일)이 지난 고객 추출 (진행 중 장례·미수금 고객 제외)
 *  - 고객별 엑셀(고객정보/상담이력/장례·정산) → 비밀번호 AES-256 ZIP 다운로드
 *  - 다운로드 완료 고객만 파기, 파기 기록 대장(개인정보 마스킹) 보관
 */
const ExcelJS = require('exceljs');
const archiver = require('archiver');
archiver.registerFormat('zip-encrypted', require('archiver-zip-encrypted'));

const maskName = (n = '') => (n.length <= 1 ? n : n[0] + '*'.repeat(Math.max(1, n.length - 2)) + (n.length > 2 ? n.slice(-1) : ''));
const maskPhone = (p = '') => p.replace(/(\d{2,3})-?(\d{3,4})-?(\d{4})/, '$1-****-$3');

module.exports = function mountRetention({ app, auth, db, save, now, vault }) {
  if (!Array.isArray(db.purgeLog)) db.purgeLog = [];
  const days = () => Number(db.settings.retentionDays) || 90;
  const ts = (x) => (x ? new Date(x).getTime() || 0 : 0);

  function groups() {
    const cutoff = Date.now() - days() * 86400e3;
    const out = [];
    const usedInq = new Set();
    for (const c of db.customers) {
      const inq = db.inquiries.filter((i) => i.customerId === c.id || (vault ? vault.samePhone(i, c) : i.phone && i.phone === c.phone));
      inq.forEach((i) => usedInq.add(i.id));
      const fun = db.funerals.filter((f) => f.customerId === c.id);
      const last = Math.max(ts(c.updatedAt), ts(c.createdAt), ...inq.map((i) => Math.max(ts(i.updatedAt), ts(i.createdAt))), ...fun.map((f) => Math.max(ts(f.updatedAt), ts(f.endDate))));
      const ongoing = fun.some((f) => ['접수', '진행중'].includes(f.status));
      const unpaid = fun.filter((f) => f.status !== '취소').reduce((s, f) => s + Math.max(0, (+f.totalAmount || 0) - (+f.paidAmount || 0)), 0);
      out.push({ key: 'c:' + c.id, type: 'customer', customer: c, inquiries: inq, funerals: fun, lastActivity: new Date(last).toISOString(), expired: last < cutoff, hold: ongoing ? '장례 진행 중' : unpaid > 0 ? `미수금 ${unpaid.toLocaleString()}원` : '', exportedAt: c.exportedAt || '' });
    }
    // 고객 DB에 등록되지 않은 단독 상담
    for (const i of db.inquiries) {
      if (usedInq.has(i.id) || i.customerId) continue;
      const last = Math.max(ts(i.updatedAt), ts(i.createdAt));
      out.push({ key: 'i:' + i.id, type: 'inquiry', customer: { name: i.name, phone: i.phone, no: i.no }, inquiries: [i], funerals: [], lastActivity: new Date(last).toISOString(), expired: last < cutoff, hold: i.status === '장례진행' ? '장례 진행 중' : '', exportedAt: i.exportedAt || '' });
    }
    return out;
  }
  const brief = (g) => ({ key: g.key, type: g.type, no: g.customer.no, name: maskName(g.customer.name), phone: maskPhone(g.customer.phone), inquiries: g.inquiries.length, funerals: g.funerals.length, lastActivity: g.lastActivity, expired: g.expired, hold: g.hold, exportedAt: g.exportedAt });

  app.get('/api/admin/retention', auth, (req, res) => {
    const all = groups();
    res.json({ days: days(), cutoff: new Date(Date.now() - days() * 86400e3).toISOString(), targets: all.filter((g) => g.expired).map(brief), total: all.length, purgeLog: db.purgeLog.slice(0, 200) });
  });

  async function workbook(g) {
    const wb = new ExcelJS.Workbook();
    wb.creator = '3일의약속 관리자';
    const sheet = (name, cols, rows) => {
      const ws = wb.addWorksheet(name);
      ws.columns = cols.map(([header, key, width]) => ({ header, key, width: width || 16 }));
      rows.forEach((r) => ws.addRow(r));
      ws.getRow(1).font = { bold: true };
      ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF3EFE7' } };
      ws.views = [{ state: 'frozen', ySplit: 1 }];
      return ws;
    };
    const c = g.customer;
    sheet('고객정보', [['항목', 'k', 18], ['내용', 'v', 50]], [
      ['고객번호', c.no], ['이름', c.name], ['연락처', c.phone], ['보조 연락처', c.phone2], ['이메일', c.email], ['주소/지역', c.address],
      ['등급', c.grade], ['상태', c.status], ['유입 경로', c.source], ['관심 상품', c.interest], ['태그', c.tags], ['메모', c.memo],
      ['등록일', c.createdAt], ['마지막 활동일', g.lastActivity], ['내보낸 일시', new Date().toISOString()],
    ].map(([k, v]) => ({ k, v: v ?? '' })));
    sheet('상담이력', [['접수번호', 'no'], ['접수일시', 'createdAt', 22], ['유형', 'type'], ['상태', 'status'], ['관심상품', 'product'], ['지역', 'region'], ['담당', 'manager'], ['문의내용', 'message', 50], ['상담 메모', 'logs', 70]],
      g.inquiries.map((i) => ({ ...i, logs: (i.logs || []).map((l) => `[${l.at?.slice(0, 16).replace('T', ' ')} ${l.by}] ${l.text}`).join('\n') })));
    const fs = sheet('장례·정산', [['접수번호', 'no'], ['고인', 'deceased'], ['향년', 'deceasedAge', 8], ['상주', 'chiefMourner'], ['상주 연락처', 'chiefPhone'], ['관계', 'relation', 10], ['장례식장', 'funeralHall', 28], ['시작일', 'startDate', 12], ['발인일', 'endDate', 12], ['장지', 'burial'], ['의전팀장', 'staffName', 12], ['진행', 'status', 10], ['상품', 'productName'], ['상품금액', 'basePrice', 12], ['추가품목', 'extras', 40], ['할인', 'discount', 10], ['정산합계', 'totalAmount', 12], ['입금액', 'paidAmount', 12], ['결제방법', 'payMethod', 10], ['정산상태', 'payStatus', 10], ['메모', 'memo', 30], ['의전팀지급', 'teamTotal', 12]],
      g.funerals.map((f) => ({ ...f, extras: (f.extraItems || []).map((x) => `${x.name} ${x.qty}×${Number(x.price).toLocaleString()}`).join(', ') })));
    ['N', 'P', 'Q', 'R'].forEach((col) => (fs.getColumn(col).numFmt = '#,##0'));
    const amt = (r) => (Number(r.qty) || 0) * (Number(r.price) || 0);
    const ci = sheet('고객정산항목', [['접수번호', 'no'], ['구분', 'category', 12], ['항목', 'name', 24], ['내용', 'detail', 24], ['수량', 'qty', 8], ['단가', 'price', 12], ['금액', 'amt', 12]],
      g.funerals.flatMap((f) => (f.customerItems || []).map((r) => ({ no: f.no, ...r, amt: amt(r) }))));
    const ti = sheet('의전팀정산', [['접수번호', 'no'], ['구분', 'type', 10], ['항목', 'name', 22], ['지급대상', 'payee', 16], ['수량', 'qty', 8], ['단가', 'price', 12], ['금액', 'amt', 12], ['지급', 'paid', 8]],
      g.funerals.flatMap((f) => (f.teamItems || []).map((r) => ({ no: f.no, ...r, amt: amt(r), paid: r.paid ? '완료' : '미지급' }))));
    ['F', 'G'].forEach((c) => { ci.getColumn(c).numFmt = '#,##0'; ti.getColumn(c).numFmt = '#,##0'; });
    return wb.xlsx.writeBuffer();
  }

  app.post('/api/admin/retention/export', auth, async (req, res) => {
    const { keys = [], password = '' } = req.body || {};
    if (String(password).length < 6) return res.status(400).json({ error: '압축 파일 비밀번호를 6자 이상 입력하세요.' });
    const all = groups();
    const sel = all.filter((g) => keys.includes(g.key));
    if (!sel.length) return res.status(400).json({ error: '내보낼 고객을 선택하세요.' });
    // 암호화된 고객정보는 열쇠(USB)+휴대폰 인증으로 연 접속에서만 원문으로 내보냄
    const encd = sel.some((g) => g.customer.enc || g.inquiries.some((i) => i.enc) || g.funerals.some((f) => f.enc));
    if (encd && !(vault && vault.isOpen(req))) return res.status(423).json({ error: '암호화된 고객정보입니다. 열쇠(USB)와 휴대폰 인증으로 연 뒤 내보내 주세요.', locked: true });
    const plainSel = vault ? sel.map((g) => ({ ...g, customer: g.type === 'customer' ? vault.view(req, 'customers', g.customer) : vault.view(req, 'inquiries', g.inquiries[0]), inquiries: g.inquiries.map((i) => vault.view(req, 'inquiries', i)), funerals: g.funerals.map((f) => vault.view(req, 'funerals', f)) })) : sel;
    const stamp = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="3promise_customers_${stamp}.zip"; filename*=UTF-8''${encodeURIComponent(`3일의약속_고객자료_${stamp}.zip`)}`);
    const zip = archiver.create('zip-encrypted', { zlib: { level: 8 }, encryptionMethod: 'aes256', password: String(password) });
    zip.on('error', (e) => { console.error(e); res.destroy(e); });
    zip.pipe(res);
    const used = new Set();
    const safe = (v) => String(v || '').replace(/[\\/:*?"<>|\s]+/g, '');
    for (const g of plainSel) {
      const f = [...g.funerals].sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''))[0];
      let base = ['3일의약속', safe(g.customer.name) || '고객', safe(f?.productName || g.inquiries[0]?.product) || '상품미정', safe(f?.startDate) || '장례전'].join('_');
      let name = base + '.xlsx', n = 2;
      while (used.has(name)) name = `${base}(${n++}).xlsx`;
      used.add(name);
      zip.append(Buffer.from(await workbook(g)), { name });
    }
    await zip.finalize();
    const at = now();
    for (const g of sel) {
      if (g.type === 'customer') g.customer.exportedAt = at;
      else g.inquiries[0].exportedAt = at;
    }
    db.purgeLog.unshift({ at, by: req.admin.username, action: '내보내기', count: sel.length, items: sel.map((g) => `${g.customer.no || ''} ${maskName(g.customer.name)}`).join(', ') });
    save();
  });

  app.post('/api/admin/retention/purge', auth, (req, res) => {
    if (req.admin.role !== 'super') return res.status(403).json({ error: '파기는 마스터만 할 수 있습니다.' });
    const { keys = [] } = req.body || {};
    const all = groups().filter((g) => keys.includes(g.key));
    const done = [], skipped = [];
    for (const g of all) {
      if (g.hold) { skipped.push(`${maskName(g.customer.name)}(${g.hold})`); continue; }
      if (!g.exportedAt) { skipped.push(`${maskName(g.customer.name)}(엑셀 미보관)`); continue; }
      const inqIds = new Set(g.inquiries.map((i) => i.id));
      const funIds = new Set(g.funerals.map((f) => f.id));
      db.inquiries = db.inquiries.filter((i) => !inqIds.has(i.id));
      db.funerals = db.funerals.filter((f) => !funIds.has(f.id));
      if (g.type === 'customer') db.customers = db.customers.filter((c) => c.id !== g.customer.id);
      done.push(`${g.customer.no || ''} ${maskName(g.customer.name)} (상담 ${inqIds.size}·장례 ${funIds.size})`);
    }
    if (done.length) db.purgeLog.unshift({ at: now(), by: req.admin.username, action: '파기', count: done.length, items: done.join(', ') });
    save();
    res.json({ purged: done.length, skipped });
  });

  // 대시보드 알림용
  app.get('/api/admin/retention/count', auth, (req, res) => res.json({ expired: groups().filter((g) => g.expired && !g.hold).length, days: days() }));
};
module.exports.maskPhone = maskPhone;
