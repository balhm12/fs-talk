/* 381: 명단에서 빠진 사람(퇴사자)의 개인 KPI 기록 정리 — node tests/kpi_left.js
 * 「KPI 다시 올리기」가 이번에 올리지 않은 kpime 항목을 지우는지, 팀장·팀 화면이 명단에 없는 사람의 남은 기록을 세지 않는지(정적 확인 + 정리 규칙 모의 실행). */
const fs = require('fs'), path = require('path');
const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } };

ok(/const L=rosterList\(\);if\(L\.length\)\{const keep=new Set\(L\.map\(p=>personKey\(p\.team,p\.name\)\)\);/.test(idx), '명단을 못 읽었을 때(빈 목록) 정리를 건너뛰지 않음');
ok(/Object\.keys\(old\)\.forEach\(k=>\{if\(!keep\.has\(k\)&&!\(\("kpime\/"\+k\) in up\)\)up\["kpime\/"\+k\]=null;\}\)/.test(idx), '명단에 없는 kpime 항목만 지우지 않음');
ok(/up\["kpime\/"\+k\]=null;\}\);\}\}catch\(e\)\{\}\n\s*await R\(""\)\.update\(up\);/.test(idx), '정리가 한 번의 update 안에 들어가지 않음');
ok(/const kpiInRoster=n=>\{const L=rosterList\(\);return !L\.length\|\|L\.some\(x=>x\.name===n\);\};/.test(idx), 'kpiInRoster 가 없음(명단을 못 읽으면 거르지 않아야 함)');
ok(/all=kpiAll\?Object\.values\(kpiAll\)\.filter\(r=>r&&r\.name&&kpiInRoster\(r\.name\)\):\[\]/.test(idx), '홈 팀 KPI 가 명단에 없는 사람을 셈');
ok(/filter\(r=>r&&r\.name&&kpiInRoster\(r\.name\)&&\(String\(r\.team/.test(idx), '팀 화면 팀원 KPI 가 명단에 없는 사람을 셈');

// 정리 규칙 모의 실행 (가명)
const prune = (L, up, old) => { if (L.length) { const keep = new Set(L); Object.keys(old).forEach(k => { if (!keep.has(k) && !(('kpime/' + k) in up)) up['kpime/' + k] = null; }); } return up; };
const old = { 'FS CENTRAL_테스트A': {}, 'FS CENTRAL_테스트B': {}, 'FS CENTRAL_테스트C': {} };
// 명단 = A·C (B 는 퇴사), 이번 계산 결과에는 A 만 있음
let up = prune(['FS CENTRAL_테스트A', 'FS CENTRAL_테스트C'], { 'kpime/FS CENTRAL_테스트A': { name: '테스트A' } }, old);
ok(up['kpime/FS CENTRAL_테스트B'] === null, '명단에서 빠진 사람 항목이 지움(null)으로 들어가지 않음');
ok(up['kpime/FS CENTRAL_테스트A'] && up['kpime/FS CENTRAL_테스트A'].name === '테스트A', '이번에 올린 사람 항목이 덮여 지워짐');
ok(!('kpime/FS CENTRAL_테스트C' in up), '명단에 있는데 이번 계산에 없는 사람 항목을 지움');
// 명단을 못 읽음(빈 목록) → 아무것도 지우지 않음
up = prune([], { 'kpime/FS CENTRAL_테스트A': { name: '테스트A' } }, old);
ok(!Object.values(up).some(v => v === null), '명단을 못 읽었는데 기록을 지움');

console.log(`kpi_left: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
