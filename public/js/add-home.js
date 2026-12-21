/* 휴대폰·태블릿 홈 화면에 바로가기 만들기 (홈페이지·관리자 같이 씀) */
(function () {
  var evt = null;
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); evt = e; });
  var ua = navigator.userAgent;
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var standalone = function () { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; };
  function steps() {
    if (ios && /CriOS|FxiOS|EdgiOS|NAVER|KAKAOTALK|Instagram|FBAN/.test(ua)) return '<p><b>Safari(사파리)</b>에서 열어야 만들 수 있습니다. 주소를 복사해 사파리에서 연 뒤 다시 해 주세요.</p>';
    if (ios) return '<ol><li>화면 아래(아이패드는 위)의 <b>공유 버튼 ⬆︎</b>을 누릅니다.</li><li>목록을 올려 <b>"홈 화면에 추가"</b>를 누릅니다.</li><li>오른쪽 위 <b>추가</b>를 누릅니다.</li></ol>';
    if (/SamsungBrowser/.test(ua)) return '<ol><li>아래 <b>메뉴(≡)</b>를 누릅니다.</li><li><b>"현재 페이지 추가" → "홈 화면"</b>을 누릅니다.</li></ol>';
    if (/KAKAOTALK|NAVER/.test(ua)) return '<p>카카오톡·네이버 앱 안에서는 만들 수 없습니다. 오른쪽 위 메뉴에서 <b>"다른 브라우저로 열기"</b>(크롬·삼성 인터넷)를 누른 뒤 다시 해 주세요.</p>';
    return '<ol><li>크롬 오른쪽 위 <b>점 3개(⋮)</b>를 누릅니다.</li><li><b>"홈 화면에 추가"</b>를 누릅니다.</li><li><b>추가</b>를 누릅니다.</li></ol>';
  }
  function show(o) {
    var w = document.createElement('div');
    w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
    w.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;padding:16px;font-family:inherit';
    w.innerHTML = '<div style="background:#fff;color:#222;border-radius:16px;max-width:420px;width:100%;padding:20px;line-height:1.7;font-size:16px;box-shadow:0 10px 40px rgba(0,0,0,.25)">'
      + '<div style="display:flex;gap:14px;align-items:center;margin-bottom:8px"><img src="' + o.icon + '" alt="" width="56" height="56" style="border-radius:12px;border:1px solid #eee"><div><b style="font-size:17px">' + o.name + '</b><br><span style="color:#666;font-size:14px">홈 화면에 이 아이콘이 생깁니다.</span></div></div>'
      + '<div class="ah-steps" style="padding-left:2px">' + steps() + '</div>' + (o.note ? '<p style="color:#666;font-size:14px;margin:8px 0 0">' + o.note + '</p>' : '')
      + '<button type="button" style="margin-top:14px;width:100%;min-height:48px;border:0;border-radius:10px;background:#222;color:#fff;font-size:16px;font-weight:700;cursor:pointer">확인</button></div>';
    w.querySelector('ol') && (w.querySelector('ol').style.paddingLeft = '20px');
    w.addEventListener('click', function (e) { if (e.target === w || e.target.tagName === 'BUTTON') w.remove(); });
    document.body.appendChild(w); w.querySelector('button').focus();
  }
  window.AddHome = {
    canShow: function () { return !standalone() && (ios || /Android/.test(ua) || !!evt); },
    open: function (o) {
      if (evt) { var e = evt; evt = null; e.prompt(); return; }
      show(o);
    }
  };
  // 관리자 화면에서 "홈페이지 바로가기"로 넘어오면(?addhome=1) 안내를 바로 띄움
  if (/[?&]addhome=1/.test(location.search)) {
    history.replaceState(null, '', location.pathname + location.search.replace(/[?&]addhome=1/, '').replace(/^&/, '?') + location.hash);
    addEventListener('load', function () { setTimeout(function () { window.AddHome.open({ name: '3일의약속 홈페이지', icon: 'img/site/icon-192.png' }); }, 600); });
  }
})();
