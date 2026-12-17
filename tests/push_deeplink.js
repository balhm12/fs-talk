// 372: 알림을 누르면 그 글·요청으로 — 푸시 data 에 글 키(m)·요청 id(req)
const assert=require('assert');const t=require('./slack_pull.js');t.cache.at='tok';
const db=t.db,g=t.g,N=Date.UTC(2026,10,12,1,0,0);
let H=10;const _fd=t.ctx.Utilities.formatDate;t.ctx.Utilities.formatDate=(d,z,f)=>f==='H'?String(H):_fd(d,z,f);
const D=()=>t.fcm.map(m=>({tok:m.token,data:m.data||{},link:m.webpush.fcm_options.link}));
db.talk.roster={"FS WEST":{"테스트1":{o:"",lead:true},"테스트2":""}};
db.talk.users={u1:{name:'테스트1',team:'FS WEST',status:'approved'},u2:{name:'테스트2',team:'FS WEST',status:'approved'}};
db.talk.admins={};db.talk.mute={};db.talk.tokens={u1:{a:{token:'T1'}},u2:{a:{token:'T2'}}};
// ① 미확인 요청 한 건 → req
db.talk.slack.req={cso_eAAAAAAAAAA1:{kind:'cso',st:'new',at:N-40*6e4,t:'x',f:{team:'FS WEST',hosp:'테스트가병원',eq:'XN-1000',req:'에러'}}};
t.fcm.length=0;g.slkEscalate_(N);
const e=D().filter(x=>x.tok==='T1')[0];
assert(e&&e.data.room==='_req'&&e.data.req==='cso_eAAAAAAAAAA1','요청 한 건이면 req 를 실음 '+JSON.stringify(e));
// ② Slack 글 — 채널 방이면 k, 팀 방 복사본이면 k+'t'
t.fcm.length=0;
g.slkPushFlush_([{rooms:['sk_talk','west'],name:'테스트9',text:'안녕',at:Date.now(),k:'s1700000000_000100'}]);
const s=D();assert(s.length>=1,'Slack 글 알림 보냄');
s.forEach(x=>{const want=x.data.room==='sk_talk'?'s1700000000_000100':'s1700000000_000100t';assert.strictEqual(x.data.m,want,'방에 맞는 글 키 '+JSON.stringify(x));});
// ③ 코드 고정: 포털 방 글·공지 다시 알림은 msgId
const gs=require('fs').readFileSync(__dirname+'/../apps-script/notify.gs','utf8');
assert(/\{room:room, m:msgId\}/.test(gs)&&/\{room:'notice', m:msgId\}/.test(gs),'포털 글·공지 알림에 msgId');
const sw=require('fs').readFileSync(__dirname+'/../sw.js','utf8');
assert(/room \+ "\|" \+ Date\.now\(\) \+ "\|" \+ m \+ "\|" \+ req/.test(sw)&&/fsOpenRoom: room, m: m, req: req/.test(sw),'서비스 워커가 글·요청을 전달');
const ix=require('fs').readFileSync(__dirname+'/../index.html','utf8');
assert(/function openNote\(rm,m,rq\)/.test(ix)&&/openSlkReq\(rq\)/.test(ix),'앱이 글·요청으로 이동');
console.log('push_deeplink ok');
