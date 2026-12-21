/**
 * 홈페이지 글씨체·글자 크기 (관리자 > 글씨체·글자 크기)
 * 홈페이지 · 관리자 미리보기 · 서버가 함께 씁니다.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TYPO = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const GF = (q) => `https://fonts.googleapis.com/css2?family=${q}&display=swap`;
  // kind: sans = 고딕(돋움) / serif = 명조(바탕)
  const FONTS = [
    { key: 'pretendard', label: '프리텐다드 (기본 본문)', kind: 'sans', family: "'Pretendard Variable', Pretendard", css: '' },
    { key: 'noto-sans', label: '본고딕 (Noto Sans KR)', kind: 'sans', family: "'Noto Sans KR'", css: GF('Noto+Sans+KR:wght@400;500;600;700') },
    { key: 'nanum-gothic', label: '나눔고딕', kind: 'sans', family: "'Nanum Gothic'", css: GF('Nanum+Gothic:wght@400;700;800') },
    { key: 'ibm-plex', label: 'IBM 플렉스 산스', kind: 'sans', family: "'IBM Plex Sans KR'", css: GF('IBM+Plex+Sans+KR:wght@400;500;600;700') },
    { key: 'gowun-dodum', label: '고운돋움', kind: 'sans', family: "'Gowun Dodum'", css: GF('Gowun+Dodum') },
    { key: 'noto-serif', label: '본명조 (기본 제목)', kind: 'serif', family: "'Noto Serif KR'", css: '' },
    { key: 'nanum-myeongjo', label: '나눔명조', kind: 'serif', family: "'Nanum Myeongjo'", css: GF('Nanum+Myeongjo:wght@400;700;800') },
    { key: 'gowun-batang', label: '고운바탕', kind: 'serif', family: "'Gowun Batang'", css: GF('Gowun+Batang:wght@400;700') },
    { key: 'song-myung', label: '송명', kind: 'serif', family: "'Song Myung'", css: GF('Song+Myung') },
  ];
  const FALLBACK = {
    sans: "-apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif",
    serif: "'Noto Serif CJK KR', 'Nanum Myeongjo', 'AppleMyungjo', serif",
  };
  const DEFAULTS = { fontBody: 'pretendard', fontTitle: 'noto-serif', fontScale: 100, fontScaleMobile: 100, titleScale: 100, heroScale: 100, sectionScale: 100, menuScale: 100, buttonScale: 100, priceScale: 100 };
  // 부분별 크기 (전체 크기에 한 번 더 곱함) — 관리자에서 숫자 입력·± 1% 단위
  const PARTS = [['heroScale', '--fs-hero'], ['sectionScale', '--fs-sec'], ['menuScale', '--fs-menu'], ['buttonScale', '--fs-btn'], ['priceScale', '--fs-price']];
  const LIMITS = { fontScale: [80, 140], fontScaleMobile: [80, 140], titleScale: [70, 150], heroScale: [70, 150], sectionScale: [70, 150], menuScale: [70, 150], buttonScale: [70, 150], priceScale: [70, 150] };
  const byKey = (k) => FONTS.find((f) => f.key === k);
  const clampNum = (v, [lo, hi], d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

  /** 저장할 수 있는 값만 남김 */
  function clean(src) {
    const s = src || {};
    return {
      fontBody: byKey(s.fontBody) ? s.fontBody : DEFAULTS.fontBody,
      fontTitle: byKey(s.fontTitle) ? s.fontTitle : DEFAULTS.fontTitle,
      fontScale: clampNum(s.fontScale, LIMITS.fontScale, DEFAULTS.fontScale),
      fontScaleMobile: clampNum(s.fontScaleMobile, LIMITS.fontScaleMobile, DEFAULTS.fontScaleMobile),
      titleScale: clampNum(s.titleScale, LIMITS.titleScale, DEFAULTS.titleScale),
      ...Object.fromEntries(PARTS.map(([k]) => [k, clampNum(s[k], LIMITS[k], DEFAULTS[k])])),
    };
  }
  const stack = (f) => `${f.family}, ${FALLBACK[f.kind]}`;

  /** 문서에 바로 적용 (홈페이지·미리보기) */
  function apply(doc, settings) {
    if (!doc || !doc.documentElement) return;
    const t = clean(settings);
    const st = doc.documentElement.style;
    const body = byKey(t.fontBody), title = byKey(t.fontTitle);
    st.setProperty('--sans', stack(body));
    st.setProperty('--serif', stack(title));
    st.setProperty('--fs-pc', String(t.fontScale / 100));
    st.setProperty('--fs-mo', String(t.fontScaleMobile / 100));
    st.setProperty('--fs-h', String(t.titleScale / 100));
    PARTS.forEach(([k, v]) => st.setProperty(v, String(t[k] / 100)));
    [body, title].forEach((f) => {
      if (!f.css || doc.querySelector(`link[data-font="${f.key}"]`)) return;
      const l = doc.createElement('link');
      l.rel = 'stylesheet'; l.href = f.css; l.dataset.font = f.key;
      doc.head.appendChild(l);
    });
  }
  return { FONTS, DEFAULTS, LIMITS, PARTS, clean, apply, byKey, stack };
});
