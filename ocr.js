/**
 * 정산서 사진 → 글자 인식(OCR) → 고객 정산 항목
 *  - 무료 오픈소스 Tesseract(한글+영문)를 **우리 서버 안에서** 돌립니다. 고객 정보가 든 사진을 외부 서비스로 보내지 않습니다.
 *  - 서버에 설치: Ubuntu `sudo apt install tesseract-ocr tesseract-ocr-kor`
 *  - 인식 결과는 바로 저장하지 않고, 화면에서 사람이 확인·수정한 뒤 넣습니다.
 */
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const CATS = ['상품', '추가', '장례식장', '식당', '식대', '장지', '봉안', '화장', '차량', '인건비', '물품', '용품', '기타', '제단', '수의', '관'];
const num = (s) => Number(String(s).replace(/[^\d-]/g, '')) || 0;
const isMoney = (t) => /^-?[\d,]+원?$/.test(t) && /\d/.test(t);

/** 글자 → 항목 목록. 줄 끝의 숫자들(수량·단가·금액)을 읽고 앞은 항목 이름으로 */
function parse(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.replace(/[|｜]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const items = []; let total = 0, discount = 0, paid = 0;
  const info = {};
  for (const line of lines) {
    const m1 = line.match(/고인\s*[:：]?\s*([^\s:：]{2,5})/); if (m1) info.deceased = m1[1];
    const m2 = line.match(/상주\s*[:：]?\s*([^\s:：]{2,5})/); if (m2) info.chiefMourner = m2[1];
    if (/구분.*(금액|단가)|항목.*금액/.test(line)) continue; // 표 머리줄
    const disc = line.match(/할인\s*[:：]?\s*(-?[\d,]{3,})/); if (disc) discount = Math.abs(num(disc[1]));
    const pay = line.match(/(결제|입금|청구)\s*(금액|액)?\s*[:：]?\s*([\d,]{4,})/); if (pay) paid = num(pay[3]);
    if (/^(합\s*계|총\s*액|총\s*합계|소\s*계)/.test(line)) { const n = line.match(/([\d,]{4,})/g); if (n) total = num(n[n.length - 1]); continue; }
    if (disc || pay) continue;
    const toks = line.split(' ');
    const nums = []; while (toks.length > 1 && nums.length < 3 && isMoney(toks[toks.length - 1])) nums.unshift(toks.pop());
    if (!nums.length || !toks.length) continue;
    let category = '';
    if (CATS.includes(toks[0]) && toks.length > 1) category = toks.shift();
    const name = toks.join(' ').replace(/[.·…]+$/, '').trim();
    if (!name || /^\d+$/.test(name)) continue;
    const v = nums.map(num);
    let qty = 1, price = 0, amount = 0;
    if (v.length >= 3) { [qty, price, amount] = v.slice(-3); }
    else if (v.length === 2) { if (!/,/.test(nums[0]) && v[0] < 1000) { qty = v[0]; amount = v[1]; price = qty ? Math.round(amount / qty) : amount; } else { price = v[0]; amount = v[1]; qty = price ? Math.max(1, Math.round(amount / price)) : 1; } }
    else { amount = v[0]; price = amount; }
    if (amount < 100 && price < 100) continue; // 쪽번호·날짜 같은 작은 숫자
    if (!price) price = qty ? Math.round(amount / qty) : amount;
    items.push({ category, name, detail: '', qty, price, amount, check: qty * price === amount });
  }
  const sum = items.reduce((a, r) => a + r.qty * r.price, 0);
  return { items, total, discount, paid, info, sum, matches: total ? sum === total : null };
}

module.exports = function ocrModule({ app, auth, logActivity }) {
  let available = null;
  const check = () => new Promise((res) => execFile('tesseract', ['--list-langs'], { timeout: 5000 }, (e, out, err) => res(!e && /kor/.test(String(out) + String(err)))));
  app.get('/api/admin/ocr/status', auth, async (req, res) => { if (available === null) available = await check(); res.json({ available }); });
  app.post('/api/admin/ocr/settlement', auth, async (req, res) => {
    if (available === null) available = await check();
    if (!available) return res.status(501).json({ error: '서버에 글자 인식 프로그램(Tesseract 한글)이 설치되지 않았습니다. 서버 담당자에게 설치를 요청하세요: sudo apt install tesseract-ocr tesseract-ocr-kor' });
    const m = String((req.body || {}).image || '').match(/^data:image\/(png|jpe?g|webp);base64,(.+)$/);
    if (!m) return res.status(400).json({ error: '사진(JPG·PNG)을 올려 주세요.' });
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 12 * 1024 * 1024) return res.status(400).json({ error: '사진이 너무 큽니다 (12MB 이하).' });
    const tmp = path.join(os.tmpdir(), '3p-ocr-' + crypto.randomBytes(8).toString('hex') + '.' + (m[1] === 'png' ? 'png' : 'jpg'));
    fs.writeFileSync(tmp, buf, { mode: 0o600 });
    execFile('tesseract', [tmp, 'stdout', '-l', 'kor+eng', '--psm', '6'], { timeout: 60000, maxBuffer: 4 * 1024 * 1024 }, (e, out) => {
      fs.rm(tmp, { force: true }, () => {});
      if (e) return res.status(500).json({ error: '글자를 읽지 못했습니다. 사진을 밝고 반듯하게 다시 찍어 주세요.' });
      const r = parse(out);
      logActivity(req, req.admin, { action: '정산서 글자 인식', menu: '장례 진행', target: `${r.items.length}개 항목` });
      res.json({ text: String(out), ...r });
    });
  });
  return { parse };
};
module.exports.parse = parse;
