// STEP 05(335) 디자인·접근성 일관성 — 되돌아가지 않았는지 index.html 문자열로 확인한다(외부 의존 없음).
// 실행: node tests/design_b5_static.js
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
const js = html.slice(html.lastIndexOf('<script>'));
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
// 선택자가 글자 그대로 같은 규칙의 선언부(여러 번 나오면 모두)
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const rules = sel => { const re = new RegExp('(?:^|[}\\n;])\\s*' + esc(sel) + '\\{([^}]*)\\}', 'g'); const out = []; let m; while ((m = re.exec(css))) out.push(m[1]); return out; };
const one = sel => { const r = rules(sel); ok(r.length >= 1, sel + ' 규칙이 없음'); return r.join(';'); };

// 1) 밝게 토큰 3개 — 4.5:1 미달이던 글자색은 이미 있는 토큰 값을 빌린다
const root = css.slice(css.indexOf(':root{'), css.indexOf('html[data-theme=dark]{'));
const dark = css.slice(css.indexOf('html[data-theme=dark]{'), css.indexOf('}', css.indexOf('html[data-theme=dark]{')));
ok(/--st-bd-wait-fg:var\(--st-doing-fg\)/.test(root), '밝게 --st-bd-wait-fg = var(--st-doing-fg)');
ok(/--st-bd-ok-fg:var\(--st-done-fg\)/.test(root), '밝게 --st-bd-ok-fg = var(--st-done-fg)');
ok(/--st-pr-fg:var\(--st-doing-fg\)/.test(root), '밝게 --st-pr-fg = var(--st-doing-fg)');
ok(/--st-doing-fg:#8A5A00/.test(root) && /--st-done-fg:#1E7A24/.test(root), '빌려 쓰는 doing·done 글자색 값 유지');
ok(/--st-bd-wait-fg:#F3B66A/.test(dark) && /--st-bd-ok-fg:#7FD487/.test(dark) && /--st-pr-fg:#F2C46B/.test(dark), '어둡게 토큰 3개는 그대로');

// 2) .btn.bad = 삭제 버튼 토큰
const bad = one('.btn.bad');
ok(/color:var\(--btn-danger-fg\)/.test(bad) && /border-color:var\(--btn-danger-line\)/.test(bad), '.btn.bad 가 --btn-danger-fg·--btn-danger-line 을 씀');
ok(!/\.btn\.bad\{[^}]*var\(--bad\)/.test(css), '.btn.bad 에 var(--bad) 가 남아 있지 않음');

// 3) 공용 초점 규칙 — 모서리를 바꾸지 않는다, 하늘색 초점 4곳은 공용 규칙을 따른다
const fv = rules(':focus-visible');
ok(fv.length === 1, '공용 :focus-visible 규칙은 한 곳(' + fv.length + ')');
ok(fv.length && /outline:2px solid #005BAC/.test(fv[0]) && /outline-offset:2px/.test(fv[0]), '공용 초점 = 2px #005BAC · 간격 2px');
ok(fv.length && !/border-radius/.test(fv[0]), '공용 초점 규칙에 border-radius 없음');
ok(/html\[data-theme=dark\] :focus-visible\{outline-color:#5AA9F0\}/.test(css), '어둡게 초점 색 유지');
['button.slkstk:focus-visible', '.hfoldb:focus-visible', '.silck:focus-visible', '.silckr:focus-visible', '#hreq .hreqr:focus-visible'].forEach(s =>
  ok(!new RegExp(esc(s) + '[^{]*\\{[^}]*#00B8EE').test(css), s + ' 하늘색 초점이 남아 있지 않음'));
ok(/html:not\(\[data-theme=dark\]\) #hreq :focus-visible\{outline:2px solid #fff;outline-offset:2px\}/.test(css), '진한 Slack 카드 안 초점 = 흰색');

// 4) 시안 전환 코드가 남아 있지 않음
ok(!/preview=b5/.test(html), '?preview=b5 0건');
ok(!/data-b5|dataset\.b5/.test(html), 'data-b5 0건');
ok(!/\bB5\b|\bb5[A-Z_]\w*/.test(html), 'B5 분기·b5 함수 0건');
ok(!/new MutationObserver\([^)]*\)\.observe\(document\.body/.test(js), '문서 전체 감시(MutationObserver on body) 없음');

// 5) 급송 = 긴급, 읽기 전용 상태 칩 6px
const bgOf = d => (d.match(/background:([^;]+)/) || [])[1], colOf = d => (d.match(/(?:^|;)color:([^;]+)/) || [])[1], radOf = d => (d.match(/border-radius:([^;]+)/) || [])[1];
const rush = one('.ptxrush'), urg = one('.slkurg');
ok(bgOf(rush) === bgOf(urg) && bgOf(urg) === '#C62F34', '.ptxrush 바탕 = .slkurg 바탕(#C62F34)');
ok(colOf(rush) === colOf(urg) && radOf(rush) === radOf(urg) && radOf(rush) === '6px', '.ptxrush 글자·모서리 = .slkurg');
ok(!/html\[data-theme=dark\] \.ptxrush/.test(css), '어둡게 .ptxrush 덮어쓰기 없음');
['.ptxst', '.badge', '.lead', '.slksrcm'].forEach(s => ok(radOf(one(s)) === '6px', s + ' 모서리 6px'));
ok(/font-weight:700/.test(one('.badge')), '.badge 굵기 700');
ok(/color:var\(--st-new-fg\)/.test(one('.badge.dup')), '.badge.dup 글자 = --st-new-fg');

// 6) 팀장 표시 11px·토큰, 조직도 팀장 줄은 다른 class
const lead = one('.lead');
ok(/font-size:11px/.test(lead), '.lead 11px');
ok(/background:var\(--st-bd-wait-bg\)/.test(lead) && /color:var\(--st-bd-wait-fg\)/.test(lead), '.lead 가 bd-wait 토큰을 씀');
ok(!/html\[data-theme=dark\] \.lead\{/.test(css), '어둡게 .lead 직접 값 없음');
ok(!/\.obp\.lead/.test(html), '.obp.lead 선택자 없음');
ok(/\.obp\.isLead\{background:var\(--soft2\)/.test(css) && /"obp"\+\(big\?" isLead":""\)/.test(js), '조직도 팀장 줄 = .obp.isLead (CSS·JS)');

// 7) 대비: 홈 Slack 카드 새 요청 수·미확인 알약 바탕, 확인 동그라미 선
ok(/#hreq \.hreqn\.on\{color:#fff;background:#C62F34/.test(css), '#hreq .hreqn.on 바탕 #C62F34');
ok(/background:#C62F34/.test(one('.hreqlate')), '.hreqlate 바탕 #C62F34');
ok(/html:not\(\[data-theme=dark\]\) \.slkck:not\(\.on\)::after\{border-color:var\(--sub\)\}/.test(css), '밝게 빈 확인 동그라미 선 = --sub');

// 8) 선택 표시: 안쪽 띠 + 고대비 + 속성
ok(/\.hchip\.on,\.chip\.on,\.ptxtabs \.btn\[aria-pressed=true\]\{box-shadow:inset 0 0 0 2px var\(--panel\)\}/.test(css), '선택 칩 안쪽 띠 2px');
const fcAt = css.indexOf('@media (forced-colors:active){'), fc = fcAt < 0 ? '' : css.slice(fcAt, css.indexOf('\n}', fcAt));
ok(fcAt > 0 && /\.hchip\.on/.test(fc) && /\.seg button\.on/.test(fc) && /Highlight/.test(fc), '고대비에서 선택 칩·탭 구분(시스템 색)');
ok(fc && !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(fc), '고대비 규칙에 새 색 없음');
ok(/function navCur\(\)/.test(js) && (js.match(/navCur\(\);/g) || []).length >= 2, 'aria-current 는 renderNav·showView 에서 맞춤');
ok(/if\(active\)b\.setAttribute\("aria-current","true"\)/.test(js), '대화방 목록 현재 방 aria-current');
ok(/orgView===k\?"true":"false"/.test(js) && /orgTeam===t\?"true":"false"/.test(js) && /fsz===k\?"true":"false"/.test(js) && /theme===k\?"true":"false"/.test(js), '조직도·설정 고르기 aria-pressed');

// 9) 요청함 초점 복원(요청 id 기준)·상세 창 닫기
ok(/function slkFocusKey\(b\)/.test(js) && /function slkFocusBack\(b,k\)/.test(js), '초점 기억·복원 함수');
ok(/const fk=slkFocusKey\(b\);b\.textContent=""/.test(js) && /if\(fk\)slkFocusBack\(b,fk\);/.test(js), 'renderReqPage 가 그리기 전·후에 부름');
ok(/id:s===".slkck"\|\|s===".slkrow"\?slkNav\[i\]:null/.test(js), '요청 줄·확인 동그라미는 요청 id 로 기억');
ok(/slkBackId=id;/.test(js) && /slkBackRow\(\)/.test(js), '상세 창 닫으면 그 요청 줄로');

// 10) role=button 인 div·span 은 그 자리에서 Enter·Space (문서 전체 keydown 감시 없음)
const rb = (js.match(/setAttribute\("role","button"\)/g) || []).length;
const sp = (js.match(/onkeydown=e?v?=>\{if\(\(?e?v?\.key==="Enter"\|\|e?v?\.key===" "/g) || []).length;
ok(rb === 4, 'role=button 4곳(' + rb + ')');
ok(sp >= rb, 'role=button 마다 Enter·Space 처리(' + sp + '/' + rb + ')');
ok(!/getAttribute\("role"\)==="button"/.test(js), '문서 전체 role=button keydown 감시 없음');

// 11) 버전
{ const v = /const APP_VERSION="\d{4}-\d{2}-\d{2}\.(\d+)"/.exec(html); ok(v && +v[1] >= 335, 'APP_VERSION 335 이상 (STEP 05 이후 버전이 올라가도 통과)'); }

console.log((n - fail) + '/' + n + ' 통과');
process.exit(fail ? 1 : 0);
