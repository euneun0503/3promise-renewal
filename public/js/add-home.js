/* 휴대폰·태블릿 홈 화면에 바로가기 만들기 (홈페이지·관리자 같이 씀) */
(function () {
  var evt = null;
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); evt = e; });
  var ua = navigator.userAgent;
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var standalone = function () { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; };
  // 아이폰 사파리의 공유 버튼 모양 (네모 위로 화살표)
  var SHARE = '<svg width="18" height="22" viewBox="0 0 18 22" fill="none" stroke="#0a7aff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-4px" aria-label="공유"><path d="M9 14V2M5 5.5 9 1.5l4 4"/><path d="M6 9H3.5A1.5 1.5 0 0 0 2 10.5v8A1.5 1.5 0 0 0 3.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 14.5 9H12"/></svg>';
  function steps() {
    if (ios && /CriOS|FxiOS|EdgiOS|NAVER|KAKAOTALK|Instagram|FBAN/.test(ua)) return '<p><b>Safari(사파리)</b>에서 열어야 만들 수 있습니다. 주소를 복사해 사파리에서 연 뒤 다시 해 주세요.</p>';
    if (ios) return '<p style="margin:0 0 6px">공유 버튼은 이 창이 아니라 <b>사파리 주소창 쪽</b>에 있습니다. 이 창을 닫고 하세요.</p>'
      + '<ol><li>주소창이 안 보이면 화면 <b>맨 아래를 톡</b> 누릅니다.</li>'
      + '<li>주소창 옆 <b>공유 ' + SHARE + '</b> 버튼을 누릅니다.<br><span style="color:#666;font-size:14px">공유 버튼이 없으면 <b>⋯</b>(점 3개) 버튼 → <b>공유</b>를 누르세요. (아이패드는 화면 위쪽)</span></li>'
      + '<li>목록을 위로 올려 <b>"홈 화면에 추가"</b>를 누릅니다.<br><span style="color:#666;font-size:14px">안 보이면 맨 아래 <b>"더 보기"</b>를 누르세요.</span></li>'
      + '<li>오른쪽 위 <b>추가</b>를 누릅니다.</li></ol>';
    if (/SamsungBrowser/.test(ua)) return '<p style="margin:0 0 6px">이 창을 닫고 하세요.</p><ol><li>화면 아래 <b>메뉴(≡)</b>를 누릅니다.</li><li><b>"현재 페이지 추가" → "홈 화면"</b>을 누릅니다.</li></ol>';
    if (/KAKAOTALK|NAVER/.test(ua)) return '<p>카카오톡·네이버 앱 안에서는 만들 수 없습니다. 오른쪽 위 메뉴에서 <b>"다른 브라우저로 열기"</b>(크롬·삼성 인터넷)를 누른 뒤 다시 해 주세요.</p>';
    return '<p style="margin:0 0 6px">이 창을 닫고 하세요.</p><ol><li>크롬 주소창 오른쪽 <b>점 3개(⋮)</b>를 누릅니다.</li><li><b>"홈 화면에 추가"</b>를 누릅니다.</li><li><b>추가</b>를 누릅니다.</li></ol>';
  }
  // 창을 닫은 뒤 실제 버튼이 있는 쪽을 가리키는 작은 안내 (10초)
  function pointer() {
    var top = !ios || /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var t = document.createElement('div');
    t.style.cssText = 'position:fixed;left:12px;right:12px;' + (top ? 'top:10px' : 'bottom:10px') + ';z-index:99999;background:#222;color:#fff;border-radius:12px;padding:12px 44px 12px 14px;font-size:15px;line-height:1.5;box-shadow:0 6px 24px rgba(0,0,0,.3)';
    t.innerHTML = (ios ? (top ? '⬆︎ ' : '') + '주소창 옆 <b>공유 ' + SHARE.replace('#0a7aff', '#7cc0ff') + '</b>(또는 <b>⋯</b> → 공유) → <b>"홈 화면에 추가"</b>' + (top ? '' : ' ⬇︎')
      : '⬆︎ 오른쪽 위 <b>' + (/SamsungBrowser/.test(ua) ? '메뉴(≡) → 현재 페이지 추가 → 홈 화면' : '점 3개(⋮) → "홈 화면에 추가"') + '</b>')
      + '<button type="button" aria-label="닫기" style="position:absolute;right:6px;top:50%;transform:translateY(-50%);width:36px;height:36px;border:0;background:none;color:#fff;font-size:22px;cursor:pointer">×</button>';
    t.querySelector('button').onclick = function () { t.remove(); };
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 12000);
  }
  function show(o) {
    var w = document.createElement('div');
    w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', o.name + ' 바로가기 만들기');
    w.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;padding:16px;font-family:inherit';
    w.innerHTML = '<div style="position:relative;background:#fff;color:#222;border-radius:16px;max-width:420px;width:100%;padding:20px;line-height:1.7;font-size:16px;box-shadow:0 10px 40px rgba(0,0,0,.25)">'
      + '<button type="button" data-x aria-label="닫기" style="position:absolute;right:8px;top:8px;width:44px;height:44px;border:0;background:none;font-size:26px;color:#888;cursor:pointer">×</button>'
      + '<div style="display:flex;gap:14px;align-items:center;margin:0 36px 10px 0"><img src="' + o.icon + '" alt="" width="56" height="56" style="border-radius:12px;border:1px solid #eee"><div><b style="font-size:17px">' + o.name + '</b><br><span style="color:#666;font-size:14px">휴대폰 홈 화면에 바로가기 아이콘을 만듭니다.</span></div></div>'
      + (evt ? '' : '<details style="font-size:15px"><summary style="cursor:pointer;color:#555">직접 하는 방법 보기</summary><div style="padding-top:6px">' + steps() + '</div></details>')
      + (o.note ? '<p style="color:#666;font-size:14px;margin:8px 0 0">' + o.note + '</p>' : '')
      + '<div style="display:flex;gap:8px;margin-top:14px"><button type="button" data-x style="flex:1;min-height:48px;border:1px solid #ddd;border-radius:10px;background:#fff;color:#444;font-size:16px;cursor:pointer">안 할래요</button>'
      + '<button type="button" data-save style="flex:2;min-height:48px;border:0;border-radius:10px;background:#c8161d;color:#fff;font-size:17px;font-weight:700;cursor:pointer">저장하기</button></div></div>';
    var ol = w.querySelector('ol'); if (ol) ol.style.paddingLeft = '20px';
    var close = function () { w.remove(); removeEventListener('keydown', esc); };
    var esc = function (e) { if (e.key === 'Escape') close(); };
    addEventListener('keydown', esc);
    w.addEventListener('click', function (e) {
      if (e.target === w || e.target.closest('[data-x]')) return close();
      if (e.target.closest('[data-save]')) {
        close();
        if (evt) { var ev = evt; evt = null; ev.prompt(); } // 안드로이드 크롬: 바로 "홈 화면에 추가" 창
        else pointer(); // 아이폰 등: 브라우저 버튼은 홈페이지가 대신 누를 수 없어 위치를 짚어 줌
      }
    });
    document.body.appendChild(w); w.querySelector('[data-save]').focus();
  }
  window.AddHome = {
    canShow: function () { return !standalone() && (ios || /Android/.test(ua) || !!evt); },
    open: function (o) { show(o); }
  };
  // 관리자 화면에서 "홈페이지 바로가기"로 넘어오면(?addhome=1) 안내를 바로 띄움
  if (/[?&]addhome=1/.test(location.search)) {
    history.replaceState(null, '', location.pathname + location.search.replace(/[?&]addhome=1/, '').replace(/^&/, '?') + location.hash);
    addEventListener('load', function () { setTimeout(function () { window.AddHome.open({ name: '3일의약속 홈페이지', icon: 'img/site/icon-192.png' }); }, 600); });
  }
})();
