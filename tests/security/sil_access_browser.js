/* 376 (P0-01): 포털의 실마리 열쇠 처리 — 실제 index.html 의 실마리 블록을 떼어 브라우저(Chromium)에서 돌린다. 가명 합성 데이터만.
 * 실행: cd tests/security && npm ci && npx playwright install chromium && node sil_access_browser.js
 * 확인: ① 받은 열쇠는 IndexedDB 에 「꺼낼 수 없는 키」로, 기한 = 30분(오프라인 유예 없음)  ② localStorage 에 원문을 남기지 않음
 *      ③ 열쇠 회수(null)·권한 없음(PERMISSION_DENIED) → 열쇠·메모리·암호문 캐시 삭제 + 실마리 화면에 회수 알림 + 포털 안 실마리 창 제거
 *      ④ 기한 지남·비밀번호 바뀜(salt) → 열쇠 없음  ⑤ 예전 자리(localStorage 30일) → 승인 확인 전에는 쓰지 않고, 확인 뒤 IndexedDB(30분)로 옮김
 *      ⑥ 관리자 비밀번호 풀기 → 서버에 올릴 원문은 이번 화면 메모리에만, 기기에는 꺼낼 수 없는 키
 * 외부 요청은 모두 막는다(실마리 _auth.json 은 합성 값으로 대신 응답).
 */
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const a = html.indexOf('/* ---------- 실마리(Sysmex TS Guide) 연동'), b = html.indexOf('function silLoad(){');
if (a < 0 || b < 0 || b < a) { console.error('실마리 블록을 찾지 못함'); process.exit(1); }
const block = html.slice(a, b);

/* 합성 실마리 잠금 값: 비밀번호 → PBKDF2 → AES-256-GCM. 확인 조각(verify) = iv(12) + 암호문 + 태그 */
const PW = 'synthetic-test-pw', SALT = crypto.randomBytes(16), ITER = 1000;
const rawKey = crypto.pbkdf2Sync(PW, SALT, ITER, 32, 'sha256');
function seal(key, buf) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv); return Buffer.concat([iv, c.update(buf), c.final(), c.getAuthTag()]); }
const AUTH = { v: 1, iter: ITER, salt: SALT.toString('base64'), gz: true, verify: seal(rawKey, Buffer.from('ok')).toString('base64') };
const RAW_B64 = rawKey.toString('base64');

const page = `<!doctype html><meta charset="utf-8"><title>sil harness</title>
<div id="appFrames"><iframe data-k="silmari" src="about:blank"></iframe></div>
<script>
const $=id=>document.getElementById(id);
const el=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e;};
var isAdmin=false,me={status:"approved"},view="home",writes=[];
const track=()=>{},toast=()=>{},schedule=()=>{},renderSil=()=>{};
const firebase={database:{ServerValue:{TIMESTAMP:"__ts__"}}};
const R=p=>({set:v=>{writes.push(["set",p,v]);return Promise.resolve();},remove:()=>{writes.push(["remove",p]);return Promise.resolve();},once:()=>Promise.resolve({val:()=>null})});
function silStatus(){} function silRetry(){}
${block}
window.__h={silKeyGot,silKeyErr,silKeyPublish,silUnlock,silRecall,silPurge,silKs,SIL_KEY,SIL_GRACE,
  get silKeyV(){return silKeyV;},get silAdminRaw(){return silAdminRaw;},get silKey(){return silKey;},setAdmin(v){isAdmin=v;},writes:()=>writes};
</script>`;

let pass = 0, fail = 0;
function ok(c, m) { if (c) { pass++; console.log('  ok  ' + m); } else { fail++; console.log('  FAIL ' + m); } }

(async () => {
  const srv = http.createServer((req, res) => {
    if (req.url.startsWith('/fs-talk/')) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(page); return; }
    res.writeHead(404); res.end();
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch();
  const ctx = await br.newContext();
  await ctx.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith(base)) return r.continue();
    if (u === 'https://balhm12.github.io/sysmex-ts/data/_auth.json') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(AUTH) });
    return r.abort();
  });
  const errs = [];
  const fresh = async () => {
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(base + '/fs-talk/harness.html');
    await p.evaluate(async () => { try { await window.__h.silKs('del'); } catch (e) {} localStorage.clear();
      for (const k of await caches.keys()) await caches.delete(k); });
    return p;
  };
  const state = p => p.evaluate(async () => {
    const H = window.__h; let r = null; try { r = await H.silKs('get'); } catch (e) {}
    let exportable = null; if (r && r.key) { try { await crypto.subtle.exportKey('raw', r.key); exportable = true; } catch (e) { exportable = false; } }
    return { has: !!(r && r.key), by: r && r.by, until: r && r.until, ok: r && r.ok, salt: r && r.salt, fpLen: r && r.fp && r.fp.length, exportable,
      ls: localStorage.getItem(H.SIL_KEY), caches: (await caches.keys()).sort(), frame: !!document.querySelector('#appFrames iframe[data-k="silmari"]') };
  });
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  console.log('① 승인 직원 — 열쇠 받기');
  let p = await fresh();
  const t0 = Date.now();
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 });
  await sleep(300);
  let s = await state(p);
  ok(s.has && s.by === 'portal', 'IndexedDB 에 열쇠 저장(by=portal)');
  ok(s.exportable === false, '저장된 열쇠는 꺼낼 수 없음(extractable=false)');
  ok(s.ls === null, 'localStorage 에 원문 열쇠 없음');
  ok(Math.abs(s.until - (t0 + 30 * 60e3)) < 30e3, '기한 = 받은 때 + 30분(오프라인 유예 없음)');
  ok(s.fpLen === 16 && s.salt === AUTH.salt, '지문·salt 기록');
  const k1 = await p.evaluate(async () => !!(await window.__h.silRecall()));
  ok(k1, 'silRecall → 열쇠 있음');

  console.log('② 열쇠 회수(서버 값 null) → 모두 지움');
  await p.evaluate(async () => { for (const n of ['ts-data-v9', 'fstalk-data', 'ts-shell-v3', 'fstalk-v9']) await caches.open(n);
    window.__rv = []; const bc = new BroadcastChannel('sysmex-ts-key'); bc.onmessage = e => window.__rv.push(e.data); });
  await p.evaluate(() => window.__h.silKeyGot(null));
  await sleep(400);
  s = await state(p);
  ok(!s.has && s.ls === null, '열쇠 삭제(IndexedDB·localStorage)');
  ok(!s.caches.includes('ts-data-v9') && !s.caches.includes('fstalk-data'), '실마리 암호문 캐시 삭제(ts-data-*, fstalk-data)');
  ok(s.caches.includes('ts-shell-v3') && s.caches.includes('fstalk-v9'), '앱 화면 캐시는 그대로(ts-shell-*, fstalk-v*)');
  ok(!s.frame, '포털 안 실마리 창 제거');
  const rv = await p.evaluate(() => window.__rv);
  ok(rv.length >= 1 && rv[0].t === 'revoke', '실마리 화면에 회수 알림(BroadcastChannel)');
  ok(await p.evaluate(() => window.__h.silKeyV === null && window.__h.silKey === null), '메모리의 열쇠 비움');
  await p.close();

  console.log('③ 승인 취소·명단 제외(읽기 권한 없음) → 지움');
  p = await fresh();
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  await p.evaluate(() => window.__h.silKeyErr({ code: 'PERMISSION_DENIED' })); await sleep(300);
  ok(!(await state(p)).has, 'PERMISSION_DENIED → 열쇠 삭제');
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  await p.evaluate(() => window.__h.silKeyErr({ code: 'NETWORK_ERROR' })); await sleep(200);
  ok((await state(p)).has, '네트워크 오류(오프라인)에는 지우지 않음');
  await p.close();

  console.log('④ 기한 지남·비밀번호 바뀜 → 열쇠 없음 (오프라인 30분 초과)');
  p = await fresh();
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  ok(await p.evaluate(async () => { const H = window.__h, r = await H.silKs('get'); r.ok = Date.now() - 29 * 60e3; r.until = r.ok + H.SIL_GRACE; await H.silKs('put', r); return !!(await H.silRecall()); }), '마지막 확인 29분 전 — 아직 열림(확인 주기 안)');
  ok(await p.evaluate(async () => { const H = window.__h, r = await H.silKs('get'); r.ok = Date.now() - 31 * 60e3; r.until = r.ok + H.SIL_GRACE; await H.silKs('put', r); return (await H.silRecall()) === null; }), '마지막 확인 31분 전(연결 끊김) — 열리지 않음');
  ok(await p.evaluate(async () => { const H = window.__h, r = await H.silKs('get'); r.until = Date.now() + 3600e3; r.salt = 'other-salt'; await H.silKs('put', r); return (await H.silRecall()) === null; }), '비밀번호를 바꿔 salt 가 다르면 열리지 않음');
  await p.close();

  console.log('⑤ 예전 자리(localStorage 30일) → 옮기기');
  p = await fresh();
  await p.evaluate(v => localStorage.setItem(window.__h.SIL_KEY, JSON.stringify(v)), { k: RAW_B64, until: Date.now() + 30 * 864e5, salt: AUTH.salt, by: 'portal' });
  ok(await p.evaluate(async () => (await window.__h.silRecall()) === null), '승인 확인 전(오프라인) — 예전 열쇠로 열리지 않음(유예 없음)');
  s = await state(p); ok(!s.has && s.ls !== null, '확인 전에는 옮기지도 쓰지도 않음');
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  s = await state(p);
  ok(s.has && s.ls === null && s.until <= Date.now() + 30 * 60e3 + 5e3, '승인 확인 뒤 — IndexedDB(30분)로 옮기고 localStorage 원문 삭제');
  await p.close();

  console.log('⑥ 관리자 — 비밀번호로 풀고 올리기');
  p = await fresh();
  await p.evaluate(() => window.__h.setAdmin(true));
  ok(await p.evaluate(async () => (await window.__h.silUnlock('wrong-pw')) === false), '틀린 비밀번호 → 실패');
  ok(await p.evaluate(async pw => await window.__h.silUnlock(pw), PW), '맞는 비밀번호 → 성공');
  await sleep(300);
  s = await state(p);
  ok(s.has && s.by === 'admin' && s.exportable === false && s.ls === null, '관리자 기기도 꺼낼 수 없는 키로 저장');
  const w = await p.evaluate(() => window.__h.writes()), AUTH_SALT = AUTH.salt;
  ok(w.some(x => x[0] === 'set' && x[1] === 'silkey' && x[2] && x[2].k && x[2].s === AUTH_SALT), '서버(talk/silkey)에 열쇠 올림');
  ok(await p.evaluate(() => typeof window.__h.silAdminRaw === 'string'), '올리기용 원문은 이번 화면 메모리에만');
  await p.evaluate(() => window.__h.silPurge('test')); await sleep(300);
  ok(await p.evaluate(() => window.__h.silAdminRaw === null), '지우기 → 메모리 원문도 비움');
  await p.close();

  ok(errs.length === 0, '페이지 오류 없음' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await br.close(); srv.close();
  console.log('\nsil_access_browser: 통과 ' + pass + ' · 실패 ' + fail);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
