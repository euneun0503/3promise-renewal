/* 자동 점검: 정산서 사진 글자 인식(OCR) — 항목 읽기 · 서버 처리 (Tesseract 가 없으면 읽기 규칙만 점검) */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { parse } = require('../ocr');
let passed = 0;
const ok = (c, m) => { assert.ok(c, m); passed++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); passed++; };
try {
  // 1. 읽기 규칙 (사진 대신 글자로)
  const r = parse(`장례 비용 정산서\n고인: 김철수 상주: 이영희\n구분 항목 수량 단가 금액\n상품 존엄한 380 1 3,800,000 3,800,000\n추가 수의 업그레이드 1 450,000 450,000\n장례식장 식대 150 12,000 1,800,000\n답례품 100 3,500 350,000\n리무진 200,000\n합계 6,600,000\n할인 -300,000 결제 금액 6,300,000원`);
  eq(r.items.length, 5, '항목 5개');
  eq(r.items[0], { category: '상품', name: '존엄한 380', detail: '', qty: 1, price: 3800000, amount: 3800000, check: true }, '상품 이름의 숫자(380)는 이름으로');
  eq([r.items[2].qty, r.items[2].price], [150, 12000], '수량·단가');
  eq([r.items[4].name, r.items[4].qty, r.items[4].price], ['리무진', 1, 200000], '금액만 있는 줄');
  eq([r.total, r.discount, r.paid, r.matches], [6600000, 300000, 6300000, true], '합계·할인·결제 금액, 합계 일치');
  eq([r.info.deceased, r.info.chiefMourner], ['김철수', '이영희'], '고인·상주');
  ok(parse('2026-12-21 1/2 쪽').items.length === 0, '날짜·쪽번호는 항목 아님');

  // 2. 실제 사진 (서버에 Tesseract 한글이 있을 때)
  let has = false; try { has = /kor/.test(execFileSync('tesseract', ['--list-langs'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString()); } catch {}
  if (has) {
    const text = execFileSync('tesseract', [path.join(__dirname, 'fixtures', 'settle-sample.jpg'), 'stdout', '-l', 'kor+eng', '--psm', '6'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    const p = parse(text);
    ok(p.items.length >= 5, `사진에서 항목 ${p.items.length}개 읽음`);
    ok(p.items.some((i) => i.name.includes('식대') && i.qty === 150 && i.price === 12000), '사진: 식대 150 × 12,000');
    eq(p.total, 7300000, '사진: 합계');
  } else console.log('  (Tesseract 없음 → 사진 읽기 점검은 건너뜀)');
  console.log(`✅ 정산서 글자 인식 점검 ${passed}건 통과`);
} catch (e) { console.error('❌ 정산서 글자 인식 점검 실패:', e.message); process.exitCode = 1; }
