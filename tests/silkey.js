// 374: 실마리 열쇠를 포털이 나눠 줌 — 규칙(승인된 직원만 읽기·관리자만 쓰기·형식)과 화면(직원은 비밀번호 칸 없음)
// 376 (P0-01): 읽기 = 승인 + (명단에 있음 또는 관리자), 열쇠는 IndexedDB 에 꺼낼 수 없는 키(30분, 오프라인 유예 없음), 승인이 아니거나 권한이 없어지면 지움
//   권한 동작 시험(에뮬레이터)·브라우저 시험은 tests/security/ (npm 필요) — 여기는 node 만으로 도는 정적 확인
const fs=require('fs'),assert=require('assert');
const d=JSON.parse(fs.readFileSync(__dirname+'/../database.rules.json','utf8')).rules.talk.silkey;
assert(d,'talk/silkey 규칙 있음');
assert(/status'\)\.val\(\) === 'approved'/.test(d['.read']),'읽기 = 승인된 기기');
assert(/talk\/roster\/' \+ root\.child\('talk\/users\/' \+ auth\.uid \+ '\/team'\)\.val\(\) \+ '\/' \+ root\.child\('talk\/users\/' \+ auth\.uid \+ '\/name'\)\.val\(\)\)\.exists\(\)/.test(d['.read']),'읽기 = 명단에 있는 사람(376)');
assert(/\(\(root\.child\('talk\/admins\/' \+ auth\.uid\)\.val\(\) === true && root\.child\('talk\/users\/' \+ auth\.uid \+ '\/status'\)\.val\(\) === 'approved'\) \|\| root\.child\('talk\/roster/.test(d['.read']),'읽기 = 또는 승인된 관리자(명단 밖 지원팀)');
assert(/admins/.test(d['.write'])&&/approved/.test(d['.write']),'쓰기 = 승인된 관리자');
assert(/length === 44/.test(d['.validate'])&&/hasChildren\(\['k','s','at'\]\)/.test(d['.validate']),'값 형식');
assert(d.$other&&/\$other === 'k'/.test(d.$other['.validate']),'다른 칸 금지');
const h=fs.readFileSync(__dirname+'/../index.html','utf8');
assert(/R\("silkey"\)\.on\("value",s=>silKeyGot\(s\.val\(\)\),silKeyErr\)/.test(h),'승인 뒤 열쇠 받기 + 권한 없음이면 지움');
assert(/function silKeyGot\(v\)/.test(h)&&/function silKeyPublish\(\)/.test(h),'받기·올리기 함수');
const ou=h.slice(h.indexOf('function openSilUnlock(){'),h.indexOf('function openSilUnlock(){')+1400);
assert(/if\(!isAdmin\)\{/.test(ou)&&ou.indexOf('if(!isAdmin){')<ou.indexOf('type="password"'),'직원은 비밀번호 칸 전에 안내로 끝남');
assert(/var silKeyV=null/.test(h),'silKeyV 는 var(이른 콜백 TDZ 방지)');
/* 376 */
assert(/SIL_DB="sysmex-ts-key"/.test(h)&&/SIL_BC="sysmex-ts-key"/.test(h),'저장 자리·알림 이름 = 실마리 앱(sysmex-ts app.js KEY_DB·KEY_BC)과 같음');
assert(/SIL_GRACE=30\*60e3,SIL_BEAT=10\*60e3/.test(h),'오프라인 유예 없음 — 기한 30분, 연결돼 있으면 10분마다 확인');
assert(/if\(!silKeyV\|\|!silOnline\)return null;/.test(h),'승인 확인 전·서버 연결 전에는 예전 자리 열쇠도 쓰지 않음');
assert(/if\(silKeyV&&silOnline\)\{/.test(h),'기한 갱신은 서버와 연결돼 있을 때만(캐시 값으로 늘리지 않음 — Codex 검토 1)');
assert(/db\.ref\("\.info\/connected"\)\.on\("value"/.test(h),'연결 상태(.info/connected)를 보고 다시 연결되면 새로 확인');
assert(/function silLeaseOk\(\)\{if\(\(silKey\|\|silIdx\)&&Date\.now\(\)>=silLeaseUntil\)\{silPurge\("expired"\)/.test(h),'메모리 열쇠·검색 목록도 기한이 지나면 지움(Codex 검토 2)');
assert(/if\(g!==silGen\)\{const er=new Error\("locked"\);er\.locked=true;throw er;\}/.test(h)&&/if\(g!==silGen\)throw new Error\("locked"\);/.test(h),'받는 중 지워지면 검색 목록·부품 이름을 채우지 않음(Codex 재검토)');
assert(/setInterval\(silLeaseOk,30e3\)/.test(h)&&/\["visibilitychange","pageshow","focus"\]/.test(h),'30초마다·화면 복귀 때 기한 확인');
assert(/if\(!q\|\|!silIdx\|\|!silLeaseOk\(\)\)return \[\];/.test(h)&&/if\(!silIdx\|\|!text\|\|!silLeaseOk\(\)\)return \[\];/.test(h),'검색·대화 연결도 쓸 때 기한 확인');
assert(/silGen\+\+;silLeaseUntil=0;/.test(h)&&/if\(g!==silGen\)\{try\{await silKs\("del"\);\}catch\(e\)\{\}return;\}/.test(h),'지우는 중 끝나지 않은 저장이 열쇠를 되살리지 못함(Codex 검토 3)');
assert(/실마리 열쇠 관리/.test(h)&&/skb\.onclick=\(\)=>openSilUnlock\(\)/.test(h),'관리 화면에서 언제든 열쇠 관리·회수(Codex 검토 4)');
assert(/if\(k==="silmari"&&me&&me\.status==="approved"\)R\("silkey"\)\.once\("value"\)/.test(h),'실마리를 열 때마다 서버에서 다시 확인');
assert(/importKey\("raw",silB64\(rawB64\),"AES-GCM",false,\["decrypt"\]\)/.test(h),'저장하는 열쇠는 꺼낼 수 없음(extractable:false)');
assert(!/localStorage\.setItem\(SIL_KEY,JSON\.stringify\(\{k:[^)]*30\*864e5/.test(h),'localStorage 30일 원문 저장 없음');
const am=h.slice(h.indexOf('function applyMe(){'),h.indexOf('function applyMe(){')+2600);
assert(/if\(!me\|\|me\.status!=="approved"\)silPurge\(/.test(am)&&am.indexOf('silPurge(')<am.indexOf('if(inAppBrowser()'),'승인 아님(대기·거절·해제) → 지움, 카톡 안 화면보다 먼저');
assert(/직원 명단에 없는 사용자입니다[^\n]*silPurge\("roster"\)/.test(h),'명단 밖 → 지움');
assert(/silPurge\("signout"\)[^\n]*auth\.signOut\(\)/.test(h),'기기 초기화(로그아웃) 전에 지움');
assert(/\}else if\(v===null\)silPurge\("revoked"\)/.test(h),'서버 열쇠 회수(null) → 지움');
const pg=h.slice(h.indexOf('function silPurge(why){'),h.indexOf('function silPurge(why){')+1400);
assert(/silKs\("del"\)/.test(pg)&&/localStorage\.removeItem\(SIL_KEY\)/.test(pg),'지울 때: IndexedDB·localStorage');
assert(/BroadcastChannel\(SIL_BC\)/.test(pg)&&/t:"revoke"/.test(pg),'지울 때: 열린 실마리 화면에 알림');
assert(/\^ts-data-\|\^fstalk-data\$/.test(pg),'지울 때: 실마리 암호문 캐시만(앱 화면 캐시는 그대로)');
assert(/iframe\[data-k="silmari"\]/.test(pg)&&/\.remove\(\)/.test(pg),'지울 때: 포털 안 실마리 창 제거');
assert(/R\("silkey"\)\.remove\(\)/.test(h)&&/실마리 열쇠 회수 \(모든 기기\)/.test(h),'관리자: 열쇠 회수 버튼');
assert(/Object\.keys\(silDevJ\)\.forEach\(k=>delete silDevJ\[k\]\)/.test(h)&&/querySelectorAll\("\[data-silpv\]"\)/.test(h),'지울 때: 원인·조치 미리보기 캐시·펼친 미리보기도(Codex 재검토)');
assert(/async function silDetail\(r\)\{track\("sil"\);\n  if\(!silLeaseOk\(\)\|\|!silKey\)throw new Error\("locked"\);/.test(h),'미리보기도 기한·회수 확인');
assert(/silLockPane\(\);/.test(pg)&&/function silLockPane\(\)\{/.test(h)&&/\n      silReopen\(\);\n/.test(h),'보던 실마리 창이 잠기면 안내, 다시 받으면 새로 열기(Codex 재검토)');
assert(/\$\("appReload"\)\.onclick=[^\n]*else if\(appKey==="silmari"\)openApp\("silmari"\)/.test(h),'창이 없을 때 새로 고침 = 다시 확인');
console.log('silkey 374·376: 통과');
