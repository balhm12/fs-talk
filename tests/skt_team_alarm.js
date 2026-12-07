// 336: group-sysmex-talk(그룹톡) 팀별 알림 — 글의 팀(slk.tm)이 모두 꺼진 사람은 안 받음, 팀이 없는 글(미지정)은 채널 방을 켠 사람 모두
const assert=require('assert');
const {g,db,props,hist,fcm,cache}=require('./slack_pull.js');
const fs=require('fs');cache.at='tok';
db.talk.roster={'FS WEST':{'테스트2':''},'FS EAST':{'테스트4':''},'FSS Team':{'테스트1':''}};
db.talk.users={a:{name:'테스트8',team:'FS WEST',status:'approved'},b:{name:'테스트9',team:'FS EAST',status:'approved'},c:{name:'테스트10',team:'FSS Team',status:'approved'}};
db.talk.tokens={};['a','b','c'].forEach(u=>db.talk.tokens[u]={k1:{token:'T-'+u}});
db.talk.admins={};
// b: WEST 글 끔, c: WEST·EAST 끔
db.talk.mute={b:{'sk_talk~FS WEST':true},c:{'sk_talk~FS WEST':true,'sk_talk~FS EAST':true}};
const to=u=>fcm.filter(m=>m.token==='T-'+u);
function run(user,text){
  const ts=(Date.now()/1000-20).toFixed(6);
  hist.C0AT8RP3QDN=[];hist.C0AHFJGKMTL=[];hist.C0C6U7RQ44D=[{ts,user,text}];
  for(const k in props) if(k.startsWith('SLK_TS_')) props[k]=String(Date.now()/1000-60);
  for(const k in cache) if(k.startsWith('slkdup:')) delete cache[k];
  fcm.length=0;g.slackPull(true);return ts;
}
// U2 = 테스트2(FS WEST) 글
let ts=run('U2','테스트병원 점검 마무리 '+Math.random());
const key='s'+ts.replace('.','');const vm=Object.entries(db.talk.msgs.sk_talk).find(([k,v])=>v.slk&&v.slk.ts===ts);
assert(vm && JSON.stringify(vm[1].slk.tm)==='["FS WEST"]','채널 방 글에 팀 기록(slk.tm)');
assert.strictEqual(to('a').length,1,'WEST 사람: 팀 방으로 받음');
assert.strictEqual(to('b').length,0,'EAST 사람이 WEST 글을 끄면 안 받음');
assert.strictEqual(to('c').length,0,'FSS 사람이 WEST 글을 끄면 안 받음');
// U3 = 명단 밖 상담사(미지정) → 모두
ts=run('U3','팀 없는 글 '+Math.random());
const vu=Object.values(db.talk.msgs.sk_talk).find(v=>v.slk&&v.slk.ts===ts);
assert(vu && !vu.slk.tm,'미지정 글은 팀 기록 없음');
assert(to('a').length===1&&to('b').length===1&&to('c').length===1,'미지정 글은 채널 방을 켠 모두에게');
// 채널 방 자체를 끄면 팀 설정과 상관없이 안 받음(미지정 글도)
db.talk.mute.c.sk_talk=true;ts=run('U3','또 미지정 '+Math.random());
assert.strictEqual(to('c').length,0,'채널 방 끔이 우선');
// 화면 sktOff 와 서버 sktOff_ 같은 기준
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
assert(/const sktOff=m=>[^\n]*m\.slk\.tm\.every\(sktMuted\)/.test(html),'화면 sktOff');
assert(/!sktOff\(m\)/.test(html.match(/function totalUnread\(\)[^\n]*/)[0]),'아이콘 숫자에서 뺌');
assert(/sk_talk~/.test(html)&&/function setSkt/.test(html),'팀별 스위치');
console.log('skt_team_alarm: 통과');
