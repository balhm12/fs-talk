// 374: 실마리 열쇠를 포털이 나눠 줌 — 규칙(승인된 직원만 읽기·관리자만 쓰기·형식)과 화면(직원은 비밀번호 칸 없음)
const fs=require('fs'),assert=require('assert');
const d=JSON.parse(fs.readFileSync(__dirname+'/../database.rules.json','utf8')).rules.talk.silkey;
assert(d,'talk/silkey 규칙 있음');
assert(/status'\)\.val\(\) === 'approved'/.test(d['.read'])&&!/admins/.test(d['.read']),'읽기 = 승인된 직원');
assert(/admins/.test(d['.write'])&&/approved/.test(d['.write']),'쓰기 = 승인된 관리자');
assert(/length === 44/.test(d['.validate'])&&/hasChildren\(\['k','s','at'\]\)/.test(d['.validate']),'값 형식');
assert(d.$other&&/\$other === 'k'/.test(d.$other['.validate']),'다른 칸 금지');
const h=fs.readFileSync(__dirname+'/../index.html','utf8');
assert(/R\("silkey"\)\.on\("value",s=>silKeyGot\(s\.val\(\)\)/.test(h),'승인 뒤 열쇠 받기');
assert(/function silKeyGot\(v\)/.test(h)&&/function silKeyPublish\(\)/.test(h),'받기·올리기 함수');
const ou=h.slice(h.indexOf('function openSilUnlock(){'),h.indexOf('function openSilUnlock(){')+1400);
assert(/if\(!isAdmin\)\{/.test(ou)&&ou.indexOf('if(!isAdmin){')<ou.indexOf('type="password"'),'직원은 비밀번호 칸 전에 안내로 끝남');
assert(/var silKeyV=null/.test(h),'silKeyV 는 var(이른 콜백 TDZ 방지)');
console.log('silkey 374: 통과');
