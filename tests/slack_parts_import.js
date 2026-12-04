// 318: 부품 출고 채널의 지난 신청(11/20 부터)을 한 번만 「이전 자료」(완료)로 — 팀방 글·알림·Slack 답글 없음, 출고일 = 신청일
const assert=require('assert');const H=require('./slack_pull.js');const {g,db,hist,sent,cache,props}=H;cache.at='tok';
const CH='C0CKH9GLFJN',now=Date.now()/1000,day=86400;
const form=n=>'부품번호: '+n+'\n부품명: 테스트부품'+n+'\n수량: 1ea\n받는곳: 테스트병원\n담당자: 테스트2\n급송여부: x';
hist[CH]=[{ts:(now-10*day).toFixed(6),user:'U1',text:form(101)},{ts:(now-9*day).toFixed(6),user:'U2',text:'네 감사합니다'},{ts:(now-60).toFixed(6),user:'U1',text:form(202)}];
const n0=sent.length;g.slackPull(true);
const P=db.talk.slack.parts||{},V=Object.values(P);
const old=V.find(r=>/101/.test(r.t)),neu=V.find(r=>/202/.test(r.t));
assert(V.length===2,'신청 2건(잡담 제외): '+V.length);
assert(old&&old.st==='ship'&&old.old===true&&old.shipAt===old.at&&(old.shipNote==='Slack 이전 자료'||(old.chk==='none'&&/확인 안 됨/.test(old.shipNote))),'지난 신청 = 완료 · 이전 자료 · 출고일 = 신청일(319: 답글이 없으면 같은 실행에서 「출고 확인 안 됨」 표시)');
assert(neu&&neu.st==='new'&&!neu.old,'최근 신청은 그대로 새 신청');
const fm=(db.talk.msgs||{}).fsom||{},om=fm['s'+String(old.ts).replace('.','_')+'p'];assert(om&&om.pt==='pt_'+String(old.ts).replace('.','_')&&om.ts===old.at&&/101/.test(om.text)&&props.SLK_PT_ROOM_327==='1','327: 이전 자료도 FSOM 방에 글·카드(신청 시각 자리)');
assert(sent.length===n0,'Slack 에 아무것도 보내지 않음');
assert(props.SLK_PT_IMP_1120==='1','한 번만(가져온 수 기록)');
g.slackPull(true);assert(Object.keys(db.talk.slack.parts).length===2,'다시 돌아도 같은 글은 한 번');
const src=require('fs').readFileSync(require('path').join(__dirname,'../apps-script/notify.gs'),'utf8');
assert(/const PT_IMPORT_SINCE = '2026-11-20';/.test(src),'사용자가 정한 시작일 11/20');
console.log('slack_parts_import: 통과 (11/20 이후 지난 신청 → 이전 자료 · FSOM 방에 글·카드(327) · Slack 영향 없음 · 한 번만)');
