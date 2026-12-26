// 380: G2 안경 앱(g2/) — 화면 상자 제한(SDK·시뮬레이터 규칙)·접속 주소·보안 범위 정적 확인 (가명 데이터, 네트워크 없음)
// node tests/g2_app.js
const fs=require('fs'),path=require('path');
const G=p=>fs.readFileSync(path.join(__dirname,'..','g2',p),'utf8');
let fail=0;const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b)){fail++;console.log('✗',m,'\n  got',JSON.stringify(a),'\n  exp',JSON.stringify(b));}else console.log('✓',m);};
(async()=>{
  const V=await import(path.join(__dirname,'..','g2','view.js'));
  const B=s=>Buffer.byteLength(String(s),'utf8');
  /* SDK README·시뮬레이터 규칙: 상자 1~12개, 글 상자 8개까지, 입력 받는 상자 정확히 1개, zOrderIndex 전부·서로 다름, 메뉴 10개·이름 32바이트, 목록 20개·항목 63바이트, 글 999바이트, 화면 안 */
  const check=(p,name)=>{
    const all=[].concat(p.textObject||[],p.listObject||[],p.imageObject||[]);
    const z=all.map(c=>c.zOrderIndex);
    const ok=p.containerTotalNum===all.length&&all.length>=1&&all.length<=12&&(p.textObject||[]).length<=8
      &&all.filter(c=>c.isEventCapture===1).length===1&&z.every(v=>typeof v==='number')&&new Set(z).size===z.length
      &&new Set(all.map(c=>c.containerID)).size===all.length
      &&all.every(c=>c.xPosition>=0&&c.yPosition>=0&&c.xPosition+c.width<=576&&c.yPosition+c.height<=288)
      &&(p.textObject||[]).every(c=>B(c.content)<=999&&(c.textColor===undefined||(c.textColor>=0&&c.textColor<=4)))
      &&(p.imageObject||[]).every(c=>c.width>=20&&c.width<=288&&c.height>=20&&c.height<=144)
      &&(p.listObject||[]).every(c=>c.itemContainer.itemCount===c.itemContainer.itemName.length&&c.itemContainer.itemCount<=20&&c.itemContainer.itemName.every(s=>B(s)<=63))
      &&(!p.menuObject||(p.menuObject.menuItems.length<=10&&p.menuObject.menuItems.every(m=>m.itemID&&B(m.itemName)<=32)));
    eq(ok,true,'상자 규칙 지킴: '+name);
  };
  const now=Date.now(), long='아주아주긴거래처이름테스트병원부속의원센터'.repeat(3);
  const v={day:'12/28(월)',day1:'12/29(화)',at:now,ev:Array.from({length:30},(_,i)=>({c:'설치',h:long+i,d:'XN-1000'})),wk:['교육 신규 장비(오후)'],ev1:[{c:'설치',h:'테스트병원C'}],wk1:['야간'],
    rq:Array.from({length:25},(_,i)=>({s:['doing','new','done'][i%3],h:long,x:'긴 요청 내용 '.repeat(10),t:now-i*600e3}))};
  check(V.pairPage('482913'),'연결');check(V.notePage('제목','한 줄 '.repeat(200)),'안내');
  check(V.todayPage(v,now),'오늘(일정 30건·긴 이름)');check(V.todayPage({day:'1/1(목)',at:now},now),'오늘(빈 날)');
  check(V.reqPage(v,now,3),'내 요청(25건)');check(V.reqPage({rq:[]},now,0),'내 요청(없음)');
  V.DEMO.steps.forEach((_,i)=>check(V.stepPage(i),'체크리스트 '+(i+1)));
  check(V.popupPage([{id:'a',s:'new',h:long,x:'긴 요청 내용 '.repeat(40)},{id:'b',s:'doing',h:'테스트의원B'}]),'새 요청 팝업');
  eq(V.newRequests([{id:'a',s:'new'},{id:'b',s:'doing'},{id:'c',s:'done'},{s:'new'}],['b']).map(r=>r.id),['a'],'새 요청 = 처음 보는 id·완료 아님');
  eq(V.popupPage([{id:'a',h:'테스트병원A',x:'부품 회신'},{id:'b'}]).textObject[0].content,'● 새 요청 2건 · 첫 번째(나머지는 내 요청에서)','팝업 제목(건수)');
  { const m=G('main.js');
    eq(/Array\.isArray\(seen\) \? newRequests\(rq, seen\) : \[\]/.test(m),true,'처음(본 목록 없음)에는 울리지 않고 기준만 저장');
    eq(/\.slice\(0, 50\)/.test(m)&&/SEEN_KEY = 'fsp-g2-seen'/.test(m),true,'본 요청 id 는 Even 앱 저장소에 최근 50개');
    eq(/POPUP_MS = 6000/.test(m)&&/if\(popupOn && isInput\(ev\)\)\{ closePopup\(\); return; \}/.test(m)&&/화면 전환/.test(m),true,'6초 뒤 또는 누르기·밀기로 닫힘(화면 전환 신호는 무시)'); }
  const BV={week:Array.from({length:7},(_,i)=>({day:'12/'+(28+i)+'(월)',ev:[{c:'설치',h:long,d:'XN-1000'},{c:'평가',h:'테스트의원B',d:'CS-2500'}],wk:['교육 신규 장비(오후)']})),team:{inst:7,off:1,scope:'우리 팀'},
    voc:{month:'12월(진행 중)',lowMax:3,fsg:{avg:4.6,n:231,low:6},prev:{avg:4.4},teams:[{t:'WEST',avg:4.7,n:60,low:2},{t:'EAST',avg:4.5,n:55,low:3},{t:'CENTRAL',avg:4.6,n:58,low:0},{t:'SOUTH',avg:null,n:0,low:0}],lows:[{h:long,t:'EAST',s:3},{h:'테스트병원G',t:'WEST',s:2}]},
    kpi:{label:'2026년 11월',plabel:'2026년 1~11월',at:now,fsg:{ftfr:88,rev:4.5,mttr:95,sc:11.8,scP:11.5},tg:{ftfr:90,rev:4,mttr:90},units:[{s:'WEST',sc:12.1},{s:'EAST',sc:11.3},{s:'대전',sc:12.6},{s:'광주',sc:10.9},{s:'부산',sc:11.7},{s:'대구',sc:12.2}]}};
  check(V.weekPage(BV),'이번 주(7일·긴 이름)');check(V.weekPage({}),'이번 주(빈 주)');
  check(V.vocPage(BV),'만족도');check(V.vocPage({}),'만족도(자료 없음)');
  check(V.kpiPage(BV),'KPI');check(V.kpiPage({}),'KPI(아직 안 올라옴)');
  eq(V.weekRows(BV).length,20,'이번 주 목록은 20줄까지(목록 제한)');
  eq(V.kpiPage(BV).textObject.map(t=>t.content).join('|').match(/(달성|미달)/g),['미달','미달','미달'],'달성 판정: FTFR 목표 이상·재방문율·MTTR 목표 이하(포털과 같은 방향)');
  eq(V.vocPage(BV).textObject[1].content.includes('▲0.2'),true,'만족도 FSG 지난달 대비 ▲▼');
  { const tx=p=>p.textObject.map(t=>t.content).join('|');
    eq(/(^|\|)나 |우리 팀|내 점수|보정 지수|처리 \d+건/.test(tx(V.vocPage(BV))+tx(V.kpiPage(BV))+tx(V.vocChartPage({...BV,voc:{...BV.voc,trend:[{m:'12월',fsg:4.6,low:6,lm:3}]}}))+tx(V.kpiChartPage(BV))),false,'만족도·KPI 화면에 개인·우리 팀 숫자 없음(FSG 전체 관리용)');
    eq(/평균 WEST 4\.7 · EAST 4\.5 · CENT 4\.6 · SOUT –/.test(tx(V.vocPage(BV)))&&/저점수 WEST 2 · EAST 3/.test(tx(V.vocPage(BV))),true,'만족도 팀별 평균·저점수(응답 없는 팀은 –)');
    eq(/사무소별 WEST 12\.1 · EAST 11\.3 · 대전 12\.6/.test(tx(V.kpiPage(BV))),true,'KPI 사무소별 1인당 점수');
    eq(/2026년 11월 FTFR/.test(tx(V.kpiPage(BV)))&&/2026년 1~11월 1인당 점수 11\.8 ▲0\.3/.test(tx(V.kpiPage(BV))),true,'KPI 지표 기간과 1인당 점수 기간을 줄마다 따로'); }
  { const tx=p=>p.textObject.map(t=>t.content).join('|');
    eq(/0건|응답 0|저점수 없음/.test(tx(V.vocPage({voc:null})))||/처리 0건/.test(tx(V.kpiPage({kpi:null}))),false,'자료 없음은 0건이 아니라 안내로(만족도·KPI)');
    eq(/불러오지 못했습니다/.test(tx(V.vocPage({voc:null})))&&/아직 올라온 KPI 가 없습니다/.test(tx(V.kpiPage({kpi:null}))),true,'자료 없음 안내 문구');
    eq(/FTFR 89\.6% \(목표 90\) 미달/.test(tx(V.kpiPage({kpi:{fsg:{ftfr:89.6},tg:{ftfr:90}}}))),true,'소수 한 자리(89.6 → 미달과 일치)');
    eq(/2점 이하/.test(tx(V.vocPage({voc:{month:'10월',lowMax:2,fsg:{n:1}}}))),true,'저점수 기준은 그 달 기준(11월 전 = 2점)');
    eq(/응답 아직 없음/.test(tx(V.vocPage({voc:{month:'12월',fsg:{n:0}}}))),true,'응답 0건이면 「저점수 없음」 대신 「응답 아직 없음」'); }
  check(V.menuPage(),'앱 메뉴(길게 누르기)');
  eq(V.menuPage().listObject[0].itemContainer.itemName,V.MENU.map(m=>m.itemName),'앱 메뉴 항목 = 안경 메뉴와 같음');
  { const m=G('main.js');
    eq(/type === OsEventTypeList\.LONG_PRESS_EVENT\)\{ if\(screen !== 'menu' && screen !== 'pair'\)\{ back = screen; screen = 'menu'; draw\(\); \}/.test(m),true,'길게 누르기 → 앱이 메뉴 화면을 띄움(실기기는 신호만 보냄)');
    eq(/DOUBLE_CLICK_EVENT\) return goBack\(\)/.test(m)&&/screen === 'today' \|\| screen === 'pair'\) return quit\(\)/.test(m)&&/shutDownPageContainer\(0\)/.test(m),true,'두 번 누르기 → 뒤로 가기(「오늘」에서는 앱 종료)');
    { const oe=m.slice(m.indexOf('function onEvent('));
      eq(oe.indexOf('return goBack()')<oe.indexOf('if(popupOn && isInput(ev))'),true,'두 번 누르기(뒤로)가 팝업 처리보다 먼저 — 팝업이면 닫기'); }
    eq(/else if\(id === 4\)\{ if\(screen === 'menu'\) screen = back; refresh\(\); \}/.test(m),true,'새로 고침은 앱 메뉴에서만 이전 화면으로, 그 밖에는 지금 화면 유지');
    eq(/const m = MENU\[ev\.listEvent\.currentSelectItemIndex \|\| 0\]; if\(m\) go\(m\.itemID\)/.test(m),true,'메뉴에서 누르면 그 화면으로'); }
  { const VT={...BV,voc:{...BV.voc,lowMax:3,trend:[{m:'7월',fsg:4.5,low:1,lm:2},{m:'12월',fsg:4.6,low:2,lm:3}]}};
    check(V.weekChartPage(VT),'그래프: 이번 주');check(V.vocChartPage(VT),'그래프: 만족도');check(V.kpiChartPage(VT),'그래프: KPI');
    check(V.vocChartPage({voc:{month:'1월',me:{}}}),'그래프: 만족도(추이 없음 → 글자 화면)');check(V.kpiChartPage({kpi:null}),'그래프: KPI(자료 없음 → 안내)');
    const ids=sc=>V.chartsFor(sc,VT).map(g=>g.id+':'+g.name).join(), imgs=p=>(p.imageObject||[]).map(c=>c.containerID+':'+c.containerName).join();
    eq([ids('week')===imgs(V.weekChartPage(VT)),ids('voc')===imgs(V.vocChartPage(VT)),ids('kpi')===imgs(V.kpiChartPage(VT))],[true,true,true],'그릴 그래프 = 화면의 이미지 상자(id·이름 일치)');
    eq(V.chartsFor('voc',VT).every(g=>g.o.w<=288&&g.o.h<=144),true,'그래프 크기 288×144 이하');
    eq(V.chartsFor('voc',VT)[1].o.title,'FSG 저점수 건수(그 달 기준)','저점수 기준이 달마다 다르면 「그 달 기준」');
    eq(V.chartsFor('kpi',VT).map(g=>g.name),['kgoal','kunit'],'KPI 그래프 = FSG 목표 대비·사무소별 1인당 점수');
    eq(V.chartsFor('kpi',VT)[0].o.items.map(i=>[i.label,i.good]),[['FTFR','high'],['재방문율','low'],['MTTR','low']],'목표 대비 방향(FTFR 높을수록, 재방문율·MTTR 낮을수록)');
    eq(V.chartsFor('voc',{voc:{month:'1월',me:{}}}).length+V.chartsFor('kpi',{kpi:null}).length,0,'자료 없으면 그래프 없음');
    { const C=await import(path.join(__dirname,'..','g2','chart.js'));
      const low={...VT,voc:{...VT.voc,trend:[{m:'11월',fsg:3.0,low:3,lm:3},{m:'12월',fsg:4.6,low:0,lm:3}]}}, o=V.chartsFor('voc',low)[0].o, [mn,mx]=C.chartRange(o);
      const Y=v=>136-(v-mn)/(mx-mn)*(136-22);
      eq([mn<3.0,mx>=5,Y(3.0)<=136&&Y(3.0)>=22],[true,true,true],'FSG 평균 3.0 도 그림 안(아래 눈금이 값보다 낮게)');
      eq(C.chartRange({bars:[2.1],min:3.5,max:5})[0]<=2.1,true,'정한 아래 눈금보다 낮은 값이 오면 범위를 넓힘');
      eq(C.chartRange({bars:[0,0],min:0})[1]>0,true,'값이 모두 0 이어도 범위 0 이 아님'); }
    { const m=G('main.js'), sc=m.slice(m.indexOf('async function showCharts('),m.indexOf('function draw('));
      eq(/bytes = await pngBytes\(c\);\s*if\(gen !== drawGen\) return;/.test(sc)&&/const gen = \+\+drawGen/.test(m),true,'PNG 를 만든 뒤에 화면 세대를 다시 확인하고 보냄(화면이 바뀌면 예전 그래프 버림)');
      eq(/x\.fillRect\(px - 5, py - 5, 10, 10\); x\.fillStyle = G\.fg; x\.fillRect\(px - 3, py - 3, 6, 6\)/.test(G('chart.js')),true,'점선 값마다 검은 테두리 네모(막대 위에서도·한 달치도 보임)'); }
    eq(/'chart\.js'/.test(G('build.js')),true,'꾸러미에 chart.js 포함');
    eq(/c\.toBlob\(r, 'image\/png'\)/.test(G('chart.js'))&&/updateImageRawData\(\{containerID:g\.id/.test(G('main.js')),true,'캔버스 → PNG → 이미지 상자'); }
  eq(V.MENU.length<=10&&V.MENU.map(m=>m.itemID).sort().join()==='1,2,3,4,5,6,7',true,'메뉴 7개(10개 이하)');
  eq(V.todayRows({}),['오늘 등록된 내 일정이 없습니다'],'일정 없는 날 문구');
  eq(V.todayRows({ev:[{c:'설치',h:'테스트병원A',d:'XN-1000'}],wk:['야간']}),['설치  XN-1000  테스트병원A','근무  야간'],'오늘 줄 = 종류·장비·거래처명, 근무');
  eq(V.stepPage(99).textObject.find(c=>c.containerName==='pos').content,'7 / 7','체크리스트 범위 밖은 끝 단계');
  eq(V.stepPage(0).textObject.some(c=>/시험용 가짜 절차/.test(c.content)),true,'체크리스트는 시험용이라고 표시');
  eq(V.fit('가'.repeat(40),1e9,63).length<=21,true,'목록 항목은 63바이트(한글 약 20자)에서 자름');
  /* 공식 글꼴 측정(pretext) 기준 한글 18px — 내 폭 계산은 그보다 크게(넘치지 않게) */
  eq(V.textWidth('오늘 일정 3건')>=113&&V.textWidth('09:30 설치 XN-1000 (A병원)')>=246,true,'폭 계산이 공식 측정값 이상');
  eq(V.ago(now-7200e3,now),'2시간','지난 시간 표시');
  /* 접속 주소·권한 */
  const main=G('main.js'), html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  eq(/export const NOTIFY_URL = '([^']+)'/.exec(main)[1],/const NOTIFY_URL="([^"]+)"/.exec(html)[1],'안경 앱 서버 주소 = 포털 알림 서버와 같음');
  const app=JSON.parse(G('app.json'));
  eq([app.package_id,app.entrypoint,app.min_sdk_version,app.supported_languages],['com.fsportal.today','index.html','0.0.16',['ko']],'app.json 기본 항목');
  eq(app.permissions.map(p=>p.name),['network'],'권한은 네트워크 하나(마이크·카메라·위치 없음)');
  eq(app.permissions[0].whitelist,['https://script.google.com','https://script.googleusercontent.com'],'접속 허용 = 알림 서버(Apps Script)만');
  eq(/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/.test(app.package_id)&&app.name.length<=20,true,'package_id·이름 형식');
  const types=[...main.matchAll(/type:'(\w+)'/g)].map(m=>m[1]).sort();
  eq([...new Set(types)],['g2claim','g2code','g2view'],'안경 앱이 부르는 서버 기능은 g2code·g2claim·g2view 뿐');
  eq(/firebase|idToken|localStorage\.|indexedDB/i.test(main.replace(/^\s*\/\/.*$/mg,'')),false,'Firebase·포털 로그인·브라우저 저장소를 쓰지 않음(토큰은 Even 앱 저장소)');
  eq(/setLocalStorage\(TOK_KEY/.test(main)&&/REFRESH_MS = 10 \* 60 \* 1000/.test(main),true,'토큰은 Even 앱 저장소, 10분마다 새로 고침');
  { const pr=main.slice(main.indexOf('async function pair('),main.indexOf('function onEvent('));
    eq(/setInterval/.test(pr),false,'연결 확인은 겹치지 않게(setInterval 안 씀)');
    eq(/pairing = setTimeout\(tick, 3000\)/.test(pr)&&/gen !== pairGen/.test(pr)&&/const gen = \+\+pairGen/.test(pr),true,'응답 뒤 다음 확인 예약 + 연결 세대로 오래된 응답 무시'); }
  eq(/const gen = \+\+refGen/.test(main)&&(main.match(/gen !== refGen/g)||[]).length>=4&&/checkNew\(j\.nw \|\| j\.rq\)/.test(main),true,'겹친 새로 고침은 마지막 것만 반영 · 팝업 감지는 nw(8건 제한과 따로)');
  eq(JSON.parse(G('package.json')).dependencies['@evenrealities/even_hub_sdk'],'0.0.16','SDK 버전 고정');
  eq(fs.existsSync(path.join(__dirname,'..','g2','package-lock.json')),true,'잠금 파일 있음(자동 업로드가 같은 버전 설치)');
  /* 자동 업로드 작업 */
  const wf=fs.readFileSync(path.join(__dirname,'..','.github','workflows','g2-upload.yml'),'utf8');
  eq(/pull_request/.test(wf),false,'업로드는 PR 에서 돌지 않음(비밀값 보호)');
  eq(/branches: \[main\]/.test(wf)&&/paths:[\s\S]*'g2\/\*\*'/.test(wf),true,'main 에 g2/ 가 바뀌어 올라갈 때만');
  eq(/--password-stdin/.test(wf)&&!/--password [^-]/.test(wf),true,'비밀번호는 표준 입력으로만(명령줄·로그에 남기지 않음)');
  eq(/persist-credentials: false/.test(wf)&&/permissions:\s*\n\s*contents: read/.test(wf),true,'읽기 권한·자격 증명 저장 안 함');
  eq(/rc=0; npx evenhub upload [^\n]*\|\| rc=\$\?/.test(wf),true,'업로드 실패 코드를 받아 처리(bash -e 에서 멈추지 않음 — 처음엔 3 → 새로 만들기)');
  eq(/promote "\$VER" --to beta/.test(wf),true,'베타 채널로만 올림(공개 출시는 사람이 포털에서)');
  if(fail){console.log('\ng2_app: 실패 '+fail);process.exit(1);}
  console.log('\ng2_app: 통과');
})().catch(e=>{console.error(e);process.exit(1);});
