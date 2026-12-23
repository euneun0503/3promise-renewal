#!/usr/bin/env bash
# 3일의약속 서버 한 번에 설치 (카페24 Node.js VPS · Ubuntu)
# 사용: sudo bash setup.sh        ← 여러 번 실행해도 괜찮습니다 (있는 건 건너뜀, 데이터는 그대로)
set -euo pipefail

REPO="https://github.com/euneun0503/3promise-renewal.git"
APP_DIR="${APP_DIR:-/opt/3promise}"
# 카페24 개발언어 VPS: nginx(HTTPS)가 127.0.0.1:3000 으로 넘기고, PM2는 appuser 계정으로 돈다 → 그 자리를 그대로 씀
CAFE24=0; [ -f /etc/nginx/cafe24-proxy.conf ] && id appuser >/dev/null 2>&1 && CAFE24=1
if [ "$CAFE24" = 1 ]; then PORT=3000; else PORT="${PORT:-3100}"; fi
PM2() { if [ "$CAFE24" = 1 ]; then sudo -u appuser -H pm2 "$@"; else pm2 "$@"; fi; }
BACKUP_DIR="/var/backups/3promise"
say() { printf '\n\033[1;32m▶ %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m※ %s\033[0m\n' "$*"; }
[ "$(id -u)" = 0 ] || { echo "root 로 실행하세요: sudo bash setup.sh"; exit 1; }

# ── 0. 물어볼 것 ──────────────────────────────────────────
PUBIP=$(curl -fsS4 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')
if [ "$CAFE24" = 1 ]; then
  DOMAIN=$(grep -h server_name /etc/nginx/sites-enabled/* 2>/dev/null | head -1 | awk '{print $2}' | tr -d ';')
  echo "카페24 서버로 확인했습니다. 기본 주소: https://$DOMAIN (HTTPS는 카페24가 이미 설정)"
else
  read -rp "홈페이지 도메인 (예: 3promise.com, 없으면 엔터): " DOMAIN
fi
read -rp "서버 공인 IP [$PUBIP]: " IN; PUBIP="${IN:-$PUBIP}"
if [ ! -f /opt/wg-easy/.pw ]; then
  read -rsp "VPN 관리 화면 비밀번호 (새로 정하기, 화면에 안 보임): " VPNPW; echo
fi

# ── 1. 프로그램 ───────────────────────────────────────────
say "1/7 필요한 프로그램 설치"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y git curl nginx certbot python3-certbot-nginx tesseract-ocr tesseract-ocr-kor
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt-get install -y nodejs
fi
command -v pm2 >/dev/null || npm i -g pm2
command -v docker >/dev/null || curl -fsSL https://get.docker.com | sh

# ── 2. 코드 ───────────────────────────────────────────────
say "2/7 코드 받기 ($APP_DIR)"
git config --global --add safe.directory "$APP_DIR" 2>/dev/null || true
if [ -d "$APP_DIR/.git" ]; then git -C "$APP_DIR" pull --ff-only; else git clone "$REPO" "$APP_DIR"; fi
cd "$APP_DIR" && npm ci --omit=dev

# ── 3. 서버 설정 파일 (비밀 값은 여기에만) ─────────────────
say "3/7 서버 설정 파일"
mkdir -p "$BACKUP_DIR/logs"; chmod 700 "$BACKUP_DIR"
# 비밀 값·서버 설정은 server.env 한 곳에 (git 에 안 올라감). 이미 있는 값은 그대로 두고 빠진 것만 채움 → 다시 실행해도 서버 열쇠 유지
ENVF="$APP_DIR/server.env"; touch "$ENVF"; chmod 600 "$ENVF"
addkv() { grep -q "^$1=" "$ENVF" || echo "$1=$2" >> "$ENVF"; }
addkv NODE_ENV production
addkv PORT "$PORT"
addkv BEHIND_PROXY 1
addkv COOKIE_SECURE "$([ -n "$DOMAIN" ] && echo 1 || echo 0)"
addkv ADMIN_ALLOW_IPS 10.8.0.0/24
addkv LOG_BACKUP_DIR "$BACKUP_DIR/logs"
grep -q '^VAULT_KEY=' "$ENVF" || echo "VAULT_KEY=$(openssl rand -base64 48 | tr -d '\n')" >> "$ENVF"
echo "서버 설정 파일: $ENVF ($(grep -c = "$ENVF")개 항목)"

# ── 4. 실행 (재부팅해도 자동) ─────────────────────────────
say "4/7 홈페이지 켜기"
if [ "$CAFE24" = 1 ]; then
  # 카페24 예제 앱을 끄고 같은 자리(3000)에 우리 홈페이지를 띄움 (appuser 계정, 서버 재부팅 시 자동)
  for a in $(PM2 jlist 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{JSON.parse(s).forEach(x=>{if(x.name!=="3promise")console.log(x.name)})}catch{}})'); do PM2 delete "$a" >/dev/null && echo "카페24 예제 앱 '$a' 을(를) 껐습니다"; done
  chown -R appuser:appuser "$APP_DIR" "$BACKUP_DIR/logs"
  PM2 delete 3promise >/dev/null 2>&1 || true
  PM2 start "$APP_DIR/ecosystem.config.js" && PM2 save
else
  pm2 startOrReload ecosystem.config.js && pm2 save
  pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true
fi
sleep 3; curl -fsS -o /dev/null "http://127.0.0.1:$PORT/" && echo "홈페이지 응답 OK" || warn "홈페이지 응답이 없습니다: sudo -u appuser pm2 logs 3promise (카페24) / pm2 logs 3promise"

# ── 5. nginx + HTTPS ─────────────────────────────────────
say "5/7 nginx 연결"
if [ "$CAFE24" = 1 ]; then
  # 카페24 nginx 설정은 그대로 쓰고 세 곳만 고침 (원본은 백업)
  BK=/root/nginx-backup-$(date +%F-%H%M); mkdir -p "$BK"; cp -a /etc/nginx "$BK/"
  SITE=$(ls /etc/nginx/sites-enabled/* | head -1)
  # ① 첫 화면(/)이 카페24 환영 페이지 대신 우리 홈페이지로
  perl -0pi -e 's/\n[ \t]*location = \/ \{\s*root \/var\/www\/cafe24-welcome;\s*try_files[^}]*\}//' "$(readlink -f "$SITE")"
  # ② 정산서 사진 올리기: 한 번에 10MB → 20MB
  grep -rl "client_max_body_size" /etc/nginx | xargs -r sed -i -E 's/client_max_body_size[[:space:]]+10m;/client_max_body_size 20m;/'
  # ③ 관리자 화면은 처음 열 때 파일을 많이 받으므로 접속 횟수 제한을 조금 넉넉히 (초당 10 → 30, 몰림 20 → 100)
  grep -rl "zone=req_general" /etc/nginx | xargs -r sed -i -E 's/rate=10r\/s/rate=30r\/s/; s/burst=20 nodelay/burst=100 nodelay/'
  grep -rl "limit_conn[[:space:]]\+conn_general" /etc/nginx | xargs -r sed -i -E 's/(limit_conn[[:space:]]+conn_general[[:space:]]+)10;/\130;/'
  if nginx -t; then systemctl reload nginx; echo "nginx 설정 반영 (백업: $BK)"; else warn "nginx 설정 오류 → 원래대로 되돌립니다"; rm -rf /etc/nginx && cp -a "$BK/nginx" /etc/nginx && systemctl reload nginx; fi
else
NAME="${DOMAIN:+$DOMAIN www.$DOMAIN}"; NAME="${NAME:-_}"
cat > /etc/nginx/conf.d/3promise.conf <<EOF
server {
  listen 80;
  server_name $NAME;
  client_max_body_size 20m;
  location / {
    proxy_pass http://127.0.0.1:$PORT;
    proxy_set_header Host \$host;
    proxy_set_header X-Forwarded-For \$remote_addr;
    proxy_set_header X-Forwarded-Proto \$scheme;
  }
}
EOF
nginx -t && systemctl reload nginx
if [ -n "$DOMAIN" ]; then
  certbot --nginx --non-interactive --agree-tos --register-unsafely-without-email --redirect -d "$DOMAIN" -d "www.$DOMAIN" \
    || warn "HTTPS 발급 실패: 도메인이 이 서버 IP를 가리키는지 확인 후 다시 실행하세요"
fi
fi

# ── 6. VPN (WireGuard + wg-easy) ─────────────────────────
say "6/7 VPN 설치"
mkdir -p /opt/wg-easy
if [ -n "${VPNPW:-}" ]; then
  docker run --rm ghcr.io/wg-easy/wg-easy:14 wgpw "$VPNPW" | sed -E "s/^PASSWORD_HASH='(.*)'$/\1/" > /opt/wg-easy/.pw
  chmod 600 /opt/wg-easy/.pw
fi
docker rm -f wg-easy >/dev/null 2>&1 || true
docker run -d --name wg-easy --restart unless-stopped --network host \
  -e WG_HOST="$PUBIP" -e WG_DEFAULT_ADDRESS=10.8.0.x \
  -e WG_ALLOWED_IPS="10.8.0.0/24,$PUBIP/32" \
  -e WEBUI_HOST=127.0.0.1 -e PASSWORD_HASH="$(cat /opt/wg-easy/.pw)" \
  -v /opt/wg-easy:/etc/wireguard --cap-add NET_ADMIN --cap-add SYS_MODULE \
  ghcr.io/wg-easy/wg-easy:14 >/dev/null
sysctl -qw net.ipv4.ip_forward=1
# VPN 관리 화면은 SSH 통로(ssh -L)로만 엶 → 내 PC→서버 방향 통로만 허용 (카페24 기본값은 막힘)
if [ "$(sshd -T 2>/dev/null | awk '/^allowtcpforwarding/{print $2}')" = "no" ]; then
  echo "AllowTcpForwarding local" > /etc/ssh/sshd_config.d/01-3promise-tunnel.conf && sshd -t && systemctl reload ssh && echo "SSH 통로(local) 허용"
fi
if command -v ufw >/dev/null && grep -q "Status: active" <<<"$(ufw status)"; then ufw allow 51820/udp >/dev/null; fi

# ── 7. 매일 백업 ──────────────────────────────────────────
say "7/7 매일 새벽 3시 30분 백업 (30일 보관)"
cat > /etc/cron.d/3promise-backup <<EOF
30 3 * * * root tar czf $BACKUP_DIR/data-\$(date +\%F).tgz -C $APP_DIR data && find $BACKUP_DIR -name 'data-*.tgz' -mtime +30 -delete
EOF

cat <<EOF

==================== 설치 끝 ====================
홈페이지 : $([ -n "$DOMAIN" ] && echo "https://$DOMAIN" || echo "http://$PUBIP")
관리자   : 위 주소 + /admin  (VPN을 켠 기기에서만 열립니다)

남은 일 (사람이 직접):
 1) 카페24 방화벽에서 UDP 51820 열기 (VPN)
 2) 내 PC 파워셸에서:  ssh -L 51821:127.0.0.1:51821 root@$PUBIP
    → 브라우저에서 http://localhost:51821  (VPN 관리 화면, 방금 정한 비밀번호)
    → 관리자마다 기기 추가 → 휴대폰 WireGuard 앱으로 QR 찍기
 3) VPN 켜고 관리자 로그인 admin / admin1234 → 새 비밀번호 → 구글 OTP 등록
 4) 설정 > 회원정보 금고 켜기 → 시크릿키·복구키를 종이에 적어 두 곳에 보관
 5) 샘플 데이터·데모 manager 계정 지우기, 결제·문자·메일·정산서 입금 계좌 입력

업데이트할 때:  sudo bash $APP_DIR/scripts/server-setup.sh   (데이터·서버 열쇠는 그대로)
급할 때 VPN 제한 풀기:  $APP_DIR/server.env 에 ADMIN_GATE_OFF=1 한 줄 추가 → (카페24) sudo -u appuser pm2 restart 3promise
=================================================
EOF
