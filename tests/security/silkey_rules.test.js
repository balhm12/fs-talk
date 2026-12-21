/* 376 (P0-01): 실마리 열쇠 talk/silkey 권한 시험 — Firebase Emulator, 가명 합성 데이터만.
 * 실행: cd tests/security && npm ci && npm run rules   (firebase emulators:exec 가 이 파일을 실행)
 * 운영 DB(fs-talk-fa383)에 접속하지 않는다. 규칙은 저장소의 database.rules.json 을 그대로 쓴다.
 */
const fs = require('fs'), path = require('path');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');

const RULES = fs.readFileSync(process.env.RULES_FILE || path.join(__dirname, '..', '..', 'database.rules.json'), 'utf8');   // RULES_FILE: 개선 전 규칙과 비교할 때
const KEY44 = 'A'.repeat(43) + '=';                 // 가짜 열쇠(44자 base64 모양) — 실제 열쇠 아님
const TEAM = 'FS TEST', TEAM2 = 'FSS TEST';
const seed = {
  talk: {
    roster: { [TEAM]: { '테스트일': 'T사무소', '테스트이': 'T사무소', '테스트삼': 'T사무소', '테스트사': 'T사무소' } },
    users: {
      uStaff:   { name: '테스트일', team: TEAM, status: 'approved' },   // 승인 직원(명단 있음)
      uGone:    { name: '테스트퇴사', team: TEAM, status: 'approved' }, // 승인됐지만 명단에서 빠짐(퇴사·이동)
      uPend:    { name: '테스트이', team: TEAM, status: 'pending' },    // 미승인 직원
      uRej:     { name: '테스트삼', team: TEAM, status: 'rejected' },   // 승인 취소(거절·해제)
      uLost:    { name: '테스트사', team: TEAM, status: 'approved' },   // 분실 기기 — 시험 중에 해제
      uAdmin:   { name: '테스트관리', team: TEAM2, status: 'approved' }, // 관리자(명단 밖 지원팀이어도 됨)
      uAdmPend: { name: '테스트관리2', team: TEAM2, status: 'pending' }  // 관리자 표시만 있고 승인 안 됨
    },
    admins: { uAdmin: true, uAdmPend: true },
    silkey: { k: KEY44, s: 'saltsalt', at: 1 }
  }
};

let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); pass++; console.log('  ok  ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + ' — ' + (e && e.message || e)); } }

(async () => {
  const env = await initializeTestEnvironment({
    projectId: 'demo-fs-portal',
    database: { host: '127.0.0.1', port: 9000, rules: RULES }
  });
  const reset = async () => { await env.clearDatabase(); await env.withSecurityRulesDisabled(c => c.database().ref().set(seed)); };
  const db = uid => (uid ? env.authenticatedContext(uid) : env.unauthenticatedContext()).database();
  const key = uid => db(uid).ref('talk/silkey');

  console.log('실마리 열쇠 읽기');
  await reset();
  await t('승인 직원(명단 있음) — 읽기 됨', () => assertSucceeds(key('uStaff').once('value')));
  await t('관리자(승인, 명단 밖) — 읽기 됨', () => assertSucceeds(key('uAdmin').once('value')));
  await t('승인됐지만 명단에서 빠진 사람 — 읽기 막힘', () => assertFails(key('uGone').once('value')));
  await t('미승인(대기) 직원 — 읽기 막힘', () => assertFails(key('uPend').once('value')));
  await t('승인 취소(거절·해제)된 기기 — 읽기 막힘', () => assertFails(key('uRej').once('value')));
  await t('관리자 표시만 있고 승인 안 된 기기 — 읽기 막힘', () => assertFails(key('uAdmPend').once('value')));
  await t('등록하지 않은 기기 — 읽기 막힘', () => assertFails(key('uNobody').once('value')));
  await t('로그인 안 함 — 읽기 막힘', () => assertFails(key(null).once('value')));

  console.log('분실 기기: 관리자가 해제하면 바로 막힘');
  await t('해제 전 — 읽기 됨', () => assertSucceeds(key('uLost').once('value')));
  await t('관리자가 그 기기를 해제(status=rejected)', () => assertSucceeds(db('uAdmin').ref('talk/users/uLost/status').set('rejected')));
  await t('해제 후 — 읽기 막힘', () => assertFails(key('uLost').once('value')));
  await t('해제된 기기가 스스로 다시 승인으로 바꾸기 — 막힘', () => assertFails(db('uLost').ref('talk/users/uLost').update({ status: 'approved' })));

  console.log('명단에서 빼면 막힘');
  await reset();
  await t('명단 삭제 전 — 읽기 됨', () => assertSucceeds(key('uStaff').once('value')));
  await t('관리자가 명단에서 삭제', () => assertSucceeds(db('uAdmin').ref('talk/roster/' + TEAM + '/테스트일').remove()));
  await t('명단 삭제 후 — 읽기 막힘', () => assertFails(key('uStaff').once('value')));

  console.log('열쇠 쓰기·회수');
  await reset();
  const val = { k: KEY44, s: 'saltsalt2', at: Date.now() };
  await t('관리자 — 새 열쇠 올리기 됨', () => assertSucceeds(key('uAdmin').set(val)));
  await t('승인 직원 — 열쇠 쓰기 막힘', () => assertFails(key('uStaff').set(val)));
  await t('승인 안 된 관리자 — 쓰기 막힘', () => assertFails(key('uAdmPend').set(val)));
  await t('관리자 — 형식이 틀린 열쇠(길이) 막힘', () => assertFails(key('uAdmin').set({ k: 'short', s: 'saltsalt', at: 1 })));
  await t('관리자 — 다른 칸 추가 막힘', () => assertFails(key('uAdmin').set(Object.assign({ x: 1 }, val))));
  await t('승인 직원 — 회수(삭제) 막힘', () => assertFails(key('uStaff').remove()));
  await t('관리자 — 회수(삭제) 됨', () => assertSucceeds(key('uAdmin').remove()));
  await t('회수 후 — 승인 직원이 읽으면 값 없음', async () => { const s = await assertSucceeds(key('uStaff').once('value')); if (s.val() !== null) throw new Error('값이 남아 있음'); });

  console.log('기기 등록 상태는 스스로 승인할 수 없음');
  await reset();
  await t('대기 직원이 스스로 승인 — 막힘', () => assertFails(db('uPend').ref('talk/users/uPend/status').set('approved')));
  await t('직원이 다른 기기를 해제 — 막힘', () => assertFails(db('uStaff').ref('talk/users/uLost/status').set('rejected')));
  await t('직원이 스스로 관리자 — 막힘', () => assertFails(db('uStaff').ref('talk/admins/uStaff').set(true)));

  await env.cleanup();
  console.log('\nsilkey_rules: 통과 ' + pass + ' · 실패 ' + fail);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
