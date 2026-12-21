/**
 * 접속기록 보관 (개인정보 안전성 확보조치 기준 제8조 대응)
 *  - 관리자 활동을 달마다 파일(data/logs/activity-YYYY-MM.jsonl)에 "추가만" 기록 → 화면에 보이는 최근 5,000건과 별개로 전부 보관
 *  - 기본 2년(LOG_RETENTION_DAYS, 최소 365일) 보관 후 지난 달 파일만 정리
 *  - 위조·변조 확인: 줄마다 바로 앞 줄의 지문(SHA-256)을 이어 붙임 → 중간을 고치거나 지우면 "무결성 확인"에서 드러남
 *  - 별도 보관: LOG_BACKUP_DIR(다른 디스크·NAS 경로)를 정하면 같은 내용을 그곳에도 동시에 기록
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

module.exports = function accessLog({ DATA_DIR }) {
  const dir = path.join(DATA_DIR, 'logs');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const backup = process.env.LOG_BACKUP_DIR || '';
  if (backup) try { fs.mkdirSync(backup, { recursive: true, mode: 0o700 }); } catch (e) { console.error('[접속기록] 백업 폴더를 만들 수 없습니다:', e.message); }
  const keepDays = Math.max(365, Number(process.env.LOG_RETENTION_DAYS) || 730);
  const month = (iso) => new Date(new Date(iso).getTime() + 9 * 3600e3).toISOString().slice(0, 7); // 한국 시간 기준 달
  const fileOf = (m, base = dir) => path.join(base, `activity-${m}.jsonl`);
  const hashOf = (prev, rec) => crypto.createHash('sha256').update(prev + JSON.stringify(rec)).digest('hex');
  const lastHash = new Map(); // 달 → 마지막 줄 지문

  function tail(m) {
    if (lastHash.has(m)) return lastHash.get(m);
    let h = 'start:' + m;
    try { const lines = fs.readFileSync(fileOf(m), 'utf8').trim().split('\n').filter(Boolean); if (lines.length) h = JSON.parse(lines[lines.length - 1]).h; } catch {}
    lastHash.set(m, h); return h;
  }
  /** 한 줄 추가 (실패해도 서비스는 계속) */
  function append(rec) {
    try {
      const m = month(rec.at), prev = tail(m);
      const line = JSON.stringify({ ...rec, p: prev, h: hashOf(prev, rec) }) + '\n';
      fs.appendFileSync(fileOf(m), line, { mode: 0o600 });
      if (backup) try { fs.appendFileSync(fileOf(m, backup), line, { mode: 0o600 }); } catch (e) { console.error('[접속기록] 백업 기록 실패:', e.message); }
      lastHash.set(m, JSON.parse(line).h);
    } catch (e) { console.error('[접속기록] 기록 실패:', e.message); }
  }
  const months = () => fs.readdirSync(dir).map((f) => (f.match(/^activity-(\d{4}-\d{2})\.jsonl$/) || [])[1]).filter(Boolean).sort();
  /** 기간 검색 (from·to: YYYY-MM-DD, 한국 시간) */
  function search({ from, to, filter, limit = 3000 }) {
    const out = []; let total = 0;
    const fm = (from || '0000-00').slice(0, 7), tm = (to || '9999-99').slice(0, 7);
    for (const m of months().filter((x) => x >= fm && x <= tm).reverse()) {
      const lines = fs.readFileSync(fileOf(m), 'utf8').trim().split('\n').filter(Boolean).reverse();
      for (const l of lines) { let r; try { r = JSON.parse(l); } catch { continue; } const { p, h, ...rec } = r; if (filter(rec)) { total++; if (out.length < limit) out.push(rec); } }
    }
    return { total, items: out };
  }
  /** 무결성 확인: 모든 달 파일의 지문 사슬을 처음부터 다시 계산 */
  function verify() {
    const res = [];
    for (const m of months()) {
      let prev = 'start:' + m, n = 0, bad = 0, firstBad = 0;
      for (const l of fs.readFileSync(fileOf(m), 'utf8').split('\n').filter(Boolean)) {
        n++; let r; try { r = JSON.parse(l); } catch { bad++; firstBad = firstBad || n; continue; }
        const { p, h, ...rec } = r;
        if (p !== prev || h !== hashOf(prev, rec)) { bad++; firstBad = firstBad || n; }
        prev = h;
      }
      res.push({ month: m, lines: n, ok: bad === 0, firstBad });
    }
    return res;
  }
  /** 보관 기간이 지난 달 파일 정리 (하루 한 번) */
  function prune() {
    const cut = month(new Date(Date.now() - keepDays * 86400e3).toISOString());
    for (const m of months()) if (m < cut) { fs.rmSync(fileOf(m), { force: true }); lastHash.delete(m); }
  }
  prune(); setInterval(prune, 24 * 3600e3).unref();
  return { append, search, verify, months, file: (m) => (months().includes(m) ? fileOf(m) : null), keepDays, backup: !!backup };
};
