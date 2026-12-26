// 380: FS Portal G2 안경 시범판 — Even 앱(휴대폰) 안에서 돌고, 화면은 안경으로 보낸다.
// 서버: FS Portal 알림 서버(Apps Script)의 g2code·g2claim·g2view 만 쓴다. Firebase·포털 권한 없음.
// 토큰은 Even 앱 저장소(fsp-g2-tok)에만 둔다. 화면에 띄우는 것: 오늘·내일 내 일정·근무, 내 Slack 요청(전화번호 가림), 시험용 체크리스트.
import { waitForEvenAppBridge, OsEventTypeList } from './sdk.js';
import { barChart, bulletChart, pngBytes } from './chart.js';
import { weekChartPage, vocChartPage, kpiChartPage, chartsFor } from './view.js';
import { pairPage, notePage, todayPage, reqPage, reqDetail, stepPage, DEMO, newRequests, popupPage, weekPage, vocPage, kpiPage, menuPage, MENU } from './view.js';

export const NOTIFY_URL = 'https://script.google.com/macros/s/AKfycbz7izko86Cm1Gz_aLuwirQqjiZKsywJdh_YyjcXIYppHPcYRiyHjKnNBMco2dF3lsk/exec';
const TOK_KEY = 'fsp-g2-tok', SEEN_KEY = 'fsp-g2-seen', REFRESH_MS = 10 * 60 * 1000, POPUP_MS = 6000;
let bridge = null, started = false, screen = 'today', data = null, step = 0, sel = 0, timer = 0, pairing = 0, pairGen = 0, popupT = 0, popupOn = false, refGen = 0, back = 'today', hist = [], drawGen = 0;
const log = m => { const el = document.getElementById('st'); if(el) el.textContent = m; };

async function api(body){
  const r = await fetch(NOTIFY_URL, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify(body)});
  return r.json();
}
async function show(p){
  if(!started){ await bridge.createStartUpPageContainer(p); started = true; }
  else await bridge.rebuildPageContainer(p);
}
/* 380-4: 그래프 화면 — 글자 화면을 띄운 뒤 그래프를 그려 이미지 상자에 보낸다(그사이 화면이 바뀌면 보내지 않음) */
async function showCharts(sc, gen){
  const pg = sc === 'week' ? weekChartPage(data) : sc === 'voc' ? vocChartPage(data) : kpiChartPage(data);
  await show(pg);
  for(const g of chartsFor(sc, data)){
    if(gen !== drawGen) return;
    try{ const c = g.kind === 'bullet' ? bulletChart(g.o) : barChart(g.o), bytes = await pngBytes(c);
      if(gen !== drawGen) return;   // 그리는(PNG 만드는) 사이에 화면이 바뀌었으면 보내지 않음 — 같은 화면을 다시 열어도 예전 그림은 버림
      await bridge.updateImageRawData({containerID:g.id, containerName:g.name, imageData:bytes}); }catch(e){ log('그래프를 그리지 못했습니다: ' + e.message); }
  }
}
function draw(){
  const gen = ++drawGen;   // 화면을 그릴 때마다 세대 번호 — 늦게 끝난 그래프는 버린다
  if(screen === 'menu') return show(menuPage());
  if(screen === 'req') return show(reqPage(data, Date.now(), sel));
  if(screen === 'step') return show(stepPage(step));
  if(screen === 'week' || screen === 'voc' || screen === 'kpi') return showCharts(screen, gen);
  return show(todayPage(data, Date.now()));
}
async function refresh(){
  const gen = ++refGen;   // 새로 고침이 겹치면 마지막에 시작한 것만 화면·본 목록에 반영(늦게 온 예전 응답은 버림)
  const tok = await bridge.getLocalStorage(TOK_KEY);
  if(gen !== refGen) return;
  if(!tok) return pair();
  let j = null;
  try{ j = await api({type:'g2view', token:tok}); }catch(e){ if(gen !== refGen) return; log('연결 안 됨: ' + e.message); if(!data) await show(notePage('연결 안 됨', '휴대폰 인터넷을 확인해 주세요. 10분 뒤 다시 시도합니다.')); return; }
  if(gen !== refGen) return;
  if(!j.ok){
    if(j.err === 'relink'){ await bridge.setLocalStorage(TOK_KEY, ''); await bridge.setLocalStorage(SEEN_KEY, ''); return pair(); }
    log(j.err || '오류'); if(!data) await show(notePage('불러오지 못함', j.err || '잠시 뒤 다시 시도합니다.')); return;
  }
  data = j; log('마지막 새로 고침 ' + new Date().toLocaleTimeString('ko-KR'));
  const fresh = await checkNew(j.nw || j.rq);
  if(gen !== refGen) return;
  if(fresh.length) return popup(fresh);
  if(screen !== 'step' && !popupOn) await draw();
}
/* 새 요청 팝업: 처음 보는 내 요청(완료 아님)만. 처음 연결한 뒤 첫 새로 고침은 기준만 저장(옛 요청으로 울리지 않게).
   본 요청 id 는 Even 앱 저장소(fsp-g2-seen)에 최근 50개 — 앱을 닫았다 열어도 같은 요청으로 다시 울리지 않는다 */
async function checkNew(rq){
  let seen = null;
  try{ const v = await bridge.getLocalStorage(SEEN_KEY); seen = v ? JSON.parse(v) : null; }catch(e){ seen = null; }
  const ids = (rq || []).map(r => r.id).filter(Boolean);
  const fresh = Array.isArray(seen) ? newRequests(rq, seen) : [];
  const keep = Array.from(new Set(ids.concat(Array.isArray(seen) ? seen : []))).slice(0, 50);
  try{ await bridge.setLocalStorage(SEEN_KEY, JSON.stringify(keep)); }catch(e){}
  return fresh;
}
async function popup(list){
  popupOn = true; clearTimeout(popupT);
  await show(popupPage(list));
  popupT = setTimeout(closePopup, POPUP_MS);
}
async function closePopup(){
  if(!popupOn) return;
  popupOn = false; clearTimeout(popupT);
  if(data) await draw();
}
async function pair(){
  const gen = ++pairGen; clearTimeout(pairing); data = null;   // 새 연결을 시작하면 예전 확인 응답은 버린다
  let c = null;
  try{ c = await api({type:'g2code'}); }catch(e){ if(gen === pairGen) await show(notePage('연결 안 됨', '휴대폰 인터넷을 확인해 주세요.')); return; }
  if(gen !== pairGen) return;
  if(!c.ok){ await show(notePage('코드를 받지 못함', c.err || '잠시 뒤 다시 열어 주세요.')); return; }
  screen = 'pair'; await show(pairPage(c.code));
  log('안경에 보이는 코드를 휴대폰 FS Portal 설정 → G2 안경 연결에 넣으세요.');
  // 확인 요청은 한 번에 하나만: 응답이 온 뒤에 다음 확인을 3초 뒤로 예약(느린 응답이 겹치지 않게)
  const tick = async () => {
    if(gen !== pairGen) return;
    const left = Math.max(0, Math.round((c.exp - Date.now()) / 1000));
    if(!left) return pair();
    let k = null; try{ k = await api({type:'g2claim', code:c.code, pid:c.pid, ua:'G2'}); }catch(e){ k = null; }
    if(gen !== pairGen) return;
    if(k && k.ok && k.token){ pairGen++; await bridge.setLocalStorage(TOK_KEY, k.token); screen = 'today'; return refresh(); }
    if(k && !k.ok) return pair();
    await bridge.textContainerUpgrade({containerID:5, containerName:'foot', content:'남은 시간 ' + Math.floor(left/60) + ':' + String(left%60).padStart(2,'0')});
    pairing = setTimeout(tick, 3000);
  };
  pairing = setTimeout(tick, 3000);
}
/* 사람이 누르거나 민 입력만(누르기·위아래·두 번 누르기·길게 누르기). 화면 전환(4·5)·IMU·시스템 종료 신호는 아님 */
function evType(t){ return t.eventType === undefined || t.eventType === null ? OsEventTypeList.CLICK_EVENT : (OsEventTypeList.fromJson ? OsEventTypeList.fromJson(t.eventType) : t.eventType); }
function isInput(ev){
  const t = ev.listEvent || ev.textEvent || ev.sysEvent; if(!t) return false;
  const k = evType(t);
  return [OsEventTypeList.CLICK_EVENT, OsEventTypeList.SCROLL_TOP_EVENT, OsEventTypeList.SCROLL_BOTTOM_EVENT, OsEventTypeList.DOUBLE_CLICK_EVENT, OsEventTypeList.LONG_PRESS_EVENT].indexOf(k) >= 0;
}
/* 메뉴 항목 → 화면 (안경 자체 메뉴·앱 메뉴 화면 둘 다 여기로) */
function go(id){
  const from = screen === 'menu' ? back : screen;   // 뒤로 가기용: 메뉴를 거쳐 왔으면 메뉴 전 화면
  if(id === 1) screen = 'today';
  else if(id === 2){ screen = 'req'; sel = 0; }
  else if(id === 3){ screen = 'step'; step = 0; }
  else if(id === 4){ if(screen === 'menu') screen = back; refresh(); }   // 새로 고침: 앱 메뉴에서 골랐을 때만 이전 화면으로, 그 밖에는 지금 화면 그대로
  else if(id === 5) screen = 'week';
  else if(id === 6) screen = 'voc';
  else if(id === 7) screen = 'kpi';
  if(screen !== from && from && from !== 'pair'){ hist.push(from); if(hist.length > 10) hist.shift(); }
  if(data || screen === 'step') draw();
}
/* 380-4: 두 번 누르기 = 뒤로 가기(사용자 요청 「뒤로가기를 두번 터치로」). 메뉴·팝업은 닫기, 다른 화면은 직전 화면, 「오늘」에서는 앱 종료 */
function goBack(){
  if(popupOn){ closePopup(); return; }
  if(screen === 'menu'){ screen = back || 'today'; if(data || screen === 'step') draw(); return; }
  if(screen === 'today' || screen === 'pair') return quit();
  let prev = hist.pop(); while(prev === screen && hist.length) prev = hist.pop();
  screen = prev && prev !== screen ? prev : 'today';
  if(data || screen === 'step') draw();
}
/* 앱 종료 — 「오늘」 화면에서 두 번 누르기(380-4 부터 두 번 누르기 = 뒤로 가기) */
async function quit(){ clearInterval(timer); clearTimeout(pairing); clearTimeout(popupT); try{ await bridge.shutDownPageContainer(0); }catch(e){} }
function onEvent(ev){
  const t0 = ev.listEvent || ev.textEvent || ev.sysEvent;
  if(t0 && isInput(ev) && evType(t0) === OsEventTypeList.DOUBLE_CLICK_EVENT) return goBack();   // 두 번 누르기 = 뒤로 가기(팝업·메뉴 닫기, 「오늘」에서는 종료)
  if(popupOn && isInput(ev)){ closePopup(); return; }   // 팝업 중 누르기·밀기 = 닫기(메뉴 열고 닫힐 때 오는 화면 전환 신호는 무시)
  if(ev.menuItemClickEvent){
    if(popupOn){ popupOn = false; clearTimeout(popupT); }
    return go(ev.menuItemClickEvent.itemID);
  }
  const t = ev.listEvent || ev.textEvent || ev.sysEvent; if(!t) return;
  // 누르기(CLICK_EVENT = 0)는 기본값이라 빠져서 올 수 있음 → 없으면 누르기로 본다
  const type = evType(t);
  if(!isInput(ev)) return;
  // 380-3: 길게 누르기 = 메뉴. 실기기는 길게 누르기를 앱에 신호로만 보내고 메뉴를 스스로 열지 않음 → 앱이 메뉴 화면을 띄운다
  if(type === OsEventTypeList.LONG_PRESS_EVENT){ if(screen !== 'menu' && screen !== 'pair'){ back = screen; screen = 'menu'; draw(); } return; }
  if(screen === 'menu'){
    if(ev.listEvent && type === OsEventTypeList.CLICK_EVENT){ const m = MENU[ev.listEvent.currentSelectItemIndex || 0]; if(m) go(m.itemID); }
    return;
  }
  if(screen === 'step'){
    if(type === OsEventTypeList.SCROLL_BOTTOM_EVENT || type === OsEventTypeList.CLICK_EVENT){ if(step < DEMO.steps.length - 1){ step++; draw(); } return; }
    if(type === OsEventTypeList.SCROLL_TOP_EVENT){ if(step > 0){ step--; draw(); } return; }
  }
  if(screen === 'req' && ev.listEvent && type === OsEventTypeList.CLICK_EVENT && data){
    sel = ev.listEvent.currentSelectItemIndex || 0;
    bridge.textContainerUpgrade({containerID:4, containerName:'detail', content:reqDetail((data.rq || [])[sel]) || ' '});
  }
}
async function main(){
  log('Even 앱과 연결하는 중…');
  bridge = await waitForEvenAppBridge();
  bridge.onEvenHubEvent(onEvent);
  await refresh();
  clearInterval(timer); timer = setInterval(refresh, REFRESH_MS);
}
main().catch(e => log('시작 실패: ' + (e && e.message || e)));
