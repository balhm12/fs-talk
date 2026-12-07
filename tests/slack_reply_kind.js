// 339: 엔지니어 댓글(스레드 답글)로 요청 상태 정하기 — 확인 = 확인 완료, 전화 처리 완료·종료 = 완료, 방문 예정 = 처리 중(방문 예정).
//  명단 밖 상담사 댓글·묻는 말·부탁은 아무것도 안 바꿈. 다시 열기 전 댓글로 다시 닫지 않음(thA)
const assert=require('assert');const t=require('./slack_pull.js');t.cache.at='tok';
const K=t.g.slkReplyKind_;
const cases={'확인했습니다':'ack','넵 확인':'ack','확인':'ack','전화 드렸습니다':'ack','접수했습니다':'ack',
 '전화로 처리 완료했습니다':'done','유선으로 안내 완료':'done','전화 처리 종료':'done','통화 후 해결됐습니다':'done','원격으로 조치 완료':'done','방문 없이 전화로 마무리했습니다':'done',
 '내일 방문 예정입니다':'plan','내일 오전 방문하겠습니다':'plan','11/9 방문 예정':'plan','전화 안내 완료했고 내일 방문 예정입니다':'plan',
 '확인 부탁드립니다':'','확인 후 연락드리겠습니다':'','확인해 보겠습니다':'','처리 완료됐나요?':'','아직 확인 안 됐습니다':'','전화 연결이 안 됐습니다':'','방문 예정이었으나 취소':'','제가 봅니다':'','방문 부탁드립니다':''};
for(const [s,e] of Object.entries(cases)) assert.strictEqual(K(s),e,s);
const db=t.db,g=t.g,now=Date.now()/1000,N=Date.now(),CH='C0AT8RP3QDN';
db.talk.slack.req={};t.hist[CH]=[];
const mk=(i,reps,st)=>{const ts=(now-900-i*60).toFixed(6),lr=(now-100-i).toFixed(6);
  db.talk.slack.req['cso_dK'+i]=Object.assign({kind:'cso',ch:CH,ts,st:'new',at:N-900e3-i*6e4,t:'x',f:{hosp:'테스트댓글병원'+i,eq:'XN-1'+i}},st||{});
  t.replies[CH+'|'+ts]=reps.map((r,j)=>({ts:(now-200-i+j).toFixed(6),user:r[0],text:r[1]}));
  t.hist[CH].push({ts,user:'U3',text:'x',reply_count:reps.length,latest_reply:lr});};
mk(1,[['U2','확인했습니다']]);
mk(2,[['U2','전화로 처리 완료했습니다']]);
mk(3,[['U2','내일 오전 방문 예정입니다']]);
mk(4,[['U3','확인했습니다']]);                                  // 상담사 → 그대로
mk(5,[['U2','확인 부탁드립니다']]);                              // 엔지니어지만 판단 없음 → 처리 중(338 과 같은 기준)
mk(6,[['U2','내일 방문 예정입니다']],{st:'done',ackDone:true,doneBy:'테스트2',ack:{n:'테스트2',at:N-5e5}}); // 확인 완료 뒤 방문 예정 → 다시 처리 중
mk(7,[['U2','확인했습니다']],{st:'doing',thA:N+1e6});           // 다시 열기 뒤(thA) 옛 댓글 → 그대로
g.slkSync_({});
const S=db.talk.slack.req;
assert(S.cso_dK1.st==='done'&&S.cso_dK1.ackDone&&S.cso_dK1.ack.th&&S.cso_dK1.ack.n==='테스트2','확인 댓글 = 확인 완료 '+JSON.stringify(S.cso_dK1));
assert(S.cso_dK2.st==='done'&&S.cso_dK2.thFin&&S.cso_dK2.doneBy==='테스트2'&&!S.cso_dK2.ackDone,'처리 완료 댓글 = 완료 '+JSON.stringify(S.cso_dK2));
assert(S.cso_dK3.st==='doing'&&S.cso_dK3.vp&&S.cso_dK3.who==='테스트2'&&S.cso_dK3.ack,'방문 예정 = 처리 중 '+JSON.stringify(S.cso_dK3));
assert(S.cso_dK4.st==='new'&&!S.cso_dK4.who,'상담사 댓글은 그대로 '+JSON.stringify(S.cso_dK4));
assert(S.cso_dK5.st==='doing'&&!S.cso_dK5.ack,'판단 없는 엔지니어 댓글 = 처리 중');
assert(S.cso_dK6.st==='doing'&&S.cso_dK6.vp&&!S.cso_dK6.ackDone,'확인 완료 뒤 방문 예정 = 다시 처리 중 '+JSON.stringify(S.cso_dK6));
assert(S.cso_dK7.st==='doing'&&!S.cso_dK7.ackDone,'다시 열기 전 댓글로 다시 닫지 않음');
console.log('slack_reply_kind ok');
