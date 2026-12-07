// 337: 어떤 반응이든 FS 명단에 있는 사람(엔지니어)이 달면 「확인」. 글쓴이 본인·명단 밖(CSO 상담사)·봇 반응은 아님
const assert=require('assert');const t=require('./slack_pull.js');t.cache.at='tok';
const db=t.db,g=t.g,now=Date.now()/1000,N=Date.now(),CH='C0AT8RP3QDN';
const mk=(i,rx,user)=>{const ts=(now-600-i*60).toFixed(6);db.talk.slack.req['cso_dR'+i]={kind:'cso',ch:CH,ts,st:'new',at:N-600e3-i*6e4,t:'x',f:{hosp:'테스트반응병원'+i,eq:'XN-55'+i}};return {ts,user:user||'U3',text:'x',reactions:rx};};
db.talk.slack.req={};
t.hist[CH]=[
  mk(1,[{name:'+1',users:['U2']}]),                    // 엔지니어 👍 → 확인
  mk(2,[{name:'+1',users:['U3']}]),                    // 상담사 👍 → 아님
  mk(3,[{name:'eyes',users:['U2']}]),                   // 엔지니어 👀 → 확인
  mk(4,[{name:'+1',users:['U2']}],'U2'),               // 글쓴이 본인 반응 → 아님
  mk(5,[{name:'pray',users:['U3']},{name:'ok_hand',users:['U3','U2']}]), // 상담사 다음 엔지니어 → 엔지니어
  mk(6,[{name:'white_check_mark',users:['U3']}]),      // 명단 밖 ✅ → 아님
];
g.slkSync_({});
const S=db.talk.slack.req;
assert(S.cso_dR1.ack&&S.cso_dR1.ack.n==='테스트2'&&S.cso_dR1.st==='done','엔지니어 👍 = 확인 완료 '+JSON.stringify(S.cso_dR1));
assert(!S.cso_dR2.ack,'상담사 👍 는 확인 아님');
assert(S.cso_dR3.ack&&S.cso_dR3.ack.n==='테스트2','엔지니어 👀 도 확인');
assert(!S.cso_dR4.ack,'글쓴이 본인 반응은 확인 아님');
assert(S.cso_dR5.ack&&S.cso_dR5.ack.n==='테스트2','여러 사람 중 엔지니어를 접수자로');
assert(!S.cso_dR6.ack,'명단 밖 사람의 ✅ 도 확인 아님');
console.log('slack_any_reaction ok');
