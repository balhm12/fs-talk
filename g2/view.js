// 380: FS Portal G2 안경 화면 — 안경에 보낼 상자 구성만 만든다(SDK·네트워크 없음, node 로 시험 가능).
// 화면 576×288, 단색, 한글 한 자 18px·줄 27px(공식 글꼴 측정 기준). 상자 12개·글 상자 8개까지, 입력 받는 상자는 하나.
export const W = 576, H = 288;
export const MENU = [{itemName:'오늘', itemID:1}, {itemName:'내 요청', itemID:2}, {itemName:'이번 주', itemID:5}, {itemName:'만족도', itemID:6}, {itemName:'KPI', itemID:7}, {itemName:'체크리스트(시험)', itemID:3}, {itemName:'새로 고침', itemID:4}];

/** 대략 글자 폭(px) — 한글·한자·W·M 18, 대문자 12, 그 밖의 ASCII 10, 기호 14 (공식 측정값 이상) */
export function textWidth(s){
  let w = 0;
  for(const ch of String(s||'')){ const c = ch.codePointAt(0); w += c > 0x2E7F ? 18 : 'WMmw'.indexOf(ch) >= 0 ? 18 : (c >= 65 && c <= 90) ? 12 : c < 128 ? 10 : 14; }   // 공식 글꼴 측정(pretext)보다 항상 크게(넘치지 않게)
  return w;
}
export const bytes = s => new TextEncoder().encode(String(s||'')).length;
/** 폭(px)·바이트(목록 항목은 63바이트까지 — 시뮬레이터·펌웨어 제한)에 맞게 자르고 넘치면 … */
export function fit(s, px, maxB){
  s = String(s||'').replace(/\s+/g, ' ').trim(); maxB = maxB || 999;
  if(textWidth(s) <= px && bytes(s) <= maxB) return s;
  let out = '';
  for(const ch of s){ if(textWidth(out + ch + '…') > px || bytes(out + ch + '…') > maxB) break; out += ch; }
  return out + '…';
}
// 높이 60 이상 상자는 여러 줄(안경이 줄바꿈) — 바이트만 자름, 한 줄 상자는 폭에 맞게 자름
const T = (id, name, x, y, w, h, content, o) => Object.assign({containerID:id, containerName:name, xPosition:x, yPosition:y, width:w, height:h, content:h >= 60 ? fit(content, 1e9, 999) : fit(content, w - 8), isEventCapture:0, zOrderIndex:id}, o||{});
const L = (id, name, x, y, w, h, items) => ({containerID:id, containerName:name, xPosition:x, yPosition:y, width:w, height:h, isEventCapture:1, zOrderIndex:id,
  itemContainer:{itemCount:Math.min(items.length, 20), itemWidth:w, isItemSelectBorderEn:1, itemName:items.slice(0, 20).map(s => fit(s, w - 24, 63))}});
const page = (text, list) => { const o = {containerTotalNum:text.length + (list ? list.length : 0), textObject:text, menuObject:{menuItems:MENU}}; if(list && list.length) o.listObject = list; return o; };
const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0'); };
export function ago(t, now){
  if(!t) return '';
  const m = Math.max(0, Math.round((now - t) / 60000));
  return m < 60 ? m + '분' : m < 24*60 ? Math.floor(m/60) + '시간' : Math.floor(m/1440) + '일';
}

/** ① 연결: 안경에 코드 */
export function pairPage(code, left){
  const c = String(code||'').replace(/(\d{3})(\d{3})/, '$1 $2');
  return {containerTotalNum:5, textObject:[
    T(1,'title', 12, 8, 552, 34, 'FS Portal G2 연결', {textColor:3}),
    T(2,'how1', 12, 56, 552, 34, '휴대폰 FS Portal → 메뉴 → 설정'),
    T(3,'how2', 12, 90, 552, 34, '→ 「G2 안경 연결」에 이 코드를 넣으세요'),
    T(4,'code', 12, 140, 552, 40, code ? '코드  ' + c : '코드를 받는 중…', {isEventCapture:1}),
    T(5,'foot', 12, 236, 552, 34, left || '5분 동안 쓸 수 있습니다', {textColor:2})]};
}
/** 한 줄 안내(오류·불러오는 중) */
export function notePage(title, line){
  return page([T(1,'title', 12, 8, 552, 34, title, {textColor:3}), T(2,'line', 12, 60, 552, 120, line, {isEventCapture:1})]);
}
/** ② 오늘 — v: 서버 g2view 응답 */
export function todayRows(v){
  const rows = [];
  (v.ev || []).forEach(e => rows.push([e.c, e.d, e.h].filter(Boolean).join('  ')));
  (v.wk || []).forEach(w => rows.push('근무  ' + w));
  if(!rows.length) rows.push('오늘 등록된 내 일정이 없습니다');
  return rows.slice(0, 12);
}
export function todayPage(v, now){
  const n = (v.ev || []).length, open = (v.rq || []).filter(r => r.s !== 'done').length;
  const t1 = (v.ev1 || []).map(e => e.c + ' ' + (e.h || e.d || '')).concat(v.wk1 || []);
  return page([
    T(1,'head', 12, 4, 552, 34, v.day + '  오늘 일정 ' + n + '건 · 내 요청 ' + open, {textColor:3}),
    T(4,'tom', 12, 200, 552, 34, '내일 ' + (v.day1 || '') + '  ' + (t1.length ? t1.join(' · ') : '일정 없음'), {textColor:3}),
    T(5,'hint', 12, 244, 552, 34, '길게: 메뉴 · 두 번: 앱 종료 · ' + hm(v.at || now) + ' 기준', {textColor:1})],
    [L(3,'rows', 8, 40, 560, 156, todayRows(v))]);
}
/** ③ 내 Slack 요청 */
const ST = {doing:'● 진행', 'new':'● 새 요청', done:'○ 완료'};
export function reqRows(v, now){
  const rq = v.rq || [];
  if(!rq.length) return ['진행 중인 내 요청이 없습니다'];
  return rq.map(r => ST[r.s] + '  ' + [r.h, r.x].filter(Boolean).join(' ') + '  ' + ago(r.t, now));
}
export function reqDetail(r){ return r ? [r.h, r.x].filter(Boolean).join(' · ') : ''; }
export function reqPage(v, now, sel){
  const rq = v.rq || [], cnt = s => rq.filter(r => r.s === s).length;
  return page([
    T(1,'head', 12, 4, 552, 34, '내 요청  진행 ' + cnt('doing') + ' · 새 ' + cnt('new') + ' · 오늘 완료 ' + cnt('done'), {textColor:3}),
    T(4,'detail', 12, 176, 552, 62, reqDetail(rq[sel || 0]) || '눌러서 고르면 여기에 자세히', {}),
    T(5,'hint', 12, 244, 552, 34, '보기 전용 · 길게: 메뉴 · 두 번: 뒤로', {textColor:1})],
    [L(3,'rows', 8, 40, 560, 130, reqRows(v, now))]);
}
/** ④ 조치 체크리스트 — 시험용 가짜 절차(실제 실마리 자료 아님) */
export const DEMO = {title:'시험 에러 E-101  흡인 압력 이상', steps:[
  ['전원과 경고 표시 확인', '화면의 에러 번호와 발생 시각을 적는다.'],
  ['시약·세척액 잔량 확인', '비어 있으면 교체하고 다시 시도한다.'],
  ['튜브 연결부 누액 확인', '흡인 노즐 아래 연결부를 눌러 새는지 본다. 젖어 있으면 4단계로.'],
  ['연결부 다시 체결', '손으로 끝까지 돌려 잠근 뒤 물기를 닦는다.'],
  ['흡인 동작 시험', '서비스 메뉴에서 흡인 시험을 한 번 돌린다.'],
  ['결과 확인', '같은 에러가 다시 나면 부품 교체를 검토한다.'],
  ['기록 남기기', '조치 내용을 휴대폰에서 기록한다.']]};
export function stepPage(i){
  const s = DEMO.steps, k = Math.max(0, Math.min(s.length - 1, i|0));
  return page([
    T(1,'head', 12, 4, 420, 34, DEMO.title, {textColor:3}),
    T(2,'pos', 440, 4, 124, 34, (k + 1) + ' / ' + s.length, {textColor:2}),
    T(3,'step', 12, 52, 552, 40, s[k][0], {textColor:4}),
    T(4,'body', 12, 96, 552, 96, s[k][1], {isEventCapture:1}),
    T(5,'hint', 12, 206, 552, 34, '아래로: 다음 · 위로: 이전 · 두 번: 뒤로', {textColor:3}),
    T(6,'demo', 12, 244, 552, 34, '시험용 가짜 절차 · 실제 실마리 자료 아님', {textColor:1})]);
}

/** 새 요청 팝업 — 앱이 열려 있을 때 새로 고침에서 처음 보는 내 요청(완료 아님)이 생기면 몇 초 띄운다 */
export function newRequests(rq, seen){
  const known = new Set(seen || []);
  return (rq || []).filter(r => r && r.id && r.s !== 'done' && !known.has(r.id));
}
export function popupPage(list){
  const r = list[0] || {}, more = list.length > 1 ? ' · 첫 번째(나머지는 내 요청에서)' : '';
  return {containerTotalNum:4, textObject:[
    T(1,'head', 12, 8, 552, 34, '● 새 요청 ' + list.length + '건' + more, {textColor:4}),
    T(2,'who', 12, 56, 552, 34, r.h || '거래처 정보 없음', {textColor:4}),
    T(3,'body', 12, 96, 552, 110, r.x || '', {isEventCapture:1}),
    T(4,'hint', 12, 244, 552, 34, '누르거나 두 번 누르면 닫기 · 몇 초 뒤 저절로 닫힘', {textColor:2})]};
}

/* ===== 시범판 B (시안): 이번 주 일정 · 고객 만족도 · KPI ===== */
/** ⑤ 이번 주 — v.week = [{day:'12/28(월)', ev:[{c,h,d}], wk:[...]}], v.team = {inst, off} */
export function weekRows(v){
  const rows = [];
  (v.week || []).forEach(d => {
    const items = (d.ev || []).map(e => [e.c, e.d, e.h].filter(Boolean).join(' ')).concat((d.wk || []).map(w => '근무 ' + w));
    if(items.length) items.forEach(t => rows.push(d.day + '  ' + t));
  });
  return rows.length ? rows.slice(0, 20) : ['이번 주 등록된 내 일정이 없습니다'];
}
export function weekPage(v){
  const n = (v.week || []).reduce((a, d) => a + (d.ev || []).length, 0), t = v.team || {};
  return page([
    T(1,'head', 12, 4, 552, 34, '이번 주 내 일정 ' + n + '건', {textColor:3}),
    T(4,'team', 12, 206, 552, 34, (t.scope || '우리 팀') + ' 이번 주 설치·이전 ' + (t.inst || 0) + '건' + (t.scope === 'FSG' ? '' : ' · 오늘 휴가 ' + (t.off || 0) + '명'), {textColor:3}),
    T(5,'hint', 12, 244, 552, 34, '위아래로 넘기기 · 길게: 메뉴 · 두 번: 뒤로', {textColor:1})],
    [L(3,'rows', 8, 40, 560, 162, weekRows(v))]);
}
/** ⑥ 고객 만족도 — FSG 전체 관리용(380-5). v.voc = {month, lowMax, fsg:{avg,n,low}, prev:{avg}, teams:[{t,avg,n,low}], lows:[{h,t,s}], trend} */
const f1 = x => x == null ? '–' : (Math.round(x * 10) / 10).toFixed(1);
const vline = (lab, o) => lab + '  평균 ' + f1(o && o.avg) + ' · 응답 ' + ((o && o.n) || 0) + ' · 저점수 ' + ((o && o.low) || 0);
const delta = (a, b) => a != null && b != null && Math.abs(a - b) >= 0.05 ? (a > b ? ' ▲' : ' ▼') + f1(Math.abs(a - b)) : '';
const vocLines = q => {
  const f = q.fsg || {}, pv = q.prev || {};
  const sh = t => String(t).slice(0, 4), T = q.teams || [];
  const teams = T.map(t => sh(t.t) + ' ' + (t.n ? f1(t.avg) : '–')).join(' · '), tlow = T.map(t => sh(t.t) + ' ' + (t.low || 0)).join(' · ');
  const lows = (q.lows || []).slice(0, 2).map(x => x.h + ' ' + x.s + '점' + (x.t ? '(' + sh(x.t) + ')' : '')).join(' · ');
  return {fsg:vline('FSG', f) + delta(f.avg, pv.avg), teams:'평균  ' + (teams || '–'), tlow:'저점수  ' + (tlow || '–'), lows:lows ? '최근  ' + lows : f.n ? '이번 달 저점수 없음' : '이번 달 응답 아직 없음', hasLow:!!lows};
};
export function vocPage(v){
  const q = v.voc;
  if(!q) return page([T(1,'head', 12, 4, 552, 34, '고객 만족도', {textColor:3}),
    T(2,'none', 12, 60, 552, 120, '만족도 자료를 불러오지 못했습니다. 잠시 뒤 새로 고침해 주세요.', {isEventCapture:1})]);   // 자료 없음 ≠ 0건
  const L = vocLines(q);
  return page([
    T(1,'head', 12, 4, 552, 34, '고객 만족도 · ' + (q.month || '') + ' · FSG 전체', {textColor:3}),
    T(2,'fsg', 12, 46, 552, 34, L.fsg, {textColor:4, isEventCapture:1}),
    T(3,'teams', 12, 84, 552, 34, L.teams, {textColor:3}),
    T(4,'tlow', 12, 122, 552, 34, L.tlow, {textColor:3}),
    T(5,'low', 12, 160, 552, 34, L.lows, {textColor:L.hasLow ? 4 : 2}),
    T(6,'hint', 12, 244, 552, 34, '저점수 = 세 문항 중 하나라도 ' + (q.lowMax || 3) + '점 이하(포털과 같은 기준)', {textColor:1})]);
}
/** ⑦ KPI — FSG 전체 관리용(380-5). v.kpi = {label(FSG 지표 기간), plabel(1인당 점수 기간), at, fsg:{ftfr,rev,mttr,sc,scP}, tg:{ftfr,rev,mttr}, units:[{s,sc,rev,ftfr}]} */
const okTxt = ok => ok == null ? '' : ok ? ' 달성' : ' 미달';
const kpiLines = k => {
  const s = k.fsg || {}, tg = k.tg || {};
  const ok = (v, t, low) => v == null || t == null ? null : low ? v <= t : v >= t;
  return {
    goal:(k.label || '') + '  FTFR ' + f1(s.ftfr) + '% (목표 ' + (tg.ftfr ?? '–') + ')' + okTxt(ok(s.ftfr, tg.ftfr)),
    rev:'재방문율 ' + f1(s.rev) + '% (목표 ' + (tg.rev ?? '–') + ')' + okTxt(ok(s.rev, tg.rev, true)),
    mttr:'MTTR ' + (s.mttr == null ? '–' : f1(s.mttr) + '분') + (tg.mttr != null ? ' (목표 ' + tg.mttr + ')' + okTxt(ok(s.mttr, tg.mttr, true)) : ''),
    sc:(k.plabel || '') + '  1인당 점수 ' + f1(s.sc) + delta(s.sc, s.scP),
    units:'사무소별 ' + ((k.units || []).map(u => u.s + ' ' + f1(u.sc)).join(' · ') || '–')};
};
export function kpiPage(v){
  const k = v.kpi;
  if(!k) return page([T(1,'head', 12, 4, 552, 34, 'KPI', {textColor:3}),
    T(2,'none', 12, 60, 552, 120, '아직 올라온 KPI 가 없습니다. 관리자 PC 포털에서 「KPI 다시 올리기」를 하면 보입니다.', {isEventCapture:1})]);   // 0 실적처럼 보이지 않게
  const up = k.at ? (new Date(k.at).getMonth() + 1) + '/' + new Date(k.at).getDate() + ' 올림' : '', L = kpiLines(k);
  return page([
    T(1,'head', 12, 4, 552, 34, 'KPI · FSG 전체' + (up ? ' · ' + up : ''), {textColor:3}),
    T(2,'goal', 12, 40, 552, 32, L.goal, {textColor:4, isEventCapture:1}),
    T(3,'rev', 12, 72, 552, 32, L.rev, {textColor:3}),
    T(7,'mttr', 12, 104, 552, 32, L.mttr, {textColor:3}),
    T(4,'sc', 12, 144, 552, 32, L.sc, {textColor:3}),
    T(5,'units', 12, 176, 552, 32, L.units, {textColor:3}),
    T(6,'hint', 12, 244, 552, 34, 'KPI 대시보드 결과 그대로 · 관리자 PC에서 올린 값', {textColor:1})]);
}
/** 380-3: 길게 누르기 메뉴 — 실기기는 길게 누르기를 앱에 신호로만 보내므로(SDK) 앱이 직접 목록 화면을 띄운다 */
export function menuPage(){
  return {containerTotalNum:3, textObject:[
    T(1,'head', 12, 4, 552, 30, '메뉴 — 위아래로 고르고 누르기', {textColor:3}),
    T(3,'hint', 12, 250, 552, 30, '두 번 누르기: 닫기', {textColor:1})],
    listObject:[L(2,'menu', 8, 38, 560, 208, MENU.map(m => m.itemName))]};
}

/* ===== 380-4 그래프 화면 (시안): 이미지 상자 + 그릴 그래프 목록(chartsFor) ===== */
const I = (id, name, x, y, w, h) => ({containerID:id, containerName:name, xPosition:x, yPosition:y, width:Math.min(288, w), height:Math.min(144, h), zOrderIndex:id});
const page2 = (text, list, img) => { const o = page(text, list); if(img && img.length){ o.imageObject = img; o.containerTotalNum += img.length; } return o; };
/** 그래프가 있는 화면이면 이미지 상자를 넣은 화면, 없으면 예전 글자 화면 */
export function weekChartPage(v){
  if(!(v.week || []).length) return weekPage(v);
  const n = v.week.reduce((a, d) => a + (d.ev || []).length, 0), t = v.team || {};
  return page2([
    T(1,'head', 12, 4, 552, 34, '이번 주 내 일정 ' + n + '건', {textColor:3}),
    T(4,'team', 12, 196, 264, 80, (t.scope || '우리 팀') + ' 이번 주 설치·이전 ' + (t.inst || 0) + '건' + (t.scope === 'FSG' ? '' : '\n오늘 휴가 ' + (t.off || 0) + '명'), {textColor:3})],
    [L(3,'rows', 8, 40, 560, 150, weekRows(v))], [I(5,'wchart', 286, 192, 284, 92)]);
}
export function vocChartPage(v){
  const q = v.voc; if(!q || !(q.trend || []).length) return vocPage(v);
  const L = vocLines(q);
  return page2([
    T(1,'head', 12, 0, 552, 28, '고객 만족도 · ' + (q.month || '') + ' · FSG 전체', {textColor:3}),
    T(2,'fsg', 12, 27, 552, 28, L.fsg, {textColor:4, isEventCapture:1}),
    T(3,'teams', 12, 54, 552, 28, L.teams, {textColor:3}),
    T(7,'tlow', 12, 81, 552, 28, L.tlow, {textColor:3}),
    T(4,'low', 12, 108, 552, 28, L.lows, {textColor:L.hasLow ? 4 : 2})],
    null, [I(5,'vtrend', 4, 140, 284, 144), I(6,'vlow', 290, 140, 282, 144)]);
}
export function kpiChartPage(v){
  const k = v.kpi; if(!k) return kpiPage(v);
  const up = k.at ? (new Date(k.at).getMonth() + 1) + '/' + new Date(k.at).getDate() + ' 올림' : '', L = kpiLines(k);
  return page2([
    T(1,'head', 12, 0, 552, 28, 'KPI · FSG 전체' + (up ? ' · ' + up : ''), {textColor:3}),
    T(2,'goal', 12, 27, 552, 28, L.goal, {textColor:4, isEventCapture:1}),
    T(3,'rev', 12, 54, 552, 28, L.rev, {textColor:3}),
    T(7,'mttr', 12, 81, 552, 28, L.mttr, {textColor:3}),
    T(4,'sc', 12, 108, 552, 28, L.sc, {textColor:3})],
    null, [I(5,'kgoal', 4, 140, 284, 144), I(6,'kunit', 290, 140, 282, 144)]);
}
/** 화면별로 그릴 그래프 — main.js 가 chart.js 로 그려 updateImageRawData 로 보낸다 */
export function chartsFor(screen, v){
  if(screen === 'week' && (v.week || []).length) return [{id:5, name:'wchart', kind:'bar', o:{w:284, h:92, title:'날짜별 내 일정', labels:v.week.map(d => String(d.day).replace(/^.*\((.)\)$/, '$1')), bars:v.week.map(d => (d.ev || []).length), min:0, fmt:x => x ? String(x) : ''}}];
  if(screen === 'voc' && v.voc && (v.voc.trend || []).length){ const tr = v.voc.trend, lm = v.voc.lowMax || 3;
    return [{id:5, name:'vtrend', kind:'bar', o:{w:284, h:144, title:'FSG 평균(6개월)', labels:tr.map(t => t.m), bars:tr.map(t => t.fsg), min:Math.min(3.5, Math.floor(Math.min(...tr.map(t => t.fsg ?? 5)) * 2) / 2 - 0.5), max:5, fmt:x => (Math.round(x * 10) / 10).toFixed(1)}},
            {id:6, name:'vlow', kind:'bar', o:{w:282, h:144, title:'FSG 저점수 건수' + (tr.every(t => (t.lm || lm) === lm) ? '(≤' + lm + '점)' : '(그 달 기준)'), labels:tr.map(t => t.m), bars:tr.map(t => t.low), min:0, max:Math.max(3, ...tr.map(t => t.low || 0)), fmt:x => String(x)}}]; }
  if(screen === 'kpi' && v.kpi){ const s = v.kpi.fsg || {}, tg = v.kpi.tg || {}, U = v.kpi.units || [];
    const g = [{id:5, name:'kgoal', kind:'bullet', o:{w:284, h:144, title:'FSG 목표 대비', items:[{label:'FTFR', value:s.ftfr, target:tg.ftfr, max:100, good:'high', unit:'%'}, {label:'재방문율', value:s.rev, target:tg.rev, max:Math.max(10, (tg.rev || 0) * 2), good:'low', unit:'%'}, {label:'MTTR', value:s.mttr, target:tg.mttr, max:Math.max(120, (tg.mttr || 0) * 2), good:'low', unit:'분'}]}}];
    if(U.length) g.push({id:6, name:'kunit', kind:'bar', o:{w:282, h:144, title:'사무소별 1인당 점수', labels:U.map(u => u.s), bars:U.map(u => u.sc), min:0, max:Math.max(1, ...U.map(u => u.sc || 0)) * 1.2, fmt:x => (Math.round(x * 10) / 10).toFixed(1)}});
    return g; }
  return [];
}
