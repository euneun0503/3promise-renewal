/**
 * 카카오톡 "나에게 보내기" (카카오 로그인 → talk_message 동의 → 나와의 채팅으로 전송)
 * 필요 설정 (관리자 > 기본정보): 카카오 REST API 키, (선택) Client Secret
 * 카카오 개발자 콘솔: 카카오 로그인 활성화, Redirect URI = https://도메인/api/kakao/callback, 동의항목 '카카오톡 메시지 전송(talk_message)'
 */
module.exports = function mountKakao({ app, db }) {
  const base = (req) => (process.env.SITE_URL || db.settings.siteUrl || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const redirectUri = (req) => base(req) + '/api/kakao/callback';
  const sameSite = (u, req) => { try { return new URL(u).host === new URL(base(req)).host || new URL(u).host === req.get('host'); } catch { return false; } };

  // 1) 시작: 카카오 로그인 화면으로
  app.get('/api/kakao/memo', (req, res) => {
    const key = db.settings.kakaoRestKey;
    const url = String(req.query.url || '');
    if (!key) return res.status(400).send('카카오 REST API 키가 설정되지 않았습니다.');
    if (!sameSite(url, req)) return res.status(400).send('잘못된 주소입니다.');
    const state = Buffer.from(JSON.stringify({ u: url, t: String(req.query.title || '').slice(0, 100), d: String(req.query.desc || '').slice(0, 180) })).toString('base64url');
    const q = new URLSearchParams({ client_id: key, redirect_uri: redirectUri(req), response_type: 'code', scope: 'talk_message', state });
    res.redirect('https://kauth.kakao.com/oauth/authorize?' + q);
  });

  // 2) 콜백: 토큰 발급 → 나와의 채팅으로 전송 → 원래 페이지로
  app.get('/api/kakao/callback', async (req, res) => {
    let st = {};
    try { st = JSON.parse(Buffer.from(String(req.query.state || ''), 'base64url').toString()); } catch {}
    const back = sameSite(st.u, req) ? st.u : base(req) + '/';
    const go = (r) => res.redirect(back.replace(/#.*$/, '') + (back.includes('?') ? '&' : '?') + 'kakao=' + r + (back.includes('#') ? back.slice(back.indexOf('#')) : ''));
    if (!req.query.code) return go('cancel');
    try {
      const s = db.settings;
      const tk = await fetch('https://kauth.kakao.com/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
        body: new URLSearchParams({ grant_type: 'authorization_code', client_id: s.kakaoRestKey, redirect_uri: redirectUri(req), code: String(req.query.code), ...(s.kakaoClientSecret ? { client_secret: s.kakaoClientSecret } : {}) }) }).then((r) => r.json());
      if (!tk.access_token) throw new Error(tk.error_description || '토큰 발급 실패');
      const products = db.products.filter((p) => p.visible).sort((a, b) => (a.order || 0) - (b.order || 0));
      const desc = products.map((p) => `${p.name} ${Math.round(p.price / 10000)}만원`).join(' · ');
      const img = (s.ogImage || '').startsWith('http') ? s.ogImage : base(req) + (s.ogImage || '/img/site/og_image.jpg');
      const link = { web_url: back, mobile_web_url: back };
      const template = { object_type: 'feed', content: { title: st.t || `${s.siteName} 정찰제 장례비용 안내`, description: (st.d || `가입비·선납금 없는 후불 정산\n${desc}`).slice(0, 200), image_url: img, link }, buttons: [{ title: st.d ? '자세히 보기' : '장례비용 보기', link }] };
      const r = await fetch('https://kapi.kakao.com/v2/api/talk/memo/default/send', { method: 'POST', headers: { Authorization: 'Bearer ' + tk.access_token, 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' }, body: new URLSearchParams({ template_object: JSON.stringify(template) }) }).then((x) => x.json());
      if (r.result_code !== 0) throw new Error(r.msg || '전송 실패');
      go('sent');
    } catch (e) {
      console.error('[kakao]', e.message);
      go('fail');
    }
  });
};
