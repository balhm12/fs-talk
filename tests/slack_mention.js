// 377: Slack 워크플로 글의 이름 없는 멘션(<@U…>)을 화면 글에서 「@이름」으로 — 원문·담당자 고르기는 그대로 (가명 데이터, 네트워크 없음)
// node tests/slack_mention.js
const src=require('fs').readFileSync(__dirname+'/../apps-script/notify.gs','utf8');
const pick=n=>{const i=src.indexOf('function '+n+'(');if(i<0)throw new Error('없음: '+n);let d=0,j=src.indexOf('{',i);for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'&&!--d)break;}return src.slice(i,j+1);};
const DIR={U0TEST1:'테스트1(Tess)',W0TEST2:'[동부팀] 테스트2',U0BAD:''};   // 가짜 Slack 사용자 — U0BAD 는 조회 실패
const slkUser_=(u,c)=>DIR[u]===undefined?'':DIR[u];
const SLK_NC={}, SLK_NM={};
eval(['slkNameMentions_','slkClean_','slkPerson_'].map(pick).join('\n'));
let fail=0;const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b)){fail++;console.log('✗',m,'\n  got',JSON.stringify(a),'\n  exp',JSON.stringify(b));}else console.log('✓',m);};

/* Slack 읽기(slackApi_) — 가짜 응답으로 실제 함수를 돌림 */
const P_=()=>'xoxb-test';
const RAW='<@U0TEST1> 님의 요청 사항입니다.\n담당 <@U0TEST3|테스트3> · 참고 <@W0TEST2> · <@U0BAD> · <!subteam^S0AAAA>';
const UF_={fetch:()=>({getResponseCode:()=>200,getHeaders:()=>({}),getContentText:()=>JSON.stringify({ok:true,messages:[{ts:'1.1',text:RAW}]})})};
eval(pick('slackApi_'));
const j=slackApi_('conversations.history',{channel:'C0'});
eq(j.messages[0].text,RAW,'원문(m.text)은 바꾸지 않음');
eq(SLK_NM,{U0TEST1:'테스트1',W0TEST2:'테스트2'},'이름 없는 멘션의 이름표만 채움(못 찾은 것은 넣지 않음)');
eq(slkClean_(RAW),'@테스트1 님의 요청 사항입니다.\n담당 @테스트3 · 참고 @테스트2 · <@U0BAD> ·','화면 글: @이름 — 이름 붙은 멘션·그룹 멘션 처리는 예전 그대로, 못 찾은 것은 그대로');
/* Codex 검토: 담당자 고르기(이름 붙은 첫 멘션)는 원문으로 — 요청자가 담당자로 바뀌지 않음 */
const men=/<@([A-Z0-9]+)\|([^>]*)>/.exec(j.messages[0].text);
eq(men&&men[2],'테스트3','담당자 = 이름 붙은 첫 멘션(요청자 멘션에 이름이 붙지 않음)');
eq(/m\.text\s*=(?!=)/.test(pick('slackApi_')),false,'slackApi_ 는 m.text 에 쓰지 않음');

/* 포털 화면(index.html)의 slkClean_ 은 서버와 글자 그대로 같고, 화면 이름표는 비어 있음 */
const html=require('fs').readFileSync(__dirname+'/../index.html','utf8');
eq(/const SLK_NM=\{\};/.test(html),true,'화면에도 SLK_NM(빈 표)');

/* 이미 들어온 글 한 번 보정(slkMentionFix377_) — 가짜 DB */
{
  for(const k in SLK_NM) delete SLK_NM[k];
  const ROOM_SCOPE={west:['FS WEST']}, SLACK_CH={C1:{pr:'sk_talk'},C2:{pr:'sk_cso'}};
  const DB={'talk/msgs/west':{s1_1t:{uid:'slack',text:'<@U0TEST1> 님의 요청'},s1_2t:{uid:'u9',text:'<@U0TEST1> 사람 글은 그대로'}},
    'talk/msgs/sk_talk':{s1_1:{uid:'slack',text:'<@U0TEST1> 님의 요청'},s1_3:{uid:'slack',text:'멘션 없음',slk:{th:{r1:{n:'x',t:'<@U0TEST1> 답글만 멘션'}}}},s1_4:{uid:'slack',text:'<@U0BAD> 못 찾음'}},
    'talk/msgs/sk_cso':{},
    'talk/slack/req':{cso_1:{at:Date.now(),f:{sym:'<@W0TEST2> 확인'},th:{a:{n:'x',t:'<@U0TEST1> 답글'}}},cso_2:{at:Date.now(),f:{sym:'평범'}}}};
  const dbQuery_=(p)=>DB[p]||{}; const W={}; const dbTalk_=(u)=>Object.assign(W,u);
  eval(pick('slkMentionFix377_'));
  const n=slkMentionFix377_();
  eq(W,{'msgs/west/s1_1t/text':'@테스트1 님의 요청','msgs/sk_talk/s1_1/text':'@테스트1 님의 요청','msgs/sk_talk/s1_3/slk/th/r1/t':'@테스트1 답글만 멘션','slack/req/cso_1/f/sym':'@테스트2 확인','slack/req/cso_1/th/a/t':'@테스트1 답글'},'이미 들어온 Slack 글(채널·팀 방 본문·스레드 답글·요청함 칸·답글)만 고침 — 사람 글·못 찾은 이름은 그대로');
  eq(n,4,'바꾼 글 수(방 글 3 + 요청 1)');
  eq(/!opt\.newOnly && !PR\.SLK_MEN_377\)[^\n]*slkMentionFix377_\(\)[^\n]*setProperty\('SLK_MEN_377'/.test(src),true,'한 번만(SLK_MEN_377) 돌고 결과를 남김');
}
eq(/^const NOTIFY_VER = 'v1(0[3-9]|[1-9]\d)';/m.test(src),true,'서버 버전 v103 이상');
if(fail){console.log('\nslack_mention: 실패 '+fail);process.exit(1);}
console.log('\nslack_mention: 통과');
