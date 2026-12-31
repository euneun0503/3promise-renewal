#!/usr/bin/env node
/*
 * 관리자 비밀번호 다시 정하기 (서버에서만 실행)
 *
 *   cd /opt/3promise
 *   sudo -u appuser pm2 stop 3promise
 *   sudo -u appuser node scripts/reset-admin.js          ← 마스터 계정
 *   sudo -u appuser node scripts/reset-admin.js 아이디    ← 다른 계정
 *   sudo -u appuser pm2 start 3promise
 *
 * - 새 비밀번호는 화면에 보이지 않게 두 번 입력합니다. (채팅·메일로 주고받지 마세요)
 * - 서버가 켜져 있으면 바꾼 값이 덮어써질 수 있어 먼저 멈춘 뒤 실행합니다.
 * - 구글 OTP·USB 열쇠 설정은 그대로 둡니다.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DB_FILE = path.join(__dirname, '..', 'data', 'db.json');
const hashPassword = (pw) => { const salt = crypto.randomBytes(16).toString('hex'); return `${salt}:${crypto.scryptSync(pw, salt, 64).toString('hex')}`; };

let buf = '';
function ask(q) {
  return new Promise((resolve) => {
    const out = process.stdout, inp = process.stdin;
    out.write(q);
    let s = '';
    const take = () => {
      while (buf.length) {
        const c = buf[0]; buf = buf.slice(1);
        if (c === '\r' || c === '\n') { if (c === '\r' && buf[0] === '\n') buf = buf.slice(1); inp.removeListener('data', on); if (inp.isTTY) inp.setRawMode(false); inp.pause(); out.write('\n'); resolve(s); return true; }
        if (c === '\u0003') { out.write('\n취소했습니다.\n'); process.exit(1); }
        if (c === '\u007f' || c === '\b') { s = s.slice(0, -1); continue; }
        s += c;
      }
      return false;
    };
    const on = (ch) => { buf += ch; take(); };
    if (take()) return;
    if (inp.isTTY) inp.setRawMode(true);
    inp.setEncoding('utf8'); inp.on('data', on); inp.resume();
  });
}

(async () => {
  if (!fs.existsSync(DB_FILE)) { console.error('data/db.json 이 없습니다. /opt/3promise 에서 실행했는지 확인하세요.'); process.exit(1); }
  const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  const want = process.argv[2];
  const admins = db.admins || [];
  const a = want ? admins.find((x) => x.username === want) : admins.find((x) => x.role === 'super');
  if (!a) {
    console.error(want ? `"${want}" 아이디가 없습니다.` : '마스터 계정을 찾지 못했습니다.');
    console.error('있는 아이디: ' + admins.map((x) => `${x.username}${x.role === 'super' ? '(마스터)' : ''}`).join(', '));
    process.exit(1);
  }
  console.log(`\n비밀번호를 바꿀 계정: ${a.username}${a.role === 'super' ? ' (마스터)' : ''}${a.name ? ' · ' + a.name : ''}`);
  console.log('조건: 10자 이상, 영문과 숫자를 모두 포함\n');
  const p1 = await ask('새 비밀번호: ');
  if (p1.length < 10 || !/[A-Za-z]/.test(p1) || !/\d/.test(p1)) { console.error('10자 이상, 영문과 숫자를 모두 넣어 주세요. 바꾸지 않았습니다.'); process.exit(1); }
  const p2 = await ask('한 번 더 입력: ');
  if (p1 !== p2) { console.error('두 번 입력한 값이 다릅니다. 바꾸지 않았습니다.'); process.exit(1); }
  a.password = hashPassword(p1);
  a.active = true;
  a.passwordChangedAt = new Date().toISOString();
  fs.copyFileSync(DB_FILE, DB_FILE + '.before-reset');
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
  console.log(`\n✅ ${a.username} 계정의 비밀번호를 바꿨습니다. 이제 서버를 다시 켜세요:\n   sudo -u appuser pm2 start 3promise\n`);
})();
