// 319: 부품 출고 신청의 Slack 스레드 답글 → 신청 기록(답글 보관 · 출고/보류 맞춤) — 포털·Slack 어느 쪽에서 처리해도
const assert=require('assert');const H=require('./slack_pull.js');const {g,db,hist,replies,sent,cache,calls}=H;cache.at='tok';
const CH='C0CKH9GLFJN',now=Date.now()/1000,day=86400,T=x=>x.toFixed(6);
const form=n=>'부품번호: '+n+'\n부품명: 테스트부품'+n+'\n수량: 1ea\n받는곳: 테스트병원\n담당자: 테스트1\n급송여부: x';
const a=T(now-300),b=T(now-240),c=T(now-180),d=T(now-10*day),e=T(now-8*day),f=T(now-7*day),h=T(now-150);
hist[CH]=[{ts:d,user:'U1',text:form(400),reply_count:1,latest_reply:T(now-9*day)},{ts:e,user:'U1',text:form(500)},{ts:f,user:'U1',text:form(600),reply_count:1,latest_reply:T(now-6*day)},
  {ts:a,user:'U1',text:form(100),reply_count:2,latest_reply:T(now-100)},{ts:b,user:'U1',text:form(200),reply_count:1,latest_reply:T(now-90)},{ts:c,user:'U1',text:form(300),reply_count:2,latest_reply:T(now-80)},{ts:h,user:'U1',text:form(700),reply_count:1,latest_reply:T(now-70)}];
replies[CH+'|'+h]=[{ts:T(now-70),user:'U2',text:'출고불가 (모든 부품이 외주창고로 출발함)'}];
replies[CH+'|'+a]=[{ts:T(now-120),user:'U2',text:'기처리됨'},{ts:T(now-100),user:'U1',text:'감사합니다!!'}];
replies[CH+'|'+b]=[{ts:T(now-90),user:'U2',text:'재고 없어서 12/10 입고 예정입니다'}];
replies[CH+'|'+c]=[{ts:T(now-85),user:'U1',text:'혹시 보냈나요?'},{ts:T(now-80),username:'테스트9 (FS Portal)',bot_id:'B1',text:'[출고] 테스트9'}];
replies[CH+'|'+f]=[{ts:T(now-6*day),user:'U2',text:'재고 없어 입고 후 보내드리겠습니다'}];
replies[CH+'|'+d]=[{ts:T(now-9*day),user:'U2',text:'택배 발송했습니다 CJ 1234'}];
const n0=sent.length;g.slackPull(true);
const P=db.talk.slack.parts,by=n=>Object.values(P).find(r=>r&&new RegExp('부품'+n).test(r.t));
const A=by(100),B=by(200),C=by(300),D=by(400),E=by(500),F=by(600),G=by(700);
assert(A.st==='ship'&&!A.doneAt&&A.src==='slack'&&A.shipBy==='테스트2'&&A.shipNote==='기처리됨'&&Object.keys(A.th).length===2,'329: 「기처리됨」(신청자 아닌 사람) → 출고(마지막 단계), 답글 2개 보관');
assert(G.st==='hold'&&G.holdWhy==='etc'&&/출고불가/.test(G.holdNote),'322: 「출고불가」 → 출고 보류(기타)');
assert(A.shipNote==='기처리됨','같은 종류 답글이 여럿이면 처음 답글');
assert(B.st==='hold'&&B.holdWhy==='stock'&&/입고 예정/.test(B.holdNote),'재고 없음·입고 예정 → 출고 보류');
assert((C.st||'new')==='new'&&Object.keys(C.th).length===1,'신청자 본인 답글은 판단 안 함 · 포털이 보낸 답글은 건너뜀');
assert(D.old&&D.st==='ship'&&D.chk==='ship'&&D.shipBy==='테스트2'&&/택배 발송/.test(D.shipNote)&&D.shipAt<Date.now()-8*864e5,'이전 자료: 출고(329 마지막 단계), 출고일·담당·메모를 실제 답글로');
assert(E.old&&E.st==='ship'&&E.chk==='none'&&/확인 안 됨/.test(E.shipNote),'이전 자료 · 답글 없음 → 출고 확인 안 됨');
assert(F.old&&F.st==='hold'&&F.chk==='hold'&&!F.shipAt&&!F.doneAt,'이전 자료 · 재고 답글 → 보류로 되돌림(아직 출고 안 됨)');
assert(sent.length===n0,'Slack 에서 읽기만 — 아무것도 보내지 않음');
const r0=calls.filter(u=>u.includes('conversations.replies')).length;g.slackPull(true);
assert(calls.filter(u=>u.includes('conversations.replies')).length===r0,'마지막 답글이 그대로면 다시 읽지 않음');
/* 포털에서 이미 출고·완료한 것은 Slack 답글로 바꾸지 않음 */
{const q=db.talk.slack.parts[Object.keys(P).find(k=>P[k]===B)];q.st='done';q.log=Object.assign(q.log||{},{[Date.now()+'_done']:{op:'done',n:'테스트오'}});}hist[CH].find(m=>m.ts===b).latest_reply=T(now-50);replies[CH+'|'+b].push({ts:T(now-50),user:'U2',text:'출고 완료했습니다'});
g.slackPull(true);assert(by(200).st==='done'&&Object.keys(by(200).th).length===2,'완료된 신청은 상태 그대로(답글만 추가)');
/* 323: 묻는 말·송장 요청은 판단 안 함, 「불가」가 처리 말보다 앞섬 */
const ask=T(now-60),no=T(now-55);hist[CH].push({ts:ask,user:'U1',text:form(800),reply_count:2,latest_reply:T(now-40)},{ts:no,user:'U1',text:form(900),reply_count:1,latest_reply:T(now-30)});
replies[CH+'|'+ask]=[{ts:T(now-45),user:'U3',text:'혹시 보냈나요?'},{ts:T(now-40),user:'U3',text:'송장 번호 알려주세요'}];
replies[CH+'|'+no]=[{ts:T(now-30),user:'U2',text:'재고 없어 출고불가 처리했습니다'}];
g.slackPull(true);
assert((by(800).st||'new')==='new'&&Object.keys(by(800).th).length===2,'묻는 말·송장 요청 → 그대로 새 신청(답글만 보관)');
assert(by(900).st==='hold'&&by(900).holdWhy==='stock','「출고불가 처리했습니다」 → 출고가 아니라 보류(재고 없음)');
/* 323: Slack 답글로만 정해진 출고가 잘못 읽은 것이면 다시 판단해 되돌림(포털에서 손댄 적 없을 때만) */
{const k800=Object.keys(P).find(k=>P[k]===by(800));Object.assign(db.talk.slack.parts[k800],{st:'ship',src:'slack',shipAt:1,shipBy:'테스트3',who:'테스트3',log:{['1_slack']:{op:'ship',s:'slack'}}});
 hist[CH].find(m=>m.ts===ask).latest_reply=T(now-20);replies[CH+'|'+ask].push({ts:T(now-20),user:'U3',text:'확인 부탁드립니다'});g.slackPull(true);
 const q=by(800);assert(q.st==='new'&&!q.shipAt&&!q.who&&!q.src,'잘못 읽은 Slack 출고 → 새 신청으로 되돌림');}
/* 323: 이전 자료 「출고 확인 안 됨」에 나중에 재고 답글 → 보류 */
hist[CH].find(m=>m.ts===e).reply_count=1;hist[CH].find(m=>m.ts===e).latest_reply=T(now-15);replies[CH+'|'+e]=[{ts:T(now-15),user:'U2',text:'품절이라 입고 대기 중입니다'}];
g.slackPull(true);assert(by(500).st==='hold'&&by(500).chk==='hold'&&!by(500).shipAt&&!by(500).doneAt,'이전 자료 확인 안 됨 → 나중 재고 답글로 보류');
/* 포털에서 처리한 신청은 앞으로만(Slack 묻는 말·되돌림 없음) */
{const k100=Object.keys(P).find(k=>P[k]===by(100));db.talk.slack.parts[k100].log[Date.now()+'_done']={op:'done',n:'테스트오'};db.talk.slack.parts[k100].st='done';
 hist[CH].find(m=>m.ts===a).latest_reply=T(now-10);replies[CH+'|'+a].push({ts:T(now-10),user:'U2',text:'재고 없음'});g.slackPull(true);assert(by(100).st==='done','포털에서 끝낸 것은 그대로');}
/* 326: 이미 들어온 신청 중 부품번호 없는 것 → 다시 읽을 때 신청 기록을 지우고 FSOM 방 글의 카드만 뗌. 새 글은 방에 글만 */
{const cab='부품출고\n병원명: 테스트케이블\n\n부품명:\nHDMI 10m 1ea\nRGB 5m 1ea\n\n받는곳: 사무실',ts1=T(now-35),k1=ts1.replace('.','_');
 db.talk.slack.parts['pt_'+k1]={ch:CH,ts:ts1,at:Math.round(+ts1*1000),by:'테스트8',t:cab,f:{items:[{name:'HDMI 10m'}]},st:'new',pv:2};
 db.talk.msgs=db.talk.msgs||{};db.talk.msgs.fsom=db.talk.msgs.fsom||{};db.talk.msgs.fsom['s'+k1+'p']={uid:'slack',text:cab,ts:1,pt:'pt_'+k1};
 const ts2=T(now-25);hist[CH].push({ts:ts2,user:'U1',text:cab.replace('테스트케이블','테스트케이블2')});g.slackPull(true);
 assert(!db.talk.slack.parts['pt_'+k1]&&db.talk.msgs.fsom['s'+k1+'p']&&!db.talk.msgs.fsom['s'+k1+'p'].pt,'부품번호 없는 기존 신청 → 기록 지움, 방 글은 남기고 카드만 뗌');
 const k2=ts2.replace('.','_');assert(!db.talk.slack.parts['pt_'+k2]&&db.talk.msgs.fsom['s'+k2+'p']&&!db.talk.msgs.fsom['s'+k2+'p'].pt,'새 케이블 글 → 방에 글만, 신청 없음');}
/* 326: 「출고취소함」 → 보류(기타), 「준비완료」 → 출고 */
{const x1=T(now-22),x2=T(now-21);hist[CH].push({ts:x1,user:'U1',text:form(910),reply_count:1,latest_reply:T(now-12)},{ts:x2,user:'U1',text:form(920),reply_count:1,latest_reply:T(now-11)});
 replies[CH+'|'+x1]=[{ts:T(now-12),user:'U2',text:'출고취소함. 담주에 다시 출고하기로 함'}];replies[CH+'|'+x2]=[{ts:T(now-11),user:'U2',text:'준비완료'}];g.slackPull(true);
 assert(by(910).st==='hold'&&by(910).holdWhy==='etc','출고취소 → 보류(기타)');assert(by(920).st==='ship','준비완료 → 출고');}
/* 328: 「전달완료」 → 완료(사용자 화면: 출고에 머묾), 「택배 발송했습니다」 → 출고, 포털에서 출고한 뒤 「전달 완료」 답글 → 완료 */
{const y1=T(now-9),y2=T(now-8);hist[CH].push({ts:y1,user:'U1',text:form(930),reply_count:2,latest_reply:T(now-6)},{ts:y2,user:'U1',text:form(940),reply_count:1,latest_reply:T(now-5)});
 replies[CH+'|'+y1]=[{ts:T(now-7),user:'U2',text:'전달완료'},{ts:T(now-6),user:'U1',text:'감사합니다!!'}];replies[CH+'|'+y2]=[{ts:T(now-5),user:'U2',text:'택배 발송했습니다'}];g.slackPull(true);
 const q=by(930);assert(q.st==='ship'&&q.shipAt&&!q.doneAt&&q.shipBy==='테스트2'&&q.who==='테스트2','329: 전달완료 → 출고(마지막)');assert(by(940).st==='ship'&&!by(940).doneAt,'택배 발송 → 출고');
 const k4=Object.keys(P).find(k=>P[k]===by(940));Object.assign(db.talk.slack.parts[k4],{src:null,log:{['2_ship']:{op:'ship',n:'테스트오'}}});
 hist[CH].find(m=>m.ts===y2).latest_reply=T(now-4);replies[CH+'|'+y2].push({ts:T(now-4),user:'U2',text:'전달 완료했습니다'});g.slackPull(true);
 assert(by(940).st==='ship'&&!by(940).doneAt,'329: 포털 출고 뒤 「전달 완료」 답글 → 출고 그대로(완료 단계 없음)');}
/* 329: 한 번 — 옛 완료(출고 안 함 아님)는 출고로, 출고 안 함 종결은 그대로 */
{db.talk.slack.parts.pt_9_1={ch:CH,ts:'9.1',at:Date.now()-864e5,t:'x',f:{items:[{no:'AA000001'}]},st:'done',shipAt:Date.now()-864e5,doneAt:Date.now(),doneBy:'테스트오',log:{['1_done']:{op:'done'}}};
 db.talk.slack.parts.pt_9_2={ch:CH,ts:'9.2',at:Date.now()-864e5,t:'x',f:{items:[{no:'AA000002'}]},st:'done',noShip:true,doneAt:Date.now(),log:{['1_done']:{op:'done'}}};
 delete H.props.SLK_PT_SHIP_329;g.slackPull(true);
 assert(db.talk.slack.parts.pt_9_1.st==='ship'&&!db.talk.slack.parts.pt_9_1.doneAt&&db.talk.slack.parts.pt_9_2.st==='done'&&H.props.SLK_PT_SHIP_329,'옛 완료 → 출고, 출고 안 함은 그대로');}
const html=require('fs').readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
assert(/function ptThLine\(r\)/.test(html)&&/"기록 출처"/.test(html)&&/"마지막 Slack 답글"/.test(html),'화면·엑셀에 Slack 답글·기록 출처');
console.log('slack_parts_thread: 통과 (이전 자료 출고 확인·확인 안 됨·보류 · 답글 보관 · 기처리/택배/픽업 → 출고 · 재고 없음 → 보류 · 신청자·포털 답글 제외 · 이전 자료 출고일 · 다시 안 읽음)');
