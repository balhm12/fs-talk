// 366: Claude(Anthropic API) — 키가 있으면 요약·FAQ 를 Claude 로 먼저, 실패하면 Groq. 관리자 비교(aiCompare)는 세 모델 결과를 나란히.
const assert=require('assert');const t=require('./slack_pull.js');const g=t.g;
t.cache.at='tok';
t.db.talk.users={u1:{status:'approved',team:'FS WEST',name:'테스트2'},u9:{status:'approved',team:'FS WEST',name:'테스트9'}};
t.db.talk.admins={u9:true};
t.db.talk.msgs=t.db.talk.msgs||{};
t.db.talk.msgs.sk_crm={a:{uid:'x',name:'테스트1',text:'XN-1000 에러 0201 조치했습니다',ts:1000},b:{uid:'y',name:'테스트4',text:'부품 요청은 [부품]에서 [담기]',ts:2000},
  c:{uid:'y',name:'테스트4',text:'{"질문":"이것은 FAQ용"}',ts:3000}};
const orig=t.ctx.UrlFetchApp.fetch;let calls=[];let claudeCode=200;
const resp=(c,b)=>({getResponseCode:()=>c,getContentText:()=>typeof b==='string'?b:JSON.stringify(b),getHeaders:()=>({})});
t.ctx.UrlFetchApp.fetch=function(u,o){
  if(/api\.anthropic\.com/.test(u)){const pl=JSON.parse(o.payload);calls.push('C:'+pl.model);
    assert(o.headers['x-api-key']==='ck'&&o.headers['anthropic-version'],'키·버전 헤더');assert(pl.system&&pl.messages[0].role==='user','system·user');
    if(claudeCode!==200)return resp(claudeCode,{error:{message:'nope'}});
    const isFaq=/FAQ/.test(pl.system);
    return resp(200,{content:[{type:'text',text:isFaq?'정리했습니다.\n{"items":[{"type":"사용법","topic":"부품","q":"부품 요청?","a":"[부품]에서 [담기]","status":"해결","src":[2]}]}':'■ 한눈에 보기: '+pl.model}],usage:{input_tokens:1000,output_tokens:200}});}
  if(/api\.groq\.com/.test(u)){const pl=JSON.parse(o.payload);calls.push('G:'+pl.model);
    return resp(200,{choices:[{message:{content:/FAQ/.test(pl.messages[0].content)?'{"items":[{"type":"오류","q":"g","src":[1]}]}':'groq 요약'}}],usage:{prompt_tokens:900,completion_tokens:150}});}
  return orig.call(this,u,o);};
const post=o=>JSON.parse(g.doPost({postData:{contents:JSON.stringify(o)}}).t);
const clr=()=>{Object.keys(t.cache).forEach(k=>{if(/^(sum|faq|cmp):/.test(k))delete t.cache[k];});calls=[];};
// 키 둘 다 없으면 설정 안내
let r=post({type:'summary',idToken:'tok-u1',room:'sk_crm'});assert(!r.ok&&/ANTHROPIC_API_KEY/.test(r.err),r.err);
// Groq 만 있으면 예전 그대로
t.props.GROQ_API_KEY='gk';clr();r=post({type:'summary',idToken:'tok-u1',room:'sk_crm'});
assert(r.ok&&r.summary==='groq 요약'&&calls.every(c=>/^G:/.test(c)),'Groq 만: '+calls);
// Claude 키가 있으면 요약 = Sonnet 5.5
t.props.ANTHROPIC_API_KEY='ck';clr();r=post({type:'summary',idToken:'tok-u1',room:'sk_crm'});
assert(r.ok&&r.model==='claude-sonnet-5-5'&&calls.join()==='C:claude-sonnet-5-5','요약 Sonnet: '+calls);
// 속성으로 모델 바꾸기
t.props.CLAUDE_SUM_MODEL='claude-opus-5-5';clr();r=post({type:'summary',idToken:'tok-u1',room:'sk_crm'});assert(r.model==='claude-opus-5-5');delete t.props.CLAUDE_SUM_MODEL;
// Claude 실패하면 Groq 로
claudeCode=401;clr();r=post({type:'summary',idToken:'tok-u1',room:'sk_crm'});
assert(r.ok&&r.summary==='groq 요약'&&calls[0]==='C:claude-sonnet-5-5'&&/^G:/.test(calls[1]),'실패 → Groq: '+calls);
// Claude 만 있고 실패하면 원인
delete t.props.GROQ_API_KEY;clr();r=post({type:'summary',idToken:'tok-u1',room:'sk_crm'});assert(!r.ok&&/API 키가 맞지 않습니다/.test(r.err),r.err);
t.props.GROQ_API_KEY='gk';claudeCode=200;
// FAQ = Sonnet 5.5, 글 속 JSON 꺼내 읽기
clr();r=post({type:'roomFaq',idToken:'tok-u1',room:'sk_crm',part:0});
assert(r.ok&&r.model==='claude-sonnet-5-5'&&r.items.length===1&&r.items[0].q==='부품 요청?','FAQ Sonnet: '+JSON.stringify(r).slice(0,200));
assert(calls.join()==='C:claude-sonnet-5-5','FAQ 는 Claude 한 번');
// FAQ Claude 실패 → Groq
claudeCode=500;clr();r=post({type:'roomFaq',idToken:'tok-u1',room:'sk_crm',part:0});assert(r.ok&&/gpt-oss/.test(r.model),'FAQ 실패 → Groq');claudeCode=200;
// 비교: 관리자만
clr();r=post({type:'aiCompare',idToken:'tok-u1',room:'sk_crm'});assert(!r.ok&&/관리자/.test(r.err),'관리자만');
clr();r=post({type:'aiCompare',idToken:'tok-u9',room:'sk_crm'});
assert(r.ok&&r.results.length===3,'세 결과');
assert.deepStrictEqual(r.results.map(x=>x.name),['Groq (지금)','Claude Sonnet 5.5','Claude Opus 5.5']);
assert(r.results.every(x=>x.ok&&x.text),'모두 응답');
assert(Math.abs(r.results[1].usd-(1000*2+200*10)/1e6)<1e-12&&Math.abs(r.results[2].usd-(1000*4+200*20)/1e6)<1e-12&&r.results[0].usd===0,'비용 어림');
assert(r.results.every(x=>!('r' in x)||x.r===undefined),'응답 객체를 돌려주지 않음');
// 비교: 키 없으면 그 칸만 안내
delete t.props.ANTHROPIC_API_KEY;clr();r=post({type:'aiCompare',idToken:'tok-u9',room:'sk_crm'});
assert(r.results[0].ok&&!r.results[1].ok&&/ANTHROPIC_API_KEY 없음/.test(r.results[1].err),'키 없음 안내');
// 저장소에 키 문자열이 없음
const src=require('fs').readFileSync(__dirname+'/../apps-script/notify.gs','utf8');assert(!/sk-ant-/.test(src),'키 없음');
console.log('ai_claude 366: 통과');
// 367: 기간 지정(until) — 끝 날짜를 넘는 글은 빼고, 쿼리에 endAt
{const t2=t;let q='';const o2=t2.ctx.UrlFetchApp.fetch;t2.props.GROQ_API_KEY='gk';
 t2.db.talk.msgs.sk_crm={a:{uid:'x',name:'테스트1',text:'첫날 글',ts:1000},b:{uid:'y',name:'테스트4',text:'둘째 날 글',ts:2000},c:{uid:'y',name:'테스트4',text:'셋째 날 글',ts:3000}};
 Object.keys(t2.cache).forEach(k=>{if(/^sum:/.test(k))delete t2.cache[k];});
 let asked='';t2.ctx.UrlFetchApp.fetch=function(u,o){if(/groq/.test(u)){asked=JSON.parse(o.payload).messages[1].content;return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({choices:[{message:{content:'요약'}}]}),getHeaders:()=>({})};}if(/endAt=/.test(u))q=u;return o2.call(this,u,o);};
 const r=JSON.parse(g.doPost({postData:{contents:JSON.stringify({type:'summary',idToken:'tok-u1',room:'sk_crm',since:999,until:2500,limit:600})}}).t);
 assert(r.ok&&r.count===2,'기간 안 글 2건: '+JSON.stringify(r));assert(/첫날/.test(asked)&&/둘째/.test(asked)&&!/셋째/.test(asked),'끝 날짜 넘는 글 빠짐');
 t2.ctx.UrlFetchApp.fetch=o2;}
console.log('ai_claude 367: 통과');
