/**
 * 카카오 챗봇(카카오 i 오픈빌더) 스킬 연결
 *  챗봇 블록이 우리 서버에 물어보고 그 결과로 답하게 하는 주소들입니다.
 *   POST /api/kakao/skill/consult   카톡에서 상담 접수 → 관리자 "상담신청"에 저장 + 담당자 알림
 *   POST /api/kakao/skill/member    헬스플러스 가입 확인 (이름 + 휴대폰)
 *   POST /api/kakao/skill/products  상품·가격 안내 (관리자에서 바꾼 최신 값)
 *   POST /api/kakao/skill/membership    헬스플러스 멤버십 안내 (가입비·혜택)
 *   POST /api/kakao/skill/corporate     기업 장례복지(B2B 제휴) 안내
 *   POST /api/kakao/skill/corporate-apply  기업 제휴 문의 접수 → 상담신청 (구분: 법인제휴)
 *   POST /api/kakao/skill/jangji        지역별 추천 장지 안내 (장지 페이지 표에서)
 *   POST /api/kakao/skill/jangji-apply  장지 상담 접수 → 상담신청 (유형: 장지상담)
 *  보안: 관리자 > 기본정보에 "카카오 스킬 보안키"를 넣으면, 오픈빌더 스킬 설정의 헤더
 *        X-Skill-Key 값이 같을 때만 응답합니다. (키는 화면·공개 설정에 내보내지 않음)
 */
const crypto = require('crypto');

/** 오픈빌더 응답(버전 2.0) 만들기 */
function reply(text, opt = {}) {
  text = String(text);
  const outputs = [{ simpleText: { text: text.slice(0, 1000) } }];
  if (opt.buttons && opt.buttons.length) {
    // 버튼 카드는 글자 400자까지: 길면 글 말풍선 + 짧은 버튼 카드로 나눠 보냄
    if (text.length <= 400) outputs[0] = { textCard: { text, buttons: opt.buttons.slice(0, 3) } };
    else outputs.push({ textCard: { text: String(opt.cardText || '아래 버튼으로 바로 연결됩니다.').slice(0, 400), buttons: opt.buttons.slice(0, 3) } });
  }
  const t = { outputs };
  if (opt.quick && opt.quick.length) t.quickReplies = opt.quick.slice(0, 10).map((q) => (typeof q === 'string' ? { label: q, action: 'message', messageText: q } : q));
  return { version: '2.0', template: t };
}

/** 스킬 요청에서 값 꺼내기: action.params → detailParams → 클라이언트 extra */
function param(body, ...keys) {
  const a = (body && body.action) || {};
  for (const k of keys) {
    const v = (a.params || {})[k];
    if (v != null && v !== '') return typeof v === 'string' ? v : (v.value || JSON.stringify(v));
    const d = (a.detailParams || {})[k];
    if (d && d.value != null && d.value !== '') return String(d.value);
    const e = (a.clientExtra || {})[k];
    if (e != null && e !== '') return String(e);
  }
  return '';
}

module.exports = function kakaoSkill({ app, db }) {
  const hits = new Map();
  const tooMany = (key, n, ms) => { const t = Date.now(); const a = (hits.get(key) || []).filter((x) => x > t - ms); a.push(t); hits.set(key, a); return a.length > n; };
  setInterval(() => { const t = Date.now(); for (const [k, a] of hits) if (!a.some((x) => x > t - 3600e3)) hits.delete(k); }, 600e3).unref();

  const keyOk = (req) => {
    const want = String((db.settings || {}).kakaoSkillKey || '');
    if (!want) return true;
    const got = String(req.get('x-skill-key') || '');
    return got.length === want.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(want));
  };
  /* 새 사이트 연결 확인: www.3promise.com(홈페이지 주소)이 이 서버로 연결됐는지 10분마다 확인.
     연결 전에는 새 사이트 페이지로 가는 버튼을 숨기고(옛 사이트에서 '페이지 없음' 방지),
     연결되면 자동으로 버튼을 보여 줍니다. 전화 버튼과 글 답변은 언제나 나옵니다. */
  const INSTANCE = crypto.randomBytes(12).toString('hex');
  app.get('/api/kakao/instance', (req, res) => res.type('text/plain').set('Cache-Control', 'no-store').send(INSTANCE));
  const site = () => String((db.settings || {}).siteUrl || '').replace(/\/$/, '');
  const st = { site: null, at: 0, live: false, force: null };
  const check = async () => {
    const s = site();
    if (st.force != null) return st.force;
    if (!/^https?:\/\//.test(s)) return false;
    if (st.site === s && Date.now() - st.at < 10 * 60e3) return st.live;
    st.site = s; st.at = Date.now();
    try { const r = await fetch(s + '/api/kakao/instance', { signal: AbortSignal.timeout(4000), redirect: 'follow' }); st.live = r.ok && (await r.text()).trim() === INSTANCE; }
    catch { st.live = false; }
    return st.live;
  };
  check().catch(() => {});
  /** 새 사이트 페이지 버튼: 연결 전이면 null (버튼 숨김) */
  const link = (label, path) => (st.live || st.force === true) && site() ? { label, action: 'webLink', webLinkUrl: site() + path } : null;
  const tel = (label, n = '1668-0331') => ({ label, action: 'phone', phoneNumber: n });
  /** 테스트용: true/false 고정, null 이면 자동 */
  const forceLive = (v) => { st.force = v; };

  /** 스킬 주소 공통: 보안키 확인 · 사용자별 과다 요청 막기 · 오류도 챗봇 말풍선으로 */
  const skill = (path, fn) => app.post('/api/kakao/skill/' + path, async (req, res) => {
    if (!keyOk(req)) return res.status(403).json(reply('연결 설정이 맞지 않습니다. 1668-0331로 연락 주세요.'));
    const user = String(((req.body || {}).userRequest || {}).user?.id || req.ip).slice(0, 80);
    if (tooMany(path + ':' + user, 10, 10 * 60e3)) return res.json(reply('잠시 후 다시 시도해 주세요.\n급한 경우 24시간 장례접수 1668-0332로 전화해 주세요.'));
    try { await check(); res.json(await fn(req.body || {}, user, req)); }
    catch (e) { console.error('[카카오 스킬]', path, e.message); res.json(reply('일시적인 오류가 있었습니다.\n1668-0331로 연락 주시면 바로 도와드리겠습니다.')); }
  });
  return { skill, reply, param, tooMany, link, tel, forceLive, isLive: () => (st.force != null ? st.force : st.live) };
};
module.exports.reply = reply;
module.exports.param = param;
