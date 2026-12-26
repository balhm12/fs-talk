// 380: G2 안경 시범판 서버 — 연결(코드·짝 비밀값·토큰)·요약(거래처명 O, 전화번호 X)·해제 (가명 데이터, 네트워크 없음)
// node tests/g2.js
const crypto=require('crypto');
const src=require('fs').readFileSync(__dirname+'/../apps-script/notify.gs','utf8');
const pick=n=>{const i=src.indexOf('function '+n+'(');if(i<0)throw new Error('없음: '+n);let d=0,j=src.indexOf('{',i);for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'&&!--d)break;}return src.slice(i,j+1);};
const cst=n=>{const m=new RegExp('^const '+n+' = [^\\n]*;','m').exec(src);if(!m)throw new Error('없음: '+n);return m[0].replace(/^const /,'var ');};
let fail=0;const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b)){fail++;console.log('✗',m,'\n  got',JSON.stringify(a),'\n  exp',JSON.stringify(b));}else console.log('✓',m);};

/* Apps Script 흉내 */
const CACHE={};
const CacheService={getScriptCache:()=>({get:k=>CACHE[k]===undefined?null:CACHE[k],put:(k,v)=>{CACHE[k]=v;},remove:k=>{delete CACHE[k];}})};
const Utilities={DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},
  computeDigest:(a,s)=>[...crypto.createHash('sha256').update(String(s),'utf8').digest()].map(b=>b>127?b-256:b),
  getUuid:()=>crypto.randomUUID(),
  formatDate:(d,tz,f)=>{const k=new Date(d.getTime()+9*3600e3);const p=n=>String(n).padStart(2,'0');
    return f.replace('yyyy',k.getUTCFullYear()).replace('MM',p(k.getUTCMonth()+1)).replace('dd',p(k.getUTCDate())).replace(/\bM\b/,k.getUTCMonth()+1).replace(/\bd\b/,k.getUTCDate()).replace(/^u$/,String(k.getUTCDay()||7));}};
const NOTIFY_VER='test';
let DB={}; const at=p=>p.split('/').reduce((o,k)=>o==null?undefined:o[decodeURIComponent(k)],DB);
const setAt=(p,v)=>{const ks=p.split('/').map(decodeURIComponent);let o=DB;ks.slice(0,-1).forEach(k=>{o=o[k]=o[k]&&typeof o[k]==='object'?o[k]:{};});if(v===null)delete o[ks.at(-1)];else o[ks.at(-1)]=v;};
const db_=p=>{const v=at(p);return v===undefined?null:JSON.parse(JSON.stringify(v));};
const dbPut_=(p,v)=>setAt(p,JSON.parse(JSON.stringify(v)));
const dbPatch_=(p,v)=>Object.keys(v).forEach(k=>setAt(p+'/'+k,v[k]));
const dbDelete_=p=>setAt(p,null);
const dbQuery_=p=>db_(p)||{};
const TOK={'tok-adm':'u-adm','tok-staff':'u-staff'};
const verifyUser_=t=>TOK[t]||null;
/* 일정표 흉내 */
const today=Utilities.formatDate(new Date(),'','yyyy-MM-dd'), tom=Utilities.formatDate(new Date(Date.now()+864e5),'','yyyy-MM-dd');
const SCH={['work-schedule/fss/'+today+'/'+encodeURIComponent('테스트1')]:{am1:'교육:신규 장비',am2:'교육:신규 장비',pm1:'교육:신규 장비',pm2:'교육:신규 장비'},
  ['work-schedule/fss/'+tom+'/'+encodeURIComponent('테스트1')]:{night:'야간',am1:'ON'}, 'work-schedule/teamRoster':{fss:{a:{name:'테스트1',nickname:'Tess'}}}};
let schCalls=[]; const schGet_=p=>{schCalls.push(p);return SCH[p]===undefined?null:SCH[p];};
const schEvents_=()=>[
  {id:'a',category:'install',start:today,end:today,title:'테스트병원A',device:'XN-1000',assignee:'테스트1'},
  {id:'b',category:'evaluation',start:today,end:tom,title:'테스트의원B 02-123-4567',device:'CS-2500',assignee:'Tess, 테스트9'},
  {id:'c',category:'install',start:today,end:today,title:'남의 일정',device:'UF-5000',assignee:'테스트9'},
  {id:'d',category:'holiday',start:today,end:today,title:'공휴일'}];
eval([cst('G2_PAIR_MS'),cst('SCH_TEAMS'),cst('SCH_CATK'),cst('G2_FIELD')].join('\n'));
eval(['g2Hash_','g2Secret_','g2Hit_','g2Admin_','g2PersonOk_','g2Phone_','g2Code_','g2Link_','g2Claim_','g2Devs_','g2Work_','g2View_','g2TeamKey_','g2Week_','g2VocLowMax_','g2VocLow_','g2Voc_','g2Kpi_','schLabels_','schKey_','schNick_','schMine_','evOn_'].map(pick).join('\n'));

const reset=()=>{for(const k in CACHE)delete CACHE[k];DB={talk:{users:{'u-adm':{name:'테스트1',team:'FSS Team',status:'approved'},'u-staff':{name:'테스트2',team:'FS WEST',status:'approved'}},admins:{'u-adm':true},
  slack:{req:{
    r1:{at:Date.now()-3600e3,st:'doing',who:'테스트1',whoAt:Date.now()-7200e3,f:{hosp:'테스트병원A',req:'부품 회신 부탁 010-1234-5678 로 연락'}},
    r2:{at:Date.now()-1800e3,st:'new',mention:'테스트1',f:{hosp:'테스트의원B',sym:'야간 점검 요청'}},
    r3:{at:Date.now()-5*864e5,st:'done',who:'테스트1',doneAt:Date.now()-3*864e5,f:{hosp:'예전 건'}},
    r4:{at:Date.now()-600e3,st:'doing',who:'테스트9',f:{hosp:'남의 요청'}}}}}};};

/* 1) 연결 흐름 */
reset();
const c=g2Code_({});
eq([c.ok,/^\d{6}$/.test(c.code),/^[0-9a-f]{64}$/.test(c.pid)],[true,true,true],'안경: 6자리 코드 + 짝 비밀값(64자) 받음');
eq(JSON.stringify(DB.talk.g2pair[c.code]).includes(c.pid),false,'DB에는 짝 비밀값 원문을 두지 않음(해시만)');
eq(g2Claim_({code:c.code,pid:c.pid}),{ok:true,wait:true,ver:'test'},'포털에서 넣기 전에는 기다림');
eq(g2Claim_({code:c.code,pid:'0'.repeat(64)}).err,'expired','짝 비밀값이 다르면 거절(코드만 알아서는 토큰 못 받음)');
eq(g2Link_({idToken:'tok-staff',code:c.code}).ok,false,'관리자가 아니면 연결 못 함');
eq(g2Link_({idToken:'nope',code:c.code}).err,'auth','로그인 안 된 요청 거절');
eq(g2Link_({idToken:'tok-adm',code:'000000'}).ok,false,'없는 코드 거절');
eq(g2Link_({idToken:'tok-adm',code:c.code}).ok,true,'관리자가 안경 코드를 넣으면 연결');
eq(g2Link_({idToken:'tok-adm',code:c.code}).ok,false,'이미 쓴 코드는 다시 못 씀');
const k=g2Claim_({code:c.code,pid:c.pid,ua:'G2 test'});
eq([k.ok,/^[0-9a-f]{64}$/.test(k.token),k.name],[true,true,'테스트1'],'안경: 토큰 한 번 발급');
eq(DB.talk.g2pair[c.code],undefined,'발급하면 코드 삭제');
eq(g2Claim_({code:c.code,pid:c.pid}).err,'expired','같은 코드로 두 번째 토큰 없음');
const devs=Object.keys(DB.talk.g2dev);
eq([devs.length,devs[0]===crypto.createHash('sha256').update(k.token).digest('hex'),JSON.stringify(DB.talk.g2dev).includes(k.token)],[1,true,false],'DB에는 토큰 해시만 저장');
eq(Math.round((DB.talk.g2dev[devs[0]].exp-Date.now())/864e5),30,'토큰 30일');

/* 2) 요약 */
schCalls=[];
const v=g2View_({token:k.token});
eq(v.ok,true,'요약 받음');
eq(v.ev,[{c:'설치',h:'테스트병원A',d:'XN-1000'},{c:'평가',h:'테스트의원B ☎',d:'CS-2500'}],'오늘 내 일정만(이름·별명 담당), 거래처명 표시, 전화번호 지움, 공휴일·남의 일정 제외');
eq(v.ev1,[{c:'평가',h:'테스트의원B ☎',d:'CS-2500'}],'내일 일정');
eq([v.wk,v.wk1],[['교육 신규 장비'],['야간']],'근무일정 칸(오늘 교육, 내일 야간)');
eq(schCalls.filter(p=>/^work-schedule\/(west|east|central|south|fsom)\//.test(p)).length,0,'근무일정은 내 팀(fss) 칸만 읽음');
eq(v.rq.map(r=>[r.s,r.h,r.x]),[['doing','테스트병원A','부품 회신 부탁 ☎ 로 연락'],['new','테스트의원B','야간 점검 요청']],'내 Slack 요청(담당·멘션)만, 진행 먼저, 지난 완료·남의 요청 제외, 전화번호 지움');
eq(JSON.stringify(v).includes('010-1234'),false,'응답 어디에도 전화번호 없음');
eq(v.rq.map(r=>r.id),['r1','r2'],'요청마다 id(새 요청 팝업용 — DB 키)');
eq(['msgs','text','comment'].some(w=>Object.keys(v).includes(w)),false,'대화 내용 없음(KPI·만족도는 380-2 사용자 요청으로 요약만 포함)');
eq(typeof DB.talk.g2dev[devs[0]].last,'number','마지막 사용 시각 기록');
eq(g2View_({token:'f'.repeat(64)}).err,'relink','모르는 토큰 거절');
eq(g2View_({token:'xyz'}).err,'relink','형식이 틀린 토큰 거절');

/* 3) 관리자 해제·만료 → 토큰 무효 */
DB.talk.admins['u-adm']=false;
eq(g2View_({token:k.token}).err,'relink','관리자 권한이 빠지면 바로 무효');
eq(DB.talk.g2dev&&DB.talk.g2dev[devs[0]],undefined,'무효 토큰은 지움');

/* 4) 목록·해제 */
reset();
const c2=g2Code_({});g2Link_({idToken:'tok-adm',code:c2.code});const k2=g2Claim_({code:c2.code,pid:c2.pid});
const L=g2Devs_({idToken:'tok-adm'});
eq([L.ok,L.list.length,L.list[0].id.length],[true,1,12],'내 G2 목록(앞 12자 id)');
eq(g2Devs_({idToken:'tok-staff'}).ok,false,'관리자 아니면 목록 못 봄');
eq(g2Devs_({idToken:'tok-adm',op:'revoke',id:L.list[0].id}).removed,1,'해제');
eq(g2View_({token:k2.token}).err,'relink','해제한 토큰은 요약 못 받음');

/* 5) 만료·남용 막기 */
reset();
const c3=g2Code_({});DB.talk.g2pair[c3.code].exp=Date.now()-1;
eq(g2Link_({idToken:'tok-adm',code:c3.code}).ok,false,'5분 지난 코드 거절');
eq(g2Claim_({code:c3.code,pid:c3.pid}).err,'expired','5분 지난 코드는 지움');
reset();let lim=0;for(let i=0;i<25;i++)if(g2Code_({}).ok)lim++;
eq(lim,20,'코드 만들기는 10분에 20번까지');
eq(Object.keys(DB.talk.g2pair).length<=20,true,'쓰지 않은 코드가 쌓이지 않음');
reset();const c4=g2Code_({});let lk=0;for(let i=0;i<7;i++)if(g2Link_({idToken:'tok-adm',code:'1'+String(i).padStart(5,'0')}).err!=='시도가 너무 많습니다. 10분 뒤 다시 해 주세요')lk++;
eq(lk,5,'코드 넣기는 10분에 5번까지');

/* 6) 연결 경로·규칙·버전 */
['g2code','g2claim','g2view','g2link','g2devs'].forEach(t=>eq(src.includes("req.type === '"+t+"'"),true,'doPost 경로 '+t));
const rules=JSON.parse(require('fs').readFileSync(__dirname+'/../database.rules.json','utf8')).rules;
eq([rules['.read'],rules['.write'],rules.talk.g2pair,rules.talk.g2dev],[false,false,undefined,undefined],'g2pair·g2dev 는 규칙이 없어 화면에서 읽기·쓰기 불가(서버만)');
eq(/^const NOTIFY_VER = 'v1(0[4-9]|[1-9]\d)';/m.test(src),true,'서버 버전 v104 이상');

/* 7) 근무 칸 해석을 함수로 뺀 것 — 예전 schDay_ 결과와 같음 */
{
  const e={night:'야간:x',weekend:'전화',am1:'오전휴가',am2:'회의:팀장회의',pm1:'DP',pm2:'DP'};
  eq(schLabels_(e),['야간','전화대기','오전휴가','회의 팀장회의(오전)','DP(오후)'],'근무 칸 → 문구(야간·전화대기·반차·반나절 일정)');
  eq(schLabels_(null),[],'빈 칸');
  eq(/schLabels_\(e\)\.forEach\(function\(s\)\{ add\(nm, s\); \}\)/.test(pick('schDay_')),true,'schDay_ 가 같은 함수를 씀');
  eq(/const mine = function\(e, name\)\{ return schMine_\(e, name, nick\); \};/.test(src),true,'아침 브리핑도 같은 담당 판별');
}

/* 8) Codex 검토(PR #205) 반영 */
{
  const P=['010-1234-5678','02-123-4567','031)123-4567','+82-10-0000-0000','+82 10 1234 5678','+821012345678','+82(0)10-1234-5678','82-2-123-4567','1588-1234','01012345678'];
  eq(P.map(g2Phone_),P.map(()=>'☎'),'전화번호 형식 모두 지움(국내·국제 +82·대표번호)');
  const N=['XN-1000','CS-2500','2026-12-28','UF-5000 #12','A병원 3층','10:30','SN 20231234567'];
  eq(N.map(g2Phone_),N,'장비명·날짜·시각·일련번호는 그대로');
  reset();
  const c=g2Code_({});g2Link_({idToken:'tok-adm',code:c.code});DB.talk.g2pair[c.code].exp=Date.now()-1;
  eq(g2Claim_({code:c.code,pid:c.pid}).err,'expired','연결된 코드라도 5분 지나면 토큰 없음');
  eq(DB.talk.g2pair[c.code],undefined,'만료된 연결 코드는 지움');
  reset();
  const real=Date.now;let t=real();Date.now=()=>t;
  let n=0;for(let i=0;i<50;i++){ if(g2Hit_('x',40,600)) n++; t+=60e3; }
  Date.now=real;
  eq(n,50,'1분에 한 번씩이면 계속 허용(10분 고정 구간 — 요청마다 만료를 늘리지 않음)');
  let m=0;for(let i=0;i<45;i++) if(g2Hit_('y',40,600)) m++;
  eq(m,40,'한 구간 안에서는 40번까지');
  reset();
  SCH['work-schedule/fss/'+today+'/'+encodeURIComponent('테스트1')]={am1:'회의:거래처 010-9999-8888',am2:'회의:거래처 010-9999-8888'};
  const c2=g2Code_({});g2Link_({idToken:'tok-adm',code:c2.code});const k2=g2Claim_({code:c2.code,pid:c2.pid});
  const v2=g2View_({token:k2.token});
  eq(JSON.stringify(v2).includes('9999'),false,'근무 칸 자유 입력의 전화번호도 지움');
  eq(v2.wk,['회의 거래처 ☎(오전)'],'근무 문구는 남기고 번호만 ☎');
}

/* 9) Codex 재검토(204a453) 반영 — 팝업 감지는 화면 8건 제한과 따로 */
{
  reset();
  for(let i=0;i<10;i++) DB.talk.slack.req['d'+i]={at:Date.now()-(20+i)*60e3,st:'doing',who:'테스트1',f:{hosp:'진행'+i}};
  DB.talk.slack.req.zz={at:Date.now()-60e3,st:'new',mention:'테스트1',f:{hosp:'테스트병원N',req:'새 요청'}};
  const c=g2Code_({});g2Link_({idToken:'tok-adm',code:c.code});const k=g2Claim_({code:c.code,pid:c.pid});
  const v=g2View_({token:k.token});
  eq(v.rq.length,8,'화면 목록은 8건');
  eq(v.rq.some(r=>r.id==='zz'),false,'진행이 많으면 화면 목록에는 새 요청이 안 들어갈 수 있음');
  eq(v.nw[0].id,'zz','팝업용 목록(nw)에는 최근 것부터 — 새 요청이 맨 앞');
  eq([v.nw.length<=30,v.nw.every(r=>r.s!=='done')],[true,true],'팝업용 목록은 완료 아닌 것 30건까지');
}

/* 10) 380-2 이번 주·만족도·KPI — 포털에 있는 자료를 그대로, 새로 계산하지 않음 */
{
  reset();
  const ym=today.slice(0,7), pmD=new Date(Date.now()-35*864e5), pym=Utilities.formatDate(pmD,'','yyyy-MM');
  SCH['voc-dashboard/data']={total:{[ym]:40},recs:[
    {month:ym,fsr:'테스트1',team:'FSS Team',org:'테스트병원A',ts:today+' 10:00',avg:5,q1:5,q2:5,q3:5,comment:'의견 원문은 보내지 않음'},
    {month:ym,fsr:'테스트1',team:'FSS Team',org:'테스트의원F 02-111-2222',ts:today+' 11:00',avg:3.67,q1:3,q2:4,q3:4,comment:'불만'},
    {month:ym,fsr:'테스트9',team:'FSS Team',org:'테스트병원H',ts:today,avg:4,q1:4,q2:4,q3:4},
    {month:ym,fsr:'테스트8',team:'FS WEST',org:'테스트병원I',ts:today,avg:2,q1:2,q2:2,q3:2},
    {month:ym,fsr:'테스트7',team:'FS EAST',org:'테스트병원J',ts:today,avg:5,q1:5,q2:5,q3:5},
    {month:pym,fsr:'테스트1',team:'FSS Team',org:'예전',ts:pym+'-10',avg:4,q1:4,q2:4,q3:4}]};
  DB.talk.kpime={'FSS Team_테스트1':{at:1,label:'2026년 11월',name:'테스트1',score:12.34,gi:104,total:58,rep:30,pm:18,ins:6,trank:3,tn:11,team:'FSS Team'}};
  DB.talk.kpisvc={at:2,label:'11월',plabelP:'1~11월',cur:{ftfr:92.1,rev:3.2,mttr:85.4,total:999},tg:{ftfr:90,rev:4,mttr:90},fsg:{sc:11.8,scP:11.5},
    teams:[{k:'FS WEST',s:'WEST',p:null,sc:12,rev:3,ftfr:91},{k:'FS CENTRAL',s:'CENTRAL',p:null,sc:11},{k:'FS CENTRAL 대전',s:'CENTRAL 대전',p:'FS CENTRAL',sc:12.5,rev:2.5,ftfr:93}]};
  const c=g2Code_({});g2Link_({idToken:'tok-adm',code:c.code});const k=g2Claim_({code:c.code,pid:c.pid});
  schCalls=[];const v=g2View_({token:k.token});
  eq(v.week.length,7,'이번 주 = 오늘부터 7일');
  eq(v.week[0].ev.map(e=>e.h),['테스트병원A','테스트의원B ☎'],'이번 주 첫날 = 오늘 내 일정');
  eq(v.week[1].wk,['야간'],'이번 주 둘째 날 근무 칸');
  eq([v.wk,v.wk1],[v.week[0].wk,v.week[1].wk],'오늘·내일 근무는 이번 주 값을 다시 씀');
  eq(schCalls.filter(p=>p.startsWith('work-schedule/fss/')&&p.includes(encodeURIComponent('테스트1'))).length,7,'근무 칸은 7일치 한 번씩만 읽음(오늘·내일 중복 없음)');
  eq(v.team.scope,'FSG','지원 팀은 FSG 전체 설치 건수');
  eq(v.voc.fsg,{avg:3.93,n:5,low:2},'만족도 FSG 전체: 평균·응답·저점수(세 문항 중 3점 이하)');
  eq(['me','team'].some(k=>k in v.voc),false,'만족도에 개인·우리 팀 숫자 없음(관리용 — 사용자 결정)');
  eq(v.voc.teams,[{t:'WEST',avg:2,n:1,low:1},{t:'EAST',avg:5,n:1,low:0},{t:'CENTRAL',avg:null,n:0,low:0},{t:'SOUTH',avg:null,n:0,low:0}],'팀별(현장 4팀) 평균·응답·저점수');
  eq(v.voc.prev.avg,4,'지난달 FSG 평균');
  eq(v.voc.trend.map(t=>[t.fsg,t.low]),[[4,0],[3.93,2]],'그래프용 월별 추이: FSG 평균·저점수');
  eq(v.voc.trend.every(t=>t.lm===3||t.lm===2),true,'추이마다 그 달 저점수 기준');
  eq(v.voc.lows,[{h:'테스트의원F ☎',t:'FSS Team',s:3},{h:'테스트병원I',t:'WEST',s:2}],'최근 저점수 = 거래처명·팀·점수(전화번호 지움, 직원 이름 없음)');
  eq(JSON.stringify(v.voc).includes('테스트8')||JSON.stringify(v.voc).includes('테스트1'),false,'만족도에 직원 이름 없음');
  eq(JSON.stringify(v).includes('의견 원문')||JSON.stringify(v).includes('불만'),false,'서술형 의견은 보내지 않음');
  eq(/^\d+월\(진행 중\)$/.test(v.voc.month),true,'이번 달은 「진행 중」 표시');
  eq('me' in v.kpi,false,'KPI 에 개인 숫자 없음(관리용)');
  eq(v.kpi.fsg,{ftfr:92.1,rev:3.2,mttr:85.4,sc:11.8,scP:11.5},'KPI FSG = kpisvc 그대로');
  eq(v.kpi.tg,{ftfr:90,rev:4,mttr:90},'KPI 목표');
  eq([v.kpi.label,v.kpi.plabel],['11월','1~11월'],'FSG 지표 기간·1인당 점수 기간을 따로');
  eq(v.kpi.units,[{s:'WEST',sc:12,rev:3,ftfr:91},{s:'대전',sc:12.5,rev:2.5,ftfr:93}],'사무소별 = 사무소로 나뉜 팀은 사무소(포털 KPI 카드 사무소 기준)');
  schCalls=[];g2View_({token:k.token});
  eq(schCalls.filter(p=>p==='voc-dashboard/data').length,0,'만족도는 15분 캐시(10분 새로 고침마다 다시 읽지 않음)');
  delete DB.talk.kpime;delete DB.talk.kpisvc;
  eq(g2View_({token:k.token}).kpi,null,'KPI 가 아직 안 올라왔으면 null');
  DB.talk.kpime={'FSS Team_테스트1':{score:99}};
  eq(g2View_({token:k.token}).kpi,null,'개인 KPI 만 있고 FSG 가 없으면 null(개인 값은 쓰지 않음)');
  eq(v.voc.lowMax,3,'만족도 저점수 기준(이번 달 = 3점)');
}
if(fail){console.log('\ng2: 실패 '+fail);process.exit(1);}
console.log('\ng2: 통과');
