# 3일의약속 후불제상조 — 홈페이지 리뉴얼

홈페이지(프론트)와 관리자(CMS·고객관리·SNS 배포)가 하나로 된 Node.js 프로젝트입니다.

| 구분 | 주소 |
|---|---|
| 홈페이지 | `/` (메인), `/board.html?b=게시판`, `/page.html?p=페이지` |
| 관리자 | `/admin` — 최초 계정 `admin` / `admin1234` (또는 `.env`의 `ADMIN_INIT_PASSWORD`) |

## 테스트 방법 3가지

### 1) GitHub Pages 데모 (설치 없음)
`main` 브랜치에 올리면 Actions가 자동으로 데모를 배포합니다.
- 홈페이지: `https://<계정>.github.io/<저장소>/`
- 관리자: `https://<계정>.github.io/<저장소>/admin/` (admin / admin1234)

데모는 서버 없이 **브라우저 안에서** 동작하며, 데이터는 그 브라우저에만 저장됩니다. 외부 링크 정보 가져오기, 실제 SNS 게시, 암호화 엑셀 내보내기·파기는 실서버에서만 동작합니다.

### 2) GitHub Codespaces (실서버 그대로)
저장소 → **Code ▸ Codespaces ▸ Create codespace** → 자동으로 `npm install` 후 서버가 켜지고 3000번 포트 미리보기가 열립니다.

### 3) 내 PC
```bash
npm install
npm start          # http://localhost:3000 , 관리자 http://localhost:3000/admin
npm test           # 자동 점검
```

## 일반 서버로 옮기기

**Docker (권장)**
```bash
cp .env.example .env   # 값 수정 (SITE_URL, SNS_SECRET, ADMIN_INIT_PASSWORD)
docker compose up -d --build
```

**PM2**
```bash
npm ci --omit=dev
cp .env.example .env && export $(grep -v '^#' .env | xargs)
npx pm2 start ecosystem.config.js && npx pm2 save
```
Nginx 예시는 `deploy/nginx.conf`. HTTPS는 `certbot --nginx`로 발급하세요.

**백업해야 할 것:** `data/` (DB·암호화 키) 와 `public/uploads/` (업로드 이미지). `data/secret.key`를 잃으면 저장된 SNS 비밀번호·토큰을 복호화할 수 없습니다.

## 관리자 메뉴

- **고객관리** — 상담신청(메모 이력·고객 등록·장례 접수 전환), 고객 DB, 장례 진행(상품·추가품목 자동 정산, 정산 명세서 인쇄), 정산·매출, 의전팀장, **보관기간·파기**
- **사이트 관리** — 기본정보·SEO·포인트 색, 메뉴 관리(대메뉴·서브메뉴 추가/노출·숨김/순서), 메인 섹션 노출·순서, 화면 콘텐츠(모든 문구·이미지), 페이지 관리
- **배너·팝업** — 메인 슬라이드/상단·중간 띠배너, 팝업(기간·기기·위치·크기)
- **상품** — 상품·가격·구성품, 추가품목 정찰가
- **게시판** — 게시판 생성(목록형/갤러리형), 게시글(리치 에디터·이전 문서 불러오기·복제), 이용후기, FAQ
- **SNS** — 계정(암호화 저장), 링크 → 채널별 썸네일 자동 생성 → API 자동 배포/수동 배포, 예약, 이력
- **설정** — 관리자 계정·권한, 비밀번호 변경

## 보안 메모
- 관리자 비밀번호는 scrypt 해시, SNS 비밀번호·토큰은 AES-256-GCM 암호화 저장
- 목록 화면 전화번호 가림, 비밀번호 열람·파기는 최고관리자만 가능하며 기록이 남음
- 고객정보는 보관기간(기본 90일) 경과 시 **암호화 ZIP 엑셀로 내보낸 뒤 파기**, 파기 대장 보관
- 에디터 HTML은 저장 시 스크립트·이벤트 속성 제거
- 운영 전 반드시: 초기 비밀번호 변경, HTTPS 적용, `SNS_SECRET` 설정, 샘플 데이터(후기·상담·고객) 삭제
