/* 381: 명단에서 빠진 사람(퇴사자)의 개인 KPI 기록 정리 — node tests/kpi_left.js
 * 「KPI 다시 올리기」가 이번에 올리지 않은 kpime 항목을 지우는지, 팀장·팀 화면이 명단에 없는 사람의 남은 기록을 세지 않는지(정적 확인 + 정리 규칙 모의 실행). */
const fs = require('fs'), path = require('path');
const idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } };

ok(/Object\.keys\(old\)\.forEach\(k=>\{if\(!\(\("kpime\/"\+k\) in up\)\)up\["kpime\/"\+k\]=null;\}\)/.test(idx), '올리지 않은 kpime 항목을 지우지 않음');
ok(/up\["kpime\/"\+k\]=null;\}\);\}catch\(e\)\{\}\n\s*await R\(""\)\.update\(up\);/.test(idx), '정리가 한 번의 update 안에 들어가지 않음');
ok(/const kpiInRoster=n=>\{const L=rosterList\(\);return !L\.length\|\|L\.some\(x=>x\.name===n\);\};/.test(idx), 'kpiInRoster 가 없음(명단을 못 읽으면 거르지 않아야 함)');
ok(/all=kpiAll\?Object\.values\(kpiAll\)\.filter\(r=>r&&r\.name&&kpiInRoster\(r\.name\)\):\[\]/.test(idx), '홈 팀 KPI 가 명단에 없는 사람을 셈');
ok(/filter\(r=>r&&r\.name&&kpiInRoster\(r\.name\)&&\(String\(r\.team/.test(idx), '팀 화면 팀원 KPI 가 명단에 없는 사람을 셈');

// 정리 규칙 모의 실행 (가명)
const up = { 'kpisvc': {}, 'kpime/FS CENTRAL_테스트A': { name: '테스트A' } };
const old = { 'FS CENTRAL_테스트A': {}, 'FS CENTRAL_테스트B': {} };
Object.keys(old).forEach(k => { if (!(('kpime/' + k) in up)) up['kpime/' + k] = null; });
ok(up['kpime/FS CENTRAL_테스트B'] === null, '명단에서 빠진 사람 항목이 지움(null)으로 들어가지 않음');
ok(up['kpime/FS CENTRAL_테스트A'] && up['kpime/FS CENTRAL_테스트A'].name === '테스트A', '이번에 올린 사람 항목이 덮여 지워짐');

console.log(`kpi_left: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
