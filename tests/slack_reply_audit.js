// 340: 관리 화면 「Slack 댓글 판정 점검」의 판정(slkReplyKindC)이 서버 판단 규칙과 같은지 — 서버에 slkReplyKind_ 가 있으면 글자까지 비교
const assert=require('assert'),fs=require('fs');
const html=fs.readFileSync(__dirname+'/../index.html','utf8'),gs=fs.readFileSync(__dirname+'/../apps-script/notify.gs','utf8');
const m=/const slkReplyKindC=\(function\(\)\{\n([\s\S]*?)\nreturn slkReplyKind_;\}\)\(\);/.exec(html);assert(m,'화면 판정 블록');
const K=new Function(m[1]+'\nreturn slkReplyKind_;')();
const cases={'확인했습니다':'ack','넵 확인':'ack','확인':'ack','전화 드렸습니다':'ack','접수했습니다':'ack',
 '전화로 처리 완료했습니다':'done','유선으로 안내 완료':'done','전화 처리 종료':'done','통화 후 해결됐습니다':'done','원격으로 조치 완료':'done','방문 없이 전화로 마무리했습니다':'done',
 '내일 방문 예정입니다':'plan','내일 오전 방문하겠습니다':'plan','11/9 방문 예정':'plan','전화 안내 완료했고 내일 방문 예정입니다':'plan',
 '확인 부탁드립니다':'','확인 후 연락드리겠습니다':'','확인해 보겠습니다':'','처리 완료됐나요?':'','아직 확인 안 됐습니다':'','전화 연결이 안 됐습니다':'','방문 예정이었으나 취소':'','제가 봅니다':'','방문 부탁드립니다':''};
for(const [s,e] of Object.entries(cases)) assert.strictEqual(K(s),e,s);
if(/function slkReplyKind_\(/.test(gs)){
  const line=n=>{const r=new RegExp('^const '+n+' = .*$','m').exec(gs);return r&&r[0];};
  ['PT_ASK_RE','SLK_ACKTXT_RE','SLK_DONETXT_RE','SLK_PLANTXT_RE','SLK_PLANNOT_RE','SLK_ACKBARE_RE','SLK_ACKNOT_RE'].forEach(n=>assert(line(n)&&m[1].includes(line(n)),'서버와 같은 글자: '+n));
}
assert(/openReplyAudit/.test(html)&&/댓글 판정 점검 열기/.test(html),'관리 화면 버튼');
console.log('slack_reply_audit ok');
