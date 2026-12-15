// 353: #new-crm-fs-오류-개선 → 포털 채널 방 sk_crm 만(팀·사무소방 복사·요청함·현장 판정 없음), 포털에서 쓰면 Slack 으로
const assert=require('assert');const t=require('./slack_pull.js');t.cache.at='tok';
const now=Date.now()/1000, CH='C0CSMM0EYAW';
t.hist[CH]=[{ts:(now-40*86400).toFixed(6),user:'U2',text:'40일 전 오류 글'},{ts:(now-30).toFixed(6),user:'U2',text:'<기술 요청>\n<인계 : FS WEST>\n기관명 : 테스트병원\n장비 : XN-1000\n요청사항 : 이동합니다'}];
t.g.slackPull(true);
const room=(t.db.talk.msgs||{}).sk_crm||{};
const vs=Object.values(room).filter(v=>!/40일 전/.test(v.text));
// 356: 채널 방만 있는 채널은 처음 한 번 지난 글 전부(oldest 없이 받음)
assert(Object.values(room).some(v=>/40일 전/.test(v.text)),'40일 전 글도 채널 방에');
assert(t.props['SLK_CHAN_ALL_'+CH]==='1'&&t.props['SLK_CHAN_BF_'+CH]==='1','지난 글 채우기 끝 표시');
assert(t.calls.some(u=>u.includes('conversations.history')&&u.includes(CH)&&!u.includes('oldest')),'oldest 없이 처음부터');
assert(vs.length===1&&vs[0].uid==='slack'&&vs[0].slk.ch===CH&&vs[0].slk.cn==='new-crm-fs-오류-개선','채널 글이 sk_crm 방에');
const copies=Object.keys(t.db.talk.msgs).filter(r=>r!=='sk_crm').some(r=>Object.values(t.db.talk.msgs[r]).some(v=>v.slk&&v.slk.ch===CH));
assert(!copies,'팀·사무소방에 복사하지 않음');
assert(!Object.values(t.db.talk.slack.req||{}).some(r=>r&&r.ch===CH),'요청함에 넣지 않음');
assert(!Object.values(t.db.talk.slack.feed||{}).some(r=>r&&r.ch===CH),'현장 대화 기록(feed)에 넣지 않음');
// 포털 → Slack
t.db.talk.users={u9:{name:'테스트2',team:'FS WEST',status:'approved'}};
const r=t.g.slackSend_({idToken:'tok-u9',room:'sk_crm',text:'시험 글'});
assert(r.ok,'포털에서 쓴 글 전송: '+JSON.stringify(r));
assert(t.sent.some(p=>p.channel===CH&&/시험 글/.test(p.text)),'Slack 채널로 보냄');
assert(Object.values(t.db.talk.msgs.sk_crm).some(v=>v.slk&&v.slk.out),'채널 방에 보낸 글 저장');
console.log('slack_crm_room ok');
// 357: 앱이 채널에 없으면 원인을 알려 줌
{const g=t.g;const e=g.slkErrText_('Slack chat.postMessage: not_in_channel',{name:'new-crm-fs-오류-개선'});
 assert(/invite @fs-portal/.test(e)&&/new-crm/.test(e),'not_in_channel 안내: '+e);
 assert(/찾지 못했/.test(g.slkErrText_('Slack conversations.history: channel_not_found',{name:'a'})),'channel_not_found 안내');
 assert(g.slkErrText_('Slack chat.postMessage: foo_bar',{name:'a'})==='Slack 전송 실패 (foo_bar)','그 밖 오류');
 console.log('slack_crm_room 357 ok');}
