/* GEO target management: no fabricated ranking or automatic keyword stuffing. */
SCREENS.geo = async root => {
 const demo=window.BASE!==undefined;
 let data=await api('/api/admin/geo');
 let cfg=JSON.parse(JSON.stringify(data.config));
 const txt=x=>esc(x??'');
 const opts=(selected,onlyPages=false)=>'<option value="">대상 선택</option>'+data.pages.filter(p=>!onlyPages||!p.isSection).map(p=>'<option value="'+txt(p.key)+'" '+(p.key===selected?'selected':'')+'>'+txt(p.label)+(p.isSection?' (메인 섹션)':'')+'</option>').join('');
 const draw=()=>{
  const count=data.targets.filter(t=>t.bodyMatch).length;
  root.innerHTML='<div class="kpis"><div class="kpi"><small>저장된 목표 키워드</small><strong>'+data.targets.length+'</strong></div><div class="kpi"><small>본문 문구 확인</small><strong>'+count+'</strong></div><div class="kpi"><small>본문 보완 검토</small><strong>'+(data.targets.length-count)+'</strong></div></div>'
  +'<div class="card"><div class="card-h"><h3>AI 검색 목표 관리</h3><span class="sp"></span><button class="btn" id="geoAdd">키워드 추가</button><button class="btn btn-p" id="geoSave">저장 및 재분석</button></div><div class="card-b"><p class="hint">검색어와 실제 이용자 질문을 공개 콘텐츠에 연결하세요. 등록 자체로 AI 검색 순위가 오르지 않습니다. 아래 결과는 문구 일치 점검이며 검색 순위나 AI 인용률이 아닙니다.</p>'+(demo?'<p class="hint">GitHub Pages 데모: 변경사항은 현재 브라우저에만 저장되며 공개 HTML에는 반영되지 않습니다. 실제 운영 서버에서는 저장 즉시 공개 HTML 메타데이터에 반영됩니다.</p>':'')+'</div><div class="tw"><table class="t"><thead><tr><th>목표 키워드</th><th>AI 검색 질문</th><th>연결 대상</th><th>삭제</th></tr></thead><tbody id="geoRows"></tbody></table></div></div>'
  +'<div class="card" style="margin-top:16px"><div class="card-h"><h3>콘텐츠 보완 진단 (저장 기준)</h3></div><div class="tw"><table class="t"><thead><tr><th>목표</th><th>제목</th><th>설명</th><th>본문</th><th>보완 방향</th></tr></thead><tbody>'+data.targets.map(t=>'<tr><td><b>'+txt(t.keyword)+'</b><br>'+txt(t.label||t.status)+'</td>'+[t.titleMatch,t.descriptionMatch,t.bodyMatch].map(v=>'<td>'+(v?'확인':'미확인')+'</td>').join('')+'<td>'+txt(t.suggestion)+(t.edit?' <a href="#/'+txt(t.edit)+'">콘텐츠 관리</a>':'')+'</td></tr>').join('')+'</tbody></table></div></div>'
  +'<div class="card" style="margin-top:16px"><div class="card-h"><h3>페이지별 검색 제목·설명</h3></div><div class="card-b"><label>공개 페이지<select class="inp" id="geoMetaPage">'+opts('',true)+'</select></label><p class="hint" id="geoCurrent"></p><label>검색 제목<input class="inp" id="geoTitle" maxlength="120" placeholder="비워두면 기존 제목 유지"></label><label>검색 설명<textarea class="inp" id="geoDesc" maxlength="300" rows="3" placeholder="비워두면 기존 설명 유지"></textarea></label><p class="hint">본문 내용과 일치하는 제목·설명만 저장하세요. 목표 키워드를 자동 삽입하지 않습니다.</p><button class="btn btn-p" id="geoMetaSave">페이지 메타데이터 저장</button><button class="btn" id="geoReset">기본값 사용</button></div></div>';
  const rows=$('#geoRows',root);
  const drawRows=()=>{rows.innerHTML=cfg.targets.map((t,i)=>'<tr><td><input class="inp" data-k="keyword" data-i="'+i+'" maxlength="100" value="'+txt(t.keyword)+'"></td><td><textarea class="inp" rows="2" data-k="question" data-i="'+i+'" maxlength="300">'+txt(t.question)+'</textarea></td><td><select class="inp" data-k="target" data-i="'+i+'">'+(t.target&&!data.pages.some(p=>p.key===t.target)?'<option value="'+txt(t.target)+'" selected>대상 없음</option>':'')+opts(t.target)+'</select></td><td><button class="btn btn-sm" data-del="'+i+'">삭제</button></td></tr>').join('')||'<tr><td colspan="4">목표 키워드를 추가하세요.</td></tr>';};
  drawRows();
  rows.oninput=e=>{const el=e.target;if(el.dataset.k)cfg.targets[Number(el.dataset.i)][el.dataset.k]=el.value;};
  rows.onchange=rows.oninput;
  rows.onclick=e=>{const b=e.target.closest('[data-del]');if(b){cfg.targets.splice(Number(b.dataset.del),1);drawRows();}};
  $('#geoAdd',root).onclick=()=>{if(cfg.targets.length>=100)return toast('최대 100개까지 등록할 수 있습니다.',1);cfg.targets.push({id:'goal_'+Date.now()+'_'+cfg.targets.length,keyword:'',question:'',target:'home'});drawRows();};
  const save=async()=>{if(cfg.targets.some(t=>!t.keyword.trim()||!t.target)){toast('목표 키워드와 연결 대상을 입력해 주세요.',1);return false;}try{data=await api('/api/admin/geo',{method:'PUT',body:cfg});cfg=JSON.parse(JSON.stringify(data.config));draw();toast('GEO 설정을 저장하고 다시 분석했습니다.');return true;}catch(e){toast(e.message,1);return false;}};
  $('#geoSave',root).onclick=save;
  const page=$('#geoMetaPage',root), title=$('#geoTitle',root),desc=$('#geoDesc',root),current=$('#geoCurrent',root);
  page.onchange=()=>{const p=data.pages.find(x=>x.key===page.value);const m=cfg.meta[page.value]||{};title.value=m.title||'';desc.value=m.description||'';current.textContent=p?'현재 검색 제목: '+p.title+' / 설명: '+p.description:'';};
  $('#geoMetaSave',root).onclick=async()=>{if(!page.value)return toast('페이지를 선택하세요.',1);cfg.meta[page.value]={title:title.value,description:desc.value};await save();};
  $('#geoReset',root).onclick=async()=>{if(!page.value)return toast('페이지를 선택하세요.',1);delete cfg.meta[page.value];await save();};
 };
 draw();
};
