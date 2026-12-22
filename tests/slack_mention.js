// 377: Slack 워크플로 글의 이름 없는 멘션(<@U…>)에 이름 붙이기 시험 (가명 데이터, 네트워크 없음) — node tests/slack_mention.js
const src=require('fs').readFileSync(__dirname+'/../apps-script/notify.gs','utf8');
const pick=n=>{const i=src.indexOf('function '+n+'(');if(i<0)throw new Error('없음: '+n);let d=0,j=src.indexOf('{',i);for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'&&!--d)break;}return src.slice(i,j+1);};
const DIR={U0TEST1:'테스트1(Tess)',W0TEST2:'[동부팀] 테스트2',U0BAD:''};   // 가짜 Slack 사용자 — U0BAD 는 조회 실패
let calls=0;
const slkUser_=(u,c)=>{calls++;return DIR[u]===undefined?'':DIR[u];};
const SLK_NC={};
eval(['slkLabelMentions_','slkClean_','slkPerson_'].map(pick).join('\n'));
let fail=0;const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b)){fail++;console.log('✗',m,'\n  got',JSON.stringify(a),'\n  exp',JSON.stringify(b));}else console.log('✓',m);};
eq(slkClean_(slkLabelMentions_('<@U0TEST1> 님의 요청 사항입니다.')),'@테스트1 님의 요청 사항입니다.','워크플로 글: 이름 없는 멘션 → @이름');
eq(slkClean_(slkLabelMentions_('<@W0TEST2> 확인 부탁')),'@테스트2 확인 부탁','W로 시작하는 사용자·팀 머리말 빼기');
eq(slkClean_(slkLabelMentions_('<@U0TEST1|테스트9> 기존 형식')),'@테스트9 기존 형식','이름 붙은 멘션은 그대로');
eq(slkLabelMentions_('<@U0BAD> 조회 실패'),'<@U0BAD> 조회 실패','이름을 못 찾으면 원래 멘션 유지');
eq(slkLabelMentions_('<!subteam^S0AAAA> <#C0AAA> 그룹·채널'),'<!subteam^S0AAAA> <#C0AAA> 그룹·채널','그룹·채널 멘션은 건드리지 않음');
const api=pick('slackApi_');
eq(/conversations\.history' \|\| method === 'conversations\.replies'\) && Array\.isArray\(j\.messages\)\)[\s\S]*slkLabelMentions_\(m\.text\)/.test(api),true,'Slack 글 읽기(history·replies) 응답에 이름 붙이기 적용');
eq(/^const NOTIFY_VER = 'v103';/m.test(src),true,'서버 버전 v103');
/* 이미 들어온 글 한 번 보정(slkMentionFix377_) — 가짜 DB */
{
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
if(fail){console.log('\nslack_mention: 실패 '+fail);process.exit(1);}
console.log('\nslack_mention: 통과');
