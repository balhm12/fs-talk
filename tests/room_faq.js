// 363: 대화방 FAQ — 방 권한 확인, 이름을 AI 에 보내지 않음, 묶음 나누기, AI 응답 다듬기(번호·유형), 사진은 그 방 글의 것만
const assert=require('assert');const t=require('./slack_pull.js');const g=t.g;
t.props.GROQ_API_KEY='gk';t.cache.at='tok';
t.db.talk.users={u1:{status:'approved',team:'FS WEST',name:'테스트2'},u2:{status:'pending',team:'FS WEST',name:'테스트3'}};
const big='부품 요청 화면이 안 열립니다 '.repeat(30);
t.db.talk.msgs=t.db.talk.msgs||{};
t.db.talk.msgs.sk_crm={
 a:{uid:'slack',name:'테스트1',text:'공지: 오류는 [오류]를 붙여 주세요',ts:1000},
 b:{uid:'slack',name:'테스트1',text:'작업 일정 없이 부품 요청 가능한가요?',ts:2000,slk:{ch:'C1',ts:'1.1',img:[{id:'IMGaaaaaaaaaa1',mime:'image/jpeg',w:10,h:10}],th:[{n:'테스트5',t:'[부품]에서 검색 후 [담기]',img:[{id:'IMGbbbbbbbbbb2',mime:'image/png'}]},{n:'테스트1',t:'해결'}]}},
 c:{uid:'slack',name:'테스트4',text:big,ts:3000},
 d:{uid:'slack',name:'테스트4',text:big+big+big,ts:4000},e:{uid:'slack',name:'테스트4',text:big+big+big,ts:5000},f:{uid:'slack',name:'테스트4',text:big+big+big,ts:6000},g:{uid:'slack',name:'테스트4',text:big+big+big,ts:7000}};
let asked=[];const orig=t.ctx.UrlFetchApp.fetch;
t.ctx.UrlFetchApp.fetch=function(u,o){if(/api\.groq\.com/.test(u)){const pl=JSON.parse(o.payload);asked.push(pl.messages[1].content);
  const out={items:[{type:'사용법',topic:'부품',q:'일정 없이 부품 요청?',a:'[부품] 검색 후 [담기]',status:'해결',src:[2,99]},{type:'이상한값',q:'x',a:'',src:'3'},{q:''}]};
  return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({choices:[{message:{content:'```json\n'+JSON.stringify(out)+'\n```'}}]}),getHeaders:()=>({})};}
  return orig.call(this,u,o);};
const post=o=>JSON.parse(g.doPost({postData:{contents:JSON.stringify(o)}}).t);
// 권한
assert.strictEqual(post({type:'roomFaq',idToken:'bad',room:'sk_crm'}).err,'auth');
assert(/승인/.test(post({type:'roomFaq',idToken:'tok-u2',room:'sk_crm'}).err),'승인 전 거부');
assert(/볼 수 없/.test(post({type:'roomFaq',idToken:'tok-u1',room:'east'}).err),'다른 팀 방 거부');
assert.strictEqual(post({type:'roomFaq',idToken:'tok-u1',room:'dm_a__b'}).err,'bad request','1:1 제외');
// 정리
delete t.cache['faq:u1'];
const r=post({type:'roomFaq',idToken:'tok-u1',room:'sk_crm',part:0});
assert(r.ok&&r.parts>=2,'긴 글은 묶음 둘 이상: '+JSON.stringify(r).slice(0,200));
assert(!/테스트[1-5]/.test(asked[0]),'사람 이름을 AI 에 보내지 않음');
assert(/질문자: 작업 일정/.test(asked[0])&&/└ 답변자: \[부품\]/.test(asked[0])&&/└ 질문자: 해결/.test(asked[0]),'질문자·답변자 표시');
assert(/\[사진 2장\]/.test(asked[0]),'사진 장수 표시');
assert.strictEqual(r.items.length,2,'빈 질문은 버림');
const it=r.items[0];
assert.deepStrictEqual(it.src,[2],'묶음 밖 번호(99) 버림');
assert.deepStrictEqual(it.img.map(x=>x.id),['IMGaaaaaaaaaa1','IMGbbbbbbbbbb2'],'원글·댓글 사진');
assert(it.links[0].ch==='C1'&&it.at===2000,'Slack 링크·날짜');
assert.strictEqual(r.items[1].type,'사용법','모르는 유형은 사용법');
assert.strictEqual(r.items[1].status,'답 없음','답 없으면 답 없음');
// 묶음 넘어가면 빈 목록
delete t.cache['faq:u1'];const e=post({type:'roomFaq',idToken:'tok-u1',room:'sk_crm',part:99});
assert(e.ok&&e.items.length===0);
// 사진: 그 방 글의 사진만
global.DriveApp={getFileById:id=>({getBlob:()=>({getBytes:()=>[1,2,3],getContentType:()=>'image/jpeg'}),getThumbnail:()=>null})};
global.Utilities=t.ctx.Utilities;t.ctx.Utilities.base64Encode=b=>Buffer.from(b).toString('base64');
const im=post({type:'roomImgs',idToken:'tok-u1',room:'sk_crm',ids:['IMGaaaaaaaaaa1','OTHERxxxxxxxx9']});
assert(im.ok&&im.imgs.length===1&&im.imgs[0].id==='IMGaaaaaaaaaa1'&&im.imgs[0].b64==='AQID','다른 사진은 안 줌');
// 429 → 기다림 안내
delete t.cache['faq:u1'];t.ctx.UrlFetchApp.fetch=function(u,o){if(/groq/.test(u))return {getResponseCode:()=>429,getContentText:()=>'rate',getHeaders:()=>({'retry-after':'12'})};return orig.call(this,u,o);};
const b=post({type:'roomFaq',idToken:'tok-u1',room:'sk_crm',part:0});
assert(b.busy&&b.retry===12,'사용량 대기 시간 '+JSON.stringify(b));
// 365: 첫 모델이 실패(404)하면 gpt-oss-20b 로, 오류 문구에 모델별 원인, llama 모델은 쓰지 않음
delete t.cache['faq:u1'];const used=[];t.ctx.UrlFetchApp.fetch=function(u,o){if(/groq/.test(u)){const pl=JSON.parse(o.payload);used.push(pl.model+(pl.reasoning_effort?'/'+pl.reasoning_effort:''));
  if(pl.model==='openai/gpt-oss-120b')return {getResponseCode:()=>404,getContentText:()=>'{"error":"x"}',getHeaders:()=>({})};
  return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({choices:[{message:{content:'{"items":[{"type":"오류","q":"q1","a":"","src":[1]}]}'}}]}),getHeaders:()=>({})};}return orig.call(this,u,o);};
const c=post({type:'roomFaq',idToken:'tok-u1',room:'sk_crm',part:0});
assert(c.ok&&c.items.length===1&&c.model==='openai/gpt-oss-20b','두 번째 모델: '+JSON.stringify(c).slice(0,200));
assert(used.every(m=>/gpt-oss/.test(m)&&/\/low$/.test(m)),'gpt-oss·reasoning low: '+used);
delete t.cache['faq:u1'];t.ctx.UrlFetchApp.fetch=function(u,o){if(/groq/.test(u))return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({choices:[{message:{content:''}}]}),getHeaders:()=>({})};return orig.call(this,u,o);};
const d=post({type:'roomFaq',idToken:'tok-u1',room:'sk_crm',part:0});
assert(!d.ok&&/빈 응답/.test(d.err),'빈 응답이면 실패 안내: '+d.err);
assert(!/llama-3\.3/.test(require('fs').readFileSync(__dirname+'/../apps-script/notify.gs','utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'')),'종료된 llama 모델을 부르지 않음');
console.log('room_faq 363·365: 통과');
