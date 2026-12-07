// 338: ✅ 류 = 확인(그대로). 그 밖의 반응을 FS 명단에 있는 사람(엔지니어)이 달면 「처리 중」·담당 = 그 사람.
//  글쓴이 본인·명단 밖(CSO 상담사)의 ✅ 아닌 반응은 처리 중 아님(👀 는 예전처럼 처리 중)
const assert=require('assert');const t=require('./slack_pull.js');t.cache.at='tok';
const db=t.db,g=t.g,now=Date.now()/1000,N=Date.now(),CH='C0AT8RP3QDN';
const mk=(i,rx,user)=>{const ts=(now-600-i*60).toFixed(6);db.talk.slack.req['cso_dR'+i]={kind:'cso',ch:CH,ts,st:'new',at:N-600e3-i*6e4,t:'x',f:{hosp:'테스트반응병원'+i,eq:'XN-55'+i}};return {ts,user:user||'U3',text:'x',reactions:rx};};
db.talk.slack.req={};
t.hist[CH]=[
  mk(1,[{name:'+1',users:['U2']}]),                      // 엔지니어 👍 → 처리 중, 담당 테스트2
  mk(2,[{name:'+1',users:['U3']}]),                      // 상담사 👍 → 그대로 새 요청
  mk(3,[{name:'+1',users:['U2']}],'U2'),                 // 글쓴이 본인 → 그대로
  mk(4,[{name:'pray',users:['U3']},{name:'ok_hand',users:['U3','U2']}]), // 상담사 다음 엔지니어 → 엔지니어
  mk(5,[{name:'white_check_mark',users:['U2']}]),        // ✅ → 확인 완료(그대로)
];
g.slkSync_({});
const S=db.talk.slack.req;
assert(S.cso_dR1.st==='doing'&&S.cso_dR1.who==='테스트2'&&!S.cso_dR1.ack,'엔지니어 👍 = 처리 중 '+JSON.stringify(S.cso_dR1));
assert(S.cso_dR2.st==='new'&&!S.cso_dR2.who,'상담사 👍 는 그대로');
assert(S.cso_dR3.st==='new','글쓴이 본인 반응은 그대로');
assert(S.cso_dR4.st==='doing'&&S.cso_dR4.who==='테스트2','여러 사람 중 엔지니어가 담당');
assert(S.cso_dR5.ack&&S.cso_dR5.st==='done','✅ 는 그대로 확인 완료');
console.log('slack_any_reaction ok');
