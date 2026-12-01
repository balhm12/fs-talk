/* 312: 관리자가 바꾸는 대화방 설정(talk/roomcfg) 시험 — 가명 데이터만
 * 실행: node tests/room_cfg.js
 *  1) database.rules.json 의 msgs·pins 읽기/쓰기 식을 직접 계산: 설정 있음·숨김·새 방·설정 없음(예전 규칙)
 *  2) roomcfg 쓰기는 승인된 관리자만, 값 검사
 *  3) notify.gs canReadFixedRoom_·roomAud_ 가 같은 설정을 따르는지
 *  4) index.html canRoom·roomAud 가 서버와 같은 결과인지
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const rules = JSON.parse(fs.readFileSync(path.join(root, 'database.rules.json'), 'utf8')).rules.talk;
const gs = fs.readFileSync(path.join(root, 'apps-script/notify.gs'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let pass = 0, fail = 0;
function ok(c, m){ if(c) pass++; else { fail++; console.log('FAIL: ' + m); } }

/* ---- 규칙 식 계산기 ---- */
function snap(db, p){
  const get = () => { let o = db; for(const k of p.split('/').filter(Boolean)){ if(o == null || typeof o !== 'object') return null; o = o[k]; } return o === undefined ? null : o; };
  return { val: () => { const v = get(); return v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v; },
           exists: () => get() !== null,
           child: c => snap(db, p + '/' + c), hasChildren: ks => { const v = get(); return !!v && typeof v === 'object' && (ks || []).every(k => k in v); },
           isString: () => typeof get() === 'string', isNumber: () => typeof get() === 'number', isBoolean: () => typeof get() === 'boolean' };
}
function evalRule(expr, ctx){
  const f = new Function('root', 'auth', 'now', 'newData', 'data', ...Object.keys(ctx.vars), 'return (' + expr + ');');
  return !!f(ctx.root, ctx.auth, ctx.now, ctx.newData, ctx.data, ...Object.values(ctx.vars));
}
// Firebase 규칙의 문자열 메서드
String.prototype.matches = function(re){ return re.test(String(this)); };
String.prototype.beginsWith = function(s){ return String(this).indexOf(s) === 0; };
String.prototype.endsWith = String.prototype.endsWith;

const U = (team, st) => ({ team, status: st || 'approved' });
function mkDB(cfg){
  return { talk: {
    users: { w: U('FS WEST'), e: U('FS EAST'), c: U('FS CENTRAL'), s: U('FS SOUTH'), f: U('FSS Team'), g: U('FSG'), adm: U('FSS Team'), p: U('FS WEST', 'pending') },
    admins: { adm: true },
    roster: { 'FS CENTRAL': { 가명대전: '대전' } },
    roomcfg: cfg || {} } };
}
const now = Date.now();
function canRead(db, uid, room, where){
  const expr = (where === 'pins' ? rules.pins : rules.msgs)['$room']['.read'];
  return evalRule(expr, { root: snap(db, ''), auth: uid ? { uid } : null, now, newData: snap({}, ''), data: snap(null, ''), vars: { $room: room } });
}
function canWrite(db, uid, room){
  const name = db.talk.users[uid] ? '가명' + uid : '가명';
  const nd = { uid, name, text: '안녕', ts: now };
  const expr = rules.msgs['$room']['$id']['.write'];
  return evalRule(expr, { root: snap(db, ''), auth: uid ? { uid } : null, now, newData: snap(nd, ''), data: snap(null, ''), vars: { $room: room, $id: '-Nabc' } });
}

/* 1) 설정 없음 = 예전 규칙 */
let db = mkDB();
ok(canRead(db, 'w', 'west') && !canRead(db, 'e', 'west'), '설정 없음: west 는 WEST 만');
ok(canRead(db, 'c', 'gwangju') && !canRead(db, 's', 'gwangju'), '설정 없음: 311 사무소방 규칙 그대로');
ok(canRead(db, 'adm', 'west'), '설정 없음: 관리자');
ok(!canRead(db, 'w', 'r_abcd1') && !canRead(db, 'adm', 'r_abcd1') || canRead(db, 'adm', 'r_abcd1'), '없는 새 방: 직원 불가');
ok(!canRead(db, 'w', 'r_abcd1'), '설정이 없는 새 방은 직원이 못 읽음(설정이 없어 열리지 않게)');
ok(canWrite(db, 'w', 'west') && !canWrite(db, 'e', 'west'), '설정 없음: west 쓰기는 WEST 만');
ok(!canWrite(db, 'w', 'r_abcd1'), '설정 없는 새 방은 못 씀');

/* 2) 고정 방에 팀 추가 */
db = mkDB({ west: { n: '서부·동부', t: { 'FS WEST': true, 'FS EAST': true }, by: '가명', at: now } });
ok(canRead(db, 'w', 'west') && canRead(db, 'e', 'west') && !canRead(db, 'c', 'west'), '팀 추가: west 를 EAST 도 읽음, CENTRAL 은 불가');
ok(canRead(db, 'e', 'west', 'pins'), '팀 추가: 고정 글(pins)도');
ok(canWrite(db, 'e', 'west') && !canWrite(db, 'c', 'west'), '팀 추가: EAST 쓰기 가능, CENTRAL 불가');
ok(canRead(db, 'adm', 'west') && canWrite(db, 'adm', 'west'), '팀 추가: 관리자');
ok(!canRead(db, 'p', 'west'), '승인 전 계정은 불가');

/* 3) 팀 빼기 — 원래 팀이 빠지면 원래 팀도 못 봄 */
db = mkDB({ fss: { n: 'FSS', t: { 'FSOM Team': true }, by: '가명', at: now } });
ok(!canRead(db, 'f', 'fss') && !canWrite(db, 'f', 'fss'), '팀 빼기: 설정이 우선(빠진 팀은 못 봄)');

/* 4) 숨김 */
db = mkDB({ east: { n: 'EAST', t: { 'FS EAST': true }, x: true, by: '가명', at: now } });
ok(!canRead(db, 'e', 'east') && !canWrite(db, 'e', 'east'), '숨김: 팀원도 못 읽고 못 씀');
ok(canRead(db, 'adm', 'east'), '숨김: 관리자는 읽음(글은 남음)');

/* 5) 새 방 */
db = mkDB({ r_mx1abc: { n: '수도권 설치', t: { 'FS WEST': true, 'FSS Team': true }, c: now, by: '가명', at: now } });
ok(canRead(db, 'w', 'r_mx1abc') && canRead(db, 'f', 'r_mx1abc') && !canRead(db, 'e', 'r_mx1abc'), '새 방: 고른 팀만');
ok(canWrite(db, 'f', 'r_mx1abc') && !canWrite(db, 'e', 'r_mx1abc'), '새 방: 쓰기도 고른 팀만');
ok(!canRead(db, 'w', 'r_ABC'), '형식이 다른 방 이름 불가');

/* 6) roomcfg 쓰기·검사 */
const cw = rules.roomcfg['$room']['.write'];
const cv = rules.roomcfg['$room']['.validate'];
const wctx = (uid, room) => ({ root: snap(mkDB(), ''), auth: { uid }, now, newData: snap({ n: 'x', t: { 'FS WEST': true }, by: 'a', at: now }, ''), data: snap(null, ''), vars: { $room: room } });
ok(evalRule(cw, wctx('adm', 'west')) && !evalRule(cw, wctx('w', 'west')), 'roomcfg 쓰기는 관리자만');
ok(evalRule(cv, wctx('adm', 'r_ab12')) && !evalRule(cv, wctx('adm', 'all')) && !evalRule(cv, wctx('adm', 'r_A')), 'roomcfg 방 이름 검사');
const tv = rules.roomcfg['$room'].t['$team']['.validate'];
const tctx = (team, v) => ({ root: snap({}, ''), auth: { uid: 'adm' }, now, newData: snap({ v }, 'v'), data: snap(null, ''), vars: { $room: 'west', $team: team } });
ok(evalRule(tv, tctx('FS EAST', true)) && !evalRule(tv, tctx('외부', true)) && !evalRule(tv, tctx('FS EAST', false)), 'roomcfg 팀 값 검사');
ok(!evalRule(rules.roomcfg['$room'].x['.validate'], { root: snap({}, ''), auth: {}, now, newData: snap({ v: true }, 'v'), data: snap(null, ''), vars: { $room: 'notice' } }), '전체공지는 숨길 수 없음');

/* 7) 모든 규칙 식 문법 */
let nExpr = 0, bad = 0;
(function walk(o){ for(const k in o){ const v = o[k]; if(typeof v === 'string' && /^\.(read|write|validate)$/.test(k)){ nExpr++; try{ new Function('return (' + v + ')'); }catch(e){ bad++; console.log('문법:', k, e.message); } } else if(v && typeof v === 'object') walk(v); } })(JSON.parse(fs.readFileSync(path.join(root, 'database.rules.json'), 'utf8')));
ok(bad === 0, '규칙 식 문법 오류 ' + bad);

/* ---- 서버(notify.gs) ---- */
const pick = re => { const m = re.exec(gs); if(!m) throw new Error('notify.gs: ' + re); return m[0]; };
function server(cfg){
  const DBS = { 'talk/admins/adm': true, 'talk/roomcfg': cfg };
  const sb = { db_: p => (p in DBS ? DBS[p] : null) };
  vm.createContext(sb);
  vm.runInContext([
    pick(/const ROOM_SCOPE = \{[^\n]*\};/).replace('const ROOM_SCOPE', 'var ROOM_SCOPE'),
    pick(/const ROOM_NAME = \{[^\n]*\};/).replace('const ROOM_NAME', 'var ROOM_NAME'),
    pick(/var ROOMCFG_ = null;/), pick(/function roomCfg_\(\)\{[^\n]*\n/), pick(/function roomKnown_\([^\n]*\n/), pick(/function roomName_\([^\n]*\n/),
    pick(/function roomAud_\(room, u\)\{[\s\S]*?\n\}\n/), pick(/function roomPushAud_\([\s\S]*?\n\}\n/), pick(/function canReadFixedRoom_\(uid, me, room\)\{[\s\S]*?\n\}\n/)
  ].join('\n'), sb);
  return sb;
}
let sv = server({ west: { n: '서부·동부', t: { 'FS WEST': true, 'FS EAST': true } }, east: { t: { 'FS EAST': true }, x: true }, r_mx1abc: { n: '수도권 설치', t: { 'FSS Team': true } } });
const can = (u, me, r) => vm.runInContext('canReadFixedRoom_', sv)(u, me, r);
const aud = (r, u) => vm.runInContext('roomAud_', sv)(r, u);
ok(can('u', { team: 'FS EAST' }, 'west') && !can('u', { team: 'FS CENTRAL' }, 'west'), '서버: 팀 추가 반영(AI 요약)');
ok(!can('u', { team: 'FS EAST' }, 'east') && can('adm', { team: 'FSS Team' }, 'east'), '서버: 숨김은 관리자만');
ok(can('u', { team: 'FSS Team' }, 'r_mx1abc') && !can('u', { team: 'FS WEST' }, 'r_mx1abc'), '서버: 새 방');
ok(aud('west', { team: 'FS WEST' }) === 'on' && aud('west', { team: 'FS EAST' }) === 'opt' && aud('west', { team: 'FS SOUTH' }) === 'no', '서버 알림: 원래 팀 켬·추가 팀 직접 켜야');
ok(aud('east', { team: 'FS EAST' }) === 'no', '서버 알림: 숨긴 방 없음');
ok(aud('r_mx1abc', { team: 'FSS Team' }) === 'on' && aud('r_mx1abc', { team: 'FS WEST' }) === 'no', '서버 알림: 새 방은 고른 팀 켬');
ok(vm.runInContext('roomKnown_("r_mx1abc") && !roomKnown_("r_nope99") && roomName_("r_mx1abc")==="수도권 설치"', sv), '서버: 새 방 이름·존재');
ok(/roomKnown_\(room\)/.test(gs) && /roomPushAud_\(room, u, id, mute, admins\)/.test(gs), '서버: 푸시·유효성 검사가 설정을 씀');

/* ---- 화면(index.html) — canRoom·roomAud 가 서버와 같은지 ---- */
const hp = re => { const m = re.exec(html); if(!m) throw new Error('index.html: ' + re); return m[0]; };
const cb = vm.createContext({});
vm.runInContext([
  'var isAdmin=false, me=null, ROOM_CFG={};',
  hp(/const ROOM_SCOPE=\{[^\n]*\};/).replace('const ROOM_SCOPE', 'var ROOM_SCOPE'),
  hp(/function roomAud\(id\)\{[\s\S]*?"opt";\}/),
  hp(/function canRoom\(id\)\{[^\n]*?sc\[0\]===me\.team;\}/)
].join('\n'), cb);
const cfg = { west: { n: '서부·동부', t: { 'FS WEST': true, 'FS EAST': true } }, east: { t: { 'FS EAST': true }, x: true }, r_mx1abc: { n: '수도권 설치', t: { 'FSS Team': true } } };
sv = server(cfg);
const teams = ['FS WEST', 'FS EAST', 'FS CENTRAL', 'FS SOUTH', 'FSS Team', 'FSOM Team'];
const roomsAll = ['west', 'east', 'central', 'daejeon', 'gwangju', 'south', 'busan', 'daegu', 'fss', 'fsom', 'r_mx1abc'];
let same = 0, diff = 0;
for(const team of teams){
  const office = team === 'FS CENTRAL' ? '대전' : team === 'FS SOUTH' ? '부산' : '';
  cb.me = { team, office, name: '가명' }; cb.ROOM_CFG = cfg; cb.isAdmin = false;
  for(const r of roomsAll){
    const a = vm.runInContext('canRoom("' + r + '")', cb), b = vm.runInContext('canReadFixedRoom_', sv)('u', { team, name: '가명' }, r);
    const c = vm.runInContext('roomAud("' + r + '")', cb), d = vm.runInContext('roomAud_', sv)(r, { team, office });
    if(a === b && c === d) same++; else { diff++; console.log('다름', team, r, a, b, c, d); }
  }
}
ok(diff === 0, '화면·서버 판정 ' + same + '건 일치, 다름 ' + diff);

console.log(`room_cfg: ${pass} 통과, ${fail} 실패 (규칙 식 ${nExpr}개)`);
process.exit(fail ? 1 : 0);
