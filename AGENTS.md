# AGENTS.md — 3일의약속 홈페이지 작업 안내 (AI 코딩 도구용)

이 저장소는 3일의약속(후불제상조, ㈜헬스조선) 홈페이지와 관리자(CMS·고객관리·SNS·헬스플러스 가입/결제)입니다.
여러 AI 도구(Claude, ChatGPT Codex 등)가 함께 작업하므로 아래 규칙을 꼭 지켜 주세요.

## 작업 규칙
- **main 에 바로 올리지 말고** `codex/작업이름` 브랜치에서 작업하고 Pull Request 로 올립니다.
- PR 하나에는 요청 하나만 담습니다. 관련 없는 파일(특히 `admin/admin.js`, `server.js`, `public/css/style.css` 대량 정리·포맷 변경)은 건드리지 않습니다. 다른 도구와 충돌이 납니다.
- 화면 문구·주석·커밋 메시지는 **한국어**로 씁니다. 고객은 어르신이 많으니 쉬운 말로 씁니다.
- 끝내기 전에 아래 "점검"을 모두 통과시킵니다. 실패한 채로 PR 을 올리지 않습니다.

## 구조
- `server.js` — Express 서버, JSON DB(`data/db.json`, git 제외), 관리자 API·권한·활동기록
- `seed.js`, `seed-3promise.js`, `seed-terms.js` — 처음 데이터(상품 4종·회사소개·헬스플러스·약관 원문)
- `membership.js` — 헬스플러스 가입 + 이노페이 결제 승인 (금액은 서버가 정함, MerchantKey 암호화)
- `notify.js` — 상담 알림(메일·문자), `sns.js` — SNS 배포, `retention.js` — 고객 DB 90일 보관
- `public/` — 홈페이지 (`index.html`, `page.html`, `board.html`, `join.html`, `js/*.js`, `css/style.css`)
  - `js/page-templates.js` — 회사소개·헬스플러스 같은 구조형 페이지
  - `js/typography.js` — 관리자에서 바꾸는 글씨체·글자 크기 (font-size 는 `calc(Npx * var(--fs))` 형태 유지)
- `admin/` — 관리자 화면 (`admin.js` 화면들, `access-rules.js` 메뉴 권한)
- `demo/demo-api.js` + `scripts/build-demo.js` — GitHub Pages 데모(서버 없이 브라우저 저장소로 동작)
- `tests/` — 자동 점검

## 점검 (반드시 실행)
```bash
npm ci
npm test                     # 서버·GEO·헬스플러스 결제 점검
npm run build:demo           # 데모 빌드 (dist/)
npm install --no-save --package-lock=false playwright@1.56.1
npx playwright install --with-deps chromium
node tests/browser.js        # PC·모바일 화면 점검 (build:demo 다음에 실행)
```

## 지켜야 할 것
- **보안**: 비밀번호·API 키·MerchantKey 를 코드나 커밋에 넣지 않습니다. 저장 시 암호화(`enc:`), 화면에는 `●●●●●●●●`.
- **결제**: 결제 금액은 서버(`db.membership.fee`)에서만 정합니다. 승인 API 응답의 금액·주문번호가 맞을 때만 가입 완료.
- **개인정보**: 관리자 목록의 전화번호는 가려서(`maskP`) 보여줍니다. 새 API 는 `admin/access-rules.js` 에 권한을 등록합니다.
- **모바일**: 360px 화면에서 가로로 넘치지 않게, 버튼은 40px 이상, 입력칸 글씨는 16px(아이폰 확대 방지).
- **데모 호환**: 새 공개/관리자 API 를 만들면 `demo/demo-api.js` 에도 같은 동작을 넣습니다.
- 데모 경로(`/3promise-renewal/`)에서도 이미지가 보이도록 `/img/...` 경로는 `asset()`·`fixHtml()` 을 거칩니다.
