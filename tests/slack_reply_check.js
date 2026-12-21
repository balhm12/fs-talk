// 370: 포털 「회신」 — 원래 글 확인·Slack 오류 문구·보낸 답글 주소·채널에도 보내기(사용자 의견 「회신했는데 Slack 에 안 감」)
const assert=require('assert');const t=require('./slack_pull.js');t.cache.at='tok';
const db=t.db,N=Date.now(),CH='C0AT8RP3QDN';
db.talk.users={u1:{name:'테스트2',team:'FS WEST',status:'approved'}};db.talk.admins={u1:true};
const F={team:'FS WEST',hosp:'테스트병원',eq:'XN-1000',req:'에러 확인'};
db.talk.slack.req={cso_dRRRRRRRRRR1:{ch:CH,ts:'2.1',kind:'cso',st:'new',at:N,t:'x',f:F},cso_dRRRRRRRRRR2:{ch:CH,ts:'2.2',kind:'cso',st:'new',at:N,t:'x',f:F}};
t.hist[CH].push({ts:'2.1',user:'U1',text:'x'});   // 2.2 는 Slack 에서 지워진 글
const call=o=>JSON.parse(t.g.doPost({postData:{contents:JSON.stringify(Object.assign({type:'slack',idToken:'tok-u1'},o))}}).t);
const s0=t.sent.length;
let r=call({id:'cso_dRRRRRRRRRR2',op:'reply',text:'내일 방문합니다'});
assert(!r.ok&&/원래 글을 찾지 못했습니다/.test(r.err)&&t.sent.length===s0,'지워진 원래 글 → 보내지 않고 이유 안내 '+JSON.stringify(r));
r=call({id:'cso_dRRRRRRRRRR1',op:'reply',text:'내일 방문합니다',bc:true});
assert(r.ok,'회신 성공 '+JSON.stringify(r));
const pl=t.sent[t.sent.length-1];assert(pl.thread_ts==='2.1'&&pl.reply_broadcast===true&&/FS Portal/.test(pl.username),'원래 글 스레드 + 채널에도 보내기');
const th=Object.values(db.talk.slack.req.cso_dRRRRRRRRRR1.th||{});assert(th.length===1&&th[0].t==='내일 방문합니다'&&th[0].p,'포털 기록');
r=call({id:'cso_dRRRRRRRRRR1',op:'reply',text:'두 번째'});const pl2=t.sent[t.sent.length-1];assert(r.ok&&!pl2.reply_broadcast,'기본은 스레드에만');
// Slack 오류는 원인 문구로
const f0=t.ctx.UrlFetchApp.fetch;t.ctx.UrlFetchApp.fetch=function(u,o){if(/chat\.postMessage/.test(u))return {getContentText:()=>JSON.stringify({ok:false,error:'not_in_channel'}),getResponseCode:()=>200};return f0.call(this,u,o);};
r=call({id:'cso_dRRRRRRRRRR1',op:'reply',text:'세 번째'});t.ctx.UrlFetchApp.fetch=f0;
assert(!r.ok&&/invite @fs-portal/.test(r.err),'not_in_channel → 앱 초대 안내 '+JSON.stringify(r));
console.log('slack_reply_check 370: 통과');
