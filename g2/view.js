// 380: FS Portal G2 안경 화면 — 안경에 보낼 상자 구성만 만든다(SDK·네트워크 없음, node 로 시험 가능).
// 화면 576×288, 단색, 한글 한 자 18px·줄 27px(공식 글꼴 측정 기준). 상자 12개·글 상자 8개까지, 입력 받는 상자는 하나.
export const W = 576, H = 288;
export const MENU = [{itemName:'오늘', itemID:1}, {itemName:'내 요청', itemID:2}, {itemName:'이번 주', itemID:5}, {itemName:'만족도', itemID:6}, {itemName:'KPI', itemID:7}, {itemName:'체크리스트(시험)', itemID:3}, {itemName:'새로 고침', itemID:4}];

/** 대략 글자 폭(px) — 한글·한자 18, 대문자 14, 그 밖의 ASCII 12 (넘치지 않게 넉넉히) */
export function textWidth(s){
  let w = 0;
  for(const ch of String(s||'')){ const c = ch.codePointAt(0); w += c > 0x2E7F ? 18 : (c >= 65 && c <= 90) ? 14 : c < 128 ? 12 : 18; }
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
/** ⑥ 고객 만족도 — v.voc = {month, me:{avg,n,low}, team:{...}, fsg:{...}, prev:{avg}, lows:[{h,s}]} (포털 만족도와 같은 저점수 기준) */
const f1 = x => x == null ? '–' : (Math.round(x * 10) / 10).toFixed(1);
const vline = (lab, o) => lab + '  평균 ' + f1(o && o.avg) + ' · 응답 ' + ((o && o.n) || 0) + ' · 저점수 ' + ((o && o.low) || 0);
export function vocPage(v){
  const q = v.voc;
  if(!q) return page([T(1,'head', 12, 4, 552, 34, '고객 만족도', {textColor:3}),
    T(2,'none', 12, 60, 552, 120, '만족도 자료를 불러오지 못했습니다. 잠시 뒤 새로 고침해 주세요.', {isEventCapture:1})]);   // 자료 없음 ≠ 0건
  const me = q.me || {}, pv = q.prev || {};
  const d = me.avg != null && pv.avg != null && Math.abs(me.avg - pv.avg) >= 0.05 ? (me.avg > pv.avg ? ' ▲' : ' ▼') + f1(Math.abs(me.avg - pv.avg)) : '';
  const lows = (q.lows || []).slice(0, 2).map(x => x.h + ' ' + x.s + '점').join(' · ');
  const lowTxt = lows ? '최근 저점수  ' + lows : me.n ? '이번 달 내 저점수 없음' : '이번 달 내 응답 아직 없음';
  return page([
    T(1,'head', 12, 4, 552, 34, '고객 만족도 · ' + (q.month || ''), {textColor:3}),
    T(2,'me', 12, 46, 552, 34, vline('나', me) + d, {textColor:4, isEventCapture:1}),
    T(3,'team', 12, 84, 552, 34, vline('우리 팀', q.team), {textColor:3}),
    T(4,'fsg', 12, 122, 552, 34, vline('FSG', q.fsg), {textColor:3}),
    T(5,'low', 12, 166, 552, 34, lowTxt, {textColor:lows ? 4 : 2}),
    T(6,'hint', 12, 244, 552, 34, '저점수 = 세 문항 중 하나라도 ' + (q.lowMax || 3) + '점 이하(포털과 같은 기준)', {textColor:1})]);
}
/** ⑦ KPI — v.kpi = {label, at, me:{score,gi,total,rep,pm,ins,trank,tn}, fsg:{ftfr,rev,mttr,sc}, tg:{ftfr,rev}} (포털에 올라간 결과 그대로) */
const okTxt = ok => ok == null ? '' : ok ? ' 달성' : ' 미달';
export function kpiPage(v){
  const k = v.kpi;
  if(!k) return page([T(1,'head', 12, 4, 552, 34, 'KPI', {textColor:3}),
    T(2,'none', 12, 60, 552, 120, '아직 올라온 KPI 가 없습니다. 관리자 PC 포털에서 「KPI 다시 올리기」를 하면 보입니다.', {isEventCapture:1})]);   // 0건 실적처럼 보이지 않게
  const m = k.me, s = k.fsg, tg = k.tg || {};
  const up = k.at ? (new Date(k.at).getMonth() + 1) + '/' + new Date(k.at).getDate() + ' 올림' : '';
  const meL = m ? '점수 ' + f1(m.score) + (m.trank ? ' · 팀 ' + m.trank + '/' + m.tn + '위' : '') + ' · 보정 지수 ' + f1(m.gi) + okTxt(m.gi == null ? null : m.gi >= 100) : '개인 KPI 없음(대상 아님 또는 아직 안 올라옴)';
  const cntL = m ? '처리 ' + m.total + '건 · 수리 ' + m.rep + ' · PM ' + m.pm + ' · 설치 ' + m.ins : '';
  const ft = s ? 'FTFR ' + f1(s.ftfr) + '% (목표 ' + (tg.ftfr ?? '–') + ')' + okTxt(s.ftfr == null || tg.ftfr == null ? null : s.ftfr >= tg.ftfr) + ' · MTTR ' + (s.mttr == null ? '–' : f1(s.mttr) + '분') : 'FSG KPI 아직 없음';
  const rv = s ? '재방문율 ' + f1(s.rev) + '% (목표 ' + (tg.rev ?? '–') + ')' + okTxt(s.rev == null || tg.rev == null ? null : s.rev <= tg.rev) : '';
  // 개인(올해 누적)과 FSG(지난달)는 기간이 달라 줄마다 기간을 붙인다
  return {containerTotalNum:8, menuObject:{menuItems:MENU}, textObject:[
    T(1,'head', 12, 2, 552, 30, 'KPI' + (up ? ' · ' + up : ''), {textColor:3}),
    T(2,'meLab', 12, 34, 552, 30, '나 · ' + (k.meLabel || '기간 –'), {textColor:2}),
    T(3,'me', 12, 62, 552, 30, meL, {textColor:m ? 4 : 2, isEventCapture:1}),
    T(4,'cnt', 12, 90, 552, 30, cntL || ' ', {textColor:3}),
    T(5,'fsgLab', 12, 126, 552, 30, 'FSG · ' + (k.fsgLabel || '기간 –'), {textColor:2}),
    T(6,'ftfr', 12, 154, 552, 30, ft, {textColor:3}),
    T(7,'rev', 12, 182, 552, 30, rv || ' ', {textColor:3}),
    T(8,'hint', 12, 244, 552, 34, 'KPI 대시보드 결과 그대로 · 관리자 PC에서 올린 값', {textColor:1})]};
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
  const me = q.me || {}, lows = (q.lows || []).slice(0, 2).map(x => x.h + ' ' + x.s + '점').join(' · ');
  return page2([
    T(1,'head', 12, 2, 552, 30, '고객 만족도 · ' + (q.month || ''), {textColor:3}),
    T(2,'me', 12, 32, 552, 30, vline('나', me), {textColor:4, isEventCapture:1}),
    T(3,'team', 12, 60, 552, 30, vline('우리 팀', q.team), {textColor:3}),
    T(4,'low', 12, 88, 552, 30, lows ? '최근 저점수  ' + lows : me.n ? '이번 달 내 저점수 없음' : '이번 달 내 응답 아직 없음', {textColor:lows ? 4 : 2})],
    null, [I(5,'vtrend', 4, 122, 284, 144), I(6,'vlow', 290, 122, 282, 144)]);
}
export function kpiChartPage(v){
  const k = v.kpi; if(!k || (!k.me && !k.fsg)) return kpiPage(v);
  const m = k.me, up = k.at ? (new Date(k.at).getMonth() + 1) + '/' + new Date(k.at).getDate() + ' 올림' : '';
  return page2([
    T(1,'head', 12, 2, 552, 30, 'KPI' + (up ? ' · ' + up : '') + ' · 나 ' + (k.meLabel || '–'), {textColor:3}),
    T(2,'me', 12, 32, 552, 30, m ? '점수 ' + f1(m.score) + (m.trank ? ' · 팀 ' + m.trank + '/' + m.tn + '위' : '') + ' · 보정 지수 ' + f1(m.gi) + okTxt(m.gi == null ? null : m.gi >= 100) : '개인 KPI 없음(대상 아님 또는 아직 안 올라옴)', {textColor:m ? 4 : 2, isEventCapture:1}),
    T(3,'cnt', 12, 60, 552, 30, m ? '처리 ' + m.total + '건 · 수리 ' + m.rep + ' · PM ' + m.pm + ' · 설치 ' + m.ins : ' ', {textColor:3}),
    T(4,'fsgLab', 12, 88, 552, 30, 'FSG · ' + (k.fsgLabel || '–') + ' · 세로선 = 목표', {textColor:2})],
    null, [I(5,'kgoal', 4, 122, 284, 144), I(6,'kscore', 290, 122, 282, 144)]);
}
/** 화면별로 그릴 그래프 — main.js 가 chart.js 로 그려 updateImageRawData 로 보낸다 */
export function chartsFor(screen, v){
  if(screen === 'week' && (v.week || []).length) return [{id:5, name:'wchart', kind:'bar', o:{w:284, h:92, title:'날짜별 내 일정', labels:v.week.map(d => String(d.day).replace(/^.*\((.)\)$/, '$1')), bars:v.week.map(d => (d.ev || []).length), min:0, fmt:x => x ? String(x) : ''}}];
  if(screen === 'voc' && v.voc && (v.voc.trend || []).length){ const tr = v.voc.trend, lm = v.voc.lowMax || 3;
    return [{id:5, name:'vtrend', kind:'bar', o:{w:284, h:144, title:'내 평균(막대) · FSG(점선)', labels:tr.map(t => t.m), bars:tr.map(t => t.me), line:tr.map(t => t.fsg), min:Math.min(3.5, Math.floor(Math.min(...tr.map(t => t.me ?? 5), ...tr.map(t => t.fsg ?? 5)) * 2) / 2 - 0.5), max:5, fmt:x => (Math.round(x * 10) / 10).toFixed(1)}},
            {id:6, name:'vlow', kind:'bar', o:{w:282, h:144, title:'내 저점수 건수' + (tr.every(t => (t.lm || lm) === lm) ? '(≤' + lm + '점)' : '(그 달 기준)'), labels:tr.map(t => t.m), bars:tr.map(t => t.low), min:0, max:Math.max(3, ...tr.map(t => t.low || 0)), fmt:x => String(x)}}]; }
  if(screen === 'kpi' && v.kpi && (v.kpi.me || v.kpi.fsg)){ const s = v.kpi.fsg || {}, tg = v.kpi.tg || {}, m = v.kpi.me || {};
    return [{id:5, name:'kgoal', kind:'bullet', o:{w:284, h:144, title:'FSG 목표 대비', items:[{label:'FTFR', value:s.ftfr, target:tg.ftfr, max:100, good:'high', unit:'%'}, {label:'재방문율', value:s.rev, target:tg.rev, max:Math.max(10, (tg.rev || 0) * 2), good:'low', unit:'%'}]}},
            {id:6, name:'kscore', kind:'bullet', o:{w:282, h:144, title:'나 vs 기준', items:[{label:'보정 지수', value:m.gi, target:100, max:150, good:'high'}, {label:'1인당 점수', value:m.score, target:s.sc, max:Math.max(20, (s.sc || 0) * 2), good:'high'}]}}]; }
  return [];
}
