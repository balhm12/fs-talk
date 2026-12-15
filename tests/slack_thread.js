// 360: Slack 스레드 답글(댓글) → 포털 채널 방 원글의 slk.th, 바뀐 스레드만 다시 읽음, NEW CRM 지난 댓글 채우기
const assert=require('assert');const t=require('./slack_pull.js');t.cache.at='tok';
const CH='C0CSMM0EYAW',now=Date.now()/1000;
const p1=(now-3600).toFixed(6),p2=(now-20*86400).toFixed(6);
t.props['SLK_CHAN_ALL_'+CH]='1';t.props['SLK_CHAN_BF_'+CH]='1';t.props['SLK_IMG_DONE_'+CH]='1';t.props['SLK_TS_'+CH]=(now-30).toFixed(6);
t.hist[CH]=[{ts:p1,user:'U1',text:'CRM 저장이 안 됩니다',reply_count:2,latest_reply:(now-100).toFixed(6)},{ts:p2,user:'U2',text:'지난 문의',reply_count:1,latest_reply:(now-19*86400).toFixed(6)}];
t.replies[CH+'|'+p1]=[{ts:(now-200).toFixed(6),user:'U2',text:'확인해 보겠습니다'},{ts:(now-100).toFixed(6),user:'U3',text:'수정 배포했습니다'}];
t.replies[CH+'|'+p2]=[{ts:(now-19*86400).toFixed(6),user:'U2',text:'처리 완료'}];
const k1='s'+p1.replace('.','_'),k2='s'+p2.replace('.','_');
t.db.talk.msgs=t.db.talk.msgs||{};t.db.talk.msgs.sk_crm={[k1]:{uid:'slack',name:'테스트1',text:'CRM 저장이 안 됩니다',ts:1,slk:{ch:CH,ts:p1}},[k2]:{uid:'slack',name:'테스트2',text:'지난 문의',ts:2,slk:{ch:CH,ts:p2}}};
const n0=t.calls.filter(u=>/conversations\.replies/.test(u)).length;
t.g.slackPull(true);
const m1=t.db.talk.msgs.sk_crm[k1],m2=t.db.talk.msgs.sk_crm[k2];
assert(m1.slk.th&&m1.slk.th.length===2&&m1.slk.thn===2,'최근 글 댓글 2개: '+JSON.stringify(m1.slk));
assert(m1.slk.th[0].t==='확인해 보겠습니다'&&m1.slk.th[1].n,'순서·이름');
assert(m1.text==='CRM 저장이 안 됩니다','원글 그대로');
assert(m2.slk.th&&m2.slk.th[0].t==='처리 완료','지난 글 댓글(지난 댓글 채우기)');
assert(t.props['SLK_THR_DONE_'+CH]==='1','지난 댓글 끝 표시');
const n1=t.calls.filter(u=>/conversations\.replies/.test(u)).length;
// 바뀐 게 없으면 다시 읽지 않음
delete t.cache['slkThrBf_'+CH];t.g.slackPull(true);
const n2=t.calls.filter(u=>/conversations\.replies/.test(u)).length;
assert(n2===n1,'답글 그대로면 다시 안 읽음 '+n1+'→'+n2);
// 새 답글 → 다시 읽음
t.replies[CH+'|'+p1].push({ts:(now-10).toFixed(6),user:'U2',text:'다시 확인 부탁'});t.hist[CH][0].reply_count=3;t.hist[CH][0].latest_reply=(now-10).toFixed(6);
t.g.slackPull(true);
assert(t.db.talk.msgs.sk_crm[k1].slk.th.length===3,'새 답글 반영');
// 포털에 원글이 없는 스레드는 빈 글을 만들지 않음
const p3=(now-7200).toFixed(6);t.hist[CH].push({ts:p3,user:'U1',text:'x',reply_count:1,latest_reply:(now-50).toFixed(6)});t.replies[CH+'|'+p3]=[{ts:(now-50).toFixed(6),user:'U2',text:'y'}];
t.g.slackPull(true);
assert(!t.db.talk.msgs.sk_crm['s'+p3.replace('.','_')],'원글 없는 자리에 쓰지 않음');
console.log('slack_thread 360: 통과');
