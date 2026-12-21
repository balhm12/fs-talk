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
const a = html.indexOf('/* ---------- 실마리(Sysmex TS Guide) 연동'), b = html.indexOf('function silStatus(){');   // silLoad 까지 포함
if (a < 0 || b < 0 || b < a) { console.error('실마리 블록을 찾지 못함'); process.exit(1); }
const block = html.slice(a, b);
const pa = html.indexOf('/* 실마리 결과 미리보기'), pb = html.indexOf('/* 실마리 조치 체크리스트');   // 원인·조치 미리보기(silDevJ·silDetail)
if (pa < 0 || pb < pa) { console.error('미리보기 블록을 찾지 못함'); process.exit(1); }
const preview = html.slice(pa, pb);

/* 합성 실마리 잠금 값: 비밀번호 → PBKDF2 → AES-256-GCM. 확인 조각(verify) = iv(12) + 암호문 + 태그 */
const PW = 'synthetic-test-pw', SALT = crypto.randomBytes(16), ITER = 1000;
const rawKey = crypto.pbkdf2Sync(PW, SALT, ITER, 32, 'sha256');
function seal(key, buf) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv); return Buffer.concat([iv, c.update(buf), c.final(), c.getAuthTag()]); }
const AUTH = { v: 1, iter: ITER, salt: SALT.toString('base64'), gz: true, verify: seal(rawKey, Buffer.from('ok')).toString('base64') };
const RAW_B64 = rawKey.toString('base64');
const zlib = require('zlib');
const ENC_INDEX = seal(rawKey, zlib.gzipSync(Buffer.from(JSON.stringify({ rows: [{ d: 'TST', p: 1, i: 'E1', t: 'synthetic test error title', c: ['T-0001'], n: 1 }] }))));
const ENC_DEV = seal(rawKey, zlib.gzipSync(Buffer.from(JSON.stringify({ detail: { p1: { E1: { pn: [{ pn: 'TP-000001', name: '가상 부품' }] } } } }))));
let SLOW = 0;   // 실마리 데이터 응답을 늦춰 「받는 중」을 만든다

const page = `<!doctype html><meta charset="utf-8"><title>sil harness</title>
<div id="appFrames"><iframe data-k="silmari" src="about:blank"></iframe></div>
<script>
const $=id=>document.getElementById(id);
const el=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e;};
var isAdmin=false,me={status:"approved"},view="home",writes=[];
const track=()=>{},toast=()=>{},schedule=()=>{},renderSil=()=>{};
const firebase={database:{ServerValue:{TIMESTAMP:"__ts__"}}};
const R=p=>({set:v=>{writes.push(["set",p,v]);return Promise.resolve();},remove:()=>{writes.push(["remove",p]);return Promise.resolve();},once:()=>Promise.resolve({val:()=>null})});
function silStatus(){} var retryN=0;function silRetry(){retryN++;}
var appKey="",showN=0;function openApp(){}
function showApp(){showN++;const box=$("appFrames");let f=box.querySelector('iframe[data-k="'+appKey+'"]');{const lp=$("silLockPane");if(lp)lp.remove();}if(!f){f=document.createElement("iframe");f.dataset.k=appKey;f.src="about:blank";box.appendChild(f);}}
${preview}
${block}
window.__h={silKeyGot,silKeyErr,silKeyPublish,silUnlock,silRecall,silPurge,silKs,silLeaseOk,SIL_KEY,SIL_GRACE,setOnline(v){silOnline=v;},setLease(v){silLeaseUntil=v;},setKey(k){silKey=k;},
  get silLeaseUntil(){return silLeaseUntil;},silLoad,silLoadDev,silDetail,get silDevJn(){return Object.keys(silDevJ).length;},get silIdx(){return silIdx;},get silPNsize(){return silPN.size;},
  get silKeyV(){return silKeyV;},get retryN(){return retryN;},setView(v,k){view=v;appKey=k;},get showN(){return showN;},get silAdminRaw(){return silAdminRaw;},get silKey(){return silKey;},setAdmin(v){isAdmin=v;},writes:()=>writes};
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
    if (u.startsWith('https://balhm12.github.io/sysmex-ts/data/search-index.json.enc')) return new Promise(ok => setTimeout(ok, SLOW)).then(() => r.fulfill({ status: 200, contentType: 'application/octet-stream', body: ENC_INDEX }));
    if (u.startsWith('https://balhm12.github.io/sysmex-ts/data/device/TST.json.enc')) return new Promise(ok => setTimeout(ok, SLOW)).then(() => r.fulfill({ status: 200, contentType: 'application/octet-stream', body: ENC_DEV }));
    return r.abort();
  });
  const errs = [];
  const fresh = async () => {
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(base + '/fs-talk/harness.html');
    await p.evaluate(async () => { window.__h.setOnline(true); try { await window.__h.silKs('del'); } catch (e) {} localStorage.clear();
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

  console.log('②-2 저장소 정리가 멈춰도 — 실마리 창 제거·알림은 바로');
  p = await fresh();
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  await p.evaluate(() => {   // 포털 안 실마리 창(시험 페이지에 하나 있음)
    window.__rv = []; const bc = new BroadcastChannel('sysmex-ts-key'); bc.onmessage = e => window.__rv.push(e.data);
    indexedDB.open = () => ({});   // IndexedDB 가 응답하지 않는 상황
  });
  await p.evaluate(() => { window.__h.silPurge('stall'); });
  await sleep(200);
  ok(await p.evaluate(() => !document.querySelector('#appFrames iframe[data-k="silmari"]') && window.__rv.length >= 1 && window.__h.silKey === null),
    '0.2초 안에 실마리 창 제거·회수 알림·메모리 비움(저장소 정리를 기다리지 않음)');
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

  console.log('⑦ 서버와 연결이 끊김 — 캐시 값으로 기한을 늘리지 않음 (Codex 검토 1)');
  p = await fresh();
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  const ok1 = (await state(p)).ok;
  await p.evaluate(() => window.__h.setOnline(false)); await sleep(50);
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  ok((await state(p)).ok === ok1, '오프라인에서 받은 값(캐시)으로는 확인 시각·기한을 늘리지 않음');
  await p.evaluate(() => window.__h.setOnline(true));
  await sleep(20);
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  ok((await state(p)).ok > ok1, '다시 연결되면 기한을 이어 감');
  await p.close();

  console.log('⑧ 열린 화면의 기한이 지남 — 메모리 열쇠·데이터도 지움 (Codex 검토 2)');
  p = await fresh();
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  ok(await p.evaluate(async () => { const k = await window.__h.silRecall(); window.__h.setKey(k); return !!k && window.__h.silLeaseOk(); }), '기한 안 — 그대로 씀');
  await p.evaluate(async () => { const H = window.__h, r = await H.silKs('get'); r.until = Date.now() - 1; await H.silKs('put', r); H.setLease(Date.now() - 1); });   // 공유 기록도 기한이 지난 상태(⑮ 는 공유 기록이 남은 경우)
  ok(await p.evaluate(() => window.__h.silLeaseOk() === false), '기한이 지나면 쓸 때 거부');
  await sleep(300);
  s = await state(p);
  ok(!s.has && await p.evaluate(() => window.__h.silKey === null), '기한이 지나면 메모리 열쇠·저장된 열쇠를 지움');
  await p.close();

  console.log('⑨ 받기 처리 중에 지우기 — 열쇠가 되살아나지 않음 (Codex 검토 3)');
  p = await fresh();
  await p.evaluate(v => { window.__h.silKeyGot(v); window.__h.silPurge('race'); }, { k: RAW_B64, s: AUTH.salt, at: 1 });
  await sleep(800);
  s = await state(p);
  ok(!s.has && s.ls === null, '지운 뒤 끝난 저장도 열쇠를 남기지 않음');
  ok(await p.evaluate(async () => (await window.__h.silRecall()) === null), 'silRecall → 열쇠 없음');
  await p.close();

  console.log('⑩ 실마리 데이터를 받는 중에 지우기 — 다 받은 뒤에도 채우지 않음 (Codex 검토)');
  p = await fresh();
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  SLOW = 0;
  ok(await p.evaluate(async () => { const k = await window.__h.silRecall(); window.__h.setKey(k); const rows = await window.__h.silLoad(); return rows.length === 1; }), '평소 — 검색 목록을 풀어 씀');
  await p.evaluate(() => window.__h.silPurge('reset')); await sleep(300);
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  SLOW = 900;
  const res = await p.evaluate(async () => { const H = window.__h; H.setKey(await H.silRecall());
    const pl = H.silLoad().then(() => 'loaded', e => e && e.locked ? 'locked' : 'error:' + (e && e.message));
    const pd = H.silLoadDev('TST').then(() => 'loaded', () => 'locked');
    await new Promise(r => setTimeout(r, 200)); H.silPurge('mid-load');
    return { l: await pl, d: await pd, idx: H.silIdx, pn: H.silPNsize, key: H.silKey }; });
  ok(res.l === 'locked' && res.idx === null, '받는 중 지우면 검색 목록을 채우지 않음(silLoad)');
  ok(res.d === 'locked' && res.pn === 0, '받는 중 지우면 부품 이름도 채우지 않음(silLoadDev)');
  ok(res.key === null && await p.evaluate(() => window.__h.silLeaseOk()), '지운 뒤 열쇠 없음·기한 확인 정상');
  SLOW = 0;
  await p.close();

  console.log('⑪ 원인·조치 미리보기 — 지우면 캐시·펼친 미리보기도 비움 (Codex 재검토)');
  p = await fresh();
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  SLOW = 0;
  ok(await p.evaluate(async () => { const H = window.__h; H.setKey(await H.silRecall()); const d = await H.silDetail({ d: 'TST', p: 1, i: 'E1' }); return !!d && H.silDevJn === 1; }), '평소 — 미리보기를 풀어 보여 줌(캐시에 둠)');
  await p.evaluate(() => { const b = document.createElement('div'); b.dataset.silpv = '1'; b.id = 'pv'; b.textContent = '원인: 가상 원인'; document.body.appendChild(b); });
  await p.evaluate(() => window.__h.silPurge('pv')); await sleep(300);
  const pv = await p.evaluate(async () => { const H = window.__h; let r = 'ok'; try { await H.silDetail({ d: 'TST', p: 1, i: 'E1' }); } catch (e) { r = e.message; } return { n: H.silDevJn, r, txt: document.getElementById('pv').textContent }; });
  ok(pv.n === 0 && pv.r === 'locked', '지운 뒤 — 미리보기 캐시 비움, 다시 열면 거부');
  ok(!/가상 원인/.test(pv.txt), '펼쳐 둔 미리보기 내용도 지움');
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  SLOW = 900;
  const pv2 = await p.evaluate(async () => { const H = window.__h; H.setKey(await H.silRecall());
    const pr = H.silDetail({ d: 'TST', p: 1, i: 'E1' }).then(() => 'loaded', e => e.message);
    await new Promise(r => setTimeout(r, 200)); H.silPurge('mid-preview');
    return { r: await pr, n: H.silDevJn }; });
  ok(pv2.r === 'locked' && pv2.n === 0, '받는 중 지우면 미리보기 캐시를 채우지 않음');
  SLOW = 0;
  await p.close();

  console.log('⑫ 실마리를 보던 중 잠김 — 빈 칸 대신 안내, 다시 받으면 창을 새로 염 (Codex 재검토)');
  p = await fresh();
  await p.evaluate(() => window.__h.setView('app', 'silmari'));
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  await p.evaluate(() => window.__h.silPurge('view')); await sleep(300);
  const lk = await p.evaluate(() => ({ fr: !!document.querySelector('#appFrames iframe[data-k="silmari"]'), pane: (document.getElementById('silLockPane') || {}).textContent || '', btn: !!document.querySelector('#silLockPane button') }));
  ok(!lk.fr && /잠겼습니다/.test(lk.pane) && lk.btn, '보던 실마리 창을 지우고 「잠겼습니다」 안내 + 다시 확인 버튼');
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(400);
  const back = await p.evaluate(() => ({ fr: !!document.querySelector('#appFrames iframe[data-k="silmari"]'), pane: !!document.getElementById('silLockPane') }));
  ok(back.fr && !back.pane, '다시 연결돼 열쇠를 받으면 실마리 창을 새로 열고 안내를 치움');
  await p.evaluate(() => window.__h.setView('home', ''));
  await p.evaluate(() => window.__h.silPurge('home')); await sleep(300);
  ok(await p.evaluate(() => !document.getElementById('silLockPane')), '다른 화면을 보고 있을 때는 안내를 만들지 않음');
  await p.close();

  console.log('⑬ 기한이 지난 채로 시작 → 같은 열쇠를 다시 받으면 다시 열기 시도 (Codex 재검토)');
  p = await fresh();
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  const r13 = await p.evaluate(async v => { const H = window.__h; const n0 = H.retryN; H.silKeyGot(v); await new Promise(r => setTimeout(r, 300)); return { n0, n1: H.retryN, idx: !!H.silIdx }; }, { k: RAW_B64, s: AUTH.salt, at: 2 });
  ok(!r13.idx && r13.n1 > r13.n0, '아직 못 연 상태에서 같은 열쇠로 기한을 새로 받으면 silRetry 를 부름');
  await p.close();

  console.log('⑭ 앱 화면 캐시 안의 실마리 암호문도 지움 (Codex 재검토)');
  p = await fresh();
  const c14 = await p.evaluate(async () => { const sh = await caches.open('ts-shell-test'), b = location.origin + '/sysmex-ts/';
    await sh.put(new Request(b + 'index.html'), new Response('shell')); await sh.put(new Request(b + 'data/search-index.json.enc'), new Response('enc'));
    await caches.open('fstalk-v1');
    await window.__h.silPurge('shell');
    const ks = await caches.keys(); const paths = (await (await caches.open('ts-shell-test')).keys()).map(r => new URL(r.url).pathname);
    return { ks, paths }; });
  ok(c14.paths.includes('/sysmex-ts/index.html') && !c14.paths.some(u => /\/data\//.test(u)) && c14.ks.includes('fstalk-v1'), '실마리 앱 화면 캐시의 /data/ 만 지우고 화면 파일·포털 캐시는 그대로');
  await p.close();

  console.log('⑮ 다른 탭이 기한을 새로 하고 있으면 — 이 탭만 비우고 공유 열쇠·다른 화면은 그대로 (Codex 재검토)');
  p = await fresh();
  await p.evaluate(v => window.__h.silKeyGot(v), { k: RAW_B64, s: AUTH.salt, at: 1 }); await sleep(300);
  const r15 = await p.evaluate(async () => { const H = window.__h, got = []; const bc = new BroadcastChannel('sysmex-ts-key'); bc.onmessage = e => got.push(e.data && e.data.t);
    H.setKey(await H.silRecall()); H.setLease(Date.now() - 1);   // 이 탭의 기한만 지난 상태(공유 기록은 30분 남음)
    const okNow = H.silLeaseOk(); await new Promise(r => setTimeout(r, 400));
    const a = { okNow, key: H.silKey, rec: !!(await H.silKs('get')), rv: got.length };
    const rec = await H.silKs('get'); rec.until = Date.now() - 1; await H.silKs('put', rec);   // 이번에는 공유 기록도 지남
    H.setKey({}); H.setLease(Date.now() - 1); H.silLeaseOk(); await new Promise(r => setTimeout(r, 600));
    const b = { rec: !!(await H.silKs('get')), rv: got.filter(x => x === 'revoke').length };
    bc.close(); return { a, b }; });
  ok(!r15.a.okNow && r15.a.key === null && r15.a.rec && r15.a.rv === 0, '이 탭 기한만 지남 → 이 탭 메모리만 비우고 공유 열쇠 유지·회수 알림 없음');
  ok(!r15.b.rec && r15.b.rv >= 1, '공유 기록도 지났으면 → 열쇠 삭제·회수 알림(전체 정리)');
  await p.close();

  ok(errs.length === 0, '페이지 오류 없음' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await br.close(); srv.close();
  console.log('\nsil_access_browser: 통과 ' + pass + ' · 실패 ' + fail);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
