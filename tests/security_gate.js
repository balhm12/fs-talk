/* P0-02 보안 변경 독립 검토 게이트(.github/scripts/security-gate.js) 판정 시험 — 합성 PR 자료만, 네트워크 없음
 * 실행: node tests/security_gate.js */
const fs = require('fs'), path = require('path'), assert = require('assert');
const G = require(path.join(__dirname, '..', '.github', 'scripts', 'security-gate.js'));
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.github', 'security-review.json'), 'utf8'));
const HEAD = 'a'.repeat(40), OLD = 'b'.repeat(40);
const bot = (sha, extra) => ({ user: { login: 'chatgpt-codex-connector[bot]', type: 'Bot' }, updated_at: '2026-12-21T00:00:00Z',
  body: '<!-- codex-pull-request-review-summary --> <!-- codex-review-state:v1 ' + JSON.stringify(Object.assign({ code_review: { commit_sha: sha, has_any_findings: false, has_unresolved_findings: false, status: 'completed' }, security_review: { commit_sha: null } }, extra || {})) + ' -->' });
const run = (files, comments, labels) => G.decide({ cfg, files, labels: labels || [], headSha: HEAD, states: G.codexStates(comments || []) });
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
ok(run(rules, [bot(OLD)]).state === 'pending', '검토한 커밋 ≠ 최종 커밋 → 대기(다시 검토)');
ok(run(rules, [bot(HEAD)]).state === 'success', '최종 커밋 검토 완료·지적 없음 → 통과');
ok(run(rules, [bot(HEAD, { code_review: { commit_sha: HEAD, has_unresolved_findings: true, status: 'completed' } })]).state === 'failure', '미해결 지적 → 실패');
ok(run(rules, [bot(HEAD, { code_review: { commit_sha: HEAD, has_unresolved_findings: false, status: 'in_progress' } })]).state === 'pending', '검토 진행 중 → 대기');
ok(run(rules, [bot(HEAD, { security_review: { commit_sha: HEAD, has_unresolved_findings: true } })]).state === 'failure', 'Codex 보안 검토 미해결 → 실패');
const fake = bot(HEAD); fake.user = { login: 'someone', type: 'User' };
ok(run(rules, [fake]).state === 'pending', '사람이 붙여 넣은 가짜 검토 상태는 무시');
const fake2 = bot(HEAD); fake2.user = { login: 'chatgpt-codex-connector[bot]', type: 'User' };
ok(run(rules, [fake2]).state === 'pending', '봇이 아닌 계정은 무시');
ok(run(rules, [bot(HEAD), Object.assign(bot(OLD), { updated_at: '2026-12-22T00:00:00Z' })]).state === 'pending', '가장 최근 검토 상태를 씀');
ok(G.changedLines('@@\n context R("admins")\n+ok').join() === 'ok', '바뀐 줄만 봄(앞뒤 문맥 줄 제외)');
/* Codex 검토 5: 기존 권한 판단 함수를 바꾸는 변경도 대상 */
ok(run([{ filename: 'index.html', patch: '@@\n-function canRoom(id){const c=ROOM_CFG[id];if(c&&c.t){if(isAdmin)return true;\n+function canRoom(id){const c=ROOM_CFG[id];if(c&&c.t){' }]).sensitive, '방 권한(canRoom) 관리자 예외 삭제 → 대상');
ok(run([{ filename: 'index.html', patch: '@@\n-const ROOM_SCOPE={west:["FS WEST"]};\n+const ROOM_SCOPE={west:["FS WEST","FS EAST"]};' }]).sensitive, '방 공개 범위(ROOM_SCOPE) 변경 → 대상');
ok(run([{ filename: 'index.html', patch: '@@\n+const kpiFull=()=>true;' }]).sensitive, 'KPI 전체 화면 권한(kpiFull) 변경 → 대상');
ok(run([{ filename: 'index.html', patch: '@@\n+    if(isAdmin){ showAll(); }' }]).sensitive, '관리자 조건(isAdmin) 사용 변경 → 대상');
ok(!run([{ filename: 'index.html', patch: '@@\n+.urow .nm2{font-weight:700}' }]).sensitive, '관리 화면 글자 굵기 같은 순수 화면 변경 → 대상 아님');
console.log('security_gate: 통과 ' + n + '항목');
