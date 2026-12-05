// 317: 부품 출고 신청(#group-부품출고신청_seoul) → FSOM 팀방 · 담당 → 출고 → 완료 · Slack 스레드 · 규칙 · 화면 — 가명 자료만
const assert=require('assert'),fs=require('fs'),path=require('path');
const H=require('./slack_pull.js');const {g,db,hist,sent,cache}=H;cache.at='tok';
const CH='C0CKH9GLFJN',now=Date.now()/1000;
/* 1) 양식 읽기 — 실제 채널에서 본 두 모양(부품 여러 개 · 「부품출고/병원명/장비명」 머리말 · 「받ㄴ는곳」 오타 · 급송 O/x) */
const src=fs.readFileSync(path.join(__dirname,'../apps-script/notify.gs'),'utf8');
const P=new Function(src.match(/const PT_KEYS = [\s\S]*?\n(?=const PT_PARSE_V)/)[0]+src.match(/function slkPartsParse_\(text\)\{[\s\S]*?\n\}\n/)[0]+';return slkPartsParse_;')();
const t1='부품번호: 442533387\n부품명: tube polyurethane 6*4\n수량: 1ea\n\n부품번호: 4420554\n부품명: tube polyurethane 1.8*3.4\n수량: 1ea\n\n받ㄴ는곳: 테스트병원\n담당자: 테스트2\n급송여부: O';
const f1=P(t1);assert(f1&&f1.items.length===2&&f1.items[1].no==='4420554'&&f1.items[0].n===1,'부품 두 개');
assert(f1.dest==='테스트병원'&&f1.owner==='테스트2'&&f1.rush===true,'받는 곳(오타)·담당자·급송 O');
const t2='부품출고\n병원명: 테스트의원\n장비명: CA-620\n\n부품명:  CA-620 AVR\n수량 : 1EA\n\n담당자: 테스트3\n받는곳: 경기 테스트시 1번지\n급송여부 : x';
const f2=P(t2);assert(f2&&f2.items.length===1&&f2.items[0].name==='CA-620 AVR'&&f2.hosp==='테스트의원'&&f2.eq==='CA-620'&&f2.rush===false&&/^경기/.test(f2.dest),'병원명·장비명 양식, 급송 x');
/* 320: 「부품명:」을 비우고 아래 줄에 나열한 양식(실제 채널 글) */
const f3=P('부품출고\n병원명: 테스트\n장비명: XN\n\n부품명:\nHDMI 10m 1ea\nRGB 5m 1ea\nDVI 5m 1ea\n\n담당자: 테스트4\n받는곳: 사무실');
assert(f3&&f3.items.length===3&&f3.items[0].name==='HDMI 10m'&&f3.items[0].n===1&&f3.owner==='테스트4'&&f3.dest==='사무실','나열 양식: 줄마다 부품 1개, 빈 줄에서 끝');
/* 326: 부품번호가 없으면 부품 신청 아님(사용자 결정), 나열 줄 앞 부품번호·P/N 칸은 부품번호로 */
const IP=new Function(src.match(/function slkPartsIsPart_\(f\)\{[^\n]*\}/)[0]+';return slkPartsIsPart_;')();
assert(!IP(f3),'케이블 나열(부품번호 없음) → 부품 아님');
const f4=P('부품출고\n병원명: 테스트\n\n부품명:\nAN965961 XN PIERCER 8ea\n4420554 tube 1ea\n\n받는곳: 사무실');
assert(IP(f4)&&f4.items[0].no==='AN965961'&&f4.items[0].name==='XN PIERCER'&&f4.items[0].n===8&&f4.items[1].no==='4420554','나열 줄 앞 부품번호 → 부품번호 칸');
const f5=P('P/N: CP422384\n부품명: VALVE\n수량: 1ea');assert(IP(f5)&&f5.items[0].no==='CP422384','P/N 칸 = 부품번호');
/* 320: 답글 확인은 시간 트리거가 실제로 도는 분(Slack 이벤트를 받는 동안 0·5·10…분)에 돌아야 함 */
assert(/\(force \|\| min % 10 === 0\)\)\{ try\{ const pn = slkPartsSync_/.test(src)&&/evOn && min % 5 !== 0/.test(src),'답글 확인 분 = 10의 배수(5분 단위 트리거와 겹침)');
assert(P('감사합니다. 오늘 보내 드릴게요')===null&&P('수량: 3')===null,'부품번호·부품명이 없으면 신청 아님');
/* 2) 가져오기 → 신청 + FSOM 팀방 글 + 알림 대기, 스레드 답글·봇 글은 무시 */
hist[CH]=[{ts:(now-50).toFixed(6),user:'U1',text:t1},{ts:(now-40).toFixed(6),user:'U2',text:'네 확인했습니다'},{ts:(now-30).toFixed(6),user:'U2',text:t2,thread_ts:(now-50).toFixed(6)}];
g.slackPull(true);
const PT=db.talk.slack.parts||{},ids=Object.keys(PT);assert(ids.length===1,'신청 1건(잡담·스레드 답글 제외): '+ids.length);
const id=ids[0],r=PT[id];assert(/^pt_\d+_\d+$/.test(id)&&r.st==='new'&&r.f.items.length===2&&r.ch===CH,'신청 기록');
const fm=(db.talk.msgs||{}).fsom||{},mk=Object.keys(fm).find(k=>fm[k]&&fm[k].pt===id);assert(mk&&/p$/.test(mk)&&fm[mk].slk.ch===CH,'FSOM 팀방 글(pt 연결)');
assert(!Object.keys(db.talk.msgs||{}).some(rm=>rm!=='fsom'&&Object.values(db.talk.msgs[rm]||{}).some(m=>m&&m.pt)),'다른 방에는 넣지 않음');
g.slackPull(true);assert(Object.keys(db.talk.slack.parts).length===1,'다시 읽어도 한 건');
/* 3) 처리 — FSOM 팀·관리자만, 단계마다 Slack 스레드 한 줄 */
db.talk.users=Object.assign(db.talk.users||{},{u_fsom:{name:'테스트오',team:'FSOM Team',status:'approved'},u_fs:{name:'테스트육',team:'FS WEST',status:'approved'}});
const act=(uid,op,text,why,pid)=>JSON.parse(g.doPost({postData:{contents:JSON.stringify({type:'parts',idToken:'tok-'+uid,id:pid||id,op,text,why})}}).t);
assert(!act('u_fs','claim').ok,'FS 팀 직원은 바꿀 수 없음');
let n0=sent.length;let j=act('u_fsom','claim');assert(j.ok&&db.talk.slack.parts[id].st==='claim'&&db.talk.slack.parts[id].who==='테스트오','담당');
assert(sent.length===n0+1&&sent[n0].thread_ts===r.ts&&/출고 담당/.test(sent[n0].text),'담당 → 스레드');
assert(!act('u_fsom','claim').ok,'담당이 있으면 다시 담당 못 함');
j=act('u_fsom','ship','택배 1234');assert(j.ok&&db.talk.slack.parts[id].st==='ship'&&db.talk.slack.parts[id].shipNote==='택배 1234'&&/\[출고\].*택배 1234/.test(sent[sent.length-1].text),'출고 + 메모 → 스레드');
/* 329: 출고가 마지막 단계 — 완료 없음, 잘못 누른 출고는 「출고 취소」(담당으로 되돌림, 스레드 한 줄) */
assert(!act('u_fsom','done').ok,'출고 뒤 완료 단계 없음');
j=act('u_fsom','reopen','잘못 누름');assert(j.ok&&db.talk.slack.parts[id].st==='claim'&&!db.talk.slack.parts[id].shipAt&&/\[출고 취소\]/.test(sent[sent.length-1].text),'출고 취소 → 담당으로');
j=act('u_fsom','ship','택배 1234');assert(j.ok&&db.talk.slack.parts[id].st==='ship','다시 출고');
assert(Object.keys(db.talk.slack.parts[id].log||{}).length>=3&&Object.values(db.talk.slack.parts[id].log).some(x=>x.op==='reopen'),'처리 기록');
/* 3-2) 출고가 안 되는 경우(사용자 지적: 부품이 없거나 재고 정리) — 보류(사유 필수) → 출고 또는 「출고 안 함」 종결 */
const t3='부품번호: 777\n부품명: valve\n수량: 1';hist[CH].push({ts:(now-20).toFixed(6),user:'U1',text:t3});g.slackPull(true);
const id2=Object.keys(db.talk.slack.parts).find(k=>k!==id);assert(id2,'두 번째 신청');
assert(!act('u_fsom','hold','',null,id2).ok,'사유 없이 보류 못 함');
let k=act('u_fsom','hold','12/10 입고 예정','stock',id2);const q=db.talk.slack.parts[id2];
assert(k.ok&&q.st==='hold'&&q.holdWhy==='stock'&&q.holdNote==='12/10 입고 예정'&&/\[출고 보류\].*재고 없음.*12\/10/.test(sent[sent.length-1].text),'보류 + 사유 → 스레드');
k=act('u_fsom','done','신청 취소','',id2);assert(k.ok&&db.talk.slack.parts[id2].st==='done'&&db.talk.slack.parts[id2].noShip===true&&!db.talk.slack.parts[id2].shipAt&&/출고 안 함/.test(sent[sent.length-1].text),'보류 → 출고 안 함 종결');
k=act('u_fsom','reopen','','',id2);assert(k.ok&&db.talk.slack.parts[id2].st==='hold'&&!db.talk.slack.parts[id2].noShip,'다시 열면 보류로');
k=act('u_fsom','ship','퀵','',id2);assert(k.ok&&db.talk.slack.parts[id2].st==='ship','보류 → 재고 입고 뒤 출고');
assert(!act('u_fsom','hold','','etc',id2).ok,'출고한 뒤에는 보류 못 함');
/* 323: 서버도 화면과 같은 순서만 — 새 신청을 바로 완료·출고 뒤 다시 출고·완료 아닌 것 다시 열기 못 함, 메모의 Slack 특수 문법은 글자로 */
assert(!act('u_fsom','ship','',null,id2).ok,'출고한 것은 다시 출고 못 함');
{const t4='부품번호: 888\n부품명: pump\n수량: 1';hist[CH].push({ts:(now-10).toFixed(6),user:'U1',text:t4});g.slackPull(true);
 const id3=Object.keys(db.talk.slack.parts).find(k=>k!==id&&k!==id2);assert(!act('u_fsom','done','',null,id3).ok,'새 신청은 바로 완료 못 함');
 const s0=sent.length;assert(act('u_fsom','ship','<!channel> 확인 <@U1>',null,id3).ok&&sent.length===s0+1&&!/<!channel>|<@U1>/.test(sent[sent.length-1].text)&&/&lt;!channel&gt;/.test(sent[sent.length-1].text),'메모의 <!channel>·멘션은 Slack 에서 알림이 되지 않게');
 assert(db.talk.slack.parts[id3].src==null,'포털 출고 = 기록 출처 포털');}
/* 4) 규칙·화면 */
const rules=JSON.parse(fs.readFileSync(path.join(__dirname,'../database.rules.json'),'utf8'));
const sl=rules.rules.talk.slack;assert(sl['.write']===false&&sl.parts&&sl.parts['.indexOn'].includes('at')&&!('.write' in sl.parts),'parts = 서버만 쓰기, 날짜 색인');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
assert(/const ptCan=\(\)=>!!me&&\(isAdmin\|\|\/\^FSOM\/i\.test/.test(html)&&/\/\^FSOM\/i\.test\(String\(me\.team/.test(src),'화면·서버 같은 권한(FSOM·관리자)');
assert(/PT_ROOM="fsom"/.test(html)&&/C0CKH9GLFJN: \{k:'parts'[^}]*room:'fsom'\}/.test(src),'FSOM 팀방');
assert(/PT_HOLD=\{stock:"재고 없음",etc:"기타"\}/.test(html)&&/const PT_HOLD = \{stock:'재고 없음', etc:'기타'\}/.test(src),'보류 사유 두 가지(재고 없음·기타), 화면·서버 같음');
assert(/"출고 여부"/.test(html)&&/r\.noShip\?"출고 안 함"/.test(html),'엑셀(전체 신청) 출고 여부');
assert(/H=\["출고일","병원명","요청자","부품번호","부품명","수량"/.test(html),'출고 목록 엑셀 열(날짜·병원명·요청자·부품번호·부품명)');
assert(/r\.shipAt&&r\.shipAt>=s0&&r\.shipAt<=e0&&\(r\.st==="ship"\|\|r\.st==="done"\)/.test(html),'출고 목록 = 출고일 기준, 출고한 것만(보류·출고 안 함 제외)');
assert(/\(r\.st==="ship"\|\|r\.st==="done"\)&&!\(r\.old&&r\.chk==="none"\)/.test(html),'325: 출고 목록에서 이전 자료 「출고 확인 안 됨」 제외');
assert(/XL\.writeFile\(wb,\(out\?"부품출고목록_":"부품출고신청_"\)/.test(html),'기간을 골라 엑셀');
console.log('slack_parts: 통과 (양식 읽기 · FSOM 팀방 · 담당→출고→완료 · 보류·출고 안 함 · 스레드 · 권한 · 규칙 · 엑셀)');
