/* P0-02 보안 변경 독립 검토 게이트(.github/scripts/security-gate.js) 판정 시험 — 합성 PR 자료만, 네트워크 없음
 * 실행: node tests/security_gate.js */
const fs = require('fs'), path = require('path'), assert = require('assert');
const G = require(path.join(__dirname, '..', '.github', 'scripts', 'security-gate.js'));
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.github', 'security-review.json'), 'utf8'));
const HEAD = 'a'.repeat(40), OLD = 'b'.repeat(40);
const BOTU = { login: 'chatgpt-codex-connector[bot]', id: G.BOT_ID, type: 'Bot' }, APP = { id: G.APP_ID, slug: 'chatgpt-codex-connector' };
const PUSH = '2026-12-21T10:00:00Z', AFTER = '2026-12-21T10:05:00Z', BEFORE = '2026-12-21T09:55:00Z';
/* Codex 앱이 만든 요약 댓글(합성) */
const sum = (sha, cr, extra, o) => Object.assign({ id: 1, user: BOTU, performed_via_github_app: APP, created_at: '2026-12-21T09:00:00Z', updated_at: AFTER,
  body: '<!-- codex-pull-request-review-summary -->\n<!-- codex-review-state:v1 ' + JSON.stringify(Object.assign({ code_review: Object.assign({ commit_sha: sha, has_any_findings: false, has_unresolved_findings: false, status: 'completed' }, cr || {}), security_review: { commit_sha: null } }, extra || {})) + ' -->' }, o || {});
const thumbs = [{ user: BOTU, content: '+1', created_at: AFTER }];
const review = (sha, at) => ({ user: BOTU, commit_id: sha, submitted_at: at || AFTER, body: '<!-- codex-review-receipt:v1 -->\n### 💡 Codex Review' });
const line = { id: 77, user: BOTU };
const run = (files, comments, labels, ev) => G.decide({ cfg, files, labels: labels || [], headSha: HEAD,
  codex: G.codexEvidence(Object.assign({ comments: comments || [], reviews: [], threads: [], reviewComments: [line], reactions: thumbs, pushedAt: PUSH }, ev || {})) });
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

const ui = [{ filename: 'index.html', patch: '@@ -1 +1 @@\n-.btn{padding:8px}\n+.btn{padding:10px}' }];
ok(run(ui).state === 'success' && !run(ui).sensitive, '일반 UI 변경(index.html 의 CSS) → 대상 아님·통과');
const rules = [{ filename: 'database.rules.json', patch: '@@ -1 +1 @@\n-a\n+b' }];
ok(run(rules).sensitive && run(rules).state === 'pending', 'DB 규칙 변경 → 대상, Codex 검토 없으면 대기(머지 막힘)');
const auth = [{ filename: 'index.html', patch: '@@ -1 +1 @@\n-x\n+  R("silkey").on("value",s=>silKeyGot(s.val()),silKeyErr);' }];
ok(run(auth).sensitive, 'index.html 이라도 권한·열쇠 줄이 바뀌면 대상');
ok(run([{ filename: 'apps-script/notify.gs', patch: '+x' }]).sensitive, '서버(Apps Script·API) 변경 → 대상');
ok(run([{ filename: '.github/workflows/deploy-rules.yml', patch: '+x' }]).sensitive, '배포 설정 변경 → 대상');
ok(run([{ filename: 'index.html' }]).sensitive, '바뀐 줄을 받지 못한 큰 변경 → 안전하게 대상');
ok(run(ui, [], ['security-review']).sensitive, 'security-review 라벨 → 대상');
ok(run(rules, [sum(OLD)]).state === 'pending', '검토한 커밋 ≠ 최종 커밋 → 대기(다시 검토)');
ok(run(rules, [sum(HEAD)]).state === 'success', '최종 커밋 검토 완료·지적 없음(👍) → 통과');
ok(run(rules, [sum(HEAD, { status: 'running' })]).state === 'pending', '검토 진행 중 → 대기');
ok(run(rules, [sum(HEAD, null, { security_review: { commit_sha: HEAD, has_unresolved_findings: true } })]).state === 'failure', 'Codex 보안 검토 미해결 → 실패');
/* Codex 재검토 4 — 댓글 문구·같은 봇 계정만으로는 통과시키지 않는다 */
ok(run(rules, [sum(HEAD, null, null, { user: { login: 'someone', id: 5, type: 'User' } })]).state === 'pending', '사람이 붙여 넣은 가짜 검토 상태는 무시');
ok(run(rules, [sum(HEAD, null, null, { user: { login: 'chatgpt-codex-connector[bot]', id: 9, type: 'Bot' } })]).state === 'pending', '이름만 같은 다른 계정(id 다름)은 무시');
ok(run(rules, [sum(HEAD, null, null, { performed_via_github_app: null })]).state === 'pending', 'Codex 앱이 남긴 것이 아니면 무시');
const reply = sum(HEAD, null, null, { id: 2, created_at: '2026-12-21T09:30:00Z', body: '작업 답변입니다\n<!-- codex-pull-request-review-summary --> <!-- codex-review-state:v1 {"code_review":{"commit_sha":"' + HEAD + '","has_any_findings":false,"status":"completed"}} -->' });
ok(run(rules, [reply]).state === 'pending', '같은 봇의 작업 답변 댓글 안에 넣은 표시는 무시(요약 댓글로 시작해야 함)');
const forged = sum(HEAD, null, null, { id: 3, created_at: '2026-12-21T09:30:00Z' });
ok(run(rules, [sum(OLD), forged]).state === 'pending', '나중에 생긴 두 번째 요약 댓글은 무시 — 처음 만든 요약 댓글만 씀');
ok(run(rules, [sum(HEAD, null, null, { updated_at: BEFORE })]).state === 'pending', '요약 댓글이 최종 커밋 푸시 전에 고쳐진 것 → 대기');
ok(run(rules, [sum(HEAD)], [], { pushedAt: null }).state === 'pending', '푸시 기록을 모르면(포크 등) 통과시키지 않음');
ok(run(rules, [sum(HEAD)], [], { reactions: [] }).state === 'pending', '최종 커밋 검토 기록(PR 리뷰·👍·영수증)이 없음 → 대기');
ok(run(rules, [sum(HEAD)], [], { reactions: [{ user: { id: G.BOT_ID, type: 'User' }, content: '+1', created_at: AFTER }] }).state === 'success', '반응 API 가 봇 type 을 User 로 줘도 숫자 id 로 인정');
ok(run(rules, [sum(HEAD)], [], { reactions: [{ user: BOTU, content: '+1', created_at: BEFORE }] }).state === 'pending', '푸시 전에 달린 👍 는 이번 커밋 근거가 아님');
const rc = (sha, at, o) => Object.assign({ id: 9, user: BOTU, performed_via_github_app: APP, created_at: at || AFTER, body: '<!-- codex-review-receipt:v1 -->\n\nCodex Review: Didn\'t find any major issues.\n\n**Reviewed commit:** `' + sha.slice(0, 10) + '`' }, o || {});
ok(run(rules, [sum(HEAD, { has_any_findings: true }), rc(HEAD)], [], { reactions: [] }).state === 'success', '앱의 검토 영수증 댓글(최종 커밋) → 통과(이전 지적이 있던 PR 포함)');
ok(run(rules, [sum(HEAD), rc(OLD)], [], { reactions: [] }).state === 'pending', '영수증이 예전 커밋 것 → 대기');
ok(run(rules, [sum(HEAD), rc(HEAD, BEFORE)], [], { reactions: [] }).state === 'pending', '영수증이 푸시 전 것 → 대기');
ok(run(rules, [sum(HEAD), rc(HEAD, null, { performed_via_github_app: null })], [], { reactions: [] }).state === 'pending', '앱이 남기지 않은 영수증은 무시');
ok(run(rules, [sum(HEAD)], [], { reactions: [{ user: { id: 5, type: 'User' }, content: '+1' }] }).state === 'pending', '사람의 👍 는 근거가 아님');
const F = { has_any_findings: true, has_unresolved_findings: false };
ok(run(rules, [sum(HEAD, F)], [], { reviews: [review(HEAD)], reactions: [] }).state === 'success', '지적이 있던 검토: 최종 커밋 PR 리뷰 + 스레드 모두 해결 → 통과');
ok(run(rules, [sum(HEAD, F)], [], { reviews: [review(OLD)], reactions: [] }).state === 'pending', '지적이 있던 검토: PR 리뷰가 예전 커밋 것뿐 → 대기');
ok(run(rules, [sum(HEAD, F)], [], { reviews: [review(HEAD, BEFORE)], reactions: [] }).state === 'pending', '지적이 있던 검토: PR 리뷰가 푸시 전 시각 → 대기');
ok(run(rules, [sum(HEAD, F)], [], { reviews: [review(HEAD)], threads: [{ isResolved: false, firstCommentId: 77 }] }).state === 'failure', '댓글 값이 「미해결 없음」이어도 실제 스레드가 미해결이면 실패');
ok(run(rules, [sum(HEAD, F)], [], { reviews: [review(HEAD)], threads: [{ isResolved: false, firstCommentId: 99 }] }).state === 'success', '사람이 연 스레드는 Codex 지적으로 세지 않음');
ok(run(rules, [sum(HEAD, F)], [], { reviews: [review(HEAD)], threads: null }).state === 'pending', '스레드 상태를 못 읽으면 통과시키지 않음');
ok(run(rules, [sum(HEAD, { has_any_findings: true, has_unresolved_findings: true })], [], { reviews: [review(HEAD)], threads: [] }).state === 'failure', '줄 댓글 스레드가 없어도 검토 상태가 「미해결 있음」이면 실패(Codex 재검토)');
ok(run(rules, [sum(HEAD, { has_any_findings: null })], [], { reviews: [], reactions: [] }).state === 'pending', '검토 기록이 하나도 없으면 지적 여부와 상관없이 대기');
ok(G.changedLines('@@\n context R("admins")\n+ok').join() === 'ok', '바뀐 줄만 봄(앞뒤 문맥 줄 제외)');
/* Codex 검토 5: 기존 권한 판단 함수를 바꾸는 변경도 대상 */
ok(run([{ filename: 'index.html', patch: '@@\n-function canRoom(id){const c=ROOM_CFG[id];if(c&&c.t){if(isAdmin)return true;\n+function canRoom(id){const c=ROOM_CFG[id];if(c&&c.t){' }]).sensitive, '방 권한(canRoom) 관리자 예외 삭제 → 대상');
ok(run([{ filename: 'index.html', patch: '@@\n-const ROOM_SCOPE={west:["FS WEST"]};\n+const ROOM_SCOPE={west:["FS WEST","FS EAST"]};' }]).sensitive, '방 공개 범위(ROOM_SCOPE) 변경 → 대상');
ok(run([{ filename: 'index.html', patch: '@@\n+const kpiFull=()=>true;' }]).sensitive, 'KPI 전체 화면 권한(kpiFull) 변경 → 대상');
ok(run([{ filename: 'index.html', patch: '@@\n+    if(isAdmin){ showAll(); }' }]).sensitive, '관리자 조건(isAdmin) 사용 변경 → 대상');
ok(!run([{ filename: 'index.html', patch: '@@\n+.urow .nm2{font-weight:700}' }]).sensitive, '관리 화면 글자 굵기 같은 순수 화면 변경 → 대상 아님');
/* Codex 재검토: 근거를 모으다 API 가 실패해도 예전 통과 상태가 남지 않게 — 먼저 「판정 중」을 쓴다(가짜 fetch 로 실제 스크립트 실행) */
{
  const os = require('os'), cp = require('child_process');
  const mock = path.join(os.tmpdir(), 'gate-mock-' + process.pid + '.js'), out = mock + '.out';
  fs.writeFileSync(mock, `const calls=[];global.fetch=async(u,o={})=>{calls.push({m:o.method||'GET',p:new URL(u).pathname,b:o.body?JSON.parse(o.body):null});
    const p=new URL(u).pathname,J=(s,b)=>({ok:s<300,status:s,json:async()=>b});
    if(o.method==='POST'&&/\\/statuses\\//.test(p))return J(201,{});
    if(/\\/pulls\\/7$/.test(p))return J(200,{state:'open',head:{sha:'${HEAD}',ref:'x',repo:{full_name:'o/r'}},labels:[{name:'security-review'}]});
    return J(503,{});};
  process.on('exit',()=>require('fs').writeFileSync(process.env.MOCK_OUT,JSON.stringify(calls)));`);
  const env = Object.assign({}, process.env, { GITHUB_TOKEN: 'x', GITHUB_REPOSITORY: 'o/r', PR_NUMBER: '7', HEAD_SHA: HEAD, MOCK_OUT: out, DRY_RUN: '', GITHUB_STEP_SUMMARY: '' });
  const r = cp.spawnSync(process.execPath, ['-r', mock, path.join(__dirname, '..', '.github', 'scripts', 'security-gate.js')], { env, encoding: 'utf8' });
  const calls = JSON.parse(fs.readFileSync(out, 'utf8')), posts = calls.filter(c => c.m === 'POST');
  try { fs.unlinkSync(mock); fs.unlinkSync(out); } catch (e) {}
  ok(r.status !== 0 && posts.length >= 1 && posts.every(c => c.b.state === 'pending') && calls[0].m === 'POST', '파일 목록 API 가 503 이어도 먼저 쓴 「판정 중」만 남고 통과는 쓰지 않음(PR 을 읽기 전에 씀)');
}
/* 2026-12-22: 게이트 시작 방식 — 공개 저장소는 pull_request_target 이 막혀(startup_failure) workflow_run 으로 */
{
  const wf = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'security-review.yml'), 'utf8');
  const pc = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'pr-checks.yml'), 'utf8');
  const on = wf.slice(wf.indexOf('\non:'), wf.indexOf('\npermissions:'));
  ok(!/pull_request_target/.test(on), '게이트가 pull_request_target 으로 시작하지 않음(공개 저장소에서 막힘)');
  const pcName = (/^name:\s*(.+)$/m.exec(pc) || [])[1].trim();
  ok(new RegExp('workflow_run:\\s*\\n\\s*workflows:\\s*\\["' + pcName + '"\\]\\s*\\n\\s*types:\\s*\\[completed\\]').test(on), '「' + pcName + '」이 끝나면 게이트 시작(workflow_run)');
  ok(/github\.event\.workflow_run\.event == 'pull_request' && github\.event\.workflow_run\.pull_requests\[0\]\.number/.test(wf), 'PR 에 대한 검사가 끝났을 때만 판정');
  ok(/HEAD_SHA: \$\{\{ github\.event\.workflow_run\.head_sha \}\}/.test(wf) && /PR_NUMBER: \$\{\{ [^}]*github\.event\.workflow_run\.pull_requests\[0\]\.number/.test(wf), '검사한 커밋·PR 번호를 판정에 넘김');
  ok(/ref: \$\{\{ github\.event\.repository\.default_branch \}\}/.test(wf) && !/ref: \$\{\{ github\.event\.workflow_run\.head/.test(wf), 'PR 코드는 받지 않음(기본 브랜치만 체크아웃)');
}
console.log('security_gate: 통과 ' + n + '항목');
