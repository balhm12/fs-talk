// ⚠ 이 파일은 GitHub(balhm12/fs-talk) apps-script/notify.gs 가 원본입니다. main 에 올라가면 GitHub Actions가 자동으로 붙여 넣고 새 버전으로 배포합니다.
//   편집기에서 직접 고치면 다음 자동 배포 때 덮어써집니다 — 고칠 내용은 저장소에서 고치세요.
/**
 * FS Talk 알림 발송기 (Google Apps Script 웹앱)
 * 앱이 메시지를 저장한 뒤 이 웹앱을 호출 → 보낸 사람 확인 → 방 참여자의 기기로 FCM 알림 발송
 *
 * 스크립트 속성(프로젝트 설정 → 스크립트 속성)에 넣을 값 — 코드나 GitHub에 절대 넣지 말 것
 *   SA_JSON     : Firebase 서비스 계정 키 JSON 파일 내용 전체
 *   API_KEY     : 웹앱 apiKey (AIza...)
 *   PROJECT_ID  : fs-talk-fa383
 *   DB_URL      : https://fs-talk-fa383-default-rtdb.asia-southeast1.firebasedatabase.app
 */
const APP_URL = 'https://balhm12.github.io/fs-talk/';
const ROOM_NAME = {all:'전체방',notice:'전체공지',ts:'FS',cs:'CS',west:'FS WEST',east:'FS EAST',central:'FS CENTRAL',daejeon:'대전 사무소',gwangju:'광주 사무소',south:'FS SOUTH',busan:'부산 사무소',daegu:'대구 사무소',fss:'FSS Team',fsom:'FSOM Team',sk_cso:'Slack · CSO 요청',sk_night:'Slack · CS쉐어링 요청',sk_talk:'Slack · group-sysmex-talk',sk_crm:'Slack · NEW CRM 오류 개선'};
const ROOM_SCOPE = {west:['FS WEST'],east:['FS EAST'],central:['FS CENTRAL'],daejeon:['FS CENTRAL','대전'],gwangju:['FS CENTRAL','광주'],south:['FS SOUTH'],busan:['FS SOUTH','부산'],daegu:['FS SOUTH','대구'],fss:['FSS Team'],fsom:['FSOM Team']};

function P_(k){ return PropertiesService.getScriptProperties().getProperty(k); }
function out_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* 261: 시스템 상태 — 외부 호출 수·자동 실행 시간을 하루 단위로 셈(관리 화면 「시스템 상태」, 개인 계정 한도: 외부 호출 2만·자동 실행 90분)
 *  실행마다 캐시에 더하고, Slack 가져오기가 5분마다 talk/slack/meta.stat 과 스크립트 속성 SLK_STAT 에 적음. 동시에 끝나는 실행끼리는 조금 빠질 수 있음(대략값) */
var UF_N = 0;
const UF_ = {
  fetch: function(u, o){ UF_N++; return o === undefined ? UrlFetchApp.fetch(u) : UrlFetchApp.fetch(u, o); },
  fetchAll: function(rs){ UF_N += (rs||[]).length; return UrlFetchApp.fetchAll(rs); }
};
function statDay_(){ return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd'); }
function statGet_(){
  const day = statDay_(); let s = null;
  try{ s = JSON.parse(CacheService.getScriptCache().get('st:'+day) || 'null'); }catch(e){}
  if(!s){ try{ const p = JSON.parse(P_('SLK_STAT') || 'null'); if(p && p.day === day) s = p; }catch(e){} }
  return s || {day:day, f:0, tms:0, runs:0, ex:0};
}
function statAdd_(trigMs){
  try{
    const s = statGet_(); s.f += UF_N; s.ex++; if(trigMs){ s.tms += trigMs; s.runs++; } UF_N = 0;
    CacheService.getScriptCache().put('st:'+s.day, JSON.stringify(s), 21600);
    return s;
  }catch(e){ return null; }
}
function doPost(e){
  try{ return doPost0_(e); } finally { statAdd_(0); }
}
function doPost0_(e){
  try{
    const req = JSON.parse(e.postData.contents);
    if(req.type === 'url_verification' && req.challenge) return ContentService.createTextOutput(String(req.challenge).slice(0,200));   // 213: Slack 이벤트 주소 확인
    if(req.type === 'event_callback') return out_(slackEvent_(req));
    if(req.type === 'register') return out_(notifyRegister_(req));
    if(req.type === 'testAdmin') return out_(testAdmin_(req));
    if(req.type === 'pushStatus') return out_(pushStatus_(req));
    if(req.type === 'summary') return out_(summary_(req));
    if(req.type === 'roomFaq') return out_(roomFaq_(req));   // 363
    if(req.type === 'roomImgs') return out_(roomImgs_(req));   // 363
    if(req.type === 'upload') return out_(upload_(req));
    if(req.type === 'deleteFile') return out_(deleteFile_(req));
    if(req.type === 'remind') return out_(remind_(req));
    if(req.type === 'voice') return out_(voice_(req));
    if(req.type === 'link') return out_(link_(req));
    if(req.type === 'g2code') return out_(g2Code_(req));   // 380: G2 안경 시범판
    if(req.type === 'g2claim') return out_(g2Claim_(req));
    if(req.type === 'g2view') return out_(g2View_(req));
    if(req.type === 'g2link') return out_(g2Link_(req));
    if(req.type === 'g2devs') return out_(g2Devs_(req));
    if(req.type === 'adminsync') return out_(adminSync_(req));
    if(req.type === 'slack') return out_(slackAct_(req));
    if(req.type === 'slackSend') return out_(slackSend_(req));
    if(req.type === 'slackTest') return out_(slackTest_(req));
    if(req.type === 'slackStats') return out_(slackStats_(req));
    if(req.type === 'acadKpi') return out_(acadKpiReq_(req));   // 299-2: 학술 응대 → KPI 대시보드(관리자 「지금 보내기」)   // 290: 학술요청 집계(관리자) · 293: talk/slack/stat 에 쌓아 둔 기록으로
    if(req.type === 'slackBulk') return out_(slackBulk_(req));
    if(req.type === 'parts') return out_(partsAct_(req));   // 317: 부품 출고 담당·출고·완료
    const room = String(req.room||''), msgId = String(req.msgId||'');
    const isDm = /^dm_[^\/.#$\[\]]+__[^\/.#$\[\]]+$/.test(room);
    const isGroup = /^g_[-\w]{10,40}$/.test(room);
    if((!roomKnown_(room) && !isDm && !isGroup) || !/^[-\w]{10,40}$/.test(msgId)) return out_({ok:false,err:'bad request',ver:NOTIFY_VER});
    const uid = verifyUser_(String(req.idToken||''));
    if(!uid) return out_({ok:false,err:'auth',ver:NOTIFY_VER});
    const msg = db_('talk/msgs/'+encodeURIComponent(room)+'/'+msgId);
    if(!msg || msg.uid !== uid) return out_({ok:false,err:'message',ver:NOTIFY_VER});
    // 예전 글로 알림을 다시 보내지 못하게: 방금(5분 안) 쓴 글만
    if(!(+msg.ts > Date.now() - 5*60*1000)) return out_({ok:false,err:'old message',ver:NOTIFY_VER});
    // 같은 메시지로 두 번 보내지 않기 (보내기에 성공한 뒤에 표시 — 중간에 실패하면 다시 보낼 수 있게)
    const cache = CacheService.getScriptCache();
    if(cache.get('sent:'+msgId)) return out_({ok:true,dup:true,ver:NOTIFY_VER});
    const lock = LockService.getScriptLock(); try{ lock.waitLock(5000); }catch(e){}
    if(cache.get('sent:'+msgId)){ try{lock.releaseLock();}catch(e){} return out_({ok:true,dup:true,ver:NOTIFY_VER}); }
    cache.put('sent:'+msgId,'1',600); try{ lock.releaseLock(); }catch(e){}

    const users = db_('talk/users') || {}, tokens = db_('talk/tokens') || {}, mute = db_('talk/mute') || {}, admins = db_('talk/admins') || {};
    const me = users[uid] || {};   // 보낸 사람의 다른 기기(같은 이름·팀)에는 보내지 않음
    const myKey = me.team + '_' + me.name;
    const dmKeys = isDm ? room.slice(3).split('__') : null;
    if(isDm && dmKeys.indexOf(myKey) < 0) return out_({ok:false,err:'dm',ver:NOTIFY_VER});
    const grp = isGroup ? (db_('talk/groups/'+room) || {}) : null;
    const gMembers = grp ? (grp.members || {}) : null;
    if(isGroup && !gMembers[myKey]) return out_({ok:false,err:'group',ver:NOTIFY_VER});
    const mentioned = (isDm || isGroup) ? {} : mentions_(String(msg.text||''), users);
    const sc = ROOM_SCOPE[room], targets = [];
    const groupName = grp ? (grp.name || '그룹 대화') : '';
    const roomLabel = isDm ? '1:1' : isGroup ? groupName : roomName_(room);
    // 왜 0대인지 알 수 있게 셈: 내 다른 기기 / 이 방 대상인 다른 사람 / 그중 알림 켠 기기 / 꺼 둔 기기
    const st = {myOther:0, people:{}, pushPeople:{}, noPush:{}, muted:0};
    Object.keys(users).forEach(function(id){
      const u = users[id];
      if(!u || u.status!=='approved' || id===uid) return;
      if(u.name===me.name && u.team===me.team){ st.myOther++; return; }
      const ment = !!mentioned[u.name];
      if(isDm){ if(dmKeys.indexOf(u.team + '_' + u.name) < 0) return; }
      else if(isGroup){ if(!gMembers[u.team + '_' + u.name]) return; }
      else if(!ment && !roomPushAud_(room, u, id, mute, admins)) return;   // 312: 방 공개 범위(roomcfg) 반영 — 기본 켬 = 원래 그 팀·사무소(새 방은 고른 팀), 그 밖은 직접 켠 사람만   // 311: 같은 팀 다른 사무소방은 직접 켠 사람만   // 235: 관리자가 다른 팀 방 알림을 직접 켰으면 보냄
      const pk = u.team + '_' + u.name; st.people[pk] = true;
      const hasTok = Object.keys(tokens[id] || {}).some(function(k){ return tokens[id][k] && tokens[id][k].token; });
      if(!hasTok){ st.noPush[pk] = u.name; return; }
      st.pushPeople[pk] = true;
      if(mute[id] && mute[id]._all){ st.muted++; return; }  // 이 기기는 전체 알림 꺼짐 (멘션·1:1 포함)
      if(!ment && mute[id] && mute[id][room]){ st.muted++; return; }     // 멘션은 방 알림을 꺼 둬도 보냄
      const t = tokens[id] || {};
      Object.keys(t).forEach(function(k){ if(t[k] && t[k].token) targets.push({uid:id,key:k,token:t[k].token,
        title: ment ? '🔔 ' + (msg.name||'') + '님이 나를 언급 · ' + roomLabel : null}); });
    });
    const stats = {myOther:st.myOther, people:Object.keys(st.people).length, pushPeople:Object.keys(st.pushPeople).length, muted:st.muted,
      noPush:Object.keys(st.noPush).filter(function(k){ return !st.pushPeople[k]; }).map(function(k){ return st.noPush[k]; }).slice(0,30)};
    if(!targets.length) return out_({ok:true,sent:0,targets:0,stats:stats,ver:NOTIFY_VER});
    const isNotice = room === 'notice';
    // 341: 알림 제목은 보낸 사람 이름이 먼저(사용자 요청 「알람에 사람 이름이 먼저」 — 잠금 화면에서 방 이름이 길면 이름이 잘렸음)
    const title = isDm ? '💬 ' + (msg.name||'') + ' (1:1)' : isGroup ? '👥 ' + (msg.name||'') + ' · ' + groupName : isNotice ? '📢 ' + (msg.name||'') + ' · 공지' : (msg.name||'') + ' · ' + roomName_(room);
    if(isNotice) targets.forEach(function(t){ t.title = null; });   // 공지는 멘션이 있어도 공지 제목으로
    let body = String(msg.text||'').replace(/\s+/g,' ');
    if(msg.file) body = (/^image\//.test(msg.file.mime||'') ? '📷 사진' : '📎 ' + (msg.file.name||'파일')) + (body ? ' ' + body : '');
    if(msg.re) body = '↪ ' + body;
    // 공지: 눌러서 확인할 때까지 화면에 남김(PC·안드로이드) + 진동을 길게
    const extra = isNotice ? {requireInteraction:true, vibrate:[200,100,200,100,500]} : null;
    let sent = 0;
    try{ sent = send_(targets, title, body.slice(0,140), APP_URL + '#room-' + encodeURIComponent(room), 'room-' + room, {room:room, m:msgId}, extra); }
    catch(e){ cache.remove('sent:'+msgId); throw e; }
    return out_({ok:true,sent:sent,targets:targets.length,stats:stats,ver:NOTIFY_VER});
  }catch(err){
    console.error(err);   // 자세한 내용은 Apps Script 실행 기록에만 (응답에 토큰 등이 섞이지 않게)
    return out_({ok:false,err:'서버 오류 — 잠시 뒤 다시 시도해 주세요',ver:NOTIFY_VER});
  }
}

const NOTIFY_VER = 'v106';

/** 본문의 @이름 → 언급된 사람 이름 목록 (등록된 사용자 이름 중 긴 이름 우선) */
function mentions_(text, users){
  const names = {}; Object.keys(users).forEach(function(id){ const u = users[id]; if(u && u.name) names[u.name] = true; });
  const list = Object.keys(names).sort(function(a,b){ return b.length - a.length; });
  const out = {}; const re = /@([^\s@]+)/g; let m;
  while((m = re.exec(text))){ for(let i=0;i<list.length;i++){ if(m[1].indexOf(list[i]) === 0){ out[list[i]] = true; break; } } }
  return out;
}

/* ---------- 기기 연결: 쓰던 기기에서 만든 6자리 코드로, 새 브라우저·앱을 같은 사람으로 바로 승인 ----------
 * (카톡 링크로 열린 브라우저·사파리·새 PC처럼 저장 공간이 다른 곳에서 다시 등록·승인받지 않게)
 * 코드는 talk/linkcodes/{코드} = {p:팀_이름, uid:만든 기기, exp:만료시각} — 5분, 한 번만 */
/* v20: 관리자 = 사람 기준. 같은 이름·팀의 다른 기기가 관리자면 이 기기도 관리자로(사파리↔홈 화면 앱, 새 휴대폰·PC 등 접속 방법과 무관) */
function adminSync_(req){
  const uid = verifyUser_(String(req.idToken||''));
  if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const u = db_('talk/users/'+uid);
  if(!u || u.status !== 'approved') return {ok:true,admin:false,ver:NOTIFY_VER};
  if(db_('talk/admins/'+uid) === true) return {ok:true,admin:true,ver:NOTIFY_VER};
  const admins = db_('talk/admins') || {}, users = db_('talk/users') || {};
  const same = Object.keys(admins).some(function(id){ const x = users[id]; return admins[id] === true && x && x.status === 'approved' && x.team === u.team && x.name === u.name; });
  if(!same) return {ok:true,admin:false,ver:NOTIFY_VER};
  dbPut_('talk/admins/'+uid, true);
  return {ok:true,admin:true,granted:true,ver:NOTIFY_VER};
}
function link_(req){
  const uid = verifyUser_(String(req.idToken||''));
  if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const code = String(req.code||'').replace(/\D/g,'');
  if(!/^\d{6}$/.test(code)) return {ok:false,err:'6자리 숫자 코드를 넣어 주세요',ver:NOTIFY_VER};
  // 무작위로 맞혀 보기 막기: 이 기기 10분에 5번, 전체 10분에 60번
  const cache = CacheService.getScriptCache(), k1 = 'lnk:'+uid, n1 = +(cache.get(k1)||0), n2 = +(cache.get('lnk:all')||0);
  if(n1 >= 5 || n2 >= 60) return {ok:false,err:'시도가 너무 많습니다. 10분 뒤 다시 해 주세요',ver:NOTIFY_VER};
  cache.put(k1, String(n1+1), 600); cache.put('lnk:all', String(n2+1), 600);
  const lc = db_('talk/linkcodes/'+code);
  if(!lc || !(+lc.exp > Date.now()) || +lc.exp > Date.now() + 10*60*1000) return {ok:false,err:'코드가 맞지 않거나 시간이 지났습니다. 쓰던 기기에서 새 코드를 만들어 주세요',ver:NOTIFY_VER};
  const src = db_('talk/users/'+String(lc.uid||'')) || {};
  if(src.status !== 'approved' || (src.team + '_' + src.name) !== String(lc.p||'')) return {ok:false,err:'코드를 만든 기기가 승인 상태가 아닙니다',ver:NOTIFY_VER};
  const cur = db_('talk/users/'+uid);
  if(cur && cur.status === 'approved' && !(cur.team === src.team && cur.name === src.name)) return {ok:false,err:'이 기기는 이미 다른 사람으로 승인되어 있습니다',ver:NOTIFY_VER};
  const now = Date.now();
  const rec = {name:src.name, team:src.team, status:'approved', createdAt:now, approvedAt:now, ua:String(req.ua||'').slice(0,200)};
  if(src.office) rec.office = src.office;
  dbPut_('talk/users/'+uid, rec);
  if(db_('talk/admins/'+String(lc.uid||'')) === true) dbPut_('talk/admins/'+uid, true);   // v20: 관리자 기기에서 만든 코드면 새 기기도 관리자
  dbDelete_('talk/linkcodes/'+code);   // 한 번 쓰면 끝
  return {ok:true,name:src.name,team:src.team,ver:NOTIFY_VER};
}

/* ---------- 380: G2 안경(Even Realities) 시범판 — 관리자 한 명용 ----------
 * 안경 앱에는 Firebase 권한을 주지 않는다. 안경에 뜬 6자리 코드를 휴대폰 포털(관리자)에서 넣으면
 * 안경 앱이 「읽기 전용 G2 토큰」을 받고, 그 토큰으로 오늘 요약(내 일정·근무·내 Slack 요청)만 받는다.
 *  - talk/g2pair/{코드} = {h:짝 비밀값 해시, exp, p?:팀_이름, uid?}  — 5분, 한 번만 (규칙상 화면에서 읽기·쓰기 불가, 서버만)
 *  - talk/g2dev/{토큰 해시} = {p:팀_이름, at, exp, by, ua}         — 30일. 토큰 원문은 저장하지 않음
 *  - 요약에는 거래처명이 들어가고(사용자 결정 2026-12-26) 전화번호는 지운다. KPI·만족도·대화는 넣지 않는다.
 *  - 토큰을 쓸 때마다 그 사람이 지금도 승인된 관리자인지 다시 확인(아니면 토큰 삭제) */
const G2_PAIR_MS = 5*60*1000, G2_TOK_MS = 30*864e5;
function g2Hash_(s){ return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8).map(function(b){ return ('0'+(b & 255).toString(16)).slice(-2); }).join(''); }
function g2Secret_(){ return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g,''); }
function g2Hit_(k, max, sec){ const c = CacheService.getScriptCache(), kk = k + ':' + Math.floor(Date.now() / (sec*1000)), n = +(c.get(kk)||0); if(n >= max) return false; c.put(kk, String(n+1), sec); return true; }   // 고정 구간(요청마다 만료를 늘리지 않음)
function g2Admin_(uid){ const u = db_('talk/users/'+uid); return (u && u.status === 'approved' && db_('talk/admins/'+uid) === true) ? u : null; }
/** 이 사람(팀_이름)이 지금도 승인된 관리자 기기를 하나라도 갖고 있는지 */
function g2PersonOk_(p){
  const users = db_('talk/users') || {}, admins = db_('talk/admins') || {};
  return Object.keys(admins).some(function(id){ const u = users[id]; return admins[id] === true && u && u.status === 'approved' && (u.team + '_' + u.name) === p; });
}
function g2Phone_(s){ return String(s||'').replace(/(?:\+?82[-.\s]?(?:\(0\)[-.\s]?|0)?|(?<!\d)0)\d{1,2}[-.\s)]{0,2}\d{3,4}[-.\s]?\d{4}(?!\d)/g,'☎').replace(/(?<!\d)1[5-9]\d{2}[-.\s]?\d{4}(?!\d)/g,'☎'); }   // 010-…, 02-…, +82-10-…, +82(0)10-…, 1588-…
/* 안경: 코드 받기(로그인 없음 — 전체 10분에 20번) */
function g2Code_(req){
  if(!g2Hit_('g2c:all', 20, 600)) return {ok:false,err:'잠시 뒤 다시 해 주세요',ver:NOTIFY_VER};
  const pid = g2Secret_(), now = Date.now(), exp = now + G2_PAIR_MS;
  const cur = db_('talk/g2pair') || {};   // 쓰지 않고 지난 코드는 여기서 지움(10분에 최대 20개라 작음)
  Object.keys(cur).forEach(function(k){ if(!cur[k] || !(+cur[k].exp > now - 60000)){ dbDelete_('talk/g2pair/'+k); delete cur[k]; } });
  for(let i = 0; i < 5; i++){
    const code = String(100000 + Math.floor(Math.random()*900000));
    if(cur[code]) continue;
    dbPut_('talk/g2pair/'+code, {h:g2Hash_(pid), exp:exp});
    return {ok:true,code:code,pid:pid,exp:exp,ver:NOTIFY_VER};
  }
  return {ok:false,err:'코드를 만들지 못했습니다',ver:NOTIFY_VER};
}
/* 포털(관리자): 안경에 뜬 코드 넣기 */
function g2Link_(req){
  const uid = verifyUser_(String(req.idToken||'')); if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const me = g2Admin_(uid); if(!me) return {ok:false,err:'G2 시범판은 관리자만 연결할 수 있습니다',ver:NOTIFY_VER};
  if(!g2Hit_('g2l:'+uid, 5, 600)) return {ok:false,err:'시도가 너무 많습니다. 10분 뒤 다시 해 주세요',ver:NOTIFY_VER};
  const code = String(req.code||'').replace(/\D/g,'');
  if(!/^\d{6}$/.test(code)) return {ok:false,err:'안경에 보이는 6자리 숫자를 넣어 주세요',ver:NOTIFY_VER};
  const pr = db_('talk/g2pair/'+code);
  if(!pr || !(+pr.exp > Date.now()) || pr.p) return {ok:false,err:'코드가 맞지 않거나 시간이 지났습니다. 안경 앱을 다시 열어 새 코드를 받아 주세요',ver:NOTIFY_VER};
  dbPatch_('talk/g2pair/'+code, {p:me.team + '_' + me.name, uid:uid});
  return {ok:true,ver:NOTIFY_VER};
}
/* 안경: 연결됐는지 확인 → 됐으면 토큰 한 번 발급 */
function g2Claim_(req){
  if(!g2Hit_('g2k:all', 600, 600)) return {ok:false,err:'잠시 뒤 다시 해 주세요',ver:NOTIFY_VER};
  const code = String(req.code||'').replace(/\D/g,''), pid = String(req.pid||'');
  if(!/^\d{6}$/.test(code) || !/^[0-9a-f]{64}$/.test(pid)) return {ok:false,err:'bad request',ver:NOTIFY_VER};
  const pr = db_('talk/g2pair/'+code);
  if(!pr || pr.h !== g2Hash_(pid)) return {ok:false,err:'expired',ver:NOTIFY_VER};
  if(!(+pr.exp > Date.now())){ dbDelete_('talk/g2pair/'+code); return {ok:false,err:'expired',ver:NOTIFY_VER}; }   // 연결됐어도 5분 지나면 토큰 없음
  if(!pr.p) return {ok:true,wait:true,ver:NOTIFY_VER};
  const tok = g2Secret_(), now = Date.now();
  dbPut_('talk/g2dev/'+g2Hash_(tok), {p:String(pr.p), at:now, exp:now + G2_TOK_MS, by:String(pr.uid||''), ua:String(req.ua||'').slice(0,120)});
  dbDelete_('talk/g2pair/'+code);
  return {ok:true,token:tok,name:String(pr.p).split('_').slice(1).join('_'),exp:now + G2_TOK_MS,ver:NOTIFY_VER};
}
/* 포털(관리자): 내 G2 연결 목록·해제 */
function g2Devs_(req){
  const uid = verifyUser_(String(req.idToken||'')); if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const me = g2Admin_(uid); if(!me) return {ok:false,err:'관리자만',ver:NOTIFY_VER};
  const p = me.team + '_' + me.name, all = db_('talk/g2dev') || {};
  const mine = Object.keys(all).filter(function(h){ return all[h] && all[h].p === p; });
  const id = String(req.id||'');
  if(req.op === 'revoke'){
    const hit = mine.filter(function(h){ return id === 'all' || h.slice(0,12) === id; });
    hit.forEach(function(h){ dbDelete_('talk/g2dev/'+h); });
    return {ok:true,removed:hit.length,ver:NOTIFY_VER};
  }
  return {ok:true,list:mine.map(function(h){ const d = all[h]; return {id:h.slice(0,12), at:+d.at||0, exp:+d.exp||0, last:+d.last||0, ua:String(d.ua||'')}; }),ver:NOTIFY_VER};
}
/** 근무일정 한 사람·하루 칸 → 문구 (팀을 알면 그 팀만, 모르면 여섯 팀을 차례로) */
function g2Work_(name, team, day){
  const tk = String(team||'').toLowerCase().replace(/^fs\s+/,'').replace(/\s+team$/,'');
  const order = SCH_TEAMS.indexOf(tk) >= 0 ? [tk] : SCH_TEAMS;
  for(let i = 0; i < order.length; i++){
    let e = null; try{ e = schGet_('work-schedule/'+order[i]+'/'+day+'/'+encodeURIComponent(name)); }catch(er){ console.error(er); }
    if(e) return schLabels_(e).map(function(x){ return g2Phone_(x).slice(0, 30); });   // 근무 칸 자유 입력에도 전화번호가 있을 수 있음
  }
  return [];
}
/** 380-2: 근무일정 팀 키(west·east·central·south·fss·fsom) — 모르면 '' */
function g2TeamKey_(team){ const tk = String(team||'').toLowerCase().replace(/^fs\s+/,'').replace(/\s+team$/,''); return SCH_TEAMS.indexOf(tk) >= 0 ? tk : ''; }
/** 380-2: 이번 주(오늘부터 7일) — 날짜별 내 일정·근무 + 우리 팀 설치·이전 건수·오늘 휴가 인원 */
function g2Week_(name, team, EV, now){
  const tz = 'Asia/Seoul', fmt = function(x, f){ return Utilities.formatDate(x, tz, f); }, wd = function(x){ return '월화수목금토일'.charAt(+fmt(x, 'u') - 1); };
  const days = [];
  for(let i = 0; i < 7; i++){ const d = new Date(now.getTime() + i*864e5), day = fmt(d, 'yyyy-MM-dd');
    days.push({key:day, day:fmt(d, 'M/d') + '(' + wd(d) + ')', ev:EV.mine.filter(function(e){ return evOn_(e, day); }).slice(0, 6).map(EV.row), wk:g2Work_(name, team, day)}); }
  const tu = String(team||'').toUpperCase(), field = ['FS WEST','FS EAST','FS CENTRAL','FS SOUTH'].indexOf(tu) >= 0;
  const d0 = days[0].key, d6 = days[6].key;
  const inst = EV.all.filter(function(e){ return (e.category === 'install' || e.category === 'relocation') && String(e.start||'') <= d6 && String(e.end||e.start||'') >= d0 && (!field || String(e.team||'').toUpperCase() === tu); }).length;
  let off = 0; const tk = g2TeamKey_(team);
  if(tk){ let w = {}; try{ w = schGet_('work-schedule/'+tk+'/'+d0) || {}; }catch(er){}
    Object.keys(w).forEach(function(nm){ const l = schLabels_(w[nm]); if(['휴가','오전휴가','오후휴가'].indexOf(l[0]) >= 0) off++; }); }
  return {days:days, team:{inst:inst, off:off, scope:field ? '우리 팀' : 'FSG'}};
}
/** 380-2: 고객 만족도 요약 — 포털 vocSummary 와 같은 기준(가장 최근 달, 나 = fsr 이름, 팀 = team, 저점수 = vocLow). 서술형 의견은 보내지 않음. 사람마다 15분 캐시 */
function g2VocLowMax_(ts){ const d = String(ts||'').slice(0,10); return d.length < 10 || d >= '2026-11-01' ? 3 : 2; }
function g2VocLow_(r){ return Math.min(+r.q1||5, +r.q2||5, +r.q3||5) <= g2VocLowMax_(r.ts); }
function g2Voc_(name, team){
  const ck = 'g2voc:' + g2Hash_(team + '_' + name).slice(0, 16), c = CacheService.getScriptCache();
  try{ const hit = c.get(ck); if(hit) return JSON.parse(hit); }catch(e){}
  let D = null; try{ D = schGet_('voc-dashboard/data'); }catch(e){ console.error(e); }
  if(!D || !Array.isArray(D.recs)) return null;
  const recs = D.recs.filter(function(r){ return r && /^\d{4}-\d{2}$/.test(r.month||''); });
  const ms = Object.keys(D.total||{}).concat(recs.map(function(r){ return r.month; })).filter(function(x, i, a){ return /^\d{4}-\d{2}$/.test(x) && a.indexOf(x) === i; }).sort();
  const m = ms[ms.length-1]; if(!m) return null;
  const pm = ms[ms.length-2], tu = String(team||'').toUpperCase();
  const R = recs.filter(function(r){ return r.month === m; }), P = pm ? recs.filter(function(r){ return r.month === pm; }) : [];
  const sum = function(A){ const v = A.map(function(r){ return +r.avg; }).filter(function(x){ return !isNaN(x); });
    return {avg:v.length ? Math.round(v.reduce(function(a,b){ return a+b; }, 0) / v.length * 100) / 100 : null, n:A.length, low:A.filter(g2VocLow_).length}; };
  const mine = function(A){ return A.filter(function(r){ return r.fsr === name; }); }, ours = function(A){ return A.filter(function(r){ return String(r.team||'').toUpperCase() === tu; }); };
  const lows = mine(R).filter(g2VocLow_).sort(function(a, b){ return String(b.ts||'') < String(a.ts||'') ? -1 : 1; }).slice(0, 2)
    .map(function(r){ return {h:g2Phone_(r.org).slice(0, 16), s:Math.min(+r.q1||5, +r.q2||5, +r.q3||5)}; });
  const live = m === Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM');
  // 380-4: 그래프용 최근 6개월(가장 최근 달 포함) — 내 평균·FSG 평균·내 저점수 건수, 같은 기준
  const trend = ms.slice(-6).map(function(mm){ const A = recs.filter(function(r){ return r.month === mm; }), me6 = sum(mine(A)), all6 = sum(A);
    return {m:(+mm.slice(5)) + '월', me:me6.avg, fsg:all6.avg, low:me6.low, lm:g2VocLowMax_(mm + '-01')}; });
  const o = {month:(+m.slice(5)) + '월' + (live ? '(진행 중)' : ''), lowMax:g2VocLowMax_(m + '-01'), trend:trend, me:sum(mine(R)), team:sum(ours(R)), fsg:sum(R), prev:{avg:sum(mine(P)).avg}, lows:lows};
  try{ c.put(ck, JSON.stringify(o), 900); }catch(e){}
  return o;
}
/** 380-2: KPI — 포털에 올라간 결과(talk/kpime/{팀_이름}·talk/kpisvc) 그대로. 계산하지 않음 */
function g2Kpi_(p){
  let M = null, S = null; try{ M = db_('talk/kpime/' + encodeURIComponent(p)); }catch(e){} try{ S = db_('talk/kpisvc'); }catch(e){}
  if(!M && !S) return null;   // 아직 아무 KPI 도 안 올라옴 → 화면이 「–」와 안내(0건 실적처럼 보이지 않게)
  const n = function(x){ return x == null || isNaN(+x) ? null : +x; }, cur = (S && S.cur) || {}, tg = (S && S.tg) || {};
  // 기간이 다르다: 개인 KPI = 올해 누적(M.label·S.plabelP), FSG 서비스 지표 = 마지막으로 다 끝난 달(S.label) — 포털 renderKpi 처럼 따로 보냄
  return {meLabel:String((M && M.label) || (S && S.plabelP) || '').slice(0, 20), fsgLabel:String((S && S.label) || '').slice(0, 20), at:+((M && M.at) || (S && S.at)) || 0,
    me:M ? {score:n(M.score), gi:n(M.gi), total:+M.total||0, rep:+M.rep||0, pm:+M.pm||0, ins:+M.ins||0, trank:+M.trank||0, tn:+M.tn||0} : null,   // 개인 KPI 대상이 아니거나 아직 없음 = null
    fsg:S ? {ftfr:n(cur.ftfr), rev:n(cur.rev), mttr:n(cur.mttr), sc:n((S.fsg||{}).sc)} : null, tg:{ftfr:n(tg.ftfr), rev:n(tg.rev)}};
}
/* 안경: 오늘 요약 (토큰마다 10분에 40번) */
function g2View_(req){
  const tok = String(req.token||''); if(!/^[0-9a-f]{64}$/.test(tok)) return {ok:false,err:'relink',ver:NOTIFY_VER};
  const h = g2Hash_(tok);
  if(!g2Hit_('g2v:'+h.slice(0,16), 40, 600)) return {ok:false,err:'잠시 뒤 다시 해 주세요',ver:NOTIFY_VER};
  const d = db_('talk/g2dev/'+h);
  if(!d || !(+d.exp > Date.now())){ if(d) dbDelete_('talk/g2dev/'+h); return {ok:false,err:'relink',ver:NOTIFY_VER}; }
  const p = String(d.p||''); if(!g2PersonOk_(p)){ dbDelete_('talk/g2dev/'+h); return {ok:false,err:'relink',ver:NOTIFY_VER}; }
  const team = p.split('_')[0], name = p.split('_').slice(1).join('_');
  const tz = 'Asia/Seoul', now = new Date(), fmt = function(x, f){ return Utilities.formatDate(x, tz, f); };
  const tmd = new Date(now.getTime() + 864e5), today = fmt(now, 'yyyy-MM-dd'), tom = fmt(tmd, 'yyyy-MM-dd');
  const wd = function(x){ return '월화수목금토일'.charAt(+fmt(x, 'u') - 1); };
  const nick = schNick_();
  const ALL = schEvents_().filter(function(e){ return e.category !== 'holiday'; });
  const row = function(e){ return {c:SCH_CATK[e.category] || '일정', h:g2Phone_(e.title).slice(0, 24), d:g2Phone_(e.device).slice(0, 16)}; };
  const EV = ALL.filter(function(e){ return schMine_(e, name, nick); });
  const ev = function(day){ return EV.filter(function(e){ return evOn_(e, day); }).slice(0, 8).map(row); };
  const W7 = g2Week_(name, team, {mine:EV, all:ALL, row:row}, now);   // 380-2: 이번 주(근무 칸은 여기서 한 번만 읽고 오늘·내일에 다시 씀)
  const t0 = new Date(today + 'T00:00:00+09:00').getTime();
  let rq = [], nw = [];
  try{
    const all = dbQuery_('talk/slack/req', 'orderBy="at"&startAt=' + (Date.now() - 14*864e5)) || {};
    const one = function(r){ const f = r.f || {};
      return {id:String(r._k||'').slice(0, 40), s:r.st === 'done' ? 'done' : r.st === 'doing' ? 'doing' : 'new', h:g2Phone_(f.hosp || '').slice(0, 20),
        x:g2Phone_(String(f.req || f.sym || r.t || '').replace(/\s+/g, ' ')).slice(0, 40), t:+(r.st === 'done' ? r.doneAt : (r.whoAt || r.at)) || 0}; };
    rq = Object.keys(all).map(function(k){ const r = all[k]; if(r && typeof r === 'object') r._k = k; return r; }).filter(function(r){
      return r && (r.who === name || r.mention === name) && (r.st !== 'done' || +r.doneAt >= t0); })
      .sort(function(a, b){ const o = {doing:0, 'new':1, done:2}; return ((o[a.st] === undefined ? 1 : o[a.st]) - (o[b.st] === undefined ? 1 : o[b.st])) || (+b.at - +a.at); });
    // 새 요청 팝업용: 화면 목록(8건)과 따로, 완료 아닌 내 요청 전부(최근 것부터 30건) — 진행이 많아도 새 요청을 놓치지 않게
    nw = rq.filter(function(r){ return r.st !== 'done'; }).slice().sort(function(a, b){ return +b.at - +a.at; }).slice(0, 30).map(one);
    rq = rq.slice(0, 8).map(one);
  }catch(e){ console.error(e); }
  try{ dbPatch_('talk/g2dev/'+h, {last:Date.now()}); }catch(e){}
  return {ok:true, name:name, day:fmt(now, 'M/d') + '(' + wd(now) + ')', day1:fmt(tmd, 'M/d') + '(' + wd(tmd) + ')', at:Date.now(),
    ev:ev(today), wk:W7.days[0].wk, ev1:ev(tom), wk1:W7.days[1].wk, rq:rq, nw:nw,
    week:W7.days.map(function(d){ return {day:d.day, ev:d.ev, wk:d.wk}; }), team:W7.team, voc:g2Voc_(name, team), kpi:g2Kpi_(p), ver:NOTIFY_VER};
}

/* ---------- 말로 보내기: 음성 → 글자(Groq Whisper) → (명령이면) 보낼 방·내용 나누기(Groq) ----------
 * 스크립트 속성 GROQ_API_KEY (AI 요약과 같은 키). 음성 파일은 저장하지 않고 바로 버림.
 * mode 'dictate': 받아쓰기만 / 'command': 「○○방에 ~라고 보내줘」 → {room, message} */
function voice_(req){
  const uid = verifyUser_(String(req.idToken||''));
  if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const key = P_('GROQ_API_KEY');
  if(!key) return {ok:false,err:'음성 기능이 아직 설정되지 않았습니다 (관리자: Apps Script 속성 GROQ_API_KEY)',ver:NOTIFY_VER};
  const me = db_('talk/users/'+uid) || {};
  if(me.status !== 'approved') return {ok:false,err:'승인된 사용자가 아닙니다',ver:NOTIFY_VER};
  // 한 사람당 1시간 60번까지 (무료 한도 보호)
  const cache = CacheService.getScriptCache(), ck = 'voice:'+me.team+'_'+me.name, n = +(cache.get(ck)||0);
  if(n >= 60) return {ok:false,err:'1시간에 쓸 수 있는 음성 횟수를 넘었습니다. 잠시 뒤 다시 해 주세요',ver:NOTIFY_VER};
  cache.put(ck, String(n+1), 3600);
  const data = String(req.data||'');
  if(!data || data.length > 4*1024*1024) return {ok:false,err:'녹음이 비었거나 너무 깁니다 (30초 이내)',ver:NOTIFY_VER};
  const mime = /^audio\/[\w.+-]+/.exec(String(req.mime||''));
  const mt = mime ? mime[0] : 'audio/webm';
  const ext = /mp4|m4a|aac/.test(mt) ? 'm4a' : /ogg/.test(mt) ? 'ogg' : /wav/.test(mt) ? 'wav' : /mpeg|mp3/.test(mt) ? 'mp3' : 'webm';
  const rooms = (Array.isArray(req.rooms) ? req.rooms : []).map(function(x){ return String(x).replace(/[\r\n]+/g,' ').slice(0,40); }).filter(String).slice(0,200);
  // 1) 받아쓰기 — 방 이름·장비 용어를 힌트로 주면 더 정확함
  const hint = ('FS Portal(사내 메신저·업무 포털). 방: ' + rooms.slice(0,40).join(', ') + '. 장비: XN, XN-L, UF, UC, SP-50, CN, HISCL, CS-1600, CA-620.').slice(0,600);
  const blob = Utilities.newBlob(Utilities.base64Decode(data), mt, 'voice.'+ext);
  const tr = UF_.fetch('https://api.groq.com/openai/v1/audio/transcriptions',{method:'post',muteHttpExceptions:true,
    headers:{Authorization:'Bearer '+key},
    payload:{file:blob, model:'whisper-large-v3-turbo', language:'ko', response_format:'json', temperature:'0', prompt:hint}});
  const tc = tr.getResponseCode();
  if(tc === 429) return {ok:false,err:'요청이 몰렸습니다. 잠시 후 다시 해 주세요',ver:NOTIFY_VER};
  if(tc !== 200){ console.error('whisper '+tc+' '+tr.getContentText().slice(0,300)); return {ok:false,err:'음성을 글자로 바꾸지 못했습니다',ver:NOTIFY_VER}; }
  const text = String((JSON.parse(tr.getContentText())||{}).text||'').trim();
  if(!text) return {ok:false,err:'말소리를 알아듣지 못했습니다. 조금 더 크게 다시 말해 주세요',ver:NOTIFY_VER};
  if(req.mode !== 'command' || !rooms.length) return {ok:true,text:text,ver:NOTIFY_VER};
  // 2) 보낼 방·내용 나누기
  const sys = '너는 사내 메신저의 음성 명령을 해석한다. 사용자가 말한 문장에서 메시지를 보낼 대화방과 보낼 내용을 나눈다. '+
    '방은 반드시 아래 목록에 있는 이름 중 하나를 그대로 고르고, 알 수 없으면 빈 문자열로 둔다. 사람 이름만 말하면 그 사람과의 1:1 방이다. '+
    '보낼 내용에서는 「○○방에」「~라고 보내줘」「~라고 전해줘」 같은 명령 부분만 빼고, 나머지는 사용자가 한 말 그대로 둔다(내용을 바꾸거나 덧붙이지 말 것, 띄어쓰기·문장부호만 정리). '+
    '결과는 JSON 하나만: {"room":"방 이름","message":"보낼 내용"}';
  const ask = '방 목록:\n' + rooms.map(function(r,i){ return (i+1)+'. '+r; }).join('\n') + '\n\n사용자가 한 말: ' + text;
  const models = groqModels_();   // 365
  for(let i=0;i<models.length;i++){
    const r = UF_.fetch('https://api.groq.com/openai/v1/chat/completions',{method:'post',contentType:'application/json',muteHttpExceptions:true,
      headers:{Authorization:'Bearer '+key},
      payload:JSON.stringify({model:models[i],temperature:0,max_tokens:400,response_format:{type:'json_object'},messages:[{role:'system',content:sys},{role:'user',content:ask}]})});
    if(r.getResponseCode() !== 200) continue;
    try{
      const j = JSON.parse(r.getContentText()); const o = JSON.parse(j.choices[0].message.content);
      const room = rooms.indexOf(String(o.room||'')) >= 0 ? String(o.room) : '';
      return {ok:true,text:text,room:room,message:String(o.message||text).slice(0,2000),ver:NOTIFY_VER};
    }catch(e){}
  }
  return {ok:true,text:text,room:'',message:text,ver:NOTIFY_VER};   // 해석이 안 되면 받아쓴 글만 돌려줌 (방은 사용자가 고름)
}

/* ---------- 공지 다시 알림: 공지를 쓴 사람(같은 사람의 다른 기기 포함)이나 관리자만, 확인 안 한 사람에게만 ---------- */
function remind_(req){
  const uid = verifyUser_(String(req.idToken||''));
  if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const msgId = String(req.msgId||'');
  if(!/^[-\w]{10,40}$/.test(msgId)) return {ok:false,err:'bad request',ver:NOTIFY_VER};
  const msg = db_('talk/msgs/notice/'+msgId);
  if(!msg) return {ok:false,err:'공지를 찾을 수 없습니다',ver:NOTIFY_VER};
  const users = db_('talk/users') || {}, me = users[uid] || {}, author = users[msg.uid] || {};
  if(me.status !== 'approved') return {ok:false,err:'승인된 사용자가 아닙니다',ver:NOTIFY_VER};
  const isAuthor = msg.uid === uid || (author.name === me.name && author.team === me.team);
  if(!isAuthor && db_('talk/admins/'+uid) !== true) return {ok:false,err:'공지를 쓴 사람이나 관리자만 보낼 수 있습니다',ver:NOTIFY_VER};
  const cache = CacheService.getScriptCache();
  if(cache.get('remind:'+msgId)) return {ok:false,err:'같은 공지는 30분에 한 번만 다시 알릴 수 있습니다',ver:NOTIFY_VER};
  const acks = db_('talk/acks/'+msgId) || {}, tokens = db_('talk/tokens') || {};
  const authorKey = (author.team||me.team) + '_' + (author.name||msg.name);
  const targets = [], people = {}, pushPeople = {};
  Object.keys(users).forEach(function(id){
    const u = users[id];
    if(!u || u.status !== 'approved') return;
    const pk = u.team + '_' + u.name;
    if(pk === authorKey || acks[pk]) return;     // 작성자·이미 확인한 사람 제외 (꼭 봐야 하는 공지라 방 알림을 꺼 둬도 보냄)
    people[pk] = true;
    const t = tokens[id] || {};
    Object.keys(t).forEach(function(k){ if(t[k] && t[k].token){ pushPeople[pk] = true; targets.push({uid:id,key:k,token:t[k].token}); } });
  });
  let body = String(msg.text||'').replace(/\s+/g,' ');
  if(msg.file) body = (/^image\//.test(msg.file.mime||'') ? '📷 사진' : '📎 ' + (msg.file.name||'파일')) + (body ? ' ' + body : '');
  const n = Object.keys(people).length, np = Object.keys(pushPeople).length;
  const sent = targets.length ? send_(targets, '📢 [공지·확인 요청] ' + (msg.name||''), ('눌러서 확인해 주세요 — ' + body).slice(0,140), APP_URL + '#room-notice', 'room-notice', {room:'notice', m:msgId}, {requireInteraction:true, vibrate:[200,100,200,100,500]}) : 0;
  cache.put('remind:'+msgId, '1', 1800);
  return {ok:true, sent:sent, people:n, noPush:n - np, ver:NOTIFY_VER};
}

/* ---------- 사진·파일 첨부 → Google 드라이브 「FS Talk 첨부」/yyyy-MM ---------- */
const UPLOAD_FOLDER = 'FS Talk 첨부';
function upload_(req){
  const uid = verifyUser_(String(req.idToken||''));
  if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const u = db_('talk/users/'+uid);
  if(!u || u.status !== 'approved') return {ok:false,err:'승인된 사용자가 아닙니다',ver:NOTIFY_VER};
  // 한 사람이 드라이브 용량을 다 쓰지 않게: 1시간에 40개·200MB까지
  const uc = CacheService.getScriptCache(), uk = 'up:'+u.team+'_'+u.name, ust = JSON.parse(uc.get(uk)||'{"n":0,"b":0}');
  if(ust.n >= 40 || ust.b >= 200*1024*1024) return {ok:false,err:'1시간에 보낼 수 있는 첨부를 넘었습니다. 잠시 뒤 다시 보내 주세요',ver:NOTIFY_VER};
  const data = String(req.data||'');
  if(!data) return {ok:false,err:'빈 파일',ver:NOTIFY_VER};
  const bytes = Utilities.base64Decode(data);
  if(bytes.length > 10*1024*1024) return {ok:false,err:'10MB를 넘습니다',ver:NOTIFY_VER};
  const name = String(req.name||'파일').replace(/[\\\/:*?"<>|]/g,'_').slice(0,200);
  const mime = String(req.mime||'application/octet-stream').slice(0,100);
  const month = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM');
  const f = subFolder_(rootFolder_(UPLOAD_FOLDER), month).createFile(Utilities.newBlob(bytes, mime, name));
  uc.put(uk, JSON.stringify({n:ust.n+1, b:ust.b+bytes.length}), 3600);
  f.setDescription('FS Talk · ' + u.team + ' ' + u.name);
  try{ f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
  catch(e){ f.setTrashed(true); return {ok:false,err:'드라이브 공유 설정 실패: '+e,ver:NOTIFY_VER}; }
  return {ok:true,id:f.getId(),ver:NOTIFY_VER};
}
/** 사진·파일 삭제 — 메시지를 쓴 본인(같은 사람의 다른 기기 포함)만, FS Talk 첨부 폴더의 파일만 휴지통으로 */
function deleteFile_(req){
  const uid = verifyUser_(String(req.idToken||''));
  if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const room = String(req.room||''), msgId = String(req.msgId||'');
  if(!/^[-\w]{10,40}$/.test(msgId) || !(roomKnown_(room) || /^dm_[^\/.#$\[\]]+__[^\/.#$\[\]]+$/.test(room) || /^g_[-\w]{10,40}$/.test(room))) return {ok:false,err:'bad request',ver:NOTIFY_VER};
  const msg = db_('talk/msgs/'+encodeURIComponent(room)+'/'+msgId);
  if(!msg || !msg.file || !msg.file.id) return {ok:false,err:'첨부가 없는 메시지',ver:NOTIFY_VER};
  const me = db_('talk/users/'+uid) || {}, author = msg.uid === uid ? me : (db_('talk/users/'+msg.uid) || {});
  if(me.status !== 'approved' || !(msg.uid === uid || (author.name === me.name && author.team === me.team))) return {ok:false,err:'본인 글만 지울 수 있습니다',ver:NOTIFY_VER};
  let f;
  try{ f = DriveApp.getFileById(String(msg.file.id)); }catch(e){ return {ok:true,gone:true,ver:NOTIFY_VER}; }
  // 첨부 폴더(FS Talk 첨부/yyyy-MM) 안의 파일인지 확인 — 다른 드라이브 파일은 절대 건드리지 않음
  let inUpload = false;
  const ps = f.getParents();
  while(ps.hasNext() && !inUpload){ const pf = ps.next(); const gp = pf.getParents(); while(gp.hasNext()){ if(gp.next().getName() === UPLOAD_FOLDER){ inUpload = true; break; } } }
  if(!inUpload || String(f.getDescription()||'').indexOf('FS Talk · ') !== 0) return {ok:false,err:'FS Talk 첨부 파일이 아닙니다',ver:NOTIFY_VER};
  // 올린 사람 본인 파일만 (업로드 때 적어 둔 「FS Talk · 팀 이름」으로 확인 — 남의 파일 id를 내 글에 넣어 지우는 것을 막음)
  if(String(f.getDescription()) !== 'FS Talk · ' + me.team + ' ' + me.name) return {ok:false,err:'내가 올린 파일만 지울 수 있습니다',ver:NOTIFY_VER};
  if(f.isTrashed()) return {ok:true,gone:true,ver:NOTIFY_VER};
  f.setTrashed(true);
  return {ok:true,ver:NOTIFY_VER};
}
/* ---------- AI 대화 요약 (Groq — 무료, 보낸 내용을 학습에 쓰지 않음) ----------
 * 스크립트 속성 GROQ_API_KEY 필요 (console.groq.com → API Keys). 선택: GROQ_MODEL
 * 요청한 사람이 그 방을 읽을 수 있는지 서버에서 다시 확인한 뒤, 서버가 직접 대화를 읽어 요약함 */
const FIXED_ROOMS = ['notice','ts','cs','west','east','central','daejeon','gwangju','south','busan','daegu','fss','fsom'];
/* 고정 방(전체·공지·팀·사무소) 읽기 권한 — database.rules.json 의 talk/msgs/$room .read 와 같은 조건.
 * 서버는 서비스 권한으로 대화를 읽으므로, 읽기 전에 요청한 사람이 그 방을 볼 수 있는지 다시 확인한다.
 * (전체방·공지·FS·CS = 승인된 누구나, 팀·사무소 방 = 그 팀(+사무소)과 관리자) */
function canReadFixedRoom_(uid, me, room){
  if(['all','notice','ts','cs','sk_cso','sk_night','sk_talk','sk_crm'].indexOf(room) >= 0) return true;   // 224: Slack 채널 방도 승인된 누구나
  if(db_('talk/admins/'+uid) === true) return true;
  const cf = roomCfg_()[room];   // 312: 관리자가 정한 공개 범위가 있으면 그것만(규칙 talk/msgs/$room 과 같은 조건)
  if(cf && cf.t) return !!(me && cf.x !== true && cf.t[me.team] === true);
  const sc = ROOM_SCOPE[room];
  return !!(sc && me && me.team === sc[0]);   // 311: 사무소방은 같은 팀 모두(CENTRAL = 대전·광주, SOUTH = 부산·대구)
}
/* 366: 요약할 대화 고르기 — summary_ 가 쓴다(권한 확인 포함). */
function sumInput_(req, cacheKey, cacheSec){
  const uid = verifyUser_(String(req.idToken||''));
  if(!uid) return {err:'auth'};
  const me = db_('talk/users/'+uid) || {};
  if(me.status !== 'approved') return {err:'승인된 사용자가 아닙니다'};
  const myKey = me.team + '_' + me.name;
  const room = String(req.room||'');
  const isDm = /^dm_[^\/.#$\[\]]+__[^\/.#$\[\]]+$/.test(room), isGroup = /^g_[-\w]{10,40}$/.test(room);
  if(!(roomKnown_(room) || isDm || isGroup)) return {err:'bad request'};
  if(isDm && room.slice(3).split('__').indexOf(myKey) < 0) return {err:'이 방을 볼 수 없습니다'};
  if(!isDm && !isGroup && !canReadFixedRoom_(uid, me, room)) return {err:'이 방을 볼 수 없습니다'};
  let label = isDm ? '1:1 대화' : roomName_(room);
  if(isGroup){ const gr = db_('talk/groups/'+room) || {}; if(!(gr.members||{})[myKey]) return {err:'이 방을 볼 수 없습니다'}; label = gr.name || '그룹 대화'; }
  // 너무 잦은 요청 막기 (요약 = 한 사람당 15초)
  const cache = CacheService.getScriptCache();
  if(cache.get(cacheKey+uid)) return {err:'잠시 후 다시 눌러 주세요'};
  cache.put(cacheKey+uid,'1',cacheSec);
  const since = Math.max(0, +req.since || 0), until = Math.max(0, +req.until || 0);
  const limit = Math.min(until ? 600 : 300, Math.max(10, +req.limit || 150));   // 367: 기간 지정(until)은 600개까지 — 글자 수 한도(sumPrompt_)는 그대로
  const rooms = room === 'all' ? ['all','ts','cs'] : [room];   // 전체방 = 전체방 글 + FS + CS
  let msgs = [];
  rooms.forEach(function(r){
    const q = 'orderBy=%22ts%22' + (since ? '&startAt=' + (since+1) : '') + (until ? '&endAt=' + until : '') + '&limitToLast=' + limit;
    const v = dbQuery_('talk/msgs/'+encodeURIComponent(r), q) || {};
    Object.keys(v).forEach(function(k){ const m = v[k]; if(m && typeof m.text === 'string' && (!until || (+m.ts||0) <= until)) msgs.push({r:r,ts:+m.ts||0,name:m.name||'',text:m.text,file:m.file,re:m.re}); });
  });
  msgs.sort(function(a,b){ return a.ts-b.ts; });
  msgs = msgs.slice(-limit);
  const fmt = function(ts){ return Utilities.formatDate(new Date(ts),'Asia/Seoul','MM-dd HH:mm'); };
  const lines = msgs.map(function(m){
    let t = String(m.text||'').replace(/\s+/g,' ');
    if(m.file) t = (/^image\//.test(m.file.mime||'') ? '[사진]' : '[파일 '+(m.file.name||'')+']') + (t ? ' ' + t : '');
    if(m.re) t = '(↪'+(m.re.name||'')+'에게 답장) ' + t;
    return '['+fmt(m.ts)+(room==='all'&&m.r!=='all'?' '+(ROOM_NAME[m.r]||m.r):'')+'] '+m.name+': '+t.slice(0,600);
  });
  return {uid:uid, me:me, room:room, label:label, lines:lines, total:msgs.length};
}
/* 최근 글 위주로 max 자까지 — Groq 무료 등급은 9,000자, Claude 는 40,000자 */
function sumPrompt_(I, max){
  let text = '', used = 0;
  for(let i=I.lines.length-1;i>=0;i--){ if(text.length + I.lines[i].length > max) break; text = I.lines[i] + '\n' + text; used++; }
  const sys = '너는 Sysmex Korea 필드서비스 조직(FSG)의 사내 메신저 대화를 요약하는 도우미다. 반드시 한국어로, 대화에 실제로 나온 내용만 쓴다. 추측하거나 없는 사실을 만들지 않는다. 장비 모델명·에러 코드·부품명·병원명·숫자는 원문 그대로 쓴다.';
  const ask = '아래는 「'+I.label+'」 방의 대화 '+used+'건이다. 다음 형식으로 짧게 요약해라. 해당 내용이 없는 항목은 통째로 생략한다.\n'+
    '■ 한눈에 보기: 2~4줄\n■ 결정·합의된 것: 글머리표\n■ 할 일: 「담당자 – 할 일 (기한)」 글머리표\n■ 장비·에러·부품 이슈: 「장비/에러 – 조치·상태」 글머리표\n■ 확인이 필요한 질문: 답이 아직 없는 질문\n\n대화:\n'+text;
  return {sys:sys, ask:ask, used:used};
}
const SUM_CHARS_GROQ = 9000, SUM_CHARS_CLAUDE = 40000;
function summary_(req){
  const gKey = P_('GROQ_API_KEY'), cKey = P_('ANTHROPIC_API_KEY');
  if(!gKey && !cKey) return {ok:false,err:'AI 요약이 아직 설정되지 않았습니다 (관리자: Apps Script 속성 ANTHROPIC_API_KEY 또는 GROQ_API_KEY)',ver:NOTIFY_VER};
  const I = sumInput_(req, 'sum:', 15);
  if(I.err) return {ok:false,err:I.err,ver:NOTIFY_VER};
  if(!I.total) return {ok:true,count:0,summary:'',ver:NOTIFY_VER};
  let last = '';
  if(cKey){   // 366: Claude 먼저(기본 Sonnet 5.5, 속성 CLAUDE_SUM_MODEL), 실패하면 Groq
    const P = sumPrompt_(I, SUM_CHARS_CLAUDE);
    const c = claudeCall_(P_('CLAUDE_SUM_MODEL') || CLAUDE_SUM_DEF, P.sys, P.ask, 1500, 0.2);
    if(c.ok) return {ok:true,summary:c.text,count:P.used,total:I.total,model:c.model,ver:NOTIFY_VER};
    last = c.err;
  }
  if(!gKey) return {ok:false,err:'AI 응답 실패: '+last,ver:NOTIFY_VER};
  const P = sumPrompt_(I, SUM_CHARS_GROQ);
  const models = groqModels_();   // 365: llama-3.3-70b-versatile 은 Groq 가 2026-08-16 종료
  for(let i=0;i<models.length;i++){
    const g = groqCall_(gKey, models[i], P.sys, P.ask, 1200, 0.2, false);
    if(g.ok) return {ok:true,summary:g.text,count:P.used,total:I.total,model:g.model,ver:NOTIFY_VER};
    last = g.err;
    if(g.code === 429) return {ok:false,err:'오늘 무료 사용량을 다 썼거나 요청이 몰렸습니다. 잠시 후 다시 시도하세요.',ver:NOTIFY_VER};
  }
  return {ok:false,err:'AI 응답 실패: '+last,ver:NOTIFY_VER};
}
/* ---------- 366: Claude(Anthropic API) ----------
 * 스크립트 속성 ANTHROPIC_API_KEY(Claude Console → API Keys)가 있으면 요약·FAQ 를 Claude 로 먼저 하고, 실패하면 Groq.
 * 모델: 요약 = CLAUDE_SUM_MODEL, FAQ = CLAUDE_FAQ_MODEL(둘 다 기본 Sonnet 5.5, Opus 로 바꾸려면 claude-opus-5-5). 키는 속성에만 — 저장소·채팅 금지. */
const CLAUDE_SUM_DEF = 'claude-sonnet-5-5', CLAUDE_FAQ_DEF = 'claude-sonnet-5-5';   // 하루 1~2번 쓰는 기능이라 품질 우선(사용자 결정)
/* 100만 토큰당 달러(입력, 출력) — 2026-12 Claude 가격표. 비교 화면의 어림 비용용 */
const AI_PRICE = {'claude-haiku-5-5':[0.10,0.50], 'claude-sonnet-5-5':[2,10], 'claude-opus-5-5':[4,20]};
function aiCost_(model, inTok, outTok){ const p = AI_PRICE[model]; if(!p) return 0; return ((+inTok||0)*p[0] + (+outTok||0)*p[1]) / 1e6; }
function claudeCall_(model, sys, ask, maxTok, temp){
  const key = P_('ANTHROPIC_API_KEY');
  if(!key) return {ok:false, skip:true, model:model, err:'ANTHROPIC_API_KEY 없음'};
  const t0 = Date.now();
  let r;
  try{
    r = UF_.fetch('https://api.anthropic.com/v1/messages', {method:'post', contentType:'application/json', muteHttpExceptions:true,
      headers:{'x-api-key':key, 'anthropic-version':'2023-06-01'},
      payload:JSON.stringify({model:model, max_tokens:maxTok, temperature:temp, system:sys, messages:[{role:'user', content:ask}]})});
  }catch(e){ return {ok:false, model:model, ms:Date.now()-t0, err:model+': '+String(e.message||e).slice(0,120)}; }
  const c = r.getResponseCode(), body = r.getContentText(), ms = Date.now()-t0;
  if(c === 200){
    try{
      const j = JSON.parse(body);
      const text = (j.content||[]).filter(function(x){ return x && x.type === 'text'; }).map(function(x){ return x.text; }).join('').trim();
      const u = j.usage || {};
      if(text) return {ok:true, text:text, model:model, ms:ms, inTok:+u.input_tokens||0, outTok:+u.output_tokens||0, usd:aiCost_(model, u.input_tokens, u.output_tokens)};
      return {ok:false, model:model, ms:ms, err:model+': 빈 응답'};
    }catch(e){ return {ok:false, model:model, ms:ms, err:model+': 응답 해석 실패'}; }
  }
  let why = body.slice(0,160);
  try{ const j = JSON.parse(body); if(j.error && j.error.message) why = j.error.message.slice(0,160); }catch(e){}
  if(c === 401) why = 'API 키가 맞지 않습니다';
  return {ok:false, code:c, model:model, ms:ms, err:model+': '+c+' '+why};
}
function groqCall_(key, model, sys, ask, maxTok, temp, json){
  const t0 = Date.now();
  const r = UF_.fetch('https://api.groq.com/openai/v1/chat/completions', {method:'post', contentType:'application/json', muteHttpExceptions:true,
    headers:{Authorization:'Bearer '+key},
    payload:JSON.stringify(Object.assign({model:model, temperature:temp, max_tokens:maxTok}, json ? {response_format:{type:'json_object'}} : {}, /gpt-oss/.test(model) ? {reasoning_effort:'low'} : {}, {
      messages:[{role:'system', content:sys}, {role:'user', content:ask}]}))});
  const c = r.getResponseCode(), body = r.getContentText(), ms = Date.now()-t0;
  if(c === 200){
    try{
      const j = JSON.parse(body); const u = j.usage || {};
      const text = j.choices && j.choices[0] && j.choices[0].message ? String(j.choices[0].message.content||'').trim() : '';
      if(text) return {ok:true, code:c, text:text, model:model, ms:ms, inTok:+u.prompt_tokens||0, outTok:+u.completion_tokens||0, usd:0};
    }catch(e){}
    return {ok:false, code:c, model:model, ms:ms, err:model+': 빈 응답'};
  }
  return {ok:false, code:c, model:model, ms:ms, r:r, err:model+': '+c+' '+body.slice(0,140)};
}
/* ---------- 363: 대화방 FAQ (Word) — 방 글·Slack 댓글을 AI(Groq)가 유형별 질문·답으로 정리 ----------
 * 화면이 묶음(part)마다 한 번씩 부른다(무료 등급 분당 한도 때문). 사람 이름은 AI 에 보내지 않는다(질문자/답변자).
 * 요청한 사람이 그 방을 볼 수 있는지 summary_ 와 같은 조건으로 다시 확인(1:1·그룹 제외). */
const FAQ_PART_CHARS = 2400, FAQ_MAX_PARTS = 25, FAQ_TYPES = ['사용법','오류','개선','권한'], FAQ_STATUS = ['해결','임시 방법','확인 중','답 없음'];
function faqAuth_(req){
  const uid = verifyUser_(String(req.idToken||''));
  if(!uid) return {err:'auth'};
  const me = db_('talk/users/'+uid) || {};
  if(me.status !== 'approved') return {err:'승인된 사용자가 아닙니다'};
  const room = String(req.room||'');
  if(!roomKnown_(room)) return {err:'bad request'};
  if(!canReadFixedRoom_(uid, me, room)) return {err:'이 방을 볼 수 없습니다'};
  return {uid:uid, me:me, room:room};
}
function faqMsgs_(room, since){
  const q = 'orderBy=%22ts%22' + (since ? '&startAt=' + since : '');
  const v = dbQuery_('talk/msgs/'+encodeURIComponent(room), q) || {};
  const out = [];
  Object.keys(v).forEach(function(k){ const m = v[k]; if(m && typeof m === 'object' && +m.ts) out.push(m); });
  out.sort(function(a,b){ return (+a.ts)-(+b.ts); });
  return out;
}
function faqImgsOf_(m){   // 그 글의 사진(원글 사진 + 댓글 사진 + 포털 첨부 사진)
  const r = [], add = function(x){ if(x && x.id && /^image\//.test(x.mime||'image/') && !r.some(function(y){ return y.id === String(x.id); })) r.push({id:String(x.id), w:+x.w||0, h:+x.h||0}); };
  const s = m.slk || {};
  (Array.isArray(s.img) ? s.img : []).forEach(add);
  (Array.isArray(s.th) ? s.th : []).forEach(function(t){ (Array.isArray(t.img) ? t.img : []).forEach(add); });
  if(m.file && /^image\//.test(m.file.mime||'')) add(m.file);
  return r;
}
function faqBlocks_(msgs){
  const cut = function(t, n){ t = String(t||'').replace(/\(첨부 \d+개 — Slack 에서 보기\)/g,'[첨부]').replace(/<@[A-Z0-9]+>/g,'@').replace(/https?:\/\/\S+/g,'[링크]').replace(/\s+/g,' ').trim(); return t.length > n ? t.slice(0,n)+'…' : t; };
  return msgs.map(function(m, i){
    const s = m.slk || {}, asker = m.name || '', ni = faqImgsOf_(m).length;
    let b = '['+(i+1)+'] 질문자: '+cut(m.text, 1200) + (ni ? ' [사진 '+ni+'장]' : '');
    (Array.isArray(s.th) ? s.th : []).forEach(function(t){ b += '\n  └ '+(t.n && t.n === asker ? '질문자' : '답변자')+': '+cut(t.t, 500); });
    return b;
  });
}
function faqParts_(blocks){
  const parts = []; let cur = [], len = 0;
  blocks.forEach(function(b){
    if(cur.length && len + b.length > FAQ_PART_CHARS){ parts.push(cur); cur = []; len = 0; }
    cur.push(b); len += b.length + 1;
  });
  if(cur.length) parts.push(cur);
  return parts;
}
function faqParse_(txt){
  let j = null;
  try{ j = JSON.parse(txt); }catch(e){ const a = String(txt||'').indexOf('{'), z = String(txt||'').lastIndexOf('}'); if(a >= 0 && z > a){ try{ j = JSON.parse(txt.slice(a, z+1)); }catch(e2){} } }
  const L = j && Array.isArray(j.items) ? j.items : [];
  return L.map(function(x){
    if(!x || typeof x !== 'object') return null;
    const q = String(x.q||'').trim(); if(!q) return null;
    const src = (Array.isArray(x.src) ? x.src : [x.src]).map(function(n){ return +n; }).filter(function(n){ return n > 0 && Math.floor(n) === n; });
    return {type:FAQ_TYPES.indexOf(x.type) >= 0 ? x.type : '사용법', topic:String(x.topic||'기타').slice(0,20), q:q.slice(0,300), a:String(x.a||'').trim().slice(0,600),
      status:FAQ_STATUS.indexOf(x.status) >= 0 ? x.status : (String(x.a||'').trim() ? '해결' : '답 없음'), src:src.slice(0,5)};
  }).filter(Boolean);
}
/* 365: Groq 모델 — 속성 GROQ_MODEL(있으면) → gpt-oss-120b → gpt-oss-20b (llama-3.3-70b-versatile 은 2026-08-16 종료) */
function groqModels_(){ const L = [P_('GROQ_MODEL') || 'openai/gpt-oss-120b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b']; return L.filter(function(m, i){ return m && L.indexOf(m) === i; }); }
function roomFaq_(req){
  const A = faqAuth_(req); if(A.err) return {ok:false, err:A.err, ver:NOTIFY_VER};
  const key = P_('GROQ_API_KEY'), cKey = P_('ANTHROPIC_API_KEY');
  if(!key && !cKey) return {ok:false, err:'AI 정리가 아직 설정되지 않았습니다 (관리자: Apps Script 속성 ANTHROPIC_API_KEY 또는 GROQ_API_KEY)', ver:NOTIFY_VER};
  const cache = CacheService.getScriptCache();
  if(cache.get('faq:'+A.uid)) return {ok:false, busy:true, retry:3, err:'잠시 후', ver:NOTIFY_VER};
  cache.put('faq:'+A.uid, '1', 2);
  const since = Math.max(0, +req.since || 0), part = Math.max(0, Math.floor(+req.part || 0));
  const msgs = faqMsgs_(A.room, since);
  if(!msgs.length) return {ok:true, parts:0, posts:0, items:[], ver:NOTIFY_VER};
  const parts = faqParts_(faqBlocks_(msgs));
  if(parts.length > FAQ_MAX_PARTS) return {ok:false, err:'글이 너무 많습니다(묶음 '+parts.length+'개). 기간을 줄여 주세요.', parts:parts.length, ver:NOTIFY_VER};
  if(part >= parts.length) return {ok:true, parts:parts.length, posts:msgs.length, items:[], ver:NOTIFY_VER};
  const sys = '너는 Sysmex Korea 필드서비스 조직(FSG)의 사내 메신저 문의를 FAQ 로 정리하는 도우미다. 반드시 한국어로, 대화에 실제로 나온 내용만 쓴다. 답을 지어내지 않는다. 사람 이름은 쓰지 않는다. 장비 모델명·메뉴 이름·에러 문구는 원문 그대로 쓴다. 출력은 JSON 하나만.';
  const ask = '아래는 「'+roomName_(A.room)+'」 방의 글이다. [번호]로 시작하는 줄이 글이고, └ 줄은 그 글의 댓글이다(질문자 = 글쓴이, 답변자 = 다른 사람).\n'+
    '글마다 문의를 뽑아 FAQ 항목을 만들어라. 한 글에 문의가 여럿이면 항목을 나눈다. 안내·공지 글, 인사·감사만 있는 글, 내용 없는 글은 뺀다.\n'+
    '항목 필드:\n- type: "사용법"(방법을 묻는 질문) | "오류"(시스템이 잘못 동작) | "개선"(기능 변경·추가 요청) | "권한"(권한·운영 규칙을 정해야 하는 것)\n'+
    '- topic: 짧은 주제(예: 부품, 서비스 리포트, 거래처·연락처, 작업주문·케이스, Calibration, 앱, 기타)\n'+
    '- q: 질문이나 증상을 쉬운 말로 한 문장\n- a: 답변자 댓글에 실제로 있는 답·조치만 1~2문장. 메뉴·버튼 이름은 [ ] 그대로. 답이 없으면 ""\n'+
    '- status: "해결" | "임시 방법" | "확인 중" | "답 없음"\n- src: 근거 글 번호 배열\n'+
    '형식: {"items":[{"type":"","topic":"","q":"","a":"","status":"","src":[1]}]}\n\n글:\n' + parts[part].join('\n');
  const done = function(out, model){
    const items = faqParse_(out);
    const off = parts.slice(0, part).reduce(function(n, p){ return n + p.length; }, 0), hi = off + parts[part].length;
    items.forEach(function(it){
      it.src = it.src.filter(function(n){ return n > off && n <= hi; });   // 이 묶음 밖 번호는 버림(AI 가 지어낸 번호 방지)
      const im = [], links = [];
      it.src.forEach(function(n){ const m = msgs[n-1]; if(!m) return;
        faqImgsOf_(m).forEach(function(x){ if(im.length < 4 && !im.some(function(y){ return y.id === x.id; })) im.push(x); });
        const s = m.slk || {}; if(s.ch && s.ts && links.length < 2) links.push({ch:s.ch, ts:s.ts});
      });
      it.img = im; it.links = links; it.at = it.src.length ? +msgs[it.src[0]-1].ts : 0;
    });
    return {ok:true, parts:parts.length, part:part, posts:msgs.length, items:items, model:model, ver:NOTIFY_VER};
  };
  const errs = [];
  if(cKey){   // 366: Claude 먼저(기본 Sonnet 5.5, 속성 CLAUDE_FAQ_MODEL) — JSON 모드가 없어 글 속 { … } 를 꺼내 읽는다(faqParse_)
    const c = claudeCall_(P_('CLAUDE_FAQ_MODEL') || CLAUDE_FAQ_DEF, sys, ask, 4000, 0.1);
    if(c.ok && /\{/.test(c.text)) return done(c.text, c.model);
    errs.push(c.ok ? c.model+': JSON 없음' : c.err);
  }
  const models = key ? groqModels_() : [];
  for(let i = 0; i < models.length; i++){
    const g = groqCall_(key, models[i], sys, ask, 4000, 0.1, true);
    if(g.ok && /\{/.test(g.text)) return done(g.text, g.model);
    if(g.code === 200){ errs.push(models[i]+': 빈 응답'); continue; }   // 생각(reasoning)에 토큰을 다 써 답이 비면 다음 모델로
    errs.push(g.err);
    if(g.code === 429 || g.code === 413){ let w = 20; try{ const h = g.r.getHeaders() || {}; w = Math.min(60, Math.max(5, Math.ceil(+(h['retry-after']||h['Retry-After']||20)))); }catch(e){} if(i === models.length-1) return {ok:false, busy:true, retry:w, err:'AI 사용량 대기', ver:NOTIFY_VER}; }
  }
  return {ok:false, err:'AI 응답 실패 — '+errs.join(' / ').slice(0,400), ver:NOTIFY_VER};
}
/* FAQ 에 넣을 사진 — 그 방 글에 실제로 붙은 사진만, 장당 0.6MB 이하로 */
function roomImgs_(req){
  const A = faqAuth_(req); if(A.err) return {ok:false, err:A.err, ver:NOTIFY_VER};
  const ids = (Array.isArray(req.ids) ? req.ids : []).map(String).filter(function(x){ return /^[-\w]{10,80}$/.test(x); }).slice(0, 8);
  if(!ids.length) return {ok:true, imgs:[], ver:NOTIFY_VER};
  const ok = {};
  faqMsgs_(A.room, Math.max(0, +req.since || 0)).forEach(function(m){ faqImgsOf_(m).forEach(function(x){ ok[x.id] = true; }); });
  const imgs = [];
  ids.forEach(function(id){
    if(!ok[id]) return;
    try{
      const f = DriveApp.getFileById(id);
      let b = f.getBlob();
      if(b.getBytes().length > 600*1024){ const t = f.getThumbnail(); if(t) b = t; }
      const bytes = b.getBytes(); if(bytes.length > 900*1024) return;
      imgs.push({id:id, mime:b.getContentType() || 'image/jpeg', b64:Utilities.base64Encode(bytes)});
    }catch(e){ console.error('roomImgs '+id+': '+e); }
  });
  return {ok:true, imgs:imgs, ver:NOTIFY_VER};
}
function dbQuery_(path, query){
  query = String(query||'').replace(/"/g,'%22');   // 213: 따옴표를 그대로 넣으면 UrlFetchApp 이 「잘못된 인수」로 멈춤
  const r = UF_.fetch(P_('DB_URL')+'/'+path+'.json?'+query,{headers:{Authorization:'Bearer '+accessToken_()},muteHttpExceptions:true});
  if(r.getResponseCode()!==200) throw new Error('DB 읽기 실패 '+r.getResponseCode()+' '+r.getContentText().slice(0,200));
  return JSON.parse(r.getContentText());
}

function rootFolder_(n){ const it = DriveApp.getFoldersByName(n); return it.hasNext() ? it.next() : DriveApp.createFolder(n); }
function subFolder_(parent, n){ const it = parent.getFoldersByName(n); return it.hasNext() ? it.next() : parent.createFolder(n); }

/** 관리자 기기 목록 — 관리자로 지정된 기기 + 그 사람(같은 이름·팀)의 다른 기기 전부 */
function adminTargets_(){
  const admins = db_('talk/admins') || {}, users = db_('talk/users') || {}, tokens = db_('talk/tokens') || {};
  const people = {};
  Object.keys(admins).forEach(function(id){ if(admins[id] === true && users[id]) people[users[id].team + '_' + users[id].name] = true; });
  const ids = Object.keys(users).filter(function(id){
    const u = users[id];
    return (admins[id] === true) || (u && u.status === 'approved' && people[u.team + '_' + u.name]);
  });
  const targets = [];
  ids.forEach(function(id){
    const t = tokens[id] || {};
    Object.keys(t).forEach(function(k){ if(t[k] && t[k].token) targets.push({uid:id,key:k,token:t[k].token}); });
  });
  return {targets:targets, devices:ids.length, people:Object.keys(people).length};
}

/** 등록 요청 → 관리자 기기로 알림 */
function notifyRegister_(req){
  const uid = verifyUser_(String(req.idToken||''));
  if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const u = db_('talk/users/'+uid);
  if(!u || u.status !== 'pending') return {ok:false,err:'not pending',ver:NOTIFY_VER};
  const cache = CacheService.getScriptCache();
  if(cache.get('reg:'+uid)) return {ok:true,dup:true,ver:NOTIFY_VER};     // 10분 안 중복 요청은 한 번만
  cache.put('reg:'+uid,'1',600);
  const rc = +(cache.get('reg:count')||0);                                   // 전체 합쳐 1시간에 20번까지만 관리자에게 알림 (장난 방지)
  if(rc >= 20) return {ok:true,limited:true,ver:NOTIFY_VER};
  cache.put('reg:count', String(rc+1), 3600);
  const a = adminTargets_();
  const dev = /iPhone|iPad/.test(u.ua||'') ? 'iPhone' : /Android/.test(u.ua||'') ? 'Android' : 'PC';
  const sent = send_(a.targets, '👥 등록 요청', u.name + ' · ' + u.team + (u.office ? ' ' + u.office : '') + ' · ' + dev + ' — 승인이 필요합니다', APP_URL + '#admin', 'admin-register', {room:''});
  return {ok:true,sent:sent,targets:a.targets.length,ver:NOTIFY_VER};
}

/** 관리 화면: 기기별 알림 켬 여부 — 관리자만 */
function pushStatus_(req){
  const uid = verifyUser_(String(req.idToken||''));
  if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  if(db_('talk/admins/'+uid) !== true) return {ok:false,err:'관리자가 아님',ver:NOTIFY_VER};
  const tokens = db_('talk/tokens') || {}, out = {};
  Object.keys(tokens).forEach(function(id){ const n = Object.keys(tokens[id]||{}).filter(function(k){ return tokens[id][k] && tokens[id][k].token; }).length; if(n) out[id] = n; });
  return {ok:true,push:out,ver:NOTIFY_VER};
}

/** 관리 화면의 「등록 알림 테스트」 — 관리자만 */
function testAdmin_(req){
  const uid = verifyUser_(String(req.idToken||''));
  if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  if((db_('talk/admins/'+uid)) !== true) return {ok:false,err:'관리자가 아님',ver:NOTIFY_VER};
  const a = adminTargets_();
  const sent = send_(a.targets, '🔔 등록 알림 테스트', '이 알림이 보이면 등록 요청 알림도 이 기기로 옵니다.', APP_URL + '#admin', 'admin-test', {room:''});
  return {ok:true,sent:sent,targets:a.targets.length,devices:a.devices,people:a.people,ver:NOTIFY_VER};
}

/** FCM 발송 공통 (쓸 수 없는 토큰은 정리) */
function send_(targets, title, body, link, tag, data, extra){
  if(!targets.length) return 0;
  const at = accessToken_();
  const reqs = targets.map(function(t){ return {
    url:'https://fcm.googleapis.com/v1/projects/'+P_('PROJECT_ID')+'/messages:send',
    method:'post', contentType:'application/json', muteHttpExceptions:true,
    headers:{Authorization:'Bearer '+at},
    payload:JSON.stringify({message:{token:t.token,data:data||{},
      webpush:{notification:Object.assign({title:t.title||title,body:body,icon:APP_URL+'icons/icon-192.png',tag:tag,renotify:true}, extra||{}),fcm_options:{link:link}}}})
  };});
  let sent = 0;
  UF_.fetchAll(reqs).forEach(function(r,i){
    const c = r.getResponseCode();
    if(c===200){ sent++; return; }
    if(c===404 || /UNREGISTERED/.test(r.getContentText())) dbDelete_('talk/tokens/'+targets[i].uid+'/'+targets[i].key);
  });
  return sent;
}

function doGet(){ return out_({ok:true,app:'FS Talk notify',ver:NOTIFY_VER}); }

/** Firebase 로그인 토큰 확인 → uid */
function verifyUser_(idToken){
  if(!idToken) return null;
  const r = UF_.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+P_('API_KEY'),
    {method:'post',contentType:'application/json',payload:JSON.stringify({idToken:idToken}),muteHttpExceptions:true});
  if(r.getResponseCode()!==200) return null;
  const j = JSON.parse(r.getContentText());
  return j.users && j.users[0] ? j.users[0].localId : null;
}

/** 서비스 계정으로 OAuth 토큰 발급 (50분 캐시) */
function accessToken_(){
  const cache = CacheService.getScriptCache();
  const hit = cache.get('at'); if(hit) return hit;
  const sa = JSON.parse(P_('SA_JSON'));
  const now = Math.floor(Date.now()/1000);
  const enc = function(o){ return Utilities.base64EncodeWebSafe(JSON.stringify(o)).replace(/=+$/,''); };
  const head = enc({alg:'RS256',typ:'JWT'});
  const claim = enc({iss:sa.client_email,
    scope:'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email',
    aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600});
  const sig = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(head+'.'+claim, sa.private_key)).replace(/=+$/,'');
  const r = UF_.fetch('https://oauth2.googleapis.com/token',{method:'post',
    payload:{grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:head+'.'+claim+'.'+sig}});
  const at = JSON.parse(r.getContentText()).access_token;
  cache.put('at',at,3000);
  return at;
}

function db_(path){
  const r = UF_.fetch(P_('DB_URL')+'/'+path+'.json',{headers:{Authorization:'Bearer '+accessToken_()},muteHttpExceptions:true});
  if(r.getResponseCode()!==200) throw new Error('DB 읽기 실패 '+r.getResponseCode()+' '+r.getContentText().slice(0,200));
  return JSON.parse(r.getContentText());
}
function dbDelete_(path){
  UF_.fetch(P_('DB_URL')+'/'+path+'.json',{method:'delete',headers:{Authorization:'Bearer '+accessToken_()},muteHttpExceptions:true});
}

/** 설치 확인용: 편집기에서 한 번 실행 → 권한 승인 + 설정 점검 (실행 로그 확인) */
function setupCheck(){
  ['SA_JSON','API_KEY','PROJECT_ID','DB_URL','GROQ_API_KEY'].forEach(function(k){ Logger.log(k+': '+(P_(k)?'있음':(k==='GROQ_API_KEY'?'없음 (AI 요약 안 씀)':'❌ 없음'))); });
  const users = db_('talk/users') || {}, tokens = db_('talk/tokens') || {};
  Logger.log('등록 사용자: '+Object.keys(users).length+'명 · 알림 켠 사용자: '+Object.keys(tokens).length+'명');
  Logger.log('✅ 서비스 계정 인증과 DB 읽기 성공');
}

/* =====================================================================
 * 매일 자동 백업 (Google 드라이브 「FS Talk 백업」 폴더, 30일 보관)
 *  - installBackupTrigger() 를 편집기에서 한 번 실행하면 매일 새벽 3시대에 backupDaily() 가 돌아감
 *  - 알림 기기 정보(tokens)는 백업하지 않음
 * ===================================================================== */
const BACKUP_FOLDER = 'FS Talk 백업';
const BACKUP_KEEP_DAYS = 30;

function backupDaily(){ const t0 = Date.now(); try{ return backupDaily0_(); } finally { statAdd_(Date.now() - t0 || 1); } }
function backupDaily0_(){
  const talk = db_('talk') || {};
  delete talk.tokens;
  const folder = backupFolder_();
  const day = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  const name = 'fs-talk-backup-' + day + '.json';
  const old = folder.getFilesByName(name);
  while(old.hasNext()) old.next().setTrashed(true);          // 같은 날 다시 돌리면 덮어쓰기
  folder.createFile(name, JSON.stringify(talk), 'application/json');
  // 오래된 백업 정리
  const limit = Date.now() - BACKUP_KEEP_DAYS*864e5;
  const it = folder.getFiles();
  while(it.hasNext()){ const f = it.next(); if(/^fs-talk-backup-/.test(f.getName()) && f.getDateCreated().getTime() < limit) f.setTrashed(true); }
  let n = 0; Object.keys(talk.msgs||{}).forEach(function(r){ n += Object.keys(talk.msgs[r]||{}).length; });
  Logger.log('✅ 백업 완료: ' + name + ' · 메시지 ' + n + '건 · 사용자 ' + Object.keys(talk.users||{}).length + '대');
}

function installBackupTrigger(){
  ScriptApp.getProjectTriggers().forEach(function(t){ if(t.getHandlerFunction()==='backupDaily') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('backupDaily').timeBased().everyDays(1).atHour(3).inTimezone('Asia/Seoul').create();
  backupDaily();
  Logger.log('✅ 매일 새벽 3시대 자동 백업을 예약했습니다. (지금 1회 실행함)');
}

function backupFolder_(){
  const it = DriveApp.getFoldersByName(BACKUP_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(BACKUP_FOLDER);
}

/**
 * 복구 — 지워진 것만 되살림 (지금 있는 메시지·사용자·명단은 절대 덮어쓰지 않음)
 * 사용법: 아래 RESTORE_DATE 를 복구할 날짜로 바꾸고 restoreMissing 실행
 */
const RESTORE_DATE = '2026-10-28';
function restoreMissing(){
  const it = backupFolder_().getFilesByName('fs-talk-backup-' + RESTORE_DATE + '.json');
  if(!it.hasNext()) throw new Error(RESTORE_DATE + ' 백업 파일이 없습니다.');
  const bak = JSON.parse(it.next().getBlob().getDataAsString());
  const now = db_('talk') || {};
  let added = 0;
  // 관리자 지정·사용자 승인 상태는 되살리지 않음 (백업 뒤 해제·중지한 권한이 돌아오지 않게)
  ['msgs','roster','mute','profiles','reacts','pins','dms','prefs','groups','gidx'].forEach(function(sec){
    const b = bak[sec] || {}, c = now[sec] || {};
    Object.keys(b).forEach(function(k1){
      const bv = b[k1], cv = c[k1];
      if(cv === undefined || cv === null){ dbPut_('talk/'+sec+'/'+encodeURIComponent(k1), bv); added++; return; }
      if(bv && typeof bv === 'object' && cv && typeof cv === 'object'){
        const miss = {};
        Object.keys(bv).forEach(function(k2){ if(cv[k2] === undefined) miss[k2] = bv[k2]; });
        if(Object.keys(miss).length){ dbPatch_('talk/'+sec+'/'+encodeURIComponent(k1), miss); added += Object.keys(miss).length; }
      }
    });
  });
  Logger.log('✅ 복구 완료: 없던 항목 ' + added + '개를 되살렸습니다. (기존 내용은 그대로)');
}
function dbPut_(path, val){
  UF_.fetch(P_('DB_URL')+'/'+path+'.json',{method:'put',headers:{Authorization:'Bearer '+accessToken_()},contentType:'application/json',payload:JSON.stringify(val)});
}
function dbPatch_(path, val){
  UF_.fetch(P_('DB_URL')+'/'+path+'.json',{method:'patch',headers:{Authorization:'Bearer '+accessToken_()},contentType:'application/json',payload:JSON.stringify(val)});
}

/* ===== v17: 아침 근무 알림 — 설치·근무일정표(sysmex-system-schedule)를 「읽기만」 해서
   오늘 내 근무(석간·석/야·당직·교육)나 내일 당직·야간이 있는 사람에게만 아침에 한 번 푸시.
   일정표 DB는 익명 인증으로 읽는다(그 저장소에 공개된 웹 API 키). 일정표에는 아무것도 쓰지 않는다.
   설치: installDigestTrigger() 한 번 실행 → 매일 아침 7시대. 끄기: removeDigestTrigger().
   사람별로 끄기: 앱 설정의 「아침 근무 알림」(talk/prefs/{팀_이름}/digest = false). */
const SCH_DB = 'https://sysmex-system-schedule-default-rtdb.firebaseio.com';
const SCH_KEY_DEF = 'AIzaSyANZEYTXeDy3M1TV_rIG9Rp3m1TJk3MEy8';   // 일정표 웹 키(공개 HTML 과 같은 값). 서버용 키는 스크립트 속성 SCH_KEY 에 넣는다(2026-11-25) — 화면용 키에 리퍼러 제한을 걸면 이 값으로는 서버에서 로그인이 막힌다
let _schApiKey = null;
function schApiKey_(PR){ if(_schApiKey) return _schApiKey; const v = String((PR ? PR.SCH_KEY : P_('SCH_KEY')) || '').trim(); return (_schApiKey = v || SCH_KEY_DEF); }   // 속성이 없으면 예전 값 그대로(동작 변화 없음)
const SCH_TEAMS = ['west','east','central','south','fss','fsom'];
function schToken_(){
  const c = CacheService.getScriptCache(), t = c.get('schTok');
  if(t) return t;
  const r = UF_.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key='+schApiKey_(),{method:'post',contentType:'application/json',payload:JSON.stringify({returnSecureToken:true}),muteHttpExceptions:true});
  if(r.getResponseCode()!==200) throw new Error('일정표 인증 실패 '+r.getResponseCode());
  const id = JSON.parse(r.getContentText()).idToken; c.put('schTok', id, 3000); return id;
}
function schGet_(path){
  const r = UF_.fetch(SCH_DB+'/'+path+'.json?auth='+encodeURIComponent(schToken_()),{muteHttpExceptions:true});
  if(r.getResponseCode()!==200) throw new Error('일정표 '+path+' '+r.getResponseCode());
  return JSON.parse(r.getContentText());
}
/* ===== 299-2 학술 응대 → KPI 대시보드 자동 반영(2026-11-16, 사용자 결정 「서버로 진행」) =====
   Sysmex Talk 은 2026-11-10 운영 종료(검색 자료는 11-03 까지) → 2026-11-04 부터 Slack 학술요청 접수 건(300: 전환일 11-11 → 11-04, 사용자 결정 2026-11-16 — KPI ACAD_CUT 과 같아야 함)(talk/slack/stat 의 k='a')을 KPI 대시보드가 쓴다.
   보내는 것은 날짜(한국 시간)·시간별 건수뿐(이름·기관·본문 없음) — FS Portal 「KPI용 내보내기」 파일과 같은 모양.
   쓰는 곳: 일정 DB(sysmex-system-schedule) kpi-dashboard/acadAuto — 전용 계정(스크립트 속성 KPI_BOT_EMAIL·KPI_BOT_PW, 규칙이 이 경로만 허용).
   계정·비밀번호는 저장소·채팅에 두지 않는다. */
const ACAD_CUT_MS = Date.UTC(2026, 10, 3, 15);   // 2026-11-04 00:00 한국 시간
function acadKpiDays_(v){
  const days = {}; let n = 0, from = null, to = null;
  Object.keys(v || {}).forEach(function(k){ const r = v[k]; if(!r || r.k !== 'a' || !r.t || +r.t < ACAD_CUT_MS) return;
    const d = new Date(+r.t + 9*3600e3), day = d.toISOString().slice(0,10);
    (days[day] || (days[day] = [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]))[d.getUTCHours()]++; n++;
    if(!from || day < from) from = day; if(!to || day > to) to = day; });
  return {days:days, n:n, from:from, to:to};
}
function schBotToken_(PR){
  const c = CacheService.getScriptCache(), t = c.get('schBot'); if(t) return t;
  const r = UF_.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+schApiKey_(PR),{method:'post',contentType:'application/json',muteHttpExceptions:true,
    payload:JSON.stringify({email:PR.KPI_BOT_EMAIL, password:PR.KPI_BOT_PW, returnSecureToken:true})});
  if(r.getResponseCode() !== 200) throw new Error('KPI 계정 로그인 실패 '+r.getResponseCode());
  const id = JSON.parse(r.getContentText()).idToken; c.put('schBot', id, 3000); return id;
}
function acadKpiPush_(){
  const PR = PropertiesService.getScriptProperties().getProperties();
  if(!PR.KPI_BOT_EMAIL || !PR.KPI_BOT_PW) return {ok:false, err:'스크립트 속성 KPI_BOT_EMAIL·KPI_BOT_PW 가 없습니다'};
  const v = dbQuery_('talk/slack/stat', 'orderBy="t"&startAt='+ACAD_CUT_MS);
  const A = acadKpiDays_(v), made = new Date(Date.now() + 9*3600e3).toISOString().slice(0,10);
  const o = {kind:'fsportal-acad', src:'slack', v:1, auto:true, made:made, from:A.from || '', to:A.to || '', total:A.n, at:Date.now(), ver:NOTIFY_VER,
    rule:'Slack 요청 채널(CSO·CS쉐어링) 학술요청 접수 건(묶음 글은 건마다) · 2026-11-04 부터 · FS Portal 서버 자동', days:A.days};
  const r = UF_.fetch(SCH_DB+'/kpi-dashboard/acadAuto.json?auth='+encodeURIComponent(schBotToken_(PR)),{method:'put',contentType:'application/json',payload:JSON.stringify(o),muteHttpExceptions:true});
  if(r.getResponseCode() !== 200) return {ok:false, err:'KPI DB 쓰기 실패 '+r.getResponseCode()+' '+r.getContentText().slice(0,120)};
  return {ok:true, n:A.n, made:made};
}
function acadKpiReq_(req){
  const uid = verifyUser_(String(req.idToken||'')); if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const me = db_('talk/users/'+uid);
  if(!(db_('talk/admins/'+uid) === true && me && me.status === 'approved')) return {ok:false,err:'관리자만',ver:NOTIFY_VER};
  const r = acadKpiPush_(); r.ver = NOTIFY_VER; return r;
}
function schKey_(v){ return String(v||'').split(':')[0].trim(); }
/** 380: 근무일정 한 칸(한 사람·하루) → 문구 목록 — schDay_ 와 G2 요약이 같이 씀(전에는 schDay_ 안에 있던 그대로) */
function schLabels_(e){
  const out = [];
  if(!e || typeof e !== 'object') return out;
  const add = function(s){ out.push(s); };
  const n = schKey_(e.night); if(n && n!=='OFF') add(n);
  const wk = schKey_(e.weekend); if(wk) add(wk==='전화' ? '전화대기' : wk);
  const sl = ['am1','am2','pm1','pm2'].map(function(k){ return schKey_(e[k]); });
  if(sl.indexOf('휴가')>=0) add('휴가'); else if(sl.indexOf('오전휴가')>=0) add('오전휴가'); else if(sl.indexOf('오후휴가')>=0) add('오후휴가');
  // v19: 개인 일정 — 교육·회의·내근·DP와 세부 내용(「회의:팀장회의」), 반나절이면 (오전)/(오후)
  const pl = {};
  ['am1','am2','pm1','pm2'].forEach(function(k, j){ const v = String(e[k]||'').trim(), k0 = schKey_(v);
    if(!k0 || ['ON','휴가','오전휴가','오후휴가'].indexOf(k0) >= 0) return;   // v22: 휴가 외 모든 칸(당직·OFF·그 밖에 적힌 값 포함)
    const d = v.indexOf(':') >= 0 ? v.slice(v.indexOf(':')+1).trim().slice(0,20) : '', lab = (k0==='OFF'?'휴무(OFF)':k0) + (d ? ' ' + d : '');
    (pl[lab] = pl[lab] || {}); pl[lab][j < 2 ? 'am' : 'pm'] = 1; });
  Object.keys(pl).forEach(function(lab){ const h = pl[lab]; add(lab + (h.am && h.pm ? '' : h.am ? '(오전)' : '(오후)')); });
  return out;
}
/** 그날 사람별 근무 → {이름:[문구…]} */
function schDay_(day){
  const out = {};
  const add = function(nm, s){ (out[nm] = out[nm] || []).push(s); };
  SCH_TEAMS.forEach(function(t){
    let w = {}; try{ w = schGet_('work-schedule/'+t+'/'+day) || {}; }catch(e){ console.error(e); }
    Object.keys(w).forEach(function(nm){
      const e = w[nm]; if(!e || typeof e !== 'object') return;
      schLabels_(e).forEach(function(s){ add(nm, s); });
    });
  });
  return out;
}
/* 아침 일정 브리핑 (v18) — 예전 「아침 근무(당직) 알림」을 대신한다. 트리거 이름(morningDigest)은 그대로라 다시 설치할 필요 없음.
   사람마다: 오늘 내 일정(설치·이전·평가 등, 담당자 이름·별명 기준) + 오늘 내 근무(교육·당직 등) + 우리 팀 오늘 설치·휴가 인원 + 내일 내 일정.
   지원 팀(FSS·FSOM)·그룹장은 FSG 전체 설치 건수. 휴가인 날, 주말에 아무 일정 없는 사람, 브리핑을 끈 사람(prefs.digest=false)은 보내지 않는다. */
const SCH_PAGE = 'https://balhm12.github.io/Sysmex-schedule/index.html';
const SCH_CATK = {install:'설치', relocation:'이전', evaluation:'평가', demo:'데모', education:'교육'};
function schEvents_(){
  let base = [];
  try{ const h = UF_.fetch(SCH_PAGE, {muteHttpExceptions:true}).getContentText();
       const m = /const\s+BASE_EVENTS\s*=\s*(\[[\s\S]*?\]);\s*\n/.exec(h); if(m) base = JSON.parse(m[1]); }catch(e){ console.error('BASE_EVENTS', e); }
  const vals = function(o){ return Array.isArray(o) ? o.filter(Boolean) : Object.keys(o||{}).map(function(k){ return o[k]; }).filter(Boolean); };
  let custom = {}, edited = {}, deleted = {};
  try{ custom = schGet_('schedule-overrides/custom') || {}; }catch(e){}
  try{ edited = schGet_('schedule-overrides/edited') || {}; }catch(e){}
  try{ deleted = schGet_('schedule-overrides/deleted') || {}; }catch(e){}
  const del = {}; (Array.isArray(deleted) ? deleted : Object.keys(deleted)).forEach(function(k){ del[k] = 1; });
  return base.filter(function(e){ return e && !del[e.id]; }).map(function(e){ return edited[e.id] || e; })
    .concat(vals(custom).filter(function(e){ return !del[e.id]; }));
}
/** 380: 근무일정 별명표 {이름:별명} — 아침 브리핑·G2 요약이 같이 씀 */
function schNick_(){
  let troster = {}; try{ troster = schGet_('work-schedule/teamRoster') || {}; }catch(e){}
  const nick = {}; Object.keys(troster).forEach(function(tk){ const t = troster[tk] || {};
    Object.keys(t).forEach(function(k){ const m = t[k]; if(m && m.name) nick[m.name] = String(m.nickname||'').trim(); }); });
  return nick;
}
/** 380: 설치일정 한 건이 이 사람 담당인지(담당자 칸에 이름 또는 별명) — 예전 아침 브리핑 안의 mine 그대로 */
function schMine_(e, name, nick){ const a = String(e.assignee||''); if(!a) return false; if(a.indexOf(name) >= 0) return true;
  const nn = nick[name]; return !!nn && new RegExp('(^|[^A-Za-z])' + nn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z]|$)', 'i').test(a); }
function evOn_(e, day){ const s = String(e.start||''), en = String(e.end||e.start||''); return s && s <= day && day <= en; }
function morningDigest(){ const t0 = Date.now(); try{ return morningDigest0_(); } finally { statAdd_(Date.now() - t0 || 1); } }
function morningDigest0_(){
  const tz = 'Asia/Seoul', now = new Date();
  const fmt = function(d, p){ return Utilities.formatDate(d, tz, p); };
  const today = fmt(now, 'yyyy-MM-dd'), tmd = new Date(now.getTime()+864e5), tom = fmt(tmd, 'yyyy-MM-dd');
  const wd = function(d){ return '월화수목금토일'.charAt(+fmt(d, 'u') - 1); };
  const weekend = +fmt(now, 'u') >= 6;
  const tl = fmt(now, 'M/d') + '(' + wd(now) + ')', tl1 = fmt(tmd, 'M/d') + '(' + wd(tmd) + ')';
  const D0 = schDay_(today), D1 = schDay_(tom);
  const EV = schEvents_().filter(function(e){ return e.category !== 'holiday'; });
  const E0 = EV.filter(function(e){ return evOn_(e, today); }), E1 = EV.filter(function(e){ return evOn_(e, tom); });
  const nick = schNick_();
  const mine = function(e, name){ return schMine_(e, name, nick); };
  const lbl = function(e){ return (SCH_CATK[e.category] || '일정') + ' ' + String(e.title||'').slice(0, 14) + (e.device ? '(' + String(e.device).slice(0, 10) + ')' : ''); };
  const FIELD = ['FS WEST','FS EAST','FS CENTRAL','FS SOUTH'];
  const users = db_('talk/users') || {}, tokens = db_('talk/tokens') || {}, mute = db_('talk/mute') || {}, prefs = db_('talk/prefs') || {};
  const roster = db_('talk/roster') || {};
  const teamOf = {}; Object.keys(roster).forEach(function(t){ Object.keys(roster[t]||{}).forEach(function(n){ teamOf[n] = t; }); });
  const LEAVE = ['휴가','오전휴가','오후휴가'];
  let people = 0, sent = 0; const done = {};
  Object.keys(users).forEach(function(id){
    const u = users[id]; if(!u || u.status !== 'approved') return;
    const pk = u.team + '_' + u.name; if(done[pk]) return;
    if(prefs[pk] && prefs[pk].digest === false) return;
    if(mute[id] && mute[id]._all) return;
    const w0 = D0[u.name] || [];
    if(w0.indexOf('휴가') >= 0) return;                                            // 하루 휴가면 보내지 않음
    const t = tokens[id] || {}, targets = [];
    Object.keys(t).forEach(function(k){ if(t[k] && t[k].token) targets.push({uid:id,key:k,token:t[k].token}); });
    if(!targets.length) return;
    const my0 = E0.filter(function(e){ return mine(e, u.name); }), my1 = E1.filter(function(e){ return mine(e, u.name); });
    const work1 = (D1[u.name] || []).filter(function(x){ return LEAVE.indexOf(x) < 0 && x !== '교육'; });
    const tu = String(u.team||'').toUpperCase(), field = FIELD.indexOf(tu) >= 0;
    const scopeEv = field ? E0.filter(function(e){ return String(e.team||'').toUpperCase() === tu; }) : E0;
    const off = Object.keys(D0).filter(function(n){ return LEAVE.indexOf((D0[n]||[])[0]) >= 0 && (!field || String(teamOf[n]||'').toUpperCase() === tu); }).length;
    if(weekend && !my0.length && !w0.length && !my1.length && !work1.length) return;   // 주말엔 내 일이 있을 때만
    const lines = [];
    if(my0.length) lines.push('내 일정 ' + my0.map(lbl).join(', '));
    if(w0.length) lines.push('근무 ' + w0.join('·'));
    const inst = scopeEv.filter(function(e){ return e.category === 'install' || e.category === 'relocation'; }).length;
    const tp = []; if(inst) tp.push('설치·이전 ' + inst + '건'); if(off) tp.push('휴가 ' + off + '명');
    if(tp.length) lines.push((field ? '우리 팀 ' : 'FSG ') + tp.join(' · '));
    const n1 = my1.map(lbl).concat(work1); if(n1.length) lines.push('내일 ' + tl1 + ' ' + n1.join(', '));
    if(!lines.length) lines.push('오늘 등록된 내 일정은 없습니다');
    done[pk] = true; people++;
    sent += send_(targets, '오늘의 일정 브리핑 · ' + tl, lines.join(' / '), APP_URL + '#home', 'digest-' + today, {room:''});
  });
  Logger.log('✅ 아침 일정 브리핑: ' + people + '명 · ' + sent + '대 발송 (' + today + ', 일정 ' + E0.length + '건)');
  return {people:people, sent:sent};
}
function installDigestTrigger(){
  removeDigestTrigger();
  ScriptApp.newTrigger('morningDigest').timeBased().everyDays(1).atHour(7).inTimezone('Asia/Seoul').create();
  Logger.log('✅ 매일 아침 7시대 「아침 일정 브리핑」을 예약했습니다. 바로 확인하려면 morningDigest 를 한 번 실행하세요.');
}
function removeDigestTrigger(){
  ScriptApp.getProjectTriggers().forEach(function(t){ if(t.getHandlerFunction()==='morningDigest') ScriptApp.deleteTrigger(t); });
}


/* =====================================================================
 * v24: Slack 요청함 — Slack 채널의 요청을 포털로 가져와 처리하고, 처리 내용을 Slack 스레드로 되돌림
 *  - 비밀값: 스크립트 속성 SLACK_BOT_TOKEN (xoxb-…, Slack 앱 「FS Portal」(예전 이름 FS 포털)) — 코드·저장소·채팅에 두지 않음
 *  - installSlackTrigger() 한 번 실행 → 1분마다 slackPull() (새 글 가져오기 + 5분마다 열린 요청의 스레드·반응 맞추기)
 *  - DB: talk/slack/meta · req/{id} · feed/{ts}  (읽기 = 승인된 직원, 쓰기 = 이 서버만)
 *  - 포털 → Slack: doPost type 'slack' (op: claim·reply·done·reopen) — 승인된 직원만, 그 사람 이름으로 스레드에 씀
 * ===================================================================== */
const SLACK_CH = {
  C0AT8RP3QDN: {k:'cso',   name:'handover-cso-fsg',      type:'req',  pr:'sk_cso'},     // CSO → FSG 기술 문의 이관
  C0AHFJGKMTL: {k:'night', name:'handover-cssharing-fsg', type:'req',  pr:'sk_night'},   // 야간 전화 접수(CS쉐어링) 인계
  C0C6U7RQ44D: {k:'talk',  name:'group-sysmex-talk',      type:'feed', pr:'sk_talk'},    // 현장 대화
  C0CSMM0EYAW: {k:'crm',   name:'new-crm-fs-오류-개선',  type:'chan', pr:'sk_crm'},     // 353: NEW CRM 오류 개선 — 채널 방만(팀 방 복사·요청함·현장 판정 없음)
  C0CKH9GLFJN: {k:'parts', name:'group-부품출고신청_seoul', type:'parts', pr:null, room:'fsom'}   // 317: 부품 출고 신청 → FSOM 팀방(담당·출고·완료)
  // 224: pr = 포털의 채널 방(Slack ↔ 포털 양쪽). 채널 글은 그 방 + 해당 팀·사무소방에도 보임(slkToChan_)
};
const SLK_FEED_KEEP_DAYS = 30;

/* 357: Slack API 오류를 사람이 알아볼 말로(토큰·내용은 넣지 않음) */
function slkErrText_(m, C){
  const ch = C && C.name ? '#'+C.name : '그 채널';
  if(/not_in_channel/.test(m)) return 'fs-portal 앱이 '+ch+' 에 들어가 있지 않습니다 — Slack 그 채널에서 /invite @fs-portal 을 해 주세요';
  if(/channel_not_found/.test(m)) return ch+' 을(를) 찾지 못했습니다 — 비공개 채널이면 /invite @fs-portal 로 앱을 넣어 주세요';
  if(/missing_scope/.test(m)) return 'Slack 앱 권한이 모자랍니다(비공개 채널이면 groups:history·groups:read 권한 필요)';
  if(/is_archived/.test(m)) return ch+' 은(는) 보관된 채널이라 글을 쓸 수 없습니다';
  if(/ratelimited/.test(m)) return 'Slack 이 잠시 막았습니다 — 1분 뒤 다시 보내 주세요';
  const k = (m.match(/Slack [\w.]+: ([\w_]+)/)||[])[1];
  return 'Slack 전송 실패'+(k ? ' ('+k+')' : '');
}
function slackApi_(method, params, post){
  const tok = P_('SLACK_BOT_TOKEN'); if(!tok) throw new Error('SLACK_BOT_TOKEN 없음');
  let r, j;
  for(let tr = 0; tr < 2; tr++){   // 259: 한꺼번에 많이 부르면 Slack 이 429(ratelimited) — 알려 준 시간(최대 8초)만큼 쉬고 한 번 더
    if(post){
      r = UF_.fetch('https://slack.com/api/'+method,{method:'post',contentType:'application/json; charset=utf-8',
        headers:{Authorization:'Bearer '+tok},payload:JSON.stringify(params||{}),muteHttpExceptions:true});
    }else{
      const q = Object.keys(params||{}).map(function(k){ return encodeURIComponent(k)+'='+encodeURIComponent(params[k]); }).join('&');
      r = UF_.fetch('https://slack.com/api/'+method+(q?'?'+q:''),{headers:{Authorization:'Bearer '+tok},muteHttpExceptions:true});
    }
    if(r.getResponseCode() === 429 && tr === 0){ let ra = 2; try{ ra = +(r.getHeaders()['Retry-After'] || r.getHeaders()['retry-after']) || 2; }catch(e){} Utilities.sleep(Math.min(8, Math.max(1, ra)) * 1000); continue; }
    break;
  }
  try{ j = JSON.parse(r.getContentText()||'{}'); }catch(e){ throw new Error('Slack '+method+': 응답 오류 '+r.getResponseCode()); }
  if(r.getResponseCode() === 429) throw new Error('Slack '+method+': ratelimited');
  if(!j.ok && ['already_reacted','no_reaction'].indexOf(j.error) < 0) throw new Error('Slack '+method+': '+(j.error||r.getResponseCode()));
  if((method === 'conversations.history' || method === 'conversations.replies') && Array.isArray(j.messages))   // 377: 이름 없는 멘션의 이름표 채우기(원문은 그대로 — 아래 slkNameMentions_)
    j.messages.forEach(function(m){ if(m && typeof m.text === 'string' && m.text.indexOf('<@') >= 0) slkNameMentions_(m.text); });
  return j;
}
/* 377(2026-12-22): Slack 워크플로(예: 「접수창구」) 글은 요청자 멘션을 <@U…> 로만 보낸다(이름 표시 없음) → 포털에 코드가 그대로 보였다.
   Slack 글을 읽을 때 그런 멘션의 이름을 SLK_NM(ID → 이름)에 채워 두면, 화면에 보일 글을 만드는 slkClean_ 이 「@이름」으로 바꾼다.
   원문(m.text)은 바꾸지 않는다 — 담당자 고르기(이름 붙은 첫 멘션)·팀 방 고르기 같은 판단이 예전과 같게(Codex 검토).
   이름은 slkUser_(6시간 캐시)로 찾고, 못 찾으면 표에 넣지 않아 원래 멘션이 그대로 남는다. */
const SLK_NC = {}, SLK_NM = {};
function slkNameMentions_(t){
  String(t||'').replace(/<@([UW][A-Z0-9]+)>/g, function(s, u){
    if(SLK_NM[u] === undefined){ const n = slkPerson_(slkUser_(u, SLK_NC)).replace(/[|<>]/g, '').trim(); if(n) SLK_NM[u] = n; }
    return s;
  });
}
function slkKey_(ts){ return String(ts).replace('.','_'); }
function slkClean_(t){
  return String(t||'')
    .replace(/<tel:[^|>]*\|([^>]*)>/g,'$1').replace(/<mailto:[^|>]*\|([^>]*)>/g,'$1')
    .replace(/<@[A-Z0-9]+\|([^>]*)>/g,'@$1').replace(/<@([UW][A-Z0-9]+)>/g,function(s,u){ return SLK_NM[u] ? '@'+SLK_NM[u] : s; }).replace(/<!subteam\^[A-Z0-9]+(\|[^>]*)?>/g,'').replace(/<!(here|channel|everyone)>/g,'')
    .replace(/<(https?:[^|>]*)\|([^>]*)>/g,'$2 ($1)').replace(/<(https?:[^>]*)>/g,'$1')
    .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').trim();
}
/* 「이준호(Juno)」 → 「이준호」 — 포털 명단 이름과 맞추기 */
function slkPerson_(n){ const t = String(n||'').replace(/\s*[\(（][^\)）]*[\)）]\s*/g,' ').replace(/\s*[\[［【][^\]］】]*[\]］】]\s*/g,' ').replace(/\s+/g,' ').trim().split(' '); while(t.length > 1 && /^[A-Za-z0-9_.&\/-]+$/.test(t[0]) && /[가-힣]/.test(t.slice(1).join(''))) t.shift(); return t.join(' '); }
function slkBotId_(){
  const c = CacheService.getScriptCache(), h = c.get('slkBot'); if(h !== null) return h;
  let id = ''; try{ id = slackApi_('auth.test',{}).user_id || ''; }catch(e){}
  c.put('slkBot', id, 21600); return id;
}
/* 210: 오늘 근무일정표에서 이 사람 칸에 「DP」가 있는지 (서버도 화면과 같은 조건으로 확인) */
function isDpToday_(name){
  if(!name) return false;
  const day = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd');
  return SCH_TEAMS.some(function(t){
    let e = null; try{ e = schGet_('work-schedule/'+t+'/'+day+'/'+encodeURIComponent(name)); }catch(err){ return false; }
    if(!e || typeof e !== 'object') return false;
    return ['am1','am2','pm1','pm2','weekend','night'].some(function(k){ return schKey_(e[k]) === 'DP'; });
  });
}
function slkUser_(uid, cacheObj){
  if(!uid) return '';
  if(cacheObj[uid] !== undefined) return cacheObj[uid];
  const c = CacheService.getScriptCache(), hit = c.get('slu:'+uid);
  if(hit !== null){ cacheObj[uid] = hit; return hit; }
  let n = '', failed = false;
  try{ const j = slackApi_('users.info',{user:uid}); const u = j.user||{}; n = (u.profile && (u.profile.real_name || u.profile.display_name)) || u.real_name || u.name || ''; }catch(e){ failed = true; }
  if(failed){ cacheObj[uid] = n; return n; }   // 259: 조회 실패(많이 부르면 ratelimited)를 6시간 저장하면 그 사람 글이 이름 없이 들어감 → 이번 실행에서만 비워 두고 다음에 다시 조회
  c.put('slu:'+uid, n, 21600); cacheObj[uid] = n; return n;
}
/* 양식 글(CSO 기술요청·CS쉐어링 접수)을 칸으로 나눔 — 칸이 없으면 null */
function slkParse_(text){
  const t = String(text||'');
  const f = {};
  const tm = /<\s*인계\s*:\s*([^>]+?)\s*>/.exec(t) || /\[\s*인계\s*:\s*([^\]]+?)\s*\]/.exec(t);
  if(tm){ const v = tm[1].trim(); if(/^L\d/i.test(v)) f.lvl = v.toUpperCase(); else f.team = v.replace(/\s+/g,' ').toUpperCase().replace(/^FS(?=\S)/,'FS '); }
  const KEYS = [['hosp',/^기관명/],['eq',/^장비명/],['req',/^요청사항/],['sym',/^(error|에러)\/?증상/i],['act',/^확인\/?조치/],['contact',/^회신처|^회신고객|^접수처/],['when',/^회신기간/],['back',/^회신여부/]];
  let cur = null;
  t.split(/\n/).forEach(function(line){
    const m = /^\s*(?:\d+\s*[).:]|[-•·]|)\s*([가-힣A-Za-z\/ (),]{2,24}?)\s*(?:\[[^\]]*\])?\s*[:：]\s*(.*)$/.exec(line);
    if(m){
      const key = m[1].replace(/\s+/g,'').replace(/\(지역\)/,'');
      const hit = KEYS.filter(function(k){ return k[1].test(key); })[0];
      if(hit){ cur = hit[0]; if(f[cur] && cur==='contact'){ f[cur] += ' / ' + m[2].trim(); } else f[cur] = m[2].trim(); return; }
    }
    if(/^\s*\d+\s*[).]/.test(line) || /^\s*=+\s*$/.test(line) || /^\s*\[CS/.test(line)) { cur = null; return; }
    if(cur && line.trim()) f[cur] = ((f[cur]||'') + (f[cur] ? '\n' : '') + line.trim()).slice(0,600);
  });
  const rb = /회신여부\s*\[\s*([YN])\s*\]/i.exec(t); if(rb) f.back = rb[1].toUpperCase();
  const dn = /<\s*완료\s*:\s*([^>]+?)\s*>/.exec(t); if(dn) f.cso = dn[1].trim();   // 321(예전 PR #76): CSO 가 처리하고 올린 「<완료 : 이름>」 양식
  if(f.hosp){ const rg = /\(([^)]+)\)\s*$/.exec(f.hosp); if(rg && rg[1].length <= 4){ f.area = rg[1]; f.hosp = f.hosp.replace(/\s*\([^)]+\)\s*$/,''); } }
  Object.keys(f).forEach(function(k){ f[k] = String(f[k]).replace(/[ \t]+/g,' ').trim().slice(0,600); if(!f[k]) delete f[k]; });
  return (f.hosp && (f.eq || f.req)) ? f : null;
}
/* 308: 요청 채널 글에서 요청 양식을 읽을 글 — 본문에 양식(기관명·장비명/요청사항)이 없는데 공유(전달)·주소 펼침으로 붙은 글(attachments)에 양식이 있으면
 *  「본문 + ===== + 붙은 글」로 본다(사용자 요청 「재인입 글도 자동으로」 — CSO 가 예전 요청 글을 공유하며 한 줄만 적는 경우). 본문에 양식이 있으면 그대로.
 *  본문에 취소·완료·해결·종결이 있으면 붙은 글을 쓰지 않는다(끝난 건을 알리며 공유한 글).
 *  붙은 글은 Slack 이 준 것만 쓰고 따로 읽어 오지 않는다(외부 호출 없음). 요청의 원래 글은 이 글(ch·ts)이라 ✅ 도 이 글에서 읽는다 */
function slkReqText_(m){
  const text = slkClean_(String(m && m.text || ''));
  if(slkParse_(text)) return text;
  if(/취소|완료|해결|종결/.test(text)) return text;   // 「완료되었습니다」「취소 건입니다」 + 예전 글 공유는 새 요청이 아님
  const att = ((m && m.attachments) || []).map(function(a){ return slkClean_(String((a && (a.text || a.fallback)) || '')); }).filter(function(x){ return x && slkParse_(x); })[0];
  return att ? (text ? text + '\n=============================\n' : '') + att : text;
}
function slkHash_(s){ return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8)).replace(/[=_-]/g,'').slice(0,14); }

/* 1분마다: 새 글 가져오기. 5분마다(또는 force): 열린 요청의 스레드·반응 맞추기 */
const SLK_PULL_PAGES = 30;        // 259: 한 번에 받는 쪽 수(200건씩 = 6000건)
const SLK_PULL_BUDGET = 200000;   // 259: 글 처리에 쓰는 시간(ms) — Apps Script 한 번 6분 한도 안에서 확인 맞추기·알림 시간을 남김
function slackPull(force, opt){
  opt = opt || {}; if(typeof force === 'object' && force) force = false;   // 시간 트리거는 이벤트 객체를 넘김
  const props = PropertiesService.getScriptProperties(), PR = props.getProperties();   // 258: 스크립트 속성은 한 번에 읽음(하루 읽기 한도)
  if(!PR.SLACK_BOT_TOKEN) return;
  const now = Date.now(), cch = CacheService.getScriptCache(), min = new Date().getMinutes();
  // 258: Slack 이벤트(새 글·반응을 Slack 이 바로 알려 줌)가 12시간 안에 한 번이라도 왔으면 시간 트리거는 5분마다만 확인(빠진 것 줍기).
  //      이벤트가 끊기면 12시간 뒤 자동으로 1분 확인으로 돌아감. 외부 호출(하루 2만)·트리거 실행 시간(하루 90분) 절약
  const evOn = now - (+PR.SLK_EV_AT || 0) < 12*3600e3;
  if(!force && !opt.ev && !opt.newOnly && evOn && min % 5 !== 0 && !cch.get('slkSyncPend') && !cch.get('slkThrPend')) return;
  const trig = !force && !opt.ev && !opt.newOnly;   // 261: 시간 트리거로 돈 실행(자동 실행 시간 한도에 들어감)
  let statDone = false;
  const lock = LockService.getScriptLock(); if(!lock.tryLock(opt.wait || 1000)) return;
  try{
    SLK_IMG = null;   // 359: 사진 받기 한도는 한 번 돌 때마다 새로
    const names = {};
    const meta = {};   // 258: 지난 meta 를 읽지 않고 바뀐 칸만 덮어씀(읽기 1번 절약)
    if(!PR.SLK_TEAM){ try{ const a = slackApi_('auth.test',{}); meta.team = a.team_id; meta.teamName = a.team; meta.url = a.url; props.setProperty('SLK_TEAM', a.team_id||'1'); }catch(e){} }
    let added = 0;
    Object.keys(SLACK_CH).forEach(function(ch){
      const C = SLACK_CH[ch];
      if(C.type === 'chan' && !PR['SLK_CHAN_ALL_'+ch]){   // 356: 채널 방만 있는 채널(NEW CRM 오류 개선)은 처음 한 번 채널의 지난 글 전부
        try{ if(slkChanBackfill_(ch, C, names, 0, {pages:60, budget:150000})){ props.setProperty('SLK_CHAN_ALL_'+ch, '1'); props.setProperty('SLK_CHAN_BF_'+ch, '1'); PR['SLK_CHAN_BF_'+ch] = '1'; } }
        catch(e){ meta.err = '#'+C.name+' 지난 글 채우기: '+slkErrText_(String(e.message||e), C); console.error(e); }
      }
      if(C.type === 'chan' && PR['SLK_CHAN_ALL_'+ch] && !PR['SLK_IMG_DONE_'+ch] && !opt.newOnly && !cch.get('slkImgBf_'+ch)){   // 359: 지난 글 사진(4분에 한 번, 조금씩)
        cch.put('slkImgBf_'+ch, '1', 240);
        try{ if(slkImgBackfill_(ch, C, names, props, PR)){ props.setProperty('SLK_IMG_DONE_'+ch, '1'); meta.imgDone = true; } }
        catch(e){ meta.err = '#'+C.name+' 지난 사진: '+slkErrText_(String(e.message||e), C); console.error(e); }
      }
      if(C.pr && C.type !== 'chan' && !PR['SLK_CHAN_BF_'+ch]){   // 224: 처음 한 번 — 최근 7일 채널 글을 채널 방에(팀 방에는 새 글부터)
        try{ slkChanBackfill_(ch, C, names, now - 7*864e5); props.setProperty('SLK_CHAN_BF_'+ch, '1'); }catch(e){ meta.err = '채널 방 채우기: '+String(e.message||e).slice(0,160); console.error(e); }
      }
      const oldLast = PR['SLK_TS_'+ch] || String((now - 3*864e5)/1000);
      // 227: 한 번 — 최근 3일 요청을 새 규칙(머리말 인계 팀·재요청)으로 다시 봄. 이미 읽은 글은 요청함만 맞추고 채널 방·현장 반영은 다시 안 함
      const rescan = !PR.SLK_RESCAN_227 || !PR.SLK_RESCAN_321;   // 321: 한 번 더 — 빠졌던 「<완료 : 이름>」 기술요청(최근 3일)
      const last = rescan ? String(Math.min(+oldLast, (now - 3*864e5)/1000)) : oldLast;
      let cursor = '', maxTs = oldLast, page = 0;
      function slkOne_(m){
          if(+m.ts <= +last) return;
          if(+m.ts > +maxTs) maxTs = m.ts;
          if(C.type === 'parts'){ if(+m.ts > +oldLast) slkPartsOne_(m, ch, C, names); return; }   // 317: 부품 출고 신청 채널은 따로(요청함·채널 방과 섞지 않음)
          if(C.type === 'req' && +m.ts > +oldLast) slkStatRecs_(C, m).forEach(function(x){ slkBatchSet_('slack/stat/'+x.k, x.v); });   // 293: 집계용 기록 쌓기
          if(m.subtype && ['bot_message','thread_broadcast','file_share'].indexOf(m.subtype) < 0) return;   // 들어옴·나감 등. 308: 요청 채널도 사진·파일이 붙은 글(file_share)을 읽음 — 「재인입」 글이 캡처와 함께 올라오면 통째로 빠졌음
          if(m.bot_id && m.app_id && m.username && /FS (?:포털|Portal)/.test(m.username)) return;          // 우리가 보낸 글
          const raw = String(m.text||''), text = C.type === 'req' ? slkReqText_(m) : slkClean_(raw);   // 308: 요청 채널은 공유(전달)된 글의 양식도 읽음
          const who = m.user ? slkUser_(m.user, names) : (m.username || (m.bot_profile && m.bot_profile.name) || '');
          const men = /<@([A-Z0-9]+)\|([^>]*)>/.exec(raw);
          const mention = men ? slkPerson_(men[2]) : (/<@([A-Z0-9]+)>/.exec(raw) ? slkPerson_(slkUser_(/<@([A-Z0-9]+)>/.exec(raw)[1], names)) : '');
          const at = Math.round(+m.ts*1000), seen = +m.ts <= +oldLast;   // seen = 227 다시 보기에서 이미 읽은 글
          const hTeam = slkHeadTeam_(raw, text);   // 227: 머리말(==== 위)·그룹 멘션에 적힌 FS 팀 = 전달받은 팀
          if(!seen){
            if(C.type === 'req') slkMarkCso_(m, slkPerson_(who));
            slkToChan_(m, raw, text, slkPerson_(who), at, ch, C);   // 224: 모든 맨 위 글 → 채널 방 + 해당 팀·사무소방
          }
          if(C.type === 'chan') return;   // 353: 채널 방만 쓰는 채널(요청·현장 판정 없음)
          if(C.type === 'feed' && /<\s*(기술|학술)\s*요청\s*>/.test(text)){   // 202: 요청 양식은 요청함 쪽으로
            if(!hTeam && (/학술\s*요청/.test(text) || !/<\s*인계\s*:\s*FS/i.test(text))) return;   // 학술요청·CSO 인계·CSO 완료(<완료 : 이름>)는 FSG 요청 아님(머리말에 FS 팀으로 전달하면 요청). 324: 321 에서 넣었던 CSO 완료 글은 다시 뺌(사용자 결정 「CSO에서 완료된건은 요청에서 제외」)
          }
          else if(C.type === 'feed'){
            if(seen) return;
            slkBatchSet_('slack/feed/'+slkKey_(m.ts), {n:slkPerson_(who), t:text.slice(0,2000), at:at, ch:ch, ts:m.ts});
            slkFieldHint_(text, slkPerson_(who), at);
            return;
          }
          // 요청 채널: 양식 블록마다 요청 1건 (야간 인계 요약 글은 여러 건 — 같은 내용은 같은 id 라 두 번 들어오지 않음)
          const blocks = /\[CS쉐어링 접수\]/.test(text) && (text.match(/\[CS쉐어링 접수\]/g)||[]).length > 1
            ? text.split(/(?=\[CS쉐어링 접수\])/).filter(function(b){ return /\[CS쉐어링 접수\]/.test(b); }) : [text];
          // 296: CS쉐어링 묶음 인계(「…CS쉐어링 전화접수 N차 인계사항」 또는 접수 2건 이상) = 밤사이 처리·전달한 건의 아침 요약 → 새 요청으로 만들지 않고
          //  같은 병원·장비의 기존 요청(24시간 안)에 「인계 요약에 포함」만 붙임. 맞는 요청이 없는 건만 요청으로 남김(개별 글 없이 요약에만 있는 건이 빠지지 않게)
          const isSum = C.k === 'night' && (blocks.length > 1 || SLK_SUM_RE.test(text));
          blocks.forEach(function(b, i){
            const f = slkParse_(b); if(!f) return;
            if(isSum && /\[CS쉐어링 접수\]/.test(b)){
              const sib = slkSumSibling_(f, at, m.ts);
              if(sib) dbPatch_('talk/slack/req/'+sib, {sum:{ch:ch, ts:m.ts, at:at}});
              return;   // 297: 묶음 인계는 맞는 요청이 없어도 요청으로 만들지 않음(사용자 결정) — 채널 방·학술 집계에는 그대로
            }
            SLK_REQC = null;   // 261: 이 블록이 요청을 쓸 수 있으므로 현장 판정용 요청 목록 캐시를 비움
            if(blocks.length === 1 && hTeam) f.team = hTeam;   // 227: 「CSO Team 먼저 인계드렸으나, FS WEST … 전달」 같은 머리말 = FS 요청(양식이 학술요청이어도)
            else if(/학술\s*요청/.test(b) || (f.team && !/^FS/.test(f.team))) return;   // 202: 학술요청·CSO/SA 인계는 FSG 요청함에 넣지 않음
            if(slkCsoDone_(f)) return;   // 324: CSO 가 끝낸 글(<완료 : 이름>)은 FS 팀으로 넘긴 것(인계 : FS·머리말)이 아니면 요청함에 넣지 않음 — 요청 채널도 같게
            const day = Utilities.formatDate(new Date(at), 'Asia/Seoul', 'yyyyMMdd');
            const id = (blocks.length > 1 || isSum) ? C.k+'_n'+slkHash_([f.hosp,f.eq,f.req].join('|')) : (C.k === 'talk' ? 'cso' : C.k)+'_d'+slkHash_([day,f.hosp,f.eq,f.req].join('|'));
            const cur = db_('talk/slack/req/'+id);
            if(cur && !(blocks.length > 1)){
              // 227: 재요청 — 같은 날 같은 기관·장비·요청인데 다른 글(내용이 다르고 1분 넘게 뒤)이면 요청에 「재요청」으로 붙이고, 완료였으면 다시 새 요청으로
              const rk = slkKey_(m.ts), norm = function(x){ return String(x||'').replace(/\s+/g,''); };
              const known = cur.ts === m.ts || (cur.rr && cur.rr[rk]);
              if(!known && !/<\s*완료\s*:/.test(b) && norm(cur.t) !== norm(b.slice(0,4000)) && +m.ts*1000 - (+cur.at||0) > 60*1000){   // 321: 같은 요청에 뒤따라온 완료 글은 재요청 아님
                dbPut_('talk/slack/req/'+id+'/rr/'+rk, {n:slkPerson_(who), t:b.slice(0,600), at:at, ch:ch, ts:m.ts});
                const p = {rrAt:at};
                if(cur.st === 'done'){ p.st = 'new'; p.doneAt = null; p.doneBy = null; p.autoFin = null; p.fin = null; p.ackDone = null; added++; }
                dbPatch_('talk/slack/req/'+id, p);
                return;
              }
              // 214: 같은 요청이 #group-sysmex-talk 에 먼저 왔으면 handover 채널 글로 바꿔 둠 — ✅ 확인은 handover 원래 글에서 읽고 거기에 단다(사용자 확인)
              if(C.type === 'req' && cur.ch && SLACK_CH[cur.ch] && (SLACK_CH[cur.ch].type !== 'req' || (cur.ch === ch && cur.ts !== m.ts && !cur.ack))) dbPatch_('talk/slack/req/'+id, {ch:ch, ts:m.ts, lr:null});   // 284: 같은 채널에 같은 글을 다시 올리면(앞 글 삭제) 새 글로
              return;
            }
            if(!cur && blocks.length === 1){   // 233: 같은 Slack 글로 이미 만든 요청이 있으면 새로 만들지 않음 — 글을 고친 뒤 다시 읽으면 요청사항이 달라져 id 가 바뀌던 것
              const near = dbQuery_('talk/slack/req','orderBy="at"&startAt='+(at-15*60000)+'&endAt='+(at+15*60000)) || {};
              const same = Object.keys(near).filter(function(k){ return near[k] && near[k].ts === m.ts && k !== id; })[0];
              if(same){ dbPatch_('talk/slack/req/'+same, {t:b.slice(0,4000), f:f}); return; }   // 고친 내용으로 칸만 바꿈(상태는 그대로)
              // 287: CSO 가 같은 요청 글을 handover·#group-sysmex-talk 두 채널에 올리면 양식을 읽은 결과가 달라(id 가 다름) 요청이 둘로 생기던 것 →
              //  15분 안에 다른 채널에서 같은 병원·장비(slkSibKey_)의 CSO 요청이 이미 있으면 새로 만들지 않음. 새 글이 handover 면 요청을 그 글로 옮김(✅ 는 handover 에서)
              const kd = (C.k === 'talk' ? 'cso' : C.k);
              if(kd === 'cso'){
                const sk = slkSibKey_({f:f});
                const twin = sk && Object.keys(near).filter(function(k){ const o = near[k]; return o && k !== id && !o.multi && o.kind === 'cso' && o.ch && o.ch !== ch && slkSibKey_(o) === sk && Math.abs((+o.at||0) - at) <= 15*60000; })[0];
                if(twin){
                  const o = near[twin];
                  if(C.type === 'req' && SLACK_CH[o.ch] && SLACK_CH[o.ch].type !== 'req' && !o.ack) dbPatch_('talk/slack/req/'+twin, {ch:ch, ts:m.ts, lr:null});
                  return;
                }
              }
            }
            const base = {ch:ch, ts:m.ts, kind:(C.k === 'talk' ? 'cso' : C.k), by:slkPerson_(who), at:(cur&&cur.at)||at, t:b.slice(0,4000), f:f, mention:mention||null, multi:blocks.length>1||null};
            if(!cur){ base.st = 'new'; added++; }
            dbPatch_('talk/slack/req/'+id, base);
          });
        }
      // 259: 한꺼번에 많이 올라온 경우 — 끝까지 모두 받은 뒤 오래된 글부터 처리하고, 시간이 모자라면 처리한 데까지만 읽은 시각을 넘김
      //   (예전: 최대 3쪽(600건)만 받고 가장 새 글 시각으로 넘겨 그 사이 글이 영영 빠졌고, 글이 많아 6분 한도에 걸리면 같은 글에서 계속 멈춤)
      const msgs = []; let fetchOk = true;
      do{
        const prm = {channel:ch, oldest:last, limit:200}; if(cursor) prm.cursor = cursor;
        let j; try{ j = slackApi_('conversations.history', prm); }catch(e){ meta.err = String(e.message||e).slice(0,200); fetchOk = false; break; }
        (j.messages||[]).forEach(function(m){ msgs.push(m); });
        cursor = j.response_metadata && j.response_metadata.next_cursor || '';
      }while(cursor && ++page < SLK_PULL_PAGES);
      if(fetchOk && cursor) meta.err = '#'+C.name+' 새 글이 '+(SLK_PULL_PAGES*200)+'건을 넘어 가장 오래된 글 일부는 건너뜀';   // 멈춰 서 있는 것보다 최근 글부터 따라잡는 쪽을 택함
      let batchFail = false;
      if(fetchOk){   // 받기가 중간에 실패하면 새 쪽 글만 받은 것이라 처리하지 않음(읽은 시각을 앞으로 넘기면 사이 글이 빠짐)
        msgs.sort(function(x, y){ return +x.ts - +y.ts; });
        SLK_BATCH = {upd:{}, ck:[], failed:false, err:''}; SLK_REQC = null;
        for(let k = 0; k < msgs.length; k++){
          if(Date.now() - now > SLK_PULL_BUDGET){ meta.err = '#'+C.name+' 글이 많아 '+k+'/'+msgs.length+'건까지 처리 — 나머지는 다음 분에'; break; }
          try{ slkOne_(msgs[k]); }catch(e){ meta.err = '글 '+msgs[k].ts+': '+String(e.message||e).slice(0,160); console.error(e); }
        }
      }
      if(SLK_BATCH){   // 261: 모아 둔 글을 마저 쓰고, 하나라도 못 썼으면 읽은 시각을 넘기지 않음(다음 분에 같은 글부터 다시)
        slkBatchFlush_(); batchFail = SLK_BATCH.failed; if(batchFail) meta.err = '#'+C.name+' 글 저장 실패 — 다음 분에 다시: '+SLK_BATCH.err;
        SLK_BATCH = null; SLK_REQC = null;
      }
      if(fetchOk && !batchFail && String(maxTs) !== String(PR['SLK_TS_'+ch])) props.setProperty('SLK_TS_'+ch, String(maxTs));   // 262: 바뀔 때만 씀   // maxTs 는 oldLast 에서 시작해 처리한 글까지 커짐(오래된 글부터 처리)
    });
    if(!PR.SLK_RESCAN_227) props.setProperty('SLK_RESCAN_227','1');
    if(!PR.SLK_RESCAN_321) props.setProperty('SLK_RESCAN_321','1');
    if(!PR.SLK_CSO_324){ try{ meta.cso324 = slkCsoClean324_(); props.setProperty('SLK_CSO_324', String(meta.cso324)); }catch(e){ console.error(e); } }
    // 377: 한 번 — 이미 들어온 Slack 글(채널·팀 방 전체, 요청함 최근 60일)의 이름 없는 멘션 <@U…> → @이름(사용자 요청 「이전 내용들도 적용」)
    if(!opt.newOnly && !PR.SLK_MEN_377){ try{ meta.men377 = slkMentionFix377_(); props.setProperty('SLK_MEN_377', String(meta.men377)); }catch(e){ console.error(e); } }
    // 318: 부품 출고 채널의 지난 신청(사용자 지시 「11/20 부터」)을 한 번만 「이전 자료」(완료)로 가져옴 — 팀방 글·알림·Slack 답글 없음
    if(!opt.newOnly && !PR.SLK_PT_IMP_1120){ try{ const n = slkPartsImport_(PT_IMPORT_SINCE, names); props.setProperty('SLK_PT_IMP_1120', String(n)); meta.ptImp = n; }catch(e){ meta.err = '부품 출고 이전 자료: '+String(e.message||e).slice(0,160); console.error(e); } }
    // 327: 한 번 — 가져온 지난 신청(이전 자료)도 FSOM 방에 글·카드로(사용자 지적 「11월 데이터 없음」 — 목록·엑셀에만 있고 방에는 12월 글부터 보였음). 알림 없음
    if(!opt.newOnly && !PR.SLK_PT_ROOM_327 && (PR.SLK_PT_IMP_1120 || meta.ptImp != null)){ try{ meta.ptRoom = slkPartsRoom327_(); props.setProperty('SLK_PT_ROOM_327', String(meta.ptRoom)); }catch(e){ console.error(e); } }
    // 329: 한 번 — 완료(출고 안 함 종결 아닌 것)를 출고로(사용자 결정 「완료는 의미 없음. 출고가 마지막 단계면 됨」)
    if(!opt.newOnly && !PR.SLK_PT_SHIP_329){ try{ meta.ptShip329 = slkPartsShip329_(); props.setProperty('SLK_PT_SHIP_329', String(meta.ptShip329)); }catch(e){ console.error(e); } }
    if(!PR.SLK_DEDUP_232){ try{ slkDedup232_(); props.setProperty('SLK_DEDUP_232','1'); }catch(e){ console.error(e); } }
    if(!PR.SLK_REQDUP_233){ try{ slkReqDedup233_(); props.setProperty('SLK_REQDUP_233','1'); }catch(e){ console.error(e); } }
    if(!PR.SLK_MERGE_287){ try{ slkMerge287_(); props.setProperty('SLK_MERGE_287','1'); }catch(e){ console.error(e); } }
    if(!PR.SLK_SUM_296){ try{ slkSum296_(); props.setProperty('SLK_SUM_296','1'); }catch(e){ console.error(e); } }
    if(!PR.SLK_SUM_297){ try{ slkSum297_(); props.setProperty('SLK_SUM_297','1'); }catch(e){ console.error(e); } }
    if(!PR.SLK_LINK_229){ try{ slkLinkFix229_(); props.setProperty('SLK_LINK_229','1'); }catch(e){ meta.err = '주소 글 펼치기: '+String(e.message||e).slice(0,160); console.error(e); } }
    if(!PR.SLK_ACKDONE_266){ try{ slkAckDone266_(); props.setProperty('SLK_ACKDONE_266','1'); }catch(e){ meta.err = '확인 완료 정리: '+String(e.message||e).slice(0,160); console.error(e); } }
    if(!PR.SLK_MIG_224){ try{ slkMig224_(); props.setProperty('SLK_MIG_224','1'); }catch(e){ meta.err = '채널 방으로 옮기기: '+String(e.message||e).slice(0,160); console.error(e); } }
    // 213: 확인(✅)·답글 맞추기를 1분마다(요청 채널 기록 2번 읽기로 가볍게). Slack 이벤트가 들어오고 있으면 5분마다만(이벤트가 바로 처리함)
    // 214: 이벤트가 잠금에 막혀 못 한 확인 맞추기(slkSyncPend)는 다음 1분 트리거가 바로 함
    if(!opt.newOnly && (force || !evOn || min % 5 === 0 || cch.get('slkSyncPend'))){ cch.remove('slkSyncPend'); try{ slkSync_(names); }catch(e){ meta.err = '확인 맞추기: '+String(e.message||e).slice(0,160); console.error(e); } }
    // 319: 부품 출고 신청의 Slack 스레드 답글 읽기(포털·Slack 어느 쪽에서 처리해도 기록되게) — 10분마다(0·10·20…분), 답글이 바뀐 글만
    // 320: 처음에 3·13·23…분으로 잡았는데, Slack 이벤트를 받는 동안 시간 트리거는 5분 단위(0·5·10…분)에만 돌아 한 번도 실행되지 않았음(사용자 화면 「새 신청 15 · 출고 0」)
    // 360: Slack 스레드 답글(댓글) → 채널 방 글 아래 — 5분마다(답글 이벤트가 오면 다음 분), 바뀐 스레드만
    if(!opt.newOnly && (force || min % 5 === 0 || cch.get('slkThrPend'))){ cch.remove('slkThrPend'); try{ const tn = slkThreadSync_(names, now - SLK_THR_DAYS*864e5, 30); if(tn) meta.thr = tn; }catch(e){ meta.err = '댓글 가져오기: '+slkErrText_(String(e.message||e)); console.error(e); } }
    Object.keys(SLACK_CH).forEach(function(ch){   // 360: 채널 방만 있는 채널은 지난 답글도 한 번(4분에 한 번, 조금씩)
      const C = SLACK_CH[ch];
      if(C.type !== 'chan' || !PR['SLK_CHAN_ALL_'+ch] || PR['SLK_THR_DONE_'+ch] || opt.newOnly || cch.get('slkThrBf_'+ch)) return;
      cch.put('slkThrBf_'+ch, '1', 240);
      try{ if(slkThreadBackfill_(ch, C, names, props, PR)){ props.setProperty('SLK_THR_DONE_'+ch, '1'); meta.thrDone = true; } }
      catch(e){ meta.err = '#'+C.name+' 지난 댓글: '+slkErrText_(String(e.message||e), C); console.error(e); }
    });
    // 364: 권한(files:read)이 없던 동안 「첨부 n개」로만 들어온 지난 사진(원글·댓글, Slack 채널 방 4개 + 팀방 복사본) — 권한이 생기면 4분마다 조금씩 다시 받음
    if(!opt.newOnly && !(SLK_IMG && SLK_IMG.off) && !cch.get('slkImgFix')){ cch.put('slkImgFix', '1', 240);
      try{ const fx = slkImgRepair_(names, props, PR); if(fx) meta.imgFix = fx; }catch(e){ meta.err = '지난 사진 다시 받기: '+slkErrText_(String(e.message||e)); console.error(e); } }
    if(SLK_IMG){ if(SLK_IMG.err && !meta.err) meta.err = SLK_IMG.err; if(SLK_IMG.ok){ meta.img = SLK_IMG.ok; meta.imgOff = null; } else if(SLK_IMG.noperm) meta.imgOff = SLK_IMG.noperm; }   // 359 · 373: 권한 없음은 오류가 아니라 안내
    if(!opt.newOnly && (force || min % 10 === 0)){ try{ const pn = slkPartsSync_(names); if(pn) meta.ptSync = pn; }catch(e){ meta.err = '부품 출고 답글: '+String(e.message||e).slice(0,160); console.error(e); } }
    if(!opt.newOnly && min % 30 === 0){ try{ slkTrimFeed_(); }catch(e){ console.error(e); } }
    if(!opt.newOnly && (force || min % 5 === 0)){ try{ const er = slkEscalate_(); if(er) meta.esc = er; }catch(e){ console.error(e); } }
    // 299-2: 학술 응대 건수를 KPI 대시보드로 — 3시간에 한 번(하루 약 8번, 외부 호출 3번씩). 계정이 없으면 아무것도 안 함
    if(!opt.newOnly && PR.KPI_BOT_EMAIL && (now - (+PR.SLK_ACAD_KPI_AT || 0) > 3*3600e3 || PR.SLK_ACAD_KPI_V !== NOTIFY_VER)){ props.setProperty('SLK_ACAD_KPI_AT', String(now)); props.setProperty('SLK_ACAD_KPI_V', NOTIFY_VER);   /* 300: 서버 버전이 바뀌면 3시간을 기다리지 않고 한 번 다시 올림 */ try{ const ar = acadKpiPush_(); meta.acadKpi = ar.ok ? {at:now, n:ar.n} : {at:now, err:ar.err}; }catch(e){ meta.acadKpi = {at:now, err:String(e.message||e).slice(0,160)}; console.error(e); } }   // 277: 30분 넘게 아무도 ✅ 안 한 새 요청 → 그 팀 팀장에게 알림
    try{ const pr = slkPushFlush_(SLK_PUSHQ.splice(0)); if(pr) meta.push = pr; }catch(e){ console.error(e); }   // 235: 새 Slack 글 알림
    meta.ms = Date.now() - now;
    if(opt.ev) meta.ev = now;
    // 258: 상태 기록은 바뀐 게 있을 때·오류가 났거나 풀렸을 때·5분마다(화면은 15분 넘게 멈추면 경고)만 — 매분 쓰기 절약
    const hadErr = cch.get('slkErr') === '1';
    if(force || opt.ev || added || meta.push || meta.err || hadErr || meta.team || min % 5 === 0 || !cch.get('slkMetaW')){
      meta.at = now; meta.ok = true; meta.err = meta.err || null; meta.chans = {}; Object.keys(SLACK_CH).forEach(function(c){ meta.chans[c] = SLACK_CH[c].name; });
      meta.added = added; meta.evOn = evOn || null;
      const st = statAdd_(trig ? (Date.now() - now || 1) : 0); statDone = true;   // 261: 이번 실행까지 더한 오늘 사용량
      if(st){ meta.stat = {day:st.day, f:st.f, tms:st.tms, runs:st.runs, ex:st.ex, at:Date.now()}; props.setProperty('SLK_STAT', JSON.stringify(st)); }
      dbPatch_('talk/slack/meta', meta);
      cch.put('slkMetaW', '1', 21600); if(meta.err) cch.put('slkErr', '1', 21600); else if(hadErr) cch.remove('slkErr');
    }
  }catch(e){
    console.error(e);
    try{ dbPatch_('talk/slack/meta',{ok:false, err:String(e.message||e).slice(0,200), at:Date.now()}); }catch(e2){}
  }finally{ SLK_BATCH = null; SLK_REQC = null; try{lock.releaseLock();}catch(e){} if(!statDone) statAdd_(trig ? (Date.now() - now || 1) : 0); }
}
/* 열린 요청(7일 안)의 스레드 답글·반응을 읽어 상태를 맞춤 — Slack 에서 👀/답글 = 처리 중, ✅ = 완료 */
function slkSync_(names){
  const all = dbQuery_('talk/slack/req','orderBy="at"&startAt='+(Date.now()-7*864e5)) || {};
  if(!Object.keys(all).some(function(k){ const r = all[k]; return r && (r.st !== 'done' || !r.doneBy); })) return;   // 258: 열린 요청이 없으면 Slack 기록을 읽지 않음
  // 213: 요청마다 스레드를 읽던 것 → 채널 기록(7일)을 채널마다 한 번 읽어 반응·답글 수를 보고, 답글이 바뀐 요청만 스레드를 읽음
  const hist = {}, oldest = String((Date.now() - 8*864e5)/1000);
  Object.keys(SLACK_CH).forEach(function(ch){
    if(SLACK_CH[ch].type !== 'req') return;
    let cursor = '', page = 0;
    do{
      const prm = {channel:ch, oldest:oldest, limit:200}; if(cursor) prm.cursor = cursor;
      const j = slackApi_('conversations.history', prm);
      (j.messages||[]).forEach(function(m){ hist[ch+'|'+m.ts] = m; });
      cursor = j.response_metadata && j.response_metadata.next_cursor || '';
    }while(cursor && ++page < 3);
  });
  // 214: #group-sysmex-talk 에서 먼저 들어온 요청은 같은 id 의 handover 글을 찾아 그쪽으로 옮김(확인 ✅ 는 handover 에서)
  // 284: 같은 id 의 handover 글이 여럿일 수 있어(CSO 가 지우고 다시 올리거나 두 번 올림) 목록으로, 같은 병원·장비(slkSibKey_) 목록도 함께
  let hmap = null, hsib = null;
  const hId = function(){
    if(hmap) return hmap; hmap = {}; hsib = {};
    Object.keys(hist).forEach(function(k){
      const m = hist[k], ch = k.split('|')[0], C = SLACK_CH[ch], text = slkReqText_(m);
      if(/\[CS쉐어링 접수\]/.test(text) && (text.match(/\[CS쉐어링 접수\]/g)||[]).length > 1) return;
      const f = slkParse_(text); if(!f) return;
      const day = Utilities.formatDate(new Date(Math.round(+m.ts*1000)), 'Asia/Seoul', 'yyyyMMdd');
      const kk = (C.k === 'talk' ? 'cso' : C.k), hid = kk+'_d'+slkHash_([day,f.hosp,f.eq,f.req].join('|')), it = {ch:ch, ts:m.ts, k:kk};
      (hmap[hid] = hmap[hid] || []).push(it);
      const sk = slkSibKey_({f:f}); if(sk) (hsib[sk] = hsib[sk] || []).push(it);
    });
    return hmap;
  };
  // 338: ✅ 류는 그대로 「확인」. 그 밖의 반응(👍·👀 등)을 FS 명단에 있는 사람(엔지니어)이 달면 「처리 중」·담당 = 그 사람
  //  (사용자 결정 2026-12-07 「처리중이 맞음」). 글쓴이 본인·봇·명단 밖(CSO·CS쉐어링 상담사)의 반응은 처리 중으로 보지 않음
  const ACK_RE = /^(white_check_mark|heavy_check_mark|ballot_box_with_check|v)$/;
  let ackR_ = null; const fsName = function(uid){
    if(!uid || uid === slkBotId_()) return '';
    if(!ackR_) ackR_ = slkRoster_();
    const nm = slkPerson_(slkUser_(uid, names));
    return nm && Object.keys(ackR_).some(function(t){ return ackR_[t] && Object.prototype.hasOwnProperty.call(ackR_[t], nm); }) ? nm : '';
  };
  const inRoster = function(nm){ if(!ackR_) ackR_ = slkRoster_(); return !!nm && Object.keys(ackR_).some(function(t){ return ackR_[t] && Object.prototype.hasOwnProperty.call(ackR_[t], nm); }); };
  const hasAck = function(m){ return !!(m && (m.reactions||[]).some(function(x){ return ACK_RE.test(x.name); })); };
  const procOf = function(m){
    if(!m) return '';
    const rs = (m.reactions||[]).filter(function(x){ return !ACK_RE.test(x.name); });
    for(let i = 0; i < rs.length; i++){ const us = (rs[i].users||[]).filter(function(u){ return u !== m.user; });
      for(let j = 0; j < us.length; j++){ const n = fsName(us[j]); if(n) return n; } }
    return '';
  };
  const linked = {}; Object.keys(all).forEach(function(k){ const x = all[k]; if(x && x.ch && x.ts) linked[x.ch+'|'+x.ts] = k; });
  // 284: 요청이 가리키는 글이 handover 기록에 없거나(지운 글·다른 채널 글) ✅ 가 없는데, 같은 요청의 handover 글에 ✅ 가 있으면 그 글로 옮김
  //  후보 = 같은 id 의 글 → 같은 종류 채널·같은 병원·장비·2시간 안의 글(다른 요청에 이미 묶인 글은 제외). loose = 지금 글이 기록에 없을 때(✅ 없는 글로도 옮김)
  const altMsg = function(id, r, loose){
    hId();
    const sk = slkSibKey_(r), kind = (r.kind === 'night' ? 'night' : 'cso');
    const cand = (hmap[id] || []).concat((sk && hsib[sk] || []).filter(function(x){ return x.k === kind && Math.abs(+x.ts - +r.ts) < 7200; }))
      .filter(function(x){ const o = linked[x.ch+'|'+x.ts]; return !(x.ch === r.ch && x.ts === r.ts) && (!o || o === id) && SLACK_CH[x.ch] && SLACK_CH[x.ch].type === 'req'; });
    const ok = cand.filter(function(x){ return hasAck(hist[x.ch+'|'+x.ts]); });
    return ok[0] || (loose ? cand[0] : null) || null;
  };
  // 307: 「Slack 글 붙여넣기」로 링크 없이 넣은 요청은 원래 글을 몰라 Slack 의 ✅ 가 반영되지 않았음(사용자 신고 2026-11-19) →
  //  같은 병원·장비(slkSibKey_)의 요청 채널 글 가운데 붙여넣기 전 24시간 ~ 뒤 10분 안이고 다른 요청에 묶이지 않은 글을 찾아 그 글로 연결.
  //  요청사항까지 같은 글을 먼저, 그다음 붙여넣은 시각에 가까운 글. 종류(CSO·CS쉐어링)가 다른 채널 글은 쓰지 않음
  const pasteMsg = function(r){
    hId();
    const sk = slkSibKey_(r); if(!sk) return null;
    const at = +r.at || 0, kind = r.src === 'night' ? 'night' : r.src === 'cso' ? 'cso' : '', nq = function(x){ return String(x||'').replace(/\s+/g,''); }, rq = nq(r.f && r.f.req);
    const cand = (hsib[sk] || []).filter(function(x){
      const ms = +x.ts*1000;
      return (!kind || x.k === kind) && SLACK_CH[x.ch] && SLACK_CH[x.ch].type === 'req' && !linked[x.ch+'|'+x.ts] && ms <= at + 6e5 && ms >= at - 864e5;
    }).map(function(x){
      const m = hist[x.ch+'|'+x.ts], f = m ? slkParse_(slkReqText_(m)) : null;
      return {ch:x.ch, ts:x.ts, same:(rq && f && nq(f.req) === rq) ? 1 : 0, d:Math.abs(+x.ts*1000 - at)};
    }).sort(function(a,b){ return (b.same - a.same) || (a.d - b.d); });
    return cand[0] || null;
  };
  // 281: 키는 해시라 시각 순서가 아님 — 예전 slice(-80) 은 요청이 80건을 넘으면 최근 요청을 빼먹어 ✅ 확인이 반영되지 않았음. 열린 요청을 최근 순으로 120건까지
  const ids = Object.keys(all).filter(function(id){ const r = all[id]; return r && (r.st !== 'done' || !r.doneBy || r.ackDone || r.thFin); })   // 339: 확인 완료·댓글 종료 건도 다음 댓글(방문 예정 등)을 읽음
    .sort(function(a,b){ return (+(all[b].rrAt||all[b].at)||0) - (+(all[a].rrAt||all[a].at)||0); }).slice(0,120);
  ids.forEach(function(id){
    const r = all[id]; if(!r || r.multi) return;
    if(r.kind === 'paste' && !r.ch && !r.ack && r.st !== 'done'){   // 307: 붙여넣은 요청 → Slack 원래 글 찾기
      const h = pasteMsg(r);
      if(h){ dbPatch_('talk/slack/req/'+id, {ch:h.ch, ts:h.ts, lr:null}); linked[h.ch+'|'+h.ts] = id; r.ch = h.ch; r.ts = h.ts; r.lr = null; }
      else return;   // 원래 글이 없으면 Slack 에 물어볼 것이 없음(예전에는 빈 채널로 스레드를 읽으려다 오류로 넘어갔음)
    }
    if(r.ch && SLACK_CH[r.ch] && !r.ack){
      const reqCh = SLACK_CH[r.ch].type === 'req', pm0 = hist[r.ch+'|'+r.ts];
      if(!reqCh || !hasAck(pm0)){
        const h = altMsg(id, r, !reqCh || !pm0);
        if(h){ dbPatch_('talk/slack/req/'+id, {ch:h.ch, ts:h.ts, lr:null}); delete linked[r.ch+'|'+r.ts]; linked[h.ch+'|'+h.ts] = id; r.ch = h.ch; r.ts = h.ts; r.lr = null; }
      }
    }
    const autoDone = r.st === 'done' && !r.doneBy;   // 210: v24~28 은 ✅ 를 「완료」로 잘못 봤음 — 사람이 완료하지 않은 것은 다시 맞춤
    if(r.st === 'done' && !autoDone && !r.ackDone && !r.thFin) return;
    const pm = hist[r.ch+'|'+r.ts];
    const lr = pm ? String(pm.latest_reply || '') : null;
    let msgs;
    if(pm && (!pm.reply_count || lr === String(r.lr || ''))) msgs = [pm];   // 답글이 그대로면 스레드는 안 읽음
    else { let j; try{ j = slackApi_('conversations.replies',{channel:r.ch, ts:r.ts, limit:50}); }catch(e){ return; } msgs = j.messages || []; }
    if(!msgs.length) return;
    const parent = msgs[0], patch = {}, th = {};
    if(lr !== null && lr !== String(r.lr || '')) patch.lr = lr || null;
    msgs.slice(1).forEach(function(m){
      const n = m.user ? slkPerson_(slkUser_(m.user, names)) : slkPerson_(String(m.username||'').replace(/\s*\(FS (?:포털|Portal)\)\s*$/,''));
      const k0 = slkKey_(m.ts), o0 = (r.th||{})[k0] || {};   // 370: 포털에서 보낸 답글의 Slack 주소(u)는 다시 읽어도 남김
      th[k0] = {n:n, t:slkClean_(m.text).slice(0,1500), at:Math.round(+m.ts*1000), p:/FS (?:포털|Portal)/.test(m.username||'')||null, u:o0.u||null};
    });
    // 339: 답글은 FS 명단에 있는 사람(엔지니어)의 것만 셈 — CSO·CS쉐어링 상담사 답글로 처리 중·담당이 되지 않게(338 반응과 같은 기준)
    const ths = Object.keys(th).sort().map(function(k){ return th[k]; }).filter(function(x){ return x.n && x.n !== r.by && inRoster(x.n); });
    // 339: 엔지니어 댓글 판단(사용자 결정 2026-12-07 B) — 가장 최근의 판단되는 댓글 하나만, 이미 반영한 댓글(thA)보다 새것일 때만
    //  done = 「전화 처리 완료·종료·해결」→ 완료 / plan = 「내일 방문 예정」→ 처리 중·방문 예정 / ack = 「확인했습니다」→ ✅ 확인과 같음(확인 완료)
    const dec = ths.map(function(x){ return {x:x, k:slkReplyKind_(x.t)}; }).filter(function(d){ return d.k; }).pop();
    const tDec = dec && dec.x.at > (+r.thA || 0) ? dec : null;
    if(Object.keys(th).length) patch.th = th;
    const rx = (parent.reactions||[]).map(function(x){ return x.name; });
    if(rx.length && rx.join(',') !== String(r.rx || '')) patch.rx = rx.join(',');
    if(autoDone){ patch.st = 'new'; patch.doneAt = null; }
    // 210: ✅(white_check_mark) = 담당·DP 가 「확인(접수)」했다는 뜻 (사용자 확인 2026-11-09). 완료는 포털 「완료」로만
    const ackR = (parent.reactions||[]).filter(function(x){ return ACK_RE.test(x.name); })[0];
    if(ackR && !r.ack){
      const uids = (ackR.users||[]).filter(function(u){ return u !== slkBotId_(); });
      const an = uids.length ? slkPerson_(slkUser_(uids[0], names)) : '';
      patch.ack = {n: an || '', at: Date.now()};
    }
    else if(!ackR && tDec && !r.ack) patch.ack = {n:tDec.x.n, at:tDec.x.at, th:1};
    // 266: ✅ 확인 = 「확인 완료」(사용자 결정 A — 전화 처리·방문 안 함이 많아 처리 중에 쌓였음). 현장 「이동」 글이 있는 방문 중 건은 그대로
    if(tDec && (r.st !== 'done' || autoDone || r.ackDone || r.thFin)){
      const x = tDec.x; patch.thA = x.at; if(!r.who && !patch.who){ patch.who = x.n; patch.whoAt = x.at; }
      if(tDec.k === 'done') slkThFin_(patch, x);
      else if(tDec.k === 'plan'){ patch.st = 'doing'; patch.doneAt = null; patch.doneBy = null; patch.ackDone = null; patch.thFin = null; patch.vp = {n:x.n, t:x.t.slice(0,300), at:x.at}; }
      else if(r.st === 'new' || autoDone || (r.st === 'doing' && !r.mv && !r.vp)) slkAckDone_(patch, r, x.n, x.at);
    }
    else if(ackR && (r.st === 'new' || autoDone || (r.st === 'doing' && !r.mv && !r.vp))){ const an = (patch.ack && patch.ack.n) || (r.ack && r.ack.n) || ''; if(!r.who && an){ patch.who = an; patch.whoAt = Date.now(); } slkAckDone_(patch, r, an, Date.now()); }
    else if(r.st === 'new' || autoDone){
      const rep = ths[0];
      const pn = rep ? '' : procOf(parent);   // 338: 엔지니어의 ✅ 아닌 반응 = 처리 중
      if(rep){ patch.st = 'doing'; patch.who = r.who || rep.n; patch.whoAt = rep.at; }
      else if(pn){ patch.st = 'doing'; if(!r.who){ patch.who = pn; patch.whoAt = Date.now(); } }
      else if(rx.indexOf('eyes') >= 0){ patch.st = 'doing'; }
    }
    if(Object.keys(patch).length) dbPatch_('talk/slack/req/'+id, patch);   // 바뀐 게 없으면 쓰지 않음
    if(patch.ack){ r.ack = patch.ack; try{ slkAckSiblings_(all, id, r, patch.ack); }catch(e){} }   // 282
  });
  // 295: 묶음 야간 인계 — 스레드 답글에 병원 이름(필요하면 장비)이 있으면 그 건만 「확인」. 봇·CS쉐어링 상담사(명단 밖 요청 채널 작성자) 답글은 빼고,
  //  「담당 아님·미확인」 같은 말이 있으면 건너뜀. 답글이 그대로면 스레드를 다시 읽지 않음(lr)
  try{
    const mb = {};
    Object.keys(all).forEach(function(id){ const r = all[id]; if(r && r.multi && r.ch && r.ts && SLACK_CH[r.ch] && (r.st !== 'done' || !r.doneBy)) (mb[r.ch+'|'+r.ts] = mb[r.ch+'|'+r.ts] || []).push(id); });
    const cso = slkCso_(), R = slkRoster_();
    Object.keys(mb).forEach(function(key){
      const pm = hist[key]; if(!pm || !pm.reply_count) return;
      const ids = mb[key], lr = String(pm.latest_reply || '');
      if(ids.every(function(id){ return String(all[id].lr || '') === lr; })) return;
      const ch = key.split('|')[0], ts = key.split('|')[1];
      let j; try{ j = slackApi_('conversations.replies',{channel:ch, ts:ts, limit:100}); }catch(e){ return; }
      const items = ids.filter(function(id){ return !all[id].ack; }).map(function(id){ const f = all[id].f || {}; return {id:id, hosp:f.hosp, eq:f.eq}; });
      const got = {};
      (j.messages || []).slice(1).forEach(function(m){
        if(m.bot_id || m.subtype === 'bot_message' || !m.user || m.user === slkBotId_() || (cso && cso[m.user])) return;
        const open = items.filter(function(it){ return !got[it.id]; }); if(!open.length) return;
        const nm = slkPerson_(slkUser_(m.user, names));
        if(!nm || !Object.keys(R).some(function(t){ return R[t] && Object.prototype.hasOwnProperty.call(R[t], nm); })) return;   // FS 명단에 있는 사람(엔지니어) 답글만
        slkMultiMatch_(open, slkClean_(m.text)).forEach(function(id){ got[id] = {n:nm, at:Math.round(+m.ts*1000)}; });
      });
      ids.forEach(function(id){
        const r = all[id], patch = {lr:lr || null}, a = got[id];
        if(a && a.n && !r.ack){
          patch.ack = {n:a.n, at:a.at, th:1};
          if(r.st === 'new' || (r.st === 'doing' && !r.mv) || (r.st === 'done' && !r.doneBy)){ if(!r.who){ patch.who = a.n; patch.whoAt = a.at; } slkAckDone_(patch, r, a.n, a.at); }
          r.ack = patch.ack;
        }
        dbPatch_('talk/slack/req/'+id, patch);
      });
    });
  }catch(e){ console.error('묶음 인계 확인', e); }
  // 286: 이미 ✅ 확인된 요청(282 배포 전에 확인된 것 포함)의 같은 병원·장비 요청도 맞춤 — 같은 CSO 글이 handover·#group-sysmex-talk 두 채널에서
  //  서로 다른 요청으로 들어오고(양식을 읽은 결과가 달라 id 가 다름) handover 쪽만 ✅ 된 경우. 확인 시각 + 10분 뒤에 온 요청(다음 날 새 건 등)은 그대로
  Object.keys(all).forEach(function(id){
    const r = all[id]; if(!r || !r.ack || r.ack.via || r.multi || Date.now() - (+r.ack.at || 0) > 2*864e5) return;
    try{ slkAckSiblings_(all, id, r, r.ack, (+r.ack.at || 0) + 10*60e3); }catch(e){}
  });
}
/* 213: Slack 이벤트(새 글·답글·반응)가 오면 바로 가져오기 — TAT 단축. 보낸 내용은 믿지 않고 「지금 확인하라」는 신호로만 씀
 *  (Apps Script 는 요청 머리글을 못 읽어 Slack 서명 확인이 안 되므로, 채널이 정해진 세 곳인지만 보고 실제 내용은 Slack API 로 다시 읽음).
 *  스크립트 속성 SLACK_VERIFY_TOKEN 이 있으면 이벤트의 token 과 같은지도 확인. 같은 종류는 5초에 한 번만 */
function slackEvent_(req){
  const vt = P_('SLACK_VERIFY_TOKEN'); if(vt && req.token !== vt) return {ok:false};
  if(!P_('SLACK_BOT_TOKEN')) return {ok:false};
  const ev = req.event || {}, ch = ev.channel || (ev.item && ev.item.channel) || '';
  if(!SLACK_CH[ch]) return {ok:true, skip:1};
  const isReact = /^reaction_/.test(ev.type || ''), isReply = ev.type === 'message' && ev.thread_ts && ev.thread_ts !== ev.ts;
  const kind = (isReact || isReply) ? 'sync' : 'new';
  const c = CacheService.getScriptCache();
  if(isReply && SLACK_CH[ch].pr) c.put('slkThrPend', '1', 600);   // 360: 스레드 답글 → 다음 분에 댓글 가져오기
  if(kind === 'sync' && SLACK_CH[ch].type !== 'req') return {ok:true, skip:1};   // 대화 채널의 반응은 옮기지 않음(답글은 위에서 다음 분에)
  if(kind === 'sync') c.put('slkSyncPend', '1', 600);   // 214: 이번에 못 하더라도 다음 1분 트리거가 반드시 맞춤
  if(!c.get('slkEvMark')){ c.put('slkEvMark', '1', 600); PropertiesService.getScriptProperties().setProperty('SLK_EV_AT', String(Date.now())); }   // 258: 이벤트가 오고 있음 → 시간 트리거는 5분마다만
  if(c.get('slkev:'+kind)) return {ok:true, dup:1};
  c.put('slkev:'+kind, '1', 5);
  if(kind === 'new') slackPull(false, {newOnly:true, wait:4000, ev:true});
  else slkEventSync_();
  return {ok:true};
}
function slkEventSync_(){
  const lock = LockService.getScriptLock(); if(!lock.tryLock(8000)) return;   // 잠금에 막히면 slkSyncPend 로 다음 1분에
  try{
    slkSync_({});
    CacheService.getScriptCache().remove('slkSyncPend');
    dbPatch_('talk/slack/meta', {ev:Date.now(), evs:Date.now()});
  }catch(e){ console.error(e); try{ dbPatch_('talk/slack/meta', {err:'확인 맞추기(이벤트): '+String(e.message||e).slice(0,150)}); }catch(e2){} }
  finally{ try{lock.releaseLock();}catch(e){} }
}
/* 200: #group-sysmex-talk 글 → 포털 대화방 (Slack → 포털 한쪽만, 사용자 결정 2026-11-06)
 *  작성자 이름을 명단과 맞춰 사무소방(있으면) 또는 팀방, 명단에 없거나 같은 이름이 둘 이상이면 전체방.
 *  키 = 's'+Slack ts 라 같은 글은 두 번 들어오지 않음. 알림(푸시)은 보내지 않음. Slack 에서 고치거나 지운 것·스레드 답글은 옮기지 않음 */
function slkRoomFor_(name, roster){
  const hits = [];
  Object.keys(roster||{}).forEach(function(team){ const g = roster[team]||{}; if(Object.prototype.hasOwnProperty.call(g, name)){ const v = g[name]; hits.push({team:team, office: typeof v === 'string' ? v : (v && v.o) || ''}); } });
  if(hits.length !== 1) return 'all';
  const p = hits[0], keys = Object.keys(ROOM_SCOPE);
  return keys.filter(function(k){ return ROOM_SCOPE[k][0] === p.team && ROOM_SCOPE[k][1] && ROOM_SCOPE[k][1] === p.office; })[0]
      || keys.filter(function(k){ return ROOM_SCOPE[k][0] === p.team && !ROOM_SCOPE[k][1]; })[0] || 'all';
}
/* 224: Slack 채널 ↔ 포털 채널 방 (사용자 결정 2026-11-09)
 *  - 세 채널의 맨 위 글 → 포털 채널 방(sk_cso·sk_night·sk_talk) + 해당 팀·사무소방 복사본(키 s{ts}t) — 235부터 알림도(slkPushFlush_)
 *  - 팀 정하기: 요청 채널 = @그룹 멘션(라벨이 있을 때) > 양식의 「인계 : FS …」 > 작성자 팀, group-sysmex-talk = 작성자 팀 > 멘션·양식
 *  - 명단에 없는 작성자(CSO 직원 등)이고 멘션·양식도 없으면 채널 방에만
 *  - 포털 채널 방에서 쓴 글은 slackSend_ 가 Slack 으로 보내고 같은 방식으로 저장 */
const SLK_GRP_ROOM = {fswest:'west',fseast:'east',fscentral:'central','fscentral-daejeon':'daejeon','fscentral-gwangju':'gwangju',fssouth:'south','fssouth-busan':'busan','fssouth-daegu':'daegu',fss:'fss',fsom:'fsom'};
function slkRoster_(){ if(!slkRoster_.v) slkRoster_.v = db_('talk/roster') || {}; return slkRoster_.v; }
function slkTeamRoom_(t, o){
  const T = 'FS ' + String(t).toUpperCase(), keys = Object.keys(ROOM_SCOPE);
  return (o && keys.filter(function(k){ return ROOM_SCOPE[k][0] === T && ROOM_SCOPE[k][1] === o; })[0])
      || keys.filter(function(k){ return ROOM_SCOPE[k][0] === T && !ROOM_SCOPE[k][1]; })[0] || '';
}
function slkTeamRooms_(raw, text, name, C){
  const grp = [], add = function(r){ if(r && grp.indexOf(r) < 0) grp.push(r); };
  let m; const re = /<!subteam\^[A-Z0-9]+\|@?([A-Za-z0-9._-]+)>/g;
  while((m = re.exec(String(raw||'')))) add(SLK_GRP_ROOM[m[1].toLowerCase()]);
  if(!grp.length){ const re2 = /인계\s*:\s*FS\s*(WEST|EAST|CENTRAL|SOUTH)\s*(대전|광주|부산|대구)?/gi; while((m = re2.exec(String(text||'')))) add(slkTeamRoom_(m[1], m[2])); }
  const au = slkRoomFor_(name, slkRoster_()), author = au === 'all' ? '' : au;
  if(C.type === 'chan') return [];   // 353: 채널 방만 — 팀·사무소방에 복사하지 않음
  if(C.type === 'req') return grp.length ? grp : (author ? [author] : (C.k === 'night' ? slkNightRooms_(raw, text) : []));
  return author ? [author] : grp;
}
/* 237: CS쉐어링(주말·야간) 지역 배정 — 사용자 결정: 서울·경기·강원·제주·인천은 EAST·WEST·FSS 공동 대응, 그 밖은 지방 팀. 멘션된 담당자의 팀이 우선, 없으면 기관명 (지역).
 * slkNightRegion_ 은 index.html 의 slkNightRegion 과 글자 그대로 같아야 함(tests/night_region.js) */
function slkNightRegion_(a){ a = String(a||'');
  if(/^(서울|경기|강원|제주|인천|목동)/.test(a)) return 'ew';
  if(/(대전|세종|충남|충북|충청|청주|전북|전남|전라|광주)/.test(a)) return 'central';
  if(/(부산|대구|울산|경남|경북|경상|포항)/.test(a)) return 'south';
  return ''; }
function slkNightRooms_(raw, text){
  const rooms = [], add = function(r){ if(r && r !== 'all' && rooms.indexOf(r) < 0) rooms.push(r); };
  let m; const re = /<@[A-Z0-9]+\|([^>]*)>/g, ros = slkRoster_();
  const PAIR = {daejeon:'central', gwangju:'central', busan:'south', daegu:'south'};   // 대전·광주, 부산·대구는 함께 처리(사용자 결정) → 팀 방
  while((m = re.exec(String(raw||'')))){ const r = slkRoomFor_(slkPerson_(m[1]), ros); add(PAIR[r] || r); }   // 담당자 멘션 = 담당 팀이 우선
  if(rooms.length) return rooms;
  const re2 = /기\s*관\s*명[^:：\n]*[:：][^\n]*\(([^)\n]{1,10})\)\s*$/gm;
  while((m = re2.exec(String(text||'')))){ const g = slkNightRegion_(m[1]); if(g === 'ew'){ add('east'); add('west'); add('fss'); } else if(g) add(g); }
  return rooms;
}
/* 227: 글 머리말(첫 ==== 줄 위)이나 그룹 멘션 라벨에 적힌 FS 팀 — CSO 가 「… FS WEST 로 전달」처럼 다시 넘긴 글 */
function slkHeadTeam_(raw, text){
  let m; const re = /<!subteam\^[A-Z0-9]+\|@?([A-Za-z0-9._-]+)>/g;
  while((m = re.exec(String(raw||'')))){ const r = SLK_GRP_ROOM[m[1].toLowerCase()]; if(r && ROOM_SCOPE[r] && /^FS /.test(ROOM_SCOPE[r][0])) return ROOM_SCOPE[r][0]; }
  const t = String(text||''), parts = t.split(/\n\s*={5,}\s*(?:\n|$)/);
  if(parts.length < 2) return '';
  const h = /인계\s*:\s*FS\s*(WEST|EAST|CENTRAL|SOUTH)/i.exec(parts[0]) || /(?:^|[^A-Za-z])FS\s*(WEST|EAST|CENTRAL|SOUTH)(?![A-Za-z])/i.exec(parts[0]);
  return h ? 'FS ' + h[1].toUpperCase() : '';
}
/* 229: 글이 Slack 글 주소(permalink) 하나뿐이면 — 「CS쉐어링 전화접수 인계사항」 워크플로처럼 — 그 글 내용을 펼쳐 보여 줌 (사용자 지적 「주소로만 나옴」) */
const SLK_LINK_RE = /^<?https:\/\/[\w.-]+\.slack\.com\/archives\/(C[A-Z0-9]+)\/p(\d{10})(\d{6})(?:\?([^\s>|]*))?(?:\|[^>]*)?>?$/;
function slkExpandLink_(m, text){
  const mm = SLK_LINK_RE.exec(String(text||'').trim()); if(!mm) return text;
  const lch = mm[1], lts = mm[2]+'.'+mm[3], th = /thread_ts=(\d+\.\d+)/.exec(mm[4]||'');
  let body = '';
  ((m && m.attachments) || []).some(function(a){ const x = a.text || a.fallback || ''; if(x){ body = slkClean_(x); return true; } return false; });
  if(!body){
    try{
      const j = th ? slackApi_('conversations.replies', {channel:lch, ts:th[1], limit:200})
                   : slackApi_('conversations.history', {channel:lch, latest:lts, inclusive:'true', limit:1});
      const o = (j.messages||[]).filter(function(x){ return x.ts === lts; })[0];
      if(o) body = slkClean_(String(o.text||''));
    }catch(e){ console.error(e); }
  }
  if(!body) return text;
  const cn = (SLACK_CH[lch] && SLACK_CH[lch].name) || 'Slack';
  return '↪ #'+cn+' 글\n'+body;
}
/* 324: CSO 완료 글 = 양식에 「<완료 : 이름>」(f.cso)이 있고 FS 팀으로 넘기지 않은 것(f.team 이 FS… 가 아님) — 요청함에서 제외(사용자 결정 2026-12-04) */
function slkCsoDone_(f){ return !!(f && f.cso && !/^FS/i.test(String(f.team||''))); }
/* 324: 한 번 — 321 로 요청함에 들어온 CSO 완료 글(최근 14일, Slack 에서 읽은 것)을 요청함에서 지움. 누가 담당을 잡은 것은 그대로 둠(진행 중일 수 있음).
 *  Slack 원래 글·채널 방 글은 그대로(요청함 기록만 지움) */
function slkCsoClean324_(){
  const all = dbQuery_('talk/slack/req','orderBy="at"&startAt='+(Date.now()-14*864e5)) || {}, upd = {}; let n = 0;
  Object.keys(all).forEach(function(id){ const r = all[id]; if(!r || r.kind === 'paste' || r.who || !slkCsoDone_(r.f)) return; upd['slack/req/'+id] = null; n++; });
  if(n) dbTalk_(upd);
  return n;
}
function slkMentionFix377_(){   // 377 한 번 — 이미 저장된(정리된) 글의 <@U…> 를 @이름으로. 이름을 못 찾은 것은 그대로 둠. 바꾼 글 수를 돌려줌
  const RE = /<@([UW][A-Z0-9]+)>/g, has = function(t){ return typeof t === 'string' && /<@[UW][A-Z0-9]+>/.test(t); };
  const fix = function(t){ slkNameMentions_(t); return String(t).replace(RE, function(s, u){ return SLK_NM[u] ? '@'+SLK_NM[u] : s; }); };
  const walk = function(o, path, upd){ let hit = false; Object.keys(o||{}).forEach(function(k){ const v = o[k];   // 글 안의 모든 문자열(본문·스레드 답글 slk.th[].t·요청 칸)
    if(has(v)){ const t = fix(v); if(t !== v){ upd[path+'/'+k] = t; hit = true; } } else if(v && typeof v === 'object' && walk(v, path+'/'+k, upd)) hit = true; }); return hit; };
  let n = 0;
  const rooms = Object.keys(ROOM_SCOPE).concat(Object.keys(SLACK_CH).map(function(c){ return SLACK_CH[c].pr; }).filter(Boolean));
  rooms.filter(function(r, i){ return rooms.indexOf(r) === i; }).forEach(function(room){
    const all = dbQuery_('talk/msgs/'+room,'orderBy="$key"&startAt="s"&endAt="s~"') || {}, upd = {};
    Object.keys(all).forEach(function(k){ const v = all[k]; if(v && v.uid === 'slack' && typeof v === 'object' && walk(v, 'msgs/'+room+'/'+k, upd)) n++; });   // Slack 에서 옮긴 글만(사람 글은 그대로)
    dbTalk_(upd);
  });
  const reqs = dbQuery_('talk/slack/req','orderBy="at"&startAt='+(Date.now()-60*864e5)) || {}, up2 = {};
  Object.keys(reqs).forEach(function(id){ if(reqs[id] && typeof reqs[id] === 'object' && walk(reqs[id], 'slack/req/'+id, up2)) n++; });
  dbTalk_(up2);
  return n;
}
function slkDedup232_(){   // 한 번 — 팀 방에 두 번 들어간 같은 Slack 글(같은 사람·같은 내용·15분 안) 중 나중 것을 지움
  let n = 0;
  Object.keys(ROOM_SCOPE).forEach(function(room){
    const all = dbQuery_('talk/msgs/'+room,'orderBy="$key"&startAt="s"&endAt="s~"') || {}, seen = {};
    Object.keys(all).filter(function(k){ return all[k] && all[k].uid === 'slack' && /t$/.test(k); })
      .sort(function(a,b){ return (+all[a].ts||0)-(+all[b].ts||0); })
      .forEach(function(k){ const v = all[k], h = (v.name||'')+'|'+String(v.text||'').replace(/\s+/g,'');
        if(seen[h] && (+v.ts||0) - seen[h] < 15*60*1000){ dbDelete_('talk/msgs/'+room+'/'+k); n++; } else seen[h] = +v.ts||0; });
  });
  return n;
}
function slkMerge287_(){   // 한 번 — 같은 CSO 글이 handover·#group-sysmex-talk 두 채널에서 두 요청으로 생긴 것 정리: handover 쪽을 남기고 talk 쪽 지움
  const all = dbQuery_('talk/slack/req','orderBy="at"&startAt='+(Date.now()-7*864e5)) || {};
  const isReq = function(r){ return SLACK_CH[r.ch] && SLACK_CH[r.ch].type === 'req'; };
  let n = 0;
  Object.keys(all).forEach(function(k){
    const r = all[k]; if(!r || r.multi || r.kind !== 'cso' || !r.ch || isReq(r) || /^p_/.test(k)) return;   // talk 채널 글로 만든 CSO 요청만
    if(r.fin || r.mv || r.doneBy && !(r.ack && r.ack.via) && !r.ackDone) return;   // 현장 글·관리자 완료로 진행된 것은 그대로
    const sk = slkSibKey_(r); if(!sk) return;
    const keep = Object.keys(all).filter(function(x){ const o = all[x]; return o && x !== k && !o.multi && o.kind === 'cso' && isReq(o) && slkSibKey_(o) === sk && Math.abs((+o.at||0) - (+r.at||0)) <= 15*60000; })[0];
    if(!keep) return;
    if(r.rr && !all[keep].rr) dbPatch_('talk/slack/req/'+keep, {rr:r.rr, rrAt:r.rrAt||null});
    dbDelete_('talk/slack/req/'+k); delete all[k]; n++;
  });
  return n;
}
function slkReqDedup233_(){   // 한 번 — 같은 Slack 글(ts)로 두 건 생긴 요청 정리: 진행한 것(담당·확인·처리 중·완료)을 남기고, 없으면 먼저 만든 것
  const all = dbQuery_('talk/slack/req','orderBy="at"&startAt='+(Date.now()-5*864e5)) || {}, by = {};
  Object.keys(all).forEach(function(k){ const r = all[k]; if(!r || !r.ts || r.multi || /^p_/.test(k)) return; (by[r.ch+'|'+r.ts] = by[r.ch+'|'+r.ts] || []).push(k); });
  let n = 0;
  Object.keys(by).forEach(function(g){ const ks = by[g]; if(ks.length < 2) return;
    const score = function(k){ const r = all[k]; return (r.st !== 'new' ? 4 : 0) + (r.who ? 2 : 0) + (r.ack ? 1 : 0); };
    ks.sort(function(a,b){ return score(b) - score(a) || (all[a].at||0) - (all[b].at||0); });
    ks.slice(1).forEach(function(k){ dbDelete_('talk/slack/req/'+k); n++; });
  });
  return n;
}
function slkLinkFix229_(){   // 한 번 — 이미 들어온 주소만 있는 글을 펼침
  let n = 0;
  ['sk_talk','sk_cso','sk_night','sk_crm'].forEach(function(room){
    const all = dbQuery_('talk/msgs/'+room,'orderBy="$key"&startAt="s"&endAt="s~"') || {};
    Object.keys(all).forEach(function(k){
      const v = all[k]; if(!v || v.uid !== 'slack' || !SLK_LINK_RE.test(String(v.text||'').trim())) return;
      const t = slkExpandLink_(null, v.text); if(t !== v.text){ dbPatch_('talk/msgs/'+room+'/'+k, {text:String(t).slice(0,4000)}); n++; }
    });
  });
  return n;
}
/* 235: Slack 글(채널 방·팀 방 복사본·포털에서 Slack 으로 보낸 글)도 알림 — 사용자 지적 「알람을 켰던 방에 알람이 안 울림」.
 *  화면의 알림 켬/끔(index.html isMuted·defOff)과 같은 기준: 방에 끔(true)이면 안 보냄, 우리 팀·사무소·Slack 채널 방은 기본 켬,
 *  다른 팀·사무소 방은 관리자가 직접 켠(false) 경우만. 같은 글이 채널 방·팀 방 둘 다면 한 번만(팀 방 이름으로).
 *  한 번 돌 때 새 글이 여럿이면 기기마다 한 번(「새 글 n건」) — 하루 UrlFetch 한도를 아끼려고. 15분 넘은 글(처음 채우기·다시 보기)은 안 보냄.
 *  하루 보낸 수가 SLK_PUSH_MAX 를 넘으면 Slack 채널 방만 해당되는 알림은 건너뜀(팀 방 알림은 계속). */
var SLK_PUSHQ = [];
const SLK_PUSH_MAX = 6000;
function roomPushOk_(u, id, room, mute, admins){
  const m = (mute[id] || {})[room];
  if(m === true) return false;
  return roomPushAud_(room, u, id, mute, admins);
}
/* 312: 관리자가 포털에서 정하는 대화방 설정 talk/roomcfg/{방} = {n 이름, d 설명, t {팀:true} 볼 수 있는 팀, x 숨김, o 순서, c 만든 시각}.
 * t 가 있으면 그 팀만(규칙과 같음), 없으면 예전 고정 규칙(ROOM_SCOPE). 새 방 id = r_xxxx. 한 번 실행 동안 한 번만 읽는다 */
var ROOMCFG_ = null;
function roomCfg_(){ if(ROOMCFG_ === null){ try{ ROOMCFG_ = db_('talk/roomcfg') || {}; }catch(e){ ROOMCFG_ = {}; } } return ROOMCFG_; }
function roomKnown_(room){ if(ROOM_NAME[room]) return true; const c = /^r_[a-z0-9]{4,16}$/.test(room) ? roomCfg_()[room] : null; return !!(c && c.t); }
function roomName_(room){ const c = roomCfg_()[room]; return (c && c.n) || ROOM_NAME[room] || room; }
/* 알림 대상: 'on' 기본 켬 · 'opt' 방에서 직접 켠 사람만 · 'no' 안 보냄(관리자가 직접 켠 것만). 화면 roomAud 와 같은 기준 */
function roomAud_(room, u){
  const c = roomCfg_()[room], sc = ROOM_SCOPE[room];
  if(c && c.t){
    if(c.x === true || c.t[u.team] !== true) return 'no';
    if(sc && (sc[0] !== u.team || (sc[1] && u.office !== sc[1]))) return 'opt';   // 원래 그 팀·사무소가 아니면 직접 켠 사람만(311 과 같은 방식)
    return 'on';
  }
  if(!sc) return /^r_/.test(room) ? 'no' : 'on';         // Slack 채널 방·공지 등 = 기본 켬
  if(u.team !== sc[0]) return 'no';
  return (!sc[1] || u.office === sc[1]) ? 'on' : 'opt';
}
function roomPushAud_(room, u, id, mute, admins){
  const a = roomAud_(room, u); if(a === 'on') return true;
  const m = (mute[id] || {})[room];
  return m === false && (a === 'opt' || admins[id] === true);
}
/* 277: 미확인 요청 알림(사용자 요청 「안 맡은 요청 경고」) — 새 요청인데 ✅ 확인·담당이 없고 요청(재요청이면 재요청) 뒤 30분이 지나면
 * 그 요청 팀(화면 slkTeams 와 같은 판정)의 팀장(명단 lead)에게 한 번 알림, 팀을 모르면 관리자에게.
 * 한국 시간 07~21시에만 보냄(밤에 지난 것은 아침 7시에), 요청 뒤 24시간 넘은 것은 보내지 않음. 보낸 표시 req/{id}/esc = 기다리기 시작한 시각(재요청이면 다시 보냄) */
var SLK_ESC_MIN = 30;
function slkEscTeams_(r){
  const f = r.f || {};
  if(f.team){ let t = String(f.team).toUpperCase().replace(/^(FS\s+(?:WEST|EAST|CENTRAL|SOUTH))\b.*/,'$1'); if(/^FS(OM|S)$/.test(t)) t += ' TEAM'; return [t]; }
  const ros = slkRoster_();
  if(r.mention){ const tk = Object.keys(ros).filter(function(k){ return ros[k] && Object.prototype.hasOwnProperty.call(ros[k], r.mention); })[0]; if(tk) return [String(tk).toUpperCase()]; }
  if((r.kind === 'paste' ? r.src : r.kind) !== 'night') return [];
  const a = f.area || ((/\(([^)]+)\)\s*$/.exec(f.hosp||'') || [])[1]) || '', g = slkNightRegion_(a);
  return g === 'ew' ? ['FS EAST','FS WEST','FSS TEAM'] : g === 'central' ? ['FS CENTRAL'] : g === 'south' ? ['FS SOUTH'] : [];
}
function slkEscalate_(nowMs){
  const now = nowMs || Date.now(), hr = +Utilities.formatDate(new Date(now), 'Asia/Seoul', 'H');
  if(hr < 7 || hr > 21) return null;
  const all = dbQuery_('talk/slack/req','orderBy="at"&startAt='+(now - 24*3600e3)) || {};
  const due = Object.keys(all).map(function(id){ return Object.assign({id:id}, all[id]); }).filter(function(r){
    const w = +(r.rrAt || r.at) || 0;
    return r.f && r.st === 'new' && !r.ack && !r.who && w && now - w >= SLK_ESC_MIN*60000 && now - w < 24*3600e3 && +r.esc !== w; });
  if(!due.length) return null;
  const users = db_('talk/users') || {}, tokens = db_('talk/tokens') || {}, mute = db_('talk/mute') || {}, admins = db_('talk/admins') || {}, ros = slkRoster_();
  const leadOf = function(team){ const k = Object.keys(ros).filter(function(x){ return String(x).toUpperCase() === team; })[0]; const T = k ? ros[k] : {};
    return Object.keys(T || {}).filter(function(n){ return T[n] && T[n].lead; }).map(function(n){ return k + '_' + n; }); };
  const per = {};   // 받을 사람(팀_이름) → 요청들
  due.forEach(function(r){
    let ppl = []; slkEscTeams_(r).forEach(function(t){ ppl = ppl.concat(leadOf(t)); });
    if(!ppl.length) Object.keys(admins).forEach(function(id){ const u = users[id]; if(admins[id] === true && u && u.status === 'approved') ppl.push(u.team + '_' + u.name); });
    ppl.forEach(function(p){ (per[p] = per[p] || []).push(r); });
  });
  const targets = [];
  Object.keys(users).forEach(function(id){
    const u = users[id]; if(!u || u.status !== 'approved' || (mute[id] && mute[id]._all)) return;
    const L = per[u.team + '_' + u.name]; if(!L) return;
    const t = tokens[id] || {};
    const first = L[0], f = first.f || {}, mins = Math.floor((now - (+(first.rrAt || first.at)))/60000);
    const title = L.length === 1 ? '⏱ ' + mins + '분째 아무도 확인 안 한 요청' : '⏱ 아무도 확인 안 한 요청 ' + L.length + '건';
    const body = [f.hosp, f.eq].filter(Boolean).join(' · ') + (f.req ? ' — ' + String(f.req).replace(/\s+/g,' ').slice(0,80) : '') + (L.length > 1 ? ' 외 ' + (L.length-1) + '건' : '');
    const rid = L.length === 1 ? String(first.id || '') : '';   // 371: 한 건이면 알림을 누르면 그 요청 상세로
    Object.keys(t).forEach(function(k){ if(t[k] && t[k].token) targets.push({uid:id, key:k, token:t[k].token, title:title, body:body, req:rid}); });
  });
  const groups = {}; targets.forEach(function(x){ const g = x.req + '\u0001' + x.title + '\u0001' + x.body; (groups[g] = groups[g] || []).push(x); });
  let sent = 0;
  Object.keys(groups).forEach(function(g){ const L = groups[g]; sent += send_(L, L[0].title, L[0].body, APP_URL + '#req', 'slk-late', L[0].req ? {room:'_req', req:L[0].req} : {room:'_req'}); });
  const up = {}; due.forEach(function(r){ up['slack/req/' + r.id + '/esc'] = +(r.rrAt || r.at); });
  dbTalk_(up);
  return {at:now, reqs:due.length, people:Object.keys(per).length, devices:targets.length, sent:sent};
}
/* 336: group-sysmex-talk(그룹톡) 알림을 팀별로 — 사용자 요청 「그룹톡 알람도 팀별로, 미지정은 다같이」.
 * 글의 팀 = 팀·사무소방 복사본을 정하는 slkTeamRooms_ 결과의 팀(slk.tm). 끈 팀 = talk/mute/{uid}/sk_talk~{팀} = true.
 * 글의 팀이 모두 꺼져 있으면 채널 방 알림 안 보냄. 팀이 없는 글(미지정)은 채널 방을 켠 사람 모두에게. 화면 sktOff 와 같은 기준 */
const SKT_PFX = 'sk_talk~';
function slkTeamsOf_(rooms){ const out = []; (rooms||[]).forEach(function(r){ const t = ROOM_SCOPE[r] && ROOM_SCOPE[r][0]; if(t && out.indexOf(t) < 0) out.push(t); }); return out; }
function sktOff_(tm, mu){ return !!(tm && tm.length && mu) && tm.every(function(t){ return mu[SKT_PFX + t] === true; }); }
function slkPushFlush_(q){
  q = (q || []).filter(function(p){ return p && p.rooms && p.rooms.length && +p.at > Date.now() - 15*60*1000; });
  if(!q.length) return null;
  const users = db_('talk/users') || {}, tokens = db_('talk/tokens') || {}, mute = db_('talk/mute') || {}, admins = db_('talk/admins') || {};
  const props = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyyMMdd');
  const dv = String(props.getProperty('SLK_PUSH_DAY') || '').split('|'), used = dv[0] === day ? +dv[1] || 0 : 0, over = used >= SLK_PUSH_MAX;
  const byTitle = {}, targets = []; let skipped = 0;
  Object.keys(users).forEach(function(id){
    const u = users[id];
    if(!u || u.status !== 'approved' || (mute[id] && mute[id]._all)) return;
    const t = tokens[id] || {}, tk = Object.keys(t).filter(function(k){ return t[k] && t[k].token; });
    if(!tk.length) return;
    const pk = u.team + '_' + u.name, hits = [];
    q.forEach(function(p){
      if(p.by === pk || (!p.by && p.name === u.name)) return;           // 쓴 사람 본인(다른 기기 포함)에게는 안 보냄
      const ok = p.rooms.filter(function(r){ return roomPushOk_(u, id, r, mute, admins) && !(r === 'sk_talk' && sktOff_(p.tm, mute[id])); });
      if(!ok.length) return;
      const team = ok.filter(function(r){ return ROOM_SCOPE[r]; })[0];
      if(!team && over){ skipped++; return; }
      hits.push({p:p, room:team || ok[0]});
    });
    if(!hits.length) return;
    const last = hits[hits.length-1];
    const rl = ROOM_NAME[last.room] || last.room;   // 341: 한 건이면 이름이 먼저 — 「김○○ · Slack · group-sysmex-talk」
    const title = hits.length === 1 ? last.p.name + ' · ' + rl + (/^sk_/.test(last.room) ? '' : ' (Slack)') : 'Slack 새 글 ' + hits.length + '건 · ' + rl;
    const body = (hits.length === 1 ? '' : last.p.name + ': ') + String(last.p.text || '').replace(/\s+/g,' ').slice(0,140);
    const mk = last.p.k ? (last.room === last.p.rooms[0] ? last.p.k : last.p.k + 't') : '';   // 371: 알림을 누르면 그 글로
    tk.forEach(function(k){ targets.push({uid:id, key:k, token:t[k].token, title:title, body:body, room:last.room, m:mk}); });
  });
  // 받는 기기마다 제목·내용이 달라 방 단위로 묶어 보냄
  const groups = {};
  targets.forEach(function(x){ const g = x.room + '\u0001' + x.m + '\u0001' + x.title + '\u0001' + x.body; (groups[g] = groups[g] || []).push(x); });
  let sent = 0;
  Object.keys(groups).forEach(function(g){ const L = groups[g], x = L[0];
    sent += send_(L, x.title, x.body, APP_URL + '#room-' + encodeURIComponent(x.room), 'room-' + x.room, x.m ? {room:x.room, m:x.m} : {room:x.room}); });
  props.setProperty('SLK_PUSH_DAY', day + '|' + (used + targets.length));
  return {at:Date.now(), posts:q.length, devices:targets.length, sent:sent, skipped:skipped, day:used + targets.length};
}
/* 261: 한꺼번에 많이 올라올 때 DB 호출 줄이기 — slackPull 이 글을 처리하는 동안(SLK_BATCH)은 채널 방·팀 방 글과 #group-sysmex-talk 기록(feed)을
 * 모아 두었다가 100건마다·채널 끝에서 `talk` 에 멀티패스 PATCH 한 번으로 씀. 실패하면 경로별 PUT 으로 다시 쓰고, 그래도 안 되면 읽은 시각을 넘기지 않아 다음 분에 다시 처리 */
var SLK_BATCH = null;
var SLK_REQC = null;   // 261: 한 번 도는 동안 요청 목록(현장 「이동/마칩니다」 판정용) 한 번만 읽기 — 요청을 쓰면 비움
function dbTalk_(updates){   // 'talk' 기준 상대 경로 → 값(null = 삭제)
  const ks = Object.keys(updates); if(!ks.length) return;
  const one = function(k){ if(updates[k] === null) dbDelete_('talk/'+k); else dbPut_('talk/'+k, updates[k]); };
  if(ks.length === 1){ one(ks[0]); return; }
  try{ dbPatch_('talk', updates); }
  catch(e){ console.error('멀티패스(talk) 실패 — 경로별로 다시 씀: '+String(e.message||e).slice(0,120)); ks.forEach(one); }
}
function slkBatchSet_(path, v, ck){   // path = 'talk' 기준 상대 경로
  if(!SLK_BATCH){ const u = {}; u[path] = v; dbTalk_(u); return; }
  SLK_BATCH.upd[path] = v; (ck||[]).forEach(function(c){ SLK_BATCH.ck.push(c); });
  if(Object.keys(SLK_BATCH.upd).length >= 100) slkBatchFlush_();
}
function slkBatchFlush_(){
  const b = SLK_BATCH; if(!b || !Object.keys(b.upd).length) return !(b && b.failed);
  const upd = b.upd, ck = b.ck; b.upd = {}; b.ck = [];
  try{ dbTalk_(upd); return true; }
  catch(e){   // 쓰지 못한 글의 팀 방 중복 방지 표시를 지워야 다시 처리할 때 복사본이 만들어짐
    const c = CacheService.getScriptCache(); ck.forEach(function(k){ try{ c.remove(k); }catch(e2){} });
    b.failed = true; b.err = String(e.message||e).slice(0,160); console.error(e); return false;
  }
}
/* 260-B: 여러 방에 같은 글을 쓸 때 요청 한 번으로(Firebase 멀티패스 PATCH — 전부 쓰이거나 전부 안 쓰임). 실패하면 경로별로 다시 씀
 * updates 키 = 'talk/msgs' 아래 상대 경로('방/글키') */
function dbMsgs_(updates){
  const ks = Object.keys(updates); if(!ks.length) return;
  if(ks.length === 1){ dbPut_('talk/msgs/'+ks[0], updates[ks[0]]); return; }
  try{ dbPatch_('talk/msgs', updates); }
  catch(e){ console.error('멀티패스 실패 — 경로별로 다시 씀: '+String(e.message||e).slice(0,120)); ks.forEach(function(k){ dbPut_('talk/msgs/'+k, updates[k]); }); }
}
function slkMsgWrite_(upd, cks){
  if(!SLK_BATCH){ dbMsgs_(upd); return; }
  Object.keys(upd).forEach(function(k){ SLK_BATCH.upd['msgs/'+k] = upd[k]; }); (cks||[]).forEach(function(c){ SLK_BATCH.ck.push(c); });
  if(Object.keys(SLK_BATCH.upd).length >= 100) slkBatchFlush_();
}
function slkToChan_(m, raw, text, name, at, ch, C, opt){
  if(!C.pr) return;
  text = slkExpandLink_(m, text);
  // 359: 사진은 드라이브 「FS Talk 첨부」로 받아 말풍선에 보이고(slk.img), 그 밖의 파일만 「첨부 n개 — Slack 에서 보기」
  const imgs = []; let others = 0;
  (m.files||[]).forEach(function(f){
    if(!f || f.mode === 'tombstone') return;
    if(slkIsImg_(f)){ let im = null; try{ im = slkImgOf_(f, C); }catch(e){ console.error(e); } if(im){ if(imgs.length < 10) imgs.push(im); return; } }
    others++;
  });
  const t = (text + (others ? (text ? '\n' : '') + '(첨부 ' + others + '개 — Slack 에서 보기)' : '')).trim();
  if(!t && !imgs.length) return;
  const key = 's'+slkKey_(m.ts), v = {uid:'slack', name:(name||'Slack').slice(0,40), text:t.slice(0,4000), ts:at, slk:{ch:ch, ts:m.ts, cn:C.name}};
  if(imgs.length) v.slk.img = imgs;
  const trs = slkTeamRooms_(raw, text, name, C), tm = slkTeamsOf_(trs);
  if(tm.length) v.slk.tm = tm;   // 336: 글의 팀(그룹톡 팀별 알림)
  const upd = {}; upd[C.pr+'/'+key] = v;
  const pq = (opt && opt.noTeam) ? null : {rooms:[C.pr], name:v.name, text:t, at:at, tm:tm, k:key};   // 371: k = 채널 방 글 키(팀 방 복사본은 k+'t') — 알림을 누르면 그 글로
  if(opt && opt.noTeam){ slkMsgWrite_(upd, []); return; }
  SLK_PUSHQ.push(pq);
  // 232: CSO 가 같은 글을 handover 와 group-sysmex-talk 에 같이 올리면 팀 방에 두 번 들어가던 것 → 같은 사람·같은 내용은 15분 안에 한 번만
  const cache = CacheService.getScriptCache(), hsh = slkHash_((name||'')+'|'+String(text||'').replace(/\s+/g,'')), cks = [];
  trs.forEach(function(r){
    const ck = 'slkdup:'+r+':'+hsh; if(cache.get(ck)) return; cache.put(ck, '1', 900); cks.push(ck);
    upd[r+'/'+key+'t'] = v; pq.rooms.push(r);
  });
  slkMsgWrite_(upd, cks);   // 채널 방 + 팀 방 복사본(글이 많으면 여러 글을 한 번에)   // 팀 방 복사본 키 = 채널 방 키 + 't'(포털 화면은 글 키가 겹치면 하나만 보임)
}
/* 포털 채널 방에서 쓴 글 → Slack 채널(「이름 (FS Portal)」) + 포털 채널 방·팀 방에 저장. 승인된 직원 누구나(사용자 결정) */
function slackSend_(req){
  const uid = verifyUser_(String(req.idToken||'')); if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const me = db_('talk/users/'+uid) || {};
  if(me.status !== 'approved') return {ok:false,err:'승인된 사용자가 아닙니다',ver:NOTIFY_VER};
  const room = String(req.room||''), ch = Object.keys(SLACK_CH).filter(function(c){ return SLACK_CH[c].pr === room; })[0];
  if(!ch) return {ok:false,err:'bad room',ver:NOTIFY_VER};
  const text = String(req.text||'').replace(/\r/g,'').trim().slice(0,3000);
  if(!text) return {ok:false,err:'내용이 비었습니다',ver:NOTIFY_VER};
  if(!P_('SLACK_BOT_TOKEN')) return {ok:false,err:'Slack 연결 전입니다',ver:NOTIFY_VER};
  const cache = CacheService.getScriptCache(); if(cache.get('slks:'+uid)) return {ok:false,err:'잠시 후 다시 보내 주세요',ver:NOTIFY_VER};
  cache.put('slks:'+uid, '1', 2);
  const C = SLACK_CH[ch], name = String(me.name||'').slice(0,20);
  const esc = text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  let j;
  try{ j = slackApi_('chat.postMessage', {channel:ch, text:esc, username:name+' (FS Portal)', unfurl_links:false}, true); }
  catch(e){ console.error(e); return {ok:false, err:slkErrText_(String(e.message||e), C), ver:NOTIFY_VER}; }   // 357: 서버 오류 대신 원인을 알려 줌
  if(!j || !j.ts) return {ok:false,err:'Slack 전송 실패',ver:NOTIFY_VER};
  const now = Date.now(), key = 's'+slkKey_(j.ts);
  const v = {uid:uid, name:name, text:text.slice(0,4000), ts:now, slk:{ch:ch, ts:j.ts, cn:C.name, out:true}};
  const trs = slkTeamRooms_(text, text, name, C), tm = slkTeamsOf_(trs);
  if(tm.length) v.slk.tm = tm;   // 336
  const upd = {}; upd[room+'/'+key] = v;
  const rooms = [room];
  trs.forEach(function(r){ upd[r+'/'+key+'t'] = v; rooms.push(r); });
  dbMsgs_(upd);
  if(C.type === 'feed'){ try{ slkFieldHint_(text, name, now); }catch(e){ console.error(e); } }
  try{ slkPushFlush_([{rooms:rooms, name:name, text:text, at:now, by:me.team+'_'+me.name, tm:tm, k:key}]); }catch(e){ console.error(e); }   // 235
  return {ok:true, ts:j.ts, rooms:rooms, ver:NOTIFY_VER};   // 256: 복사된 방도 알려 줌
}
/* 224: 한 번 — 222 때 CS 방·전체방에 들어간 Slack 글을 채널 방으로 옮김(CS 방은 포털 전용으로 되돌림) */
function slkMig224_(){
  let moved = 0;
  ['cs','all'].forEach(function(src){
    const all = dbQuery_('talk/msgs/'+src,'orderBy="$key"&startAt="s"&endAt="s~"') || {};
    Object.keys(all).forEach(function(k){
      const v = all[k]; if(!v || v.uid !== 'slack' || !v.slk) return;
      const C = SLACK_CH[v.slk.ch]; const to = (C && C.pr) || 'sk_talk';
      dbPut_('talk/msgs/'+to+'/'+k, v); dbDelete_('talk/msgs/'+src+'/'+k); moved++;
    });
  });
  // 200 때 팀·사무소방에 넣은 Slack 글 키(s{ts})는 채널 방 키와 같아 화면에서 겹침 → 팀 방 복사본 키(s{ts}t)로 바꿈
  Object.keys(ROOM_SCOPE).forEach(function(room){
    const all = dbQuery_('talk/msgs/'+room,'orderBy="$key"&startAt="s"&endAt="s~"') || {};
    Object.keys(all).forEach(function(k){
      const v = all[k]; if(!v || v.uid !== 'slack' || !v.slk || v.pt || /t$/.test(k)) return;   // 317: 부품 출고 글(FSOM 팀방, 키 s{ts}p)은 그대로
      dbPut_('talk/msgs/'+room+'/'+k+'t', v); dbDelete_('talk/msgs/'+room+'/'+k); moved++;
    });
  });
  return moved;
}
function slkCso_(){ if(!slkCso_.v) slkCso_.v = db_('talk/slack/cso') || {}; return slkCso_.v; }
/* 222: CSO 직원 알아보기 — 요청 채널에 글을 쓴 사람 중 포털 명단에 이름이 없는 사람. Slack 사용자 id 로 DB talk/slack/cso/{id} 에만(실명은 저장소에 두지 않음) */
function slkMarkCso_(m, name){
  if(!m.user || !name || !/^[A-Z0-9]+$/.test(m.user)) return;
  const R = slkRoster_();
  if(Object.keys(R).some(function(t){ return R[t] && Object.prototype.hasOwnProperty.call(R[t], name); })) return;   // 명단에 있는 사람(엔지니어)은 아님
  const c = slkCso_(); if(c[m.user] && c[m.user].n === name) return;
  c[m.user] = {n:String(name).slice(0,40), at:Date.now()};
  dbPut_('talk/slack/cso/'+m.user, c[m.user]);
}
/* 359: Slack 글의 사진 → 드라이브 「FS Talk 첨부」(사용자 결정 2026-12-15 「사진만 · 줄인 사진」).
 *  Slack 이 만든 미리보기(긴 변 1024px, 장당 0.2MB 안팎)를 받음 — 원본은 받지 않음. 앱에 files:read 권한이 있어야 함.
 *  같은 Slack 파일은 한 번만 받음(talk/slack/imgs/{파일 id} = 드라이브 정보). 한 번 도는 동안 최대 20장·60초.
 *  드라이브 공유 = 포털 첨부와 같이 「링크가 있으면 보기」(Slack 로그인 보호가 사라짐 — 사용자 확인) */
let SLK_IMG = null;
function slkImgState_(){ if(!SLK_IMG){ SLK_IMG = {n:0, ok:0, cap:20, t0:Date.now(), map:null, off:false, err:'', chk:false, noperm:0};
    // 373: files:read 권한이 없다고 확인되면 6시간 동안은 사진 받기를 시도하지 않음(매번 실패·오류 줄이 뜨던 것) — 그 뒤 한 번 다시 확인
    try{ const np = +PropertiesService.getScriptProperties().getProperty('SLK_IMG_NOPERM') || 0; if(np && Date.now() - np < 6*3600e3){ SLK_IMG.off = true; SLK_IMG.noperm = np; } }catch(e){} }
  return SLK_IMG; }
function slkIsImg_(f){ return /^image\//.test(String(f && f.mimetype || '')) && !/svg/.test(String(f.mimetype||'')); }
function slkFid_(f){ return String(f && f.id || '').replace(/[^A-Za-z0-9]/g,'').slice(0,40); }
function slkImgMap_(){ const st = slkImgState_(); if(!st.map){ try{ st.map = db_('talk/slack/imgs') || {}; }catch(e){ st.map = {}; } } return st.map; }
function slkImgOf_(f, C){
  const st = slkImgState_(), key = slkFid_(f); if(!key) return null;
  const map = slkImgMap_(), had = map[key];
  if(had) return had.x ? null : had;
  if(st.off || st.n >= st.cap || Date.now() - st.t0 > 60000) return null;
  let url = '', w = +f.original_w || 0, h = +f.original_h || 0;
  [['thumb_1024','thumb_1024_w','thumb_1024_h'],['thumb_960','thumb_960_w','thumb_960_h'],['thumb_800','thumb_800_w','thumb_800_h'],['thumb_720','thumb_720_w','thumb_720_h'],['thumb_480','thumb_480_w','thumb_480_h']].some(function(c){
    if(!f[c[0]]) return false; url = f[c[0]]; w = +f[c[1]] || w; h = +f[c[2]] || h; return true; });
  if(!url && f.url_private && (+f.size || 0) <= 3*1024*1024) url = f.url_private;   // 작은 사진(미리보기가 없는 것)은 원본
  if(!url) return null;
  st.n++;
  const r = UF_.fetch(url, {headers:{Authorization:'Bearer '+P_('SLACK_BOT_TOKEN')}, muteHttpExceptions:true, followRedirects:true});
  const hd = r.getHeaders() || {}, ct = String(hd['Content-Type'] || hd['content-type'] || '').split(';')[0].trim();
  if(r.getResponseCode() !== 200 || !/^image\//.test(ct)){
    // 권한이 없으면 Slack 이 로그인 화면(HTML)을 돌려줌 — files.info 로 한 번 확인해 권한 문제면 멈추고, 아니면 이 파일만 건너뜀
    if(!st.chk){ st.chk = true; try{ slackApi_('files.info', {file:f.id}); }catch(e){ const em = String(e.message||e);
      if(/missing_scope|not_allowed|no_permission|invalid_auth/.test(em)){ st.off = true; st.noperm = Date.now(); try{ PropertiesService.getScriptProperties().setProperty('SLK_IMG_NOPERM', String(st.noperm)); }catch(e2){} return null;   /* 373: 오류가 아니라 안내로(meta.imgOff) */ } } }
    map[key] = {x:Date.now()}; try{ dbPut_('talk/slack/imgs/'+key, map[key]); }catch(e){}
    return null;
  }
  const blob = r.getBlob(), size = blob.getBytes().length;
  if(size > 10*1024*1024) return null;
  const name = String(f.name || f.title || 'slack_image').replace(/[\\\/:*?"<>|]/g,'_').slice(0,120);
  const month = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM');
  const file = subFolder_(rootFolder_(UPLOAD_FOLDER), month).createFile(blob.setName(name));
  file.setDescription('FS Talk · Slack #' + (C && C.name || '') + ' 사진');
  try{ file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }catch(e){ file.setTrashed(true); throw e; }
  const v = {id:file.getId(), name:name, mime:ct, size:size};
  if(w && h){ v.w = Math.round(w); v.h = Math.round(h); }
  map[key] = v; st.ok++; if(st.ok === 1){ try{ PropertiesService.getScriptProperties().deleteProperty('SLK_IMG_NOPERM'); }catch(e){} }
  try{ dbPut_('talk/slack/imgs/'+key, v); }catch(e){ console.error(e); }
  return v;
}
/* 359: 채널 방만 있는 채널(NEW CRM 오류 개선)의 지난 글 사진 — 최신 글부터 거슬러 올라가며 사진 있는 글만 다시 씀.
 *  어디까지 했는지 = 스크립트 속성 SLK_IMG_CUR_{채널}(그 글보다 오래된 글부터 이어서), 다 하면 SLK_IMG_DONE_{채널}.
 *  한 번에 사진 15장·Slack 기록 3쪽까지, slackPull 에서 4분에 한 번만(외부 호출 하루 한도) */
function slkImgBackfill_(ch, C, names, props, PR){
  const st = slkImgState_(), capWas = st.cap; st.cap = Math.min(st.cap, st.n + 15);
  let latest = PR['SLK_IMG_CUR_'+ch] || '', done = false, failed = false;
  const own = !SLK_BATCH; if(own){ SLK_BATCH = {upd:{}, ck:[], failed:false, err:''}; SLK_REQC = null; }
  try{
    let page = 0;
    outer: while(page++ < 3){
      const prm = {channel:ch, limit:100}; if(latest) prm.latest = latest;
      const j = slackApi_('conversations.history', prm), ms = j.messages || [];
      for(let i = 0; i < ms.length; i++){
        const m = ms[i];
        const okType = !m.subtype || ['bot_message','thread_broadcast','file_share'].indexOf(m.subtype) >= 0;
        const im = okType && !(m.bot_id && m.username && /FS (?:포털|Portal)/.test(m.username)) ? (m.files||[]).filter(function(f){ return f && f.mode !== 'tombstone' && slkIsImg_(f); }) : [];
        if(im.length){
          const map = slkImgMap_(), need = im.filter(function(f){ return !map[slkFid_(f)]; }).length;
          if(need && (st.off || st.n + need > st.cap || Date.now() - st.t0 > 90000)) break outer;
          const who = slkPerson_(m.user ? slkUser_(m.user, names) : (m.username || (m.bot_profile && m.bot_profile.name) || ''));
          slkToChan_(m, String(m.text||''), slkClean_(String(m.text||'')), who, Math.round(+m.ts*1000), ch, C, {noTeam:true});
          if(m.reply_count){ if(SLK_BATCH) slkBatchFlush_(); try{ slkThreadOne_(ch, C, m, names); }catch(e){ console.error(e); } }   // 360: 글을 다시 쓰면 댓글이 지워지므로 바로 다시 붙임
          if(st.off) break outer;
        }
        latest = m.ts;
      }
      if(!j.has_more || !ms.length){ done = true; break; }
    }
    if(own){ slkBatchFlush_(); failed = SLK_BATCH.failed; }
  }finally{ st.cap = capWas; if(own){ SLK_BATCH = null; SLK_REQC = null; } }
  if(failed) return false;
  if(latest) props.setProperty('SLK_IMG_CUR_'+ch, String(latest));
  return done && !st.off;
}
/* 364: 지난 사진 다시 받기(사용자 요청 「기존의 사진도 다운받아야 함」) — files:read 권한이 없던 동안 사진이 「(첨부 n개 — Slack 에서 보기)」로만
 *  들어온 포털 글(원글)과 댓글(slk.th)을 Slack 에서 다시 읽어 사진을 드라이브로 받고 그 자리에 붙임. 채널마다 오래된 글부터,
 *  어디까지 = 스크립트 속성 SLK_IMGFIX_{채널}(포털 글 시각 ms), 끝 = SLK_IMGFIX_DONE_{채널}. 한 번에 글 20개·사진은 slkImgOf_ 한도(20장·60초).
 *  권한이 아직 없으면(첫 사진에서 off) 어디까지를 넘기지 않고 멈춤 → 권한을 받은 뒤 처음부터 다시. 팀·사무소방 복사본(s{ts}t)에도 같이 씀. */
const SLK_ATT_RE = /\n?\(첨부 (\d+)개 — Slack 에서 보기\)$/;
function slkImgRepair_(names, props, PR){
  const st = slkImgState_(); let fixed = 0, seen = 0;
  const chs = Object.keys(SLACK_CH).filter(function(ch){ return SLACK_CH[ch].pr && !PR['SLK_IMGFIX_DONE_'+ch]; });
  for(let c = 0; c < chs.length; c++){
    const ch = chs[c], C = SLACK_CH[ch];
    let cur = +PR['SLK_IMGFIX_'+ch] || 0;
    const v = dbQuery_('talk/msgs/'+encodeURIComponent(C.pr), 'orderBy=%22ts%22&startAt='+(cur+1)+'&limitToFirst=100') || {};
    const L = Object.keys(v).map(function(k){ return {k:k, m:v[k]}; }).filter(function(x){ return x.m && +x.m.ts; }).sort(function(a, b){ return +a.m.ts - +b.m.ts; });
    let stop = false;
    for(let i = 0; i < L.length; i++){
      const k = L[i].k, m = L[i].m, s = m.slk || {};
      const postAtt = s.ch && s.ts && SLK_ATT_RE.test(String(m.text||''));
      const thAtt = s.ch && s.ts && Array.isArray(s.th) && s.th.some(function(t){ return SLK_ATT_RE.test(String(t.t||'')); });
      if(postAtt || thAtt){
        if(seen >= 20 || st.off || st.n + 6 > st.cap || Date.now() - st.t0 > 60000){ stop = true; break; }
        seen++;
        let pm = null;
        try{ const j = slackApi_('conversations.history', {channel:s.ch, latest:s.ts, oldest:s.ts, inclusive:true, limit:1}); pm = (j.messages||[]).filter(function(x){ return x.ts === s.ts; })[0] || null; }
        catch(e){ console.error('지난 사진 '+ch+' '+s.ts+': '+e); }
        if(pm && postAtt){
          const map = slkImgMap_(), imgs = []; let others = 0, pend = false;
          (pm.files||[]).forEach(function(f){
            if(!f || f.mode === 'tombstone') return;
            if(slkIsImg_(f)){ let im = null; try{ im = slkImgOf_(f, C); }catch(e){ console.error(e); } if(im){ if(imgs.length < 10) imgs.push(im); return; } if(!map[slkFid_(f)]) pend = true; }
            others++;
          });
          if(pend){ stop = true; break; }   // 권한 없음·한도 → 이 글부터 다음에
          if(imgs.length){
            const t = String(m.text||'').replace(SLK_ATT_RE, '') + (others ? '\n(첨부 ' + others + '개 — Slack 에서 보기)' : '');
            const rooms = [[C.pr, k]];
            if(C.type !== 'chan'){
              const who = slkPerson_(pm.user ? slkUser_(pm.user, names) : (pm.username || (pm.bot_profile && pm.bot_profile.name) || ''));
              const raw = String(pm.text||''), text = C.type === 'req' ? slkReqText_(pm) : slkClean_(raw);
              try{ slkTeamRooms_(raw, text, who, C).forEach(function(r){ rooms.push([r, 's'+slkKey_(pm.ts)+'t']); }); }catch(e){}
            }
            const upd = {};
            rooms.forEach(function(rk, i){
              if(i && !db_('talk/msgs/'+rk[0]+'/'+rk[1]+'/ts')) return;
              upd['msgs/'+rk[0]+'/'+rk[1]+'/slk/img'] = imgs;
              upd['msgs/'+rk[0]+'/'+rk[1]+'/text'] = t.trim().slice(0,4000);
            });
            dbTalk_(upd); fixed++;
          }
        }
        if(pm && thAtt && pm.reply_count){ try{ slkThreadOne_(ch, C, pm, names); }catch(e){ console.error(e); } if(st.off){ stop = true; break; } }
      }
      cur = +m.ts;
    }
    if(cur) props.setProperty('SLK_IMGFIX_'+ch, String(cur));
    if(stop) break;
    if(L.length < 100) props.setProperty('SLK_IMGFIX_DONE_'+ch, '1');
  }
  return fixed;
}
/* 360: Slack 스레드 답글(댓글) → 포털 채널 방 글 아래에 표시(사용자 요청 「댓글도 모두 표시」·「해당 건에 대한 대답이 표기되어야 함」).
 *  원글의 slk.th = [{n,t,at,ts,img?}](최근 100개), slk.thn = 답글 수. 채널 방 글과 팀·사무소방 복사본(있는 것만)에 같이 씀.
 *  답글 수·마지막 답글 시각이 바뀐 글만 conversations.replies 로 읽음(기억 = talk/slack/thr/{채널}/{글키} = latest_reply).
 *  최근 14일 원글은 5분마다(이벤트로 답글이 오면 다음 분), 채널 방만 있는 채널(NEW CRM)은 지난 글 전부를 처음 한 번 조금씩 채움. */
const SLK_THR_DAYS = 14, SLK_THR_MAX = 100;
function slkThreadOne_(ch, C, pm, names){
  let j; try{ j = slackApi_('conversations.replies', {channel:ch, ts:pm.ts, limit:200}); }catch(e){ return false; }
  const out = [];
  (j.messages||[]).forEach(function(m){
    if(m.ts === pm.ts) return;
    if(m.subtype && ['bot_message','thread_broadcast','file_share'].indexOf(m.subtype) < 0) return;
    const who = slkPerson_(m.user ? slkUser_(m.user, names) : (m.username || (m.bot_profile && m.bot_profile.name) || ''));
    const imgs = []; let others = 0;
    (m.files||[]).forEach(function(f){
      if(!f || f.mode === 'tombstone') return;
      if(slkIsImg_(f)){ let im = null; try{ im = slkImgOf_(f, C); }catch(e){ console.error(e); } if(im){ if(imgs.length < 6) imgs.push(im); return; } }
      others++;
    });
    const text = slkClean_(String(m.text||''));
    const t = (text + (others ? (text ? '\n' : '') + '(첨부 ' + others + '개 — Slack 에서 보기)' : '')).trim();
    if(!t && !imgs.length) return;
    const r = {n:(who||'Slack').slice(0,40), t:t.slice(0,1500), at:Math.round(+m.ts*1000), ts:m.ts};
    if(imgs.length) r.img = imgs;
    out.push(r);
  });
  out.sort(function(a, b){ return +a.ts - +b.ts; });
  const th = out.slice(-SLK_THR_MAX), key = 's'+slkKey_(pm.ts);
  // 원글이 포털에 있는 방에만 씀(없는 자리에 쓰면 빈 글이 생김)
  const rooms = [C.pr];
  if(C.type !== 'chan'){
    const who = slkPerson_(pm.user ? slkUser_(pm.user, names) : (pm.username || (pm.bot_profile && pm.bot_profile.name) || ''));
    const raw = String(pm.text||''), text = C.type === 'req' ? slkReqText_(pm) : slkClean_(raw);
    try{ slkTeamRooms_(raw, text, who, C).forEach(function(r){ rooms.push(r); }); }catch(e){}
  }
  const upd = {};
  rooms.forEach(function(r, i){
    const k = i ? key+'t' : key;
    if(!db_('talk/msgs/'+r+'/'+k+'/ts')) return;
    upd['msgs/'+r+'/'+k+'/slk/th'] = th.length ? th : null;
    upd['msgs/'+r+'/'+k+'/slk/thn'] = out.length || null;
  });
  upd['slack/thr/'+ch+'/'+slkKey_(pm.ts)] = String(pm.latest_reply || pm.ts);
  if(Object.keys(upd).length) dbTalk_(upd);
  return true;
}
/* 최근 원글 중 답글이 바뀐 것만(한 번에 30개). 돌려줌 = 읽은 스레드 수 */
function slkThreadSync_(names, since, cap){
  let n = 0; const all = db_('talk/slack/thr') || {};   // 기억은 한 번에 읽음
  Object.keys(SLACK_CH).forEach(function(ch){
    const C = SLACK_CH[ch]; if(!C.pr) return;
    const seen = all[ch] || {};
    let cursor = '', page = 0; const parents = [];
    do{
      const prm = {channel:ch, oldest:String(since/1000), limit:200}; if(cursor) prm.cursor = cursor;
      let j; try{ j = slackApi_('conversations.history', prm); }catch(e){ return; }
      (j.messages||[]).forEach(function(m){ if(m.reply_count && String(seen[slkKey_(m.ts)]||'') !== String(m.latest_reply||m.ts)) parents.push(m); });
      cursor = j.response_metadata && j.response_metadata.next_cursor || '';
    }while(cursor && ++page < 3);
    parents.sort(function(a, b){ return +b.latest_reply - +a.latest_reply; });
    parents.forEach(function(pm){ if(n >= (cap||30)) return; if(slkThreadOne_(ch, C, pm, names)) n++; });
  });
  return n;
}
/* NEW CRM 처럼 지난 글 전부를 채운 채널 — 지난 답글도 한 번 채움(최신 글부터 거슬러, 한 번에 25 스레드).
 *  어디까지 = SLK_THR_CUR_{채널}, 끝 = SLK_THR_DONE_{채널} */
function slkThreadBackfill_(ch, C, names, props, PR){
  let latest = PR['SLK_THR_CUR_'+ch] || '', n = 0, done = false;
  const seen = db_('talk/slack/thr/'+ch) || {};
  for(let page = 0; page < 5; page++){
    const prm = {channel:ch, limit:100}; if(latest) prm.latest = latest;
    const j = slackApi_('conversations.history', prm), ms = j.messages || [];
    let stop = false;
    for(let i = 0; i < ms.length; i++){
      const m = ms[i];
      if(m.reply_count && String(seen[slkKey_(m.ts)]||'') !== String(m.latest_reply||m.ts)){
        if(n >= 25){ stop = true; break; }
        if(!slkThreadOne_(ch, C, m, names)){ stop = true; break; }
        n++;
      }
      latest = m.ts;
    }
    if(stop) break;
    if(!j.has_more || !ms.length){ done = true; break; }
  }
  if(latest) props.setProperty('SLK_THR_CUR_'+ch, String(latest));
  return done;
}
function slkChanBackfill_(ch, C, names, since, o){
  o = o || {};
  const maxPage = o.pages || 3, t0 = Date.now(), own = !SLK_BATCH;
  if(own && o.pages){ SLK_BATCH = {upd:{}, ck:[], failed:false, err:''}; SLK_REQC = null; }   // 356: 지난 글이 많을 때 100건씩 한 번에 씀
  let cursor = '', page = 0, done = true;
  try{
  do{
    if(o.budget && Date.now() - t0 > o.budget){ done = false; break; }   // 시간이 모자라면 다음 실행에 처음부터 다시(같은 글은 같은 자리에 덮어씀)
    const prm = {channel:ch, limit:200}; if(since) prm.oldest = String(since/1000); if(cursor) prm.cursor = cursor;
    const j = slackApi_('conversations.history', prm);
    (j.messages||[]).forEach(function(m){
      if(m.subtype && ['bot_message','thread_broadcast','file_share'].indexOf(m.subtype) < 0) return;
      if(m.bot_id && m.username && /FS (?:포털|Portal)/.test(m.username)) return;
      const who = slkPerson_(m.user ? slkUser_(m.user, names) : (m.username || (m.bot_profile && m.bot_profile.name) || ''));
      if(C.type === 'req') slkMarkCso_(m, who);
      slkToChan_(m, String(m.text||''), slkClean_(String(m.text||'')), who, Math.round(+m.ts*1000), ch, C, {noTeam:true});
    });
    cursor = j.response_metadata && j.response_metadata.next_cursor || '';
  }while(cursor && ++page < maxPage);
  if(cursor && page >= maxPage) done = false;
  if(own && SLK_BATCH){ slkBatchFlush_(); if(SLK_BATCH.failed) done = false; }
  }finally{ if(own && o.pages){ SLK_BATCH = null; SLK_REQC = null; } }
  return done;
}
/* 현장 마무리 보고(「○○병원 마칩니다」)에 열린 요청의 기관명이 있으면 요청에 표시 — 자동으로 닫지는 않음 */
/* 215: 현장 글(#group-sysmex-talk)의 기관명이 열린 요청과 맞으면 (사용자 결정 2026-11-09)
 *  「○○ 이동합니다」 = 방문 중(mv), 「○○ 마칩니다/마쳤/마치고/마무리/종료/완료」 = 완료(fin + st done, autoFin).
 *  한 글에 병원이 여럿이면 병원 이름 바로 뒤에 먼저 나오는 말로 판단(「A 마치고 B 이동합니다」 → A 완료·B 방문 중)
 *  258(사용자 지적 2026-11-11 「이동한 게 아님」): ①이동은 글쓴이가 그 요청의 담당·확인한 사람일 때만 방문 중으로 표시(새 요청 담당 자동 지정 없음)
 *  ②병원 이름 근처에 이전설치·서비스 대기·평가·교육 같은 용건이 있고 요청 글에는 없으면 요청과 무관한 이동·마침이라 건너뜀
 *  ③「경로변경·취소」 글이면 같은 사람이 앞서 이동한 다른 요청의 방문 중 표시를 지움 */
const SLK_FIN_RE = /마칩니다|마쳤|마치고|마침|마무리|종료|완료/;
const SLK_MOVE_RE = /이동/;
const SLK_CHANGE_RE = /경로(?:를)?변경|행선지(?:를)?변경|목적지(?:를)?변경|일정변경|취소/;
const SLK_PURPOSE_RE = /이전설치|이설|설치|서비스대기|대기|평가|데모|교육|회의|연수/;
function slkSameName_(a, b){ const n = function(x){ return slkPerson_(x).replace(/\s+/g,''); }; const x = n(a), y = n(b); return !!x && !!y && x === y; }
function slkIsOwner_(r, who){ return slkSameName_(r.who, who) || !!(r.ack && slkSameName_(r.ack.n, who)); }
/* 기관명 근처(앞 10자 ~ 이동·마침 말까지)에 요청과 무관한 용건이 있고 요청 글에는 그 말이 없으면 그 말을 돌려줌 */
function slkFieldPurpose_(flat, hosp, r){
  const h = String(hosp||'').replace(/\s+/g,'').replace(/^(의료법인|재단법인|학교법인)/,'');
  let i = flat.indexOf(h), L = h.length;
  if(i < 0 && h.length >= 6){ i = flat.indexOf(h.slice(0,4)); L = 4; }
  if(i < 0) return '';
  const rest = flat.slice(i + L), e = rest.search(new RegExp(SLK_FIN_RE.source + '|' + SLK_MOVE_RE.source));
  const seg = flat.slice(Math.max(0, i - 10), i + L + (e < 0 ? rest.length : e));
  const m = SLK_PURPOSE_RE.exec(seg); if(!m) return '';
  const req = (String(r.t||'') + (r.f ? Object.keys(r.f).map(function(k){ return r.f[k]; }).join(' ') : '')).replace(/\s+/g,'');
  return req.indexOf(m[0]) >= 0 ? '' : m[0];
}
/* 266: 한 번 — 처리 중인데 ✅ 확인이 있고 방문 중(이동 글) 표시가 없는 요청(최근 21일)을 「확인 완료」로. 확인 뒤 재요청이 붙은 건은 그대로 */
function slkAckDone266_(){
  const all = dbQuery_('talk/slack/req','orderBy="at"&startAt='+(Date.now()-21*864e5)) || {}; const up = {};
  Object.keys(all).forEach(function(id){ const r = all[id]; if(!r || r.st !== 'doing' || !r.ack || r.mv) return; if(+r.rrAt > +(r.ack.at||0)) return;
    up[id+'/st'] = 'done'; up[id+'/doneAt'] = +r.ack.at || Date.now(); up[id+'/doneBy'] = r.ack.n || r.who || 'Slack'; up[id+'/ackDone'] = true; });
  if(Object.keys(up).length) dbPatch_('talk/slack/req', up);
  return Object.keys(up).length/4;
}
/* 266: 확인하면 완료 — 방문 중(현장 「이동」 글)이 아니면 st=done·ackDone. 나중에 담당이 「이동」 글을 쓰면 다시 방문 중, 「마칩니다」면 방문 완료 */
/* 282: 같은 건이 CSO·CS쉐어링 두 채널로 들어와 요청이 두 줄일 때 — 한쪽을 ✅ 확인하면 24시간 안의 같은 병원·장비 열린 요청도 함께 확인(사용자 결정 2026-11-12)
 *  병원·장비 이름은 띄어쓰기·괄호(지역) 무시로 비교. 묶음 야간 인계(multi)·이미 확인된 것·방문 중은 건드리지 않음(방문 중은 slkAckDone_ 가 그대로 둠) */
/* 295: 묶음 야간 인계(CS쉐어링 글 하나에 접수 여러 건) — 스레드 답글에 병원 이름이 있으면 그 건만 확인(사용자 결정 2026-11-16).
 *  묶음 글의 ✅ 반응은 어느 건 확인인지 알 수 없어 그대로 반영하지 않음. 순수 함수(시험 tests/slack_multi_ack.js) */
const SLK_GENERIC_RE = /^(의료재단|재단|법인|병원|의원|센터|의료원|요양병원|대학교|대학병원|검진센터|건강검진|진단검사|검사실|진단검사의학과|내과|외과|소아과|산부인과|정형외과|확인|확인했습니다|확인합니다|감사합니다|연락|연락드림|방문|방문예정|회신|통화|오전|오후|내일|오늘|월요일|화요일|수요일|목요일|금요일|토요일|일요일)$/;
const SLK_NOTME_RE = /담당\s*(?:이\s*)?아(?:님|니)|제\s*(?:건|담당)\s*아(?:님|니)|확인\s*(?:전|못)|미확인|오접수|잘못\s*(?:온|들어)/;
const SLK_SHORT_NO_RE = /^(서울|경기|인천|강원|충북|충남|대전|세종|전북|전남|광주|경북|경남|대구|부산|울산|제주|병원|의원|확인|오늘|내일|오전|오후|방문|연락|통화|회신|장비|점검|수리|에러|알람|부품|교체|담당|고객|현장|이동|도착|완료|처리|문의|요청|접수|인계|전달|예정|다시|지금|바로|먼저|감사|수고)$/;
function slkHospCore_(h){
  return String(h||'').replace(/\([^)]*\)|（[^）]*）/g,'')
    .replace(/^\s*(?:\(?\s*(?:사|재|의)\s*\)|의료법인|재단법인|사단법인|학교법인|사회복지법인)\s*/,'')
    .replace(/[\s\-_.·,]/g,'');
}
function slkEqKey_(e){ const m = /[A-Za-z]{1,6}\s*-?\s*\d{2,5}/.exec(String(e||'')); return m ? m[0].replace(/[\s\-]/g,'').toUpperCase() : ''; }
function slkMultiMatch_(items, text){
  const t = String(text||''); if(!t.trim() || SLK_NOTME_RE.test(t)) return [];
  const tn = t.replace(/[\s\-_.·,]/g,''), tu = tn.toUpperCase();
  const toks = (t.match(/[가-힣A-Za-z0-9]{2,}/g)||[]).map(function(w){ return w.replace(/(?:에서|으로|이랑|하고|님|은|는|이|가|을|를|에|의|도|건|로|와|과)$/,''); })
    .filter(function(w){ return w.length >= 3 && /[가-힣]/.test(w) && !SLK_GENERIC_RE.test(w); });
  // 병원 이름 전체가 답글에 있으면 그 건. 이름 일부(3자 이상 낱말)는 그 낱말이 한 병원에만 맞을 때만(「테스트」처럼 여러 병원에 걸리면 버림)
  const core = {}; (items||[]).forEach(function(it){ core[it.id] = slkHospCore_(it.hosp); });
  const ok = {};
  (items||[]).forEach(function(it){ const c = core[it.id]; if(c.length >= 2 && tn.indexOf(c) >= 0) ok[it.id] = 1; });
  toks.forEach(function(w){
    const m = (items||[]).filter(function(it){ return core[it.id].length >= 3 && core[it.id].indexOf(w) >= 0; });
    const cores = {}; m.forEach(function(it){ cores[core[it.id]] = 1; });
    if(m.length && Object.keys(cores).length === 1) m.forEach(function(it){ ok[it.id] = 1; });
  });
  let hit = (items||[]).filter(function(it){ return ok[it.id]; });
  if(!hit.length){   // 두 글자 줄임말(「삼광」 등)은 병원 이름 앞부분과 같고 한 건만 맞을 때만
    const t2 = (t.match(/[가-힣]{2,}/g)||[]).map(function(w){ return w.replace(/(?:에서|으로|님|은|는|이|가|을|를|에|의|도|건|로)$/,''); })
      .filter(function(w){ return w.length === 2 && !SLK_GENERIC_RE.test(w) && !SLK_SHORT_NO_RE.test(w); });
    const h2 = (items||[]).filter(function(it){ const c = slkHospCore_(it.hosp); return c.length >= 3 && t2.some(function(w){ return c.indexOf(w) === 0; }); });
    if(h2.length === 1) hit = h2;
  }
  if(hit.length > 1){   // 같은 글에 같은 병원이 여러 건이면 답글에 적은 장비로 좁힘(장비를 안 적었으면 모두)
    const byEq = hit.filter(function(it){ const k = slkEqKey_(it.eq); return k && tu.indexOf(k) >= 0; });
    if(byEq.length) hit = byEq;
  }
  return hit.map(function(it){ return it.id; });
}
const SLK_SUM_RE = /CS\s*쉐어링\s*전화\s*접수\s*(?:\d+\s*차\s*)?인계\s*사항/;
/* 296: 묶음 인계 한 건과 같은 병원·장비(slkSibKey_)의 기존 요청 — 요약 글보다 24시간 앞 ~ 10분 뒤, 묶음 요청(multi)·요약으로 만든 요청은 제외 */
function slkSumSibling_(f, at, ts){
  const sk = slkSibKey_({f:f}); if(!sk) return '';
  const near = dbQuery_('talk/slack/req','orderBy="at"&startAt='+(at-24*3600e3)+'&endAt='+(at+10*60e3)) || {};
  const c = Object.keys(near).filter(function(k){ const o = near[k]; return o && !o.multi && !o.sumOnly && o.ts !== ts && slkSibKey_(o) === sk; })
    .sort(function(a,b){ return (+near[b].at||0) - (+near[a].at||0); });
  return c[0] || '';
}
/* 296: 한 번 — 이미 생긴 열린 묶음 요청 중 같은 병원·장비의 개별 요청이 있는 것은 「인계 요약」으로 완료하고 그 요청에 요약 표시 */
function slkSum296_(){
  const all = dbQuery_('talk/slack/req','orderBy="at"&startAt='+(Date.now()-7*864e5)) || {};
  let n = 0;
  Object.keys(all).forEach(function(id){
    const r = all[id]; if(!r || !r.multi || r.st === 'done' || r.ack) return;
    const sib = slkSumSibling_(r.f || {}, +r.at || 0, r.ts); if(!sib) return;
    dbPatch_('talk/slack/req/'+sib, {sum:{ch:r.ch, ts:r.ts, at:+r.at||0}});
    dbPatch_('talk/slack/req/'+id, {st:'done', doneAt:Date.now(), doneBy:'인계 요약', sumOf:sib});
    n++;
  });
  return n;
}
/* 297: 한 번 — 묶음 인계로 만든 열린 요청(id night_n…)은 모두 「인계 요약」으로 완료(맞는 개별 요청이 있으면 그 요청에 요약 표시) */
function slkSum297_(){
  const all = dbQuery_('talk/slack/req','orderBy="at"&startAt='+(Date.now()-14*864e5)) || {};
  let n = 0;
  Object.keys(all).forEach(function(id){
    const r = all[id]; if(!r || !/^night_n/.test(id) || r.st === 'done') return;
    const sib = slkSumSibling_(r.f || {}, +r.at || 0, r.ts);
    if(sib) dbPatch_('talk/slack/req/'+sib, {sum:{ch:r.ch, ts:r.ts, at:+r.at||0}});
    dbPatch_('talk/slack/req/'+id, {st:'done', doneAt:Date.now(), doneBy:'인계 요약', sumOf:sib||null});
    n++;
  });
  return n;
}
function slkSibKey_(r){
  const f = r && r.f || {}, n = function(x){ return String(x||'').replace(/\([^)]*\)/g,'').replace(/[\s\-_.·*~`]/g,'').toLowerCase(); };   // 298: Slack 굵게(*…*)·기울임·코드 표시 무시
  const h = n(f.hosp), e = n(f.eq); return (h.length >= 3 && e.length >= 2) ? h+'|'+e : '';
}
/* 308: 병원 이름이 다르게 적힌 같은 병원(사용자 신고 — 「○○병원」 요청이 「△△○○병원」 글의 ✅ 로 확인되지 않음, 사용자 결정 「확인으로 처리되게」).
 *  이름이 비슷한 다른 병원(지역만 다른 분원 등)의 요청을 확인된 것처럼 만들면 안 되므로 모두 맞을 때만 같은 병원으로 본다:
 *   ① 장비가 같다 ② 한쪽 이름이 다른 쪽의 앞이나 뒤에 그대로 들어 있다(짧은 쪽 4자 이상) ③ 담당 FS 팀이 양쪽 다 있고 같다
 *   ④ 지역 표시(f.area)가 둘 다 있으면 같다 ⑤ 최근 요청 가운데 짧은 이름을 품은 「다른」 긴 이름이 없다(후보 병원이 하나뿐)
 *  함께 확인된 요청에는 ack.sim(확인된 쪽 병원 이름)을 남겨 화면에 알리고, 다른 병원이면 「다시 열기」로 되돌린다 */
function slkSibLoose_(all, r, o){
  const ka = slkSibKey_(r), kb = slkSibKey_(o); if(!ka || !kb || ka === kb) return false;
  const a = ka.split('|'), b = kb.split('|'); if(a[1] !== b[1]) return false;
  const sh = a[0].length <= b[0].length ? a[0] : b[0], lg = sh === a[0] ? b[0] : a[0];
  if(sh.length < 4 || sh === lg || !(lg.indexOf(sh) === 0 || lg.lastIndexOf(sh) === lg.length - sh.length)) return false;
  let ta = [], tb = []; try{ ta = slkEscTeams_(r); tb = slkEscTeams_(o); }catch(e){ return false; }
  if(ta.length !== 1 || tb.length !== 1 || ta[0] !== tb[0]) return false;
  const ra = String(r.f && r.f.area || ''), rb = String(o.f && o.f.area || ''); if(ra && rb && ra !== rb) return false;
  return !Object.keys(all || {}).some(function(k){ const x = all[k], kx = x && !x.multi && slkSibKey_(x); if(!kx) return false; const h = kx.split('|')[0]; return h !== sh && h !== lg && h.indexOf(sh) >= 0; });
}
function slkAckSiblings_(all, id, r, ack, maxAt){   // 286: maxAt = 이 시각보다 뒤에 온(재요청 포함) 요청은 건드리지 않음
  const key = slkSibKey_(r); if(!key || r.multi) return 0;
  const t0 = +(r.rrAt || r.at) || 0; let n = 0;
  Object.keys(all || {}).forEach(function(k){
    const o = all[k]; if(k === id || !o || o.multi || o.ack || o.st === 'done') return;
    if(Math.abs((+(o.rrAt || o.at) || 0) - t0) > 864e5) return;
    const same = slkSibKey_(o) === key, sim = !same && slkSibLoose_(all, r, o);   // 308: 이름이 포함 관계인 같은 병원(조건부)
    if(!same && !sim) return;
    if(maxAt && (+(o.rrAt || o.at) || 0) > maxAt) return;
    const p = {ack:{n:ack.n||'', at:ack.at||Date.now(), via:id}}; if(sim) p.ack.sim = String(r.f && r.f.hosp || '').slice(0,60); if(!o.who && ack.n){ p.who = ack.n; p.whoAt = p.ack.at; }
    slkAckDone_(p, o, ack.n, p.ack.at); dbPatch_('talk/slack/req/'+k, p); o.ack = p.ack; n++;
  });
  return n;
}
// 339: 스레드 답글이 「확인」인지 — 사용자 결정 2026-12-07 「B」(V·반응 없이 댓글로 확인한 경우).
//  문장마다 보고, 묻는 말·부탁(「확인 부탁드립니다」「확인해 주세요」)·부정(「미확인」「확인 안 됨」「연결 안 됐」「아직」)은 건너뜀.
//  「확인 후 연락드리겠습니다」「확인해 보겠습니다」처럼 앞으로 할 일은 확인이 아님(처리 중)
const SLK_ACKTXT_RE = /(확인\s*(?:했|하였|함|합니다|완료|드렸|됐|되었)|접수\s*(?:했|하였|함|합니다|완료|됐|되었)|(?:통화|전화|연락|안내|회신|답변)\s*(?:을\s*|를\s*)?(?:완료|했|하였|드렸|드림|해\s*드렸|됨|됐|되었))/;
// done: 전화·원격으로 끝냄, 처리·조치 완료, 해결, 종료·마무리, 방문 완료 / plan: 방문 예정·하겠·일정(이었·취소·없이 는 제외)
const SLK_DONETXT_RE = /((?:전화|유선|통화|원격)\s*(?:로|으로)?\s*(?:상\s*)?(?:처리|조치|해결|안내|종료|마무리|완료)|(?:처리|조치|점검|수리|방문|작업)\s*(?:을\s*|를\s*|이\s*|가\s*)?(?:완료|종료|마무리|끝)|해결\s*(?:했|하였|됨|됐|되었|완료|됩니다)|종료\s*(?:했|하였|합니다|함|됨|됐|되었|처리|입니다)?\s*[.!~]*$|마무리\s*(?:했|하였|함|됨|됐|되었|합니다|완료))/;
const SLK_PLANTXT_RE = /(방문\s*(?:예정|하겠|드리겠|할\s*예정|일정|가겠|갑니다|하려|합니다|진행\s*예정)|(?:내일|모레|오늘|오전|오후|금일|명일|\d+\s*일|\d+\s*\/\s*\d+|[월화수목금토일]요일)[^.!?\n]{0,12}(?:방문|출동|가겠|갑니다)|출동\s*(?:예정|하겠))/;
const SLK_PLANNOT_RE = /(방문\s*(?:예정|일정)\s*(?:이었|였|취소|없)|방문\s*(?:안|불필요|필요\s*없|하지\s*않|없이|취소)|방문하지)/;
function slkReplyKind_(t){
  const ss = (String(t||'').match(/[^\n.!?？。]+[.!?？。]*/g) || []).map(function(s){ return s.trim(); }).filter(function(s){ return s && !PT_ASK_RE.test(s); });
  if(ss.some(function(s){ return SLK_PLANTXT_RE.test(s) && !SLK_PLANNOT_RE.test(s) && !/부탁|주세요|주시|바랍니다|요청\s*드/.test(s); })) return 'plan';
  if(ss.some(function(s){ return SLK_DONETXT_RE.test(s) && !SLK_ACKNOT_RE.test(s); })) return 'done';
  return slkReplyAck_(t) ? 'ack' : '';
}
const SLK_ACKBARE_RE = /^(?:넵|네|예|넹)?\s*,?\s*확인(?:요|입니다)?\s*[.!~]*$/;
const SLK_ACKNOT_RE = /(미\s*확인|확인\s*(?:이\s*|을\s*)?(?:안|못|불가|필요|중|요청|부탁|바랍|해\s*주|해주|좀|후)|(?:안|못)\s*(?:했|하였|됐|됩|되|함|돼)|아직|담당\s*(?:아님|아닙|아니)|오\s*접수|잘못|부탁|주세요|주시|바랍니다|요청\s*드)/;
function slkReplyAck_(t){
  return (String(t||'').match(/[^\n.!?？。]+[.!?？。]*/g) || []).some(function(s){
    s = s.trim(); if(!s || PT_ASK_RE.test(s) || SLK_ACKNOT_RE.test(s)) return false;
    return SLK_ACKTXT_RE.test(s) || SLK_ACKBARE_RE.test(s);
  });
}
// 339: 엔지니어 댓글 「전화 처리 완료·종료」 = 완료(댓글로 종료). ✅(확인)와 달리 방문 중이어도 끝냄 — 잘못이면 관리자가 다시 열기
function slkThFin_(patch, x){
  patch.st = 'done'; patch.doneAt = x.at; patch.doneBy = x.n; patch.ackDone = null; patch.vp = null; patch.thFin = {n:x.n, t:String(x.t||'').slice(0,300), at:x.at};
}
function slkAckDone_(patch, r, n, at){
  if(r.mv && r.st !== 'done'){ if(r.st === 'new') patch.st = 'doing'; return; }
  patch.st = 'done'; patch.doneAt = at; patch.doneBy = n || 'Slack'; patch.ackDone = true;
}
function slkFieldHint_(text, who, at){
  if(!SLK_FIN_RE.test(text) && !SLK_MOVE_RE.test(text)) return;
  const all = SLK_BATCH ? (SLK_REQC || (SLK_REQC = dbQuery_('talk/slack/req','orderBy="at"&startAt='+(Date.now()-10*864e5)) || {})) : (dbQuery_('talk/slack/req','orderBy="at"&startAt='+(Date.now()-10*864e5)) || {});   // 261: 도는 동안 한 번만 읽음
  const flat = text.replace(/\s+/g,''), change = SLK_CHANGE_RE.test(flat);
  Object.keys(all).forEach(function(id){
    const r = all[id]; if(!r || !r.f || !r.f.hosp) return;
    const open = r.st !== 'done' || !!r.ackDone; let act = open ? slkFieldAct_(flat, r.f.hosp) : ''; const patch = {};   // 266: 확인 완료 건도 현장 글로 방문 중·방문 완료가 될 수 있음
    if(change && open && r.mv && act !== 'move' && slkSameName_(r.mv.n, who) && (+r.mv.at||0) < at) patch.mv = null;   // 258: 경로 변경·취소
    if(act && slkFieldPurpose_(flat, r.f.hosp, r)) act = '';   // 258: 요청과 무관한 이동·마침(설치·대기·평가…)
    if(act === 'fin'){
      patch.fin = {n:who, t:text.slice(0,400), at:at};
      patch.st = 'done'; patch.doneAt = at; patch.doneBy = who || 'Slack'; patch.autoFin = true; patch.ackDone = null; if(!r.who && who) patch.who = who;
    }else if(act === 'move'){
      if(!slkIsOwner_(r, who)) act = '';   // 258: 그 요청의 담당·확인한 사람이 아니면 방문 중으로 바꾸지 않음(새 요청 담당 자동 지정도 없앰)
      else if(!(r.mv && r.mv.at >= at)){
        patch.mv = {n:who, t:text.slice(0,400), at:at};
        if(r.st === 'new') patch.st = 'doing';
        if(r.ackDone){ patch.st = 'doing'; patch.doneAt = null; patch.doneBy = null; patch.ackDone = null; }   // 266: 확인 완료 뒤 방문 → 다시 방문 중
      }
    }
    if(Object.keys(patch).length){ dbPatch_('talk/slack/req/'+id, patch); if(SLK_BATCH) Object.keys(patch).forEach(function(k){ if(patch[k] === null) delete r[k]; else r[k] = patch[k]; }); }   // 캐시도 같이 고침
  });
}
/* 기관명 위치 뒤에서 먼저 나오는 말: 'fin' | 'move' | '' */
function slkFieldAct_(flat, hosp){
  const h = String(hosp||'').replace(/\s+/g,'').replace(/^(의료법인|재단법인|학교법인)/,'');
  if(h.length < 3) return '';
  let i = flat.indexOf(h), L = h.length;
  if(i < 0 && h.length >= 6){ i = flat.indexOf(h.slice(0,4)); L = 4; }
  if(i < 0) return '';
  const rest = flat.slice(i + L), f = rest.search(SLK_FIN_RE), m = rest.search(SLK_MOVE_RE);
  if(f < 0 && m < 0) return '';
  if(f < 0) return 'move'; if(m < 0) return 'fin';
  return f < m ? 'fin' : 'move';
}
function slkTrimFeed_(){
  const old = dbQuery_('talk/slack/feed','orderBy="at"&endAt='+(Date.now()-SLK_FEED_KEEP_DAYS*864e5)) || {};
  const del = {}; Object.keys(old).slice(0,200).forEach(function(k){ del['slack/feed/'+k] = null; });   // 261: 200건을 한 번에 지움
  dbTalk_(del);
}

/* 포털 → Slack: 담당·회신·완료·다시 열기 (승인된 직원, 그 사람 이름으로) */
function slackAct_(req){
  const uid = verifyUser_(String(req.idToken||'')); if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const me = db_('talk/users/'+uid); if(!me || me.status !== 'approved') return {ok:false,err:'승인된 직원만 할 수 있습니다',ver:NOTIFY_VER};
  const isAdm = db_('talk/admins/'+uid) === true;
  if(!isAdm && String(req.op||'') !== 'ack') return {ok:false,err:'담당·회신·완료는 관리자만 할 수 있습니다',ver:NOTIFY_VER};   // 205: 직원은 확인만 (210: ✅ 확인은 담당·오늘 DP 도)
  if(!P_('SLACK_BOT_TOKEN')) return {ok:false,err:'Slack 연결 전입니다 (관리자가 SLACK_BOT_TOKEN 설정)',ver:NOTIFY_VER};
  const id = String(req.id||''); if(!/^[a-z]+_[-\w]{6,40}$/.test(id)) return {ok:false,err:'bad id',ver:NOTIFY_VER};
  const r = db_('talk/slack/req/'+id); if(!r || !SLACK_CH[r.ch]) return {ok:false,err:'요청이 없습니다',ver:NOTIFY_VER};
  const op = String(req.op||''), name = String(me.name||'').slice(0,20), text = String(req.text||'').trim().slice(0,1500);
  // 211: ✅ 확인은 승인된 직원 누구나 (근무표대로 안 하는 경우가 많음 — 사용자 결정)
  const post = function(t){ const prm = {channel:r.ch, thread_ts:r.ts, text:t, username:name+' (FS Portal)', unfurl_links:false}; if(op === 'reply' && req.bc) prm.reply_broadcast = true; return slackApi_('chat.postMessage', prm, true); };
  const now = Date.now(), patch = {};
  if(r.multi && op !== 'claim' && op !== 'ack' && op !== 'done' && op !== 'reopen') return {ok:false,err:'야간 인계 요약 글은 스레드 회신 대신 담당·완료만 할 수 있습니다',ver:NOTIFY_VER};
  /* 370(사용자 의견 「포털에서 회신했는데 Slack 에 안 감」): ① 원래 글이 지워졌거나(CSO 가 지우고 다시 올림) 다른 글이면 스레드 답글이 보이지 않는 곳에 달림 → 보내기 전에 원래 글을 확인
     ② Slack 오류를 「서버 오류」 대신 원인 문구로(357 과 같은 slkErrText_) ③ 보낸 답글의 Slack 주소를 돌려줘 바로 확인 */
  const C0 = SLACK_CH[r.ch];
  if(!r.multi && (op === 'reply' || op === 'claim' || op === 'ack')){
    let pj = null; try{ pj = slackApi_('conversations.replies', {channel:r.ch, ts:r.ts, limit:1}); }catch(e){ const m = String(e.message||e); if(/thread_not_found|message_not_found/.test(m)) pj = {messages:[]}; else return {ok:false,err:slkErrText_(m, C0),ver:NOTIFY_VER}; }
    const pm = (pj.messages||[])[0];
    if(!pm || pm.ts !== r.ts || pm.subtype === 'tombstone') return {ok:false,err:'Slack 원래 글을 찾지 못했습니다(지워졌거나 다시 올라온 글) — 「Slack에서 열기」로 확인해 주세요. 몇 분 뒤 다시 하면 새 글로 맞춰질 수 있습니다.',ver:NOTIFY_VER};
  }
  try{
  if(op === 'claim'){
    if(!r.multi){ slackApi_('reactions.add',{channel:r.ch, timestamp:r.ts, name:'eyes'}, true); post('👀 '+name+'님이 담당합니다'+(text?'\n'+text:'')); }
    patch.st = 'doing'; patch.who = name; patch.whoAt = now;
  }else if(op === 'reply'){
    if(!text) return {ok:false,err:'내용이 비었습니다',ver:NOTIFY_VER};
    const j = post(text); if(!j || !j.ts) return {ok:false,err:'Slack 전송 실패',ver:NOTIFY_VER};
    let url = ''; try{ url = (slackApi_('chat.getPermalink', {channel:r.ch, message_ts:j.ts}) || {}).permalink || ''; }catch(e){}
    patch['th/'+slkKey_(j.ts)] = {n:name, t:text, at:now, p:true, u:url.slice(0,300)||null, bc:req.bc?true:null}; patch.rurl = url.slice(0,300)||null;
    if(r.st === 'new'){ patch.st = 'doing'; patch.who = r.who || name; patch.whoAt = now; }
  }else if(op === 'ack'){   // 210: ✅ = 확인(접수)
    if(!r.multi){ try{ slackApi_('reactions.add',{channel:r.ch, timestamp:r.ts, name:'white_check_mark'}, true); }catch(e){} post('✅ '+name+' 확인'+(text?'\n'+text:'')); }
    patch.ack = {n:name, at:now}; patch.thA = now; if(!r.who){ patch.who = name; patch.whoAt = now; } if(r.st !== 'done') slkAckDone_(patch, r, name, now);   // 266: 확인하면 완료(방문 중이면 그대로)
  }else if(op === 'done'){   // 210: ✅ 는 「확인」이라 완료에는 반응을 달지 않음 · 309(사용자 지시): 완료는 포털에만 — Slack 에 글·반응 모두 남기지 않음
    patch.st = 'done'; patch.doneAt = now; patch.doneBy = name; patch.ackDone = null; if(!r.who) patch.who = name; patch.vp = null; patch.thFin = null; patch.thA = now;
  }else if(op === 'reopen'){
    patch.st = 'doing'; patch.doneAt = null; patch.doneBy = null; patch.ackDone = null; patch.vp = null; patch.thFin = null; patch.thA = now;   // 339: 다시 열기 전 댓글로 다시 닫지 않음
  }else return {ok:false,err:'bad op',ver:NOTIFY_VER};
  }catch(e){ console.error(e); return {ok:false,err:slkErrText_(String(e.message||e), C0),ver:NOTIFY_VER}; }   // 370
  dbPatch_('talk/slack/req/'+id, patch);
  if(op === 'ack'){ try{ slkAckSiblings_(dbQuery_('talk/slack/req','orderBy="at"&startAt='+(Date.now()-3*864e5)) || {}, id, r, patch.ack); }catch(e){} }   // 282: 같은 건 다른 채널 요청도
  return {ok:true,url:patch.rurl||null,ver:NOTIFY_VER};
}
/* =====================================================================
 * 317: 부품 출고 신청(#group-부품출고신청_seoul) → 포털 FSOM 팀방 (사용자 지시 2026-12-04)
 *  - 맨 위 글 중 부품번호·부품명이 있는 글 = 신청 1건 → talk/slack/parts/pt_{ts} + FSOM 팀방 글(키 s{ts}p, pt = 신청 id) + FSOM 팀 알림
 *  - 상태: new(새 신청) → claim(담당) → ship(출고) → done(완료). 출고가 안 되면 hold(출고 보류 — 사유: 재고 없음·기타, 사용자 지적·결정 2026-12-04),
 *    보류 뒤에는 출고(재고가 들어오면) 또는 「출고 안 함」 종결(done + noShip). 바꾸기 = FSOM 팀·관리자(partsAct_), 바꿀 때마다 Slack 원래 글의 스레드에 한 줄
 *  - 글 양식은 사람마다 조금씩 달라(부품 여러 개·「받ㄴ는곳」 오타·급송 O/x) 읽지 못한 칸은 비워 두고 원문을 같이 보인다. Slack 에서 고친 글·스레드 답글은 옮기지 않음
 * ===================================================================== */
const PT_KEYS = [['no',/^부품\s*번호|^part\s*(?:no|number)|^p\/?n$|^품\s*번/i],['name',/^부품\s*명|^품명/],['qty',/^수\s*량/],['hosp',/^(?:병원|기관|거래처)\s*명?|^고객\s*명?/],['eq',/^장비\s*명?|^모델/],
  ['dest',/^받\S{0,2}\s*곳|^받는\s*분|^배송\s*지|^주\s*소/],['owner',/^담당\s*자?|^요청\s*자/],['rush',/^급송/],['note',/^비고|^메모|^요청\s*사항/]];
const PT_PARSE_V = 3;   // 320: 나열 양식, 326: 부품번호 없는 글은 부품 신청 아님
/* 326: 부품 신청 = 부품번호가 하나라도 있는 글(사용자 결정 「부품번호가 없는 건은 부품이 아님」 — HDMI·RGB 케이블 같은 사무실 물품 글) */
function slkPartsIsPart_(f){ return !!(f && (f.items||[]).some(function(it){ return it && it.no; })); }
function slkPartsParse_(text){
  const lines = String(text||'').split(/\n/), f = {items:[]}; let cur = null, hit = 0, list = false;
  lines.forEach(function(ln){
    const m = /^\s*[-•·*]?\s*([^:：]{1,12}?)\s*[:：]\s*(.*)$/.exec(ln);
    if(!m){   // 320: 「부품명:」을 비우고 아래 줄마다 「HDMI 10m 1ea」처럼 나열한 양식 — 빈 줄이 나오면 나열 끝
      const t = ln.trim(); if(!t){ list = false; return; } if(!list) return;
      const q = /^(.*?)\s+(\d+(?:\.\d+)?\s*(?:ea|EA|Ea|개|pcs?|set|SET|box|BOX)?)$/.exec(t);
      cur = {name:(q ? q[1] : t).slice(0,120)}; if(q) cur.qty = q[2];
      const pn = /^([A-Z]{2}\d{6}|\d{7,9})(?:\s+|$)(.*)$/.exec(cur.name); if(pn){ cur.no = pn[1]; cur.name = pn[2].trim() || null; if(!cur.name) delete cur.name; }   // 326: 「AN965961 XN PIERCER 8ea」처럼 줄 앞이 부품번호
      f.items.push(cur); hit++; return;
    }
    list = false;
    const key = m[1].replace(/\s+/g,''), val = m[2].trim(); const k = (PT_KEYS.filter(function(x){ return x[1].test(key); })[0] || [])[0]; if(!k) return;
    if(k === 'name' && !val){ list = true; return; }   // 320: 아래 줄에 나열
    if(k === 'no' || k === 'name' || k === 'qty'){
      if(!cur || cur[k] != null) { cur = {}; f.items.push(cur); }
      cur[k] = val.slice(0,120); if(k !== 'qty') hit++;
    }else if(k === 'rush'){ f.rushRaw = val.slice(0,40); f.rush = /^(o|O|○|◯|y|Y|예|네|급송|필요)/.test(val) ? true : /^(x|X|×|n|N|아니|불필요|일반)/.test(val) ? false : null; }
    else if(f[k] == null) f[k] = val.slice(0,200);
  });
  if(!hit) return null;   // 부품번호·부품명이 없는 글(감사·문의 등)은 신청이 아님
  f.items.forEach(function(it){ const q = /(\d+(?:\.\d+)?)/.exec(it.qty||''); it.n = q ? +q[1] : null; });
  return f;
}
function slkPartsOne_(m, ch, C, names){
  if(m.subtype && ['bot_message','file_share','thread_broadcast'].indexOf(m.subtype) < 0) return;
  if(m.thread_ts && m.thread_ts !== m.ts) return;   // 스레드 답글
  if(m.bot_id && m.username && /FS (?:포털|Portal)/.test(m.username)) return;
  const text = slkClean_(String(m.text||'')), f = slkPartsParse_(text); if(!f) return;
  const id = 'pt_'+slkKey_(m.ts); if(db_('talk/slack/parts/'+id)) return;   // 읽기를 다시 해도 상태를 덮어쓰지 않음
  const who = slkPerson_(m.user ? slkUser_(m.user, names) : (m.username || '')), at = Math.round(+m.ts*1000);
  if(!slkPartsIsPart_(f)){   // 326: 부품번호 없는 글(케이블 등) — FSOM 방에 글만 보이고 신청(담당·출고·엑셀)은 만들지 않음, 알림 없음
    const v0 = {uid:'slack', name:(who||'Slack').slice(0,40), text:text.slice(0,4000), ts:at, slk:{ch:ch, ts:m.ts, cn:C.name}}, u0 = {}; u0[C.room+'/s'+slkKey_(m.ts)+'p'] = v0; slkMsgWrite_(u0, []); return; }
  slkBatchSet_('slack/parts/'+id, {ch:ch, ts:m.ts, at:at, by:who||'', t:text.slice(0,4000), f:f, st:'new'});
  const head = '부품 출고 신청'+(f.rush ? ' · 급송' : '')+(f.hosp || f.dest ? ' · '+(f.hosp || f.dest) : '');
  const v = {uid:'slack', name:(who||'Slack').slice(0,40), text:text.slice(0,4000), ts:at, slk:{ch:ch, ts:m.ts, cn:C.name}, pt:id};
  const upd = {}; upd[C.room+'/s'+slkKey_(m.ts)+'p'] = v; slkMsgWrite_(upd, []);
  SLK_PUSHQ.push({rooms:[C.room], name:v.name, text:head, at:at, k:'s'+slkKey_(m.ts)+'p'});
}
/* 318: 지난 신청 가져오기 — since(YYYY-MM-DD, 서울 0시)부터 지금까지 채널 맨 위 글 중 신청 양식인 것을 완료(old)로.
 *  실제 출고일을 알 수 없어 출고일 = 신청일, 출고 메모 「Slack 이전 자료」(출고 목록 엑셀에 들어감 — 사용자 결정). 이미 있는 신청(최근 3일 자동 가져오기 등)은 그대로 둠 */
const PT_IMPORT_SINCE = '2026-11-20';
function slkPartsImport_(since, names){
  const ch = Object.keys(SLACK_CH).filter(function(c){ return SLACK_CH[c].type === 'parts'; })[0]; if(!ch) return 0;
  const oldest = String(new Date(since+'T00:00:00+09:00').getTime()/1000), have = db_('talk/slack/parts') || {}, upd = {};
  let cursor = '', page = 0, n = 0;
  do{
    const prm = {channel:ch, oldest:oldest, limit:200}; if(cursor) prm.cursor = cursor;
    const j = slackApi_('conversations.history', prm);
    (j.messages||[]).forEach(function(m){
      if(m.subtype && ['bot_message','file_share','thread_broadcast'].indexOf(m.subtype) < 0) return;
      if(m.thread_ts && m.thread_ts !== m.ts) return;
      if(m.bot_id && m.username && /FS (?:포털|Portal)/.test(m.username)) return;
      const text = slkClean_(String(m.text||'')), f = slkPartsParse_(text); if(!slkPartsIsPart_(f)) return;   // 326: 부품번호 없는 글은 가져오지 않음
      const id = 'pt_'+slkKey_(m.ts); if(have[id] || upd['slack/parts/'+id]) return;
      const at = Math.round(+m.ts*1000), who = slkPerson_(m.user ? slkUser_(m.user, names) : (m.username || ''));
      upd['slack/parts/'+id] = {ch:ch, ts:m.ts, at:at, by:who||'', t:text.slice(0,4000), f:f, st:'ship', old:true, shipAt:at, shipNote:'Slack 이전 자료'};   // 329: 출고가 마지막 단계
      n++;
    });
    cursor = j.response_metadata && j.response_metadata.next_cursor || '';
  }while(cursor && ++page < 20);
  if(n) dbTalk_(upd);
  return n;
}
/* 329: 완료(st done, 출고 안 함 아님) → 출고. 완료 시각·사람은 지움(출고 기록은 그대로) */
function slkPartsShip329_(){
  const all = db_('talk/slack/parts') || {}, upd = {}; let n = 0;
  Object.keys(all).forEach(function(id){ const r = all[id]; if(!r || r.st !== 'done' || r.noShip) return;
    upd['slack/parts/'+id+'/st'] = 'ship'; upd['slack/parts/'+id+'/doneAt'] = null; upd['slack/parts/'+id+'/doneBy'] = null; if(!r.shipAt) upd['slack/parts/'+id+'/shipAt'] = r.doneAt || r.at; n++; });
  if(n) dbTalk_(upd);
  return n;
}
/* 327: 이전 자료(old) — 가져올 때는 방에 글을 만들지 않았던 것. 같은 열쇠(s{ts}p)·같은 모양으로 FSOM 방에 넣음(이전 자료는 가져올 때 방 글이 없던 것만이라 덮어쓰지 않음) */
function slkPartsRoom327_(){
  const all = dbQuery_('talk/slack/parts','orderBy="at"&startAt='+new Date(PT_IMPORT_SINCE+'T00:00:00+09:00').getTime()) || {}, upd = {}; let n = 0;
  Object.keys(all).forEach(function(id){ const r = all[id], C = r && SLACK_CH[r.ch]; if(!r || !r.old || !r.ts || !C || !C.room) return;
    upd['msgs/'+C.room+'/s'+slkKey_(r.ts)+'p'] = {uid:'slack', name:String(r.by||'Slack').slice(0,40), text:String(r.t||'').slice(0,4000), ts:r.at, slk:{ch:r.ch, ts:r.ts, cn:C.name}, pt:id}; n++; });
  if(n) dbTalk_(upd);
  return n;
}
/* 319: Slack 스레드 답글 → 신청 기록 (사용자 지시 「슬랙 답변을 보고 출고했는지 기록」, 포털과 Slack 모두 쓸 수 있음)
 *  - 10분마다 최근 35일 맨 위 글을 한 번 읽어(답글 수·마지막 답글 시각) 마지막 답글이 바뀐 신청만 conversations.replies 로 읽음(한 번에 40개까지, 나머지는 다음 5분)
 *  - 답글은 신청에 th/{ts} = {n, t, at} 로 남김(포털 카드·목록에 「Slack 답글」). 포털이 보낸 답글(「… (FS Portal)」)은 건너뜀
 *  - 신청한 사람이 아닌 사람의 답글로 상태를 맞춤: 처리·출고 말(기처리·처리됨·출고 완료·발송·보냈·택배·퀵·픽업·송장·전달 …) → 출고(shipBy = 답글 쓴 사람, shipAt = 답글 시각, src slack),
 *    재고 없음·품절·입고 예정·발주 → 출고 보류(재고 없음). 새 신청·담당·보류에서만 바꾸고, 포털에서 이미 출고·완료한 것은 바꾸지 않음.
 *    이전 자료(old, 사용자 지시 「기존 슬랙 부품요청건도 출고 여부 확인」): 출고 답글 → 출고 확인(chk ship, 출고일·담당·메모 = 답글), 재고 답글 → 출고 보류로 되돌림(chk hold),
 *    판단할 답글이 없거나 답글이 아예 없으면 「출고 확인 안 됨」(chk none — 완료로 두되 출고 메모에 표시). 출고 → 완료는 포털에서(또는 그대로 출고로 남음) */
/* 328: 끝낸 말(전달 완료·수령·기처리·처리 완료·「완료」 한 마디)과 보낸 말(출고 완료·발송·택배·퀵·송장·픽업·준비완료) — 329 부터 둘 다 출고(마지막 단계). 한 답글에서 고를 때만 끝낸 말이 앞섬
 *  (사용자 지적 「완료처리가 되지 않음」 — 「전달완료」 답글이 출고에 머묾. 포털은 그대로 출고 → 완료 두 단계) */
const PT_DONE_RE = /(^완료\s*(?:했습니다|됐습니다|되었습니다|입니다|요)?\s*[.!~]*$|기\s*처리|처리\s*(?:됨|되었|됐|완료|했|하였|해\s*드렸)|전달\s*(?:완료|했|드렸|됨|됐)|수령\s*(?:완료|했|하셨|확인)|받으셨)/;
const PT_SHIP_RE = /(^출고\s*완료\s*(?:했습니다|됐습니다|되었습니다|입니다|요)?\s*[.!~]*$|준비\s*완료|출고\s*(?:완료|했|됨|됐|되었|하였|처리)|발송\s*(?:완료|했|됨|됐|되었|하였)|보냈|보내\s*드렸|택배\s*(?:접수|발송|보냄)|퀵\s*(?:접수|발송|보냄|불렀)|픽업|송장|운송장)/;   // 326: 「준비완료」(사무소 수령) → 출고
/* 323: 「불가·안 됨·못」 — 같은 문장에 처리 말이 있어도 보류(「출고불가 처리했습니다」「아직 출고 처리 안 됐습니다」「오늘 발송 못 합니다」) */
const PT_NOT_RE = /((?:출고|발송|배송)\s*(?:취소|보류)|취소\s*(?:함|했|됨|하였|합니다)|(?:출고|발송|배송|공급|전달)\s*(?:처리\s*)?(?:가\s*|이\s*|는\s*)?(?:불가|안\s*(?:됨|돼|됐|되|됩|했|함|합)|못)|(?:못|안)\s*(?:보내|보냅|보냄|드려|드립)|불가\s*처리)/;
/* 재고 말 — 323: 넓던 「불가능」은 뺌(「방문 불가능」도 보류가 됐음 — 「출고 불가능」은 위 PT_NOT_RE) */
const PT_HOLD_RE = /(재고\s*(?:가|는)?\s*(?:없|부족|0\s*개|소진)|품절|입고\s*(?:예정|후|되면|대기)|발주\s*(?:예정|중|했|넣)|백\s*오더|back\s*order)/i;
/* 322: 보류 사유 — 재고 말이면 재고 없음, 그 밖(출고불가·외주창고 등)은 기타 */
const PT_STOCK_RE = /재고|품절|입고|발주|백\s*오더|back\s*order/i;
/* 323: 묻는 말(「보냈나요?」「픽업 가능할까요?」)·송장 요청(「송장 번호 알려주세요」)은 판단하지 않음 */
const PT_ASK_RE = /(\?|？|(?:나요|까요|니까|는지|인가요|었나|았나|했나|됐나|냐)\s*[~.!ㅠㅜ]*$)/;
const PT_REQ_RE = /(?:송장|운송장)[^.!\n]{0,12}(?:알려|부탁|요청|주세요|주실)/;
const PT_SYNC_V = 7;   // 판단 규칙이 바뀌면 올림 — 마지막 답글이 그대로여도 한 번 다시 읽음(322: 2, 323: 3, 326: 4 — 「완료」·「준비완료」·「출고취소」, 327: 5 — 「출고 보류」, 328: 6, 329: 7 — 완료 단계 없앰, 끝낸 말도 출고)
/* 문장마다: 불가 말 → 보류, 처리 말 → 출고, 재고 말 → 보류. 한 답글에 출고 문장이 하나라도 있으면 출고 */
const PT_RANK = {hold:1, ship:2, done:3};
function slkPartsKind_(t){
  let k = '';
  (String(t||'').match(/[^\n.!?？。]+[.!?？。]*/g) || []).forEach(function(s){ s = s.trim(); if(!s || PT_ASK_RE.test(s) || PT_REQ_RE.test(s)) return;
    const c = PT_NOT_RE.test(s) ? 'hold' : PT_DONE_RE.test(s) ? 'done' : PT_SHIP_RE.test(s) ? 'ship' : PT_HOLD_RE.test(s) ? 'hold' : '';
    if(c && (PT_RANK[c] > (PT_RANK[k]||0))) k = c; });   // 한 답글 안: 완료 > 출고 > 보류
  return k;
}
function slkPartsSync_(names){
  const ch = Object.keys(SLACK_CH).filter(function(c){ return SLACK_CH[c].type === 'parts'; })[0]; if(!ch) return 0;
  const all = dbQuery_('talk/slack/parts','orderBy="at"&startAt='+(Date.now()-35*864e5)) || {}; if(!Object.keys(all).length) return 0;
  const hist = {}; let cursor = '', page = 0;
  do{ const prm = {channel:ch, oldest:String((Date.now()-35*864e5)/1000), limit:200}; if(cursor) prm.cursor = cursor;
    const j = slackApi_('conversations.history', prm); (j.messages||[]).forEach(function(m){ if(m.reply_count) hist[m.ts] = m; });
    cursor = j.response_metadata && j.response_metadata.next_cursor || ''; }while(cursor && ++page < 10);
  let n = 0, fetched = 0; const upd = {};
  // 320: 양식 읽기 규칙이 바뀌면(PT_PARSE_V) 이미 들어온 신청의 칸을 원문으로 다시 읽음(상태는 그대로)
  //  326: 다시 읽어 부품번호가 없으면(사용자 결정 「부품번호가 없는 건은 부품이 아님」) 신청 기록을 지우고 FSOM 방 글의 신청 카드만 뗌(글은 그대로)
  Object.keys(all).forEach(function(id){ const r = all[id]; if(!r || !r.t || r.pv === PT_PARSE_V) return; const f = slkPartsParse_(r.t);
    if(f && !slkPartsIsPart_(f)){ upd['slack/parts/'+id] = null; if(!r.old && r.ts) upd['msgs/'+((SLACK_CH[r.ch]||{}).room||'fsom')+'/s'+slkKey_(r.ts)+'p/pt'] = null; delete all[id]; n++; return; }
    if(f){ upd['slack/parts/'+id+'/f'] = f; all[id].f = f; } upd['slack/parts/'+id+'/pv'] = PT_PARSE_V; });
  // 319-2: 가져온 이전 자료(출고일 = 신청일로 가정)의 출고 여부를 답글로 확인 — 답글이 없으면 「출고 확인 안 됨」(chk none)
  Object.keys(all).forEach(function(id){ const r = all[id];
    if(r && r.old && !r.chk && r.ts && !hist[r.ts]){ upd['slack/parts/'+id+'/chk'] = 'none'; upd['slack/parts/'+id+'/shipNote'] = 'Slack 답글 없음 — 출고 확인 안 됨'; n++; } });
  Object.keys(all).forEach(function(id){
    const r = all[id]; if(!r || !r.ts || r.ch !== ch) return; const h = hist[r.ts]; if(!h || (String(h.latest_reply||'') === String(r.thLast||'') && r.sv === PT_SYNC_V) || fetched >= 40) return;
    fetched++; let j; try{ j = slackApi_('conversations.replies', {channel:ch, ts:r.ts, limit:100}); }catch(e){ return; }
    const msgs = (j.messages||[]).filter(function(m){ return m.ts !== r.ts && !(m.username && /\(FS (?:포털|Portal)\)/.test(m.username)) && !(m.bot_id && /FS (?:포털|Portal)/.test(m.username||'')); });
    const p = {thLast:h.latest_reply||null, sv:PT_SYNC_V}, base = 'slack/parts/'+id+'/';
    let pick = null;
    msgs.forEach(function(m){ const who = slkPerson_(m.user ? slkUser_(m.user, names) : (m.username||'')), t = slkClean_(String(m.text||'')).slice(0,300), at = Math.round(+m.ts*1000);
      p['th/'+slkKey_(m.ts)] = {n:who||'', t:t, at:at};
      if(who && who === r.by) return;   // 신청한 사람의 답글(감사합니다 등)은 상태 판단에 쓰지 않음
      const k = slkPartsKind_(t); if(k && (!pick || PT_RANK[k] > PT_RANK[pick.k])) pick = {k:k, n:who, t:t, at:at};   // 출고 말이 보류 말보다 앞섬, 같은 종류는 처음 답글(처리한 시각)
    });
    /* 323: 포털에서 아무도 손대지 않은 신청(상태가 Slack 답글로만 정해진 것)은 답글이 바뀔 때마다 답글 전체로 다시 정함 —
     *  잘못 읽은 것이 바로잡히고(규칙을 고치면 PT_SYNC_V 로 한 번 다시 읽음), 이전 자료 「출고 확인 안 됨」에 나중에 재고 답글이 붙으면 보류로.
     *  포털에서 처리한 신청(로그에 포털 기록)은 앞으로만: 새·담당·보류 → 출고, 새·담당 → 보류 */
    const byPortal = Object.keys(r.log||{}).some(function(k){ const x = r.log[k]; return !!x && x.s !== 'slack'; });
    const setShip = function(){ p.shipAt = pick.at; p.shipBy = pick.n||null; p.shipNote = pick.t.slice(0,120); p.src = 'slack'; p.holdWhy = null; p.holdAt = null; p.holdBy = null; p.holdNote = null; };
    const setHold = function(){ p.st = 'hold'; p.holdWhy = PT_STOCK_RE.test(pick.t) ? 'stock' : 'etc'; p.holdAt = pick.at; p.holdBy = pick.n||null; p.holdNote = pick.t.slice(0,120); p.src = 'slack'; p.shipAt = null; p.shipBy = null; p.shipNote = null; };
    if(r.old && !byPortal){   // 이전 자료: 답글로 출고 확인 · 보류(아직 출고 안 됨) · 확인 안 됨
      if(pick && (pick.k === 'ship' || pick.k === 'done')){ setShip(); p.chk = 'ship'; p.st = 'ship'; p.doneAt = null; p.doneBy = null; }   // 329: 출고가 마지막
      else if(pick && pick.k === 'hold'){ setHold(); p.chk = 'hold'; p.doneAt = null; p.doneBy = null; }
      else { p.chk = 'none'; p.st = 'ship'; p.doneAt = null; p.doneBy = null; p.shipAt = r.at; p.shipBy = null; p.shipNote = 'Slack 답글로 출고 확인 안 됨'; p.src = null; p.holdWhy = null; p.holdAt = null; p.holdBy = null; p.holdNote = null; }
      if(p.chk !== r.chk || p.shipAt !== r.shipAt) n++;
    }
    else if(!r.old && !byPortal){   // Slack 답글로만 처리된 새 신청
      const st0 = r.st||'new';
      if(pick && (pick.k === 'done' || pick.k === 'ship')){ setShip(); p.st = 'ship'; p.doneAt = null; p.doneBy = null; p.who = pick.n||null; p.whoAt = pick.at; }
      else if(pick && pick.k === 'hold'){ setHold(); p.doneAt = null; p.doneBy = null; p.who = null; p.whoAt = null; }
      else if(st0 !== 'new'){ p.doneAt = null; p.doneBy = null; p.st = 'new'; p.src = null; p.who = null; p.whoAt = null; p.shipAt = null; p.shipBy = null; p.shipNote = null; p.holdWhy = null; p.holdAt = null; p.holdBy = null; p.holdNote = null; }
      if(p.st && p.st !== st0){ const at = pick ? pick.at : Date.now(); p['log/'+at+'_slack'] = {op:pick ? (pick.k === 'done' ? 'ship' : pick.k) : 'undo', n:pick ? pick.n||'' : '', t:pick ? pick.t.slice(0,120) : '답글로 다시 판단 — 처리 말 없음', s:'slack'}; n++; }
    }
    else if(pick){
      if(r.old && (r.st === 'ship' || r.st === 'done') && (pick.k === 'ship' || pick.k === 'done') && !r.noShip){ p.shipAt = pick.at; p.shipBy = pick.n||null; p.shipNote = pick.t.slice(0,120); p.src = 'slack'; p.chk = 'ship'; }
      else if((pick.k === 'ship' || pick.k === 'done') && ['new','claim','hold'].indexOf(r.st||'new') >= 0){ p.st = 'ship';   /* 329: 끝낸 말(전달 완료 등)도 출고 = 마지막 */ p.shipAt = pick.at; p.shipBy = pick.n||null; p.shipNote = pick.t.slice(0,120); p.src = 'slack'; if(!r.who){ p.who = pick.n||null; p.whoAt = pick.at; } p['log/'+pick.at+'_slack'] = {op:'ship', n:pick.n||'', t:pick.t.slice(0,120), s:'slack'}; n++; }
      else if(pick.k === 'hold' && ['new','claim'].indexOf(r.st||'new') >= 0){ p.st = 'hold'; p.holdWhy = PT_STOCK_RE.test(pick.t) ? 'stock' : 'etc'; p.holdAt = pick.at; p.holdBy = pick.n||null; p.holdNote = pick.t.slice(0,120); p.src = 'slack'; p['log/'+pick.at+'_slack'] = {op:'hold', n:pick.n||'', t:pick.t.slice(0,120), s:'slack'}; n++; }
    }
    Object.keys(p).forEach(function(k){ upd[base+k] = p[k]; });
  });
  if(Object.keys(upd).length) dbTalk_(upd);
  return n;
}
/* 담당·출고·완료 — FSOM 팀(이름이 FSOM 으로 시작하는 팀)·관리자. 바꿀 때마다 Slack 스레드에 한 줄(사용자 지시 「처리하면 Slack 스레드에 자동으로」) */
function partsAct_(req){
  const uid = verifyUser_(String(req.idToken||'')); if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const me = db_('talk/users/'+uid); if(!me || me.status !== 'approved') return {ok:false,err:'승인된 직원만 할 수 있습니다',ver:NOTIFY_VER};
  const isAdm = db_('talk/admins/'+uid) === true;
  if(!isAdm && !/^FSOM/i.test(String(me.team||''))) return {ok:false,err:'담당·출고·완료는 FSOM 팀과 관리자만 할 수 있습니다',ver:NOTIFY_VER};
  const id = String(req.id||''); if(!/^pt_\d{6,12}_\d{1,8}$/.test(id)) return {ok:false,err:'bad id',ver:NOTIFY_VER};
  const r = db_('talk/slack/parts/'+id); if(!r || !SLACK_CH[r.ch]) return {ok:false,err:'신청이 없습니다',ver:NOTIFY_VER};
  const op = String(req.op||''), name = String(me.name||'').slice(0,20), text = String(req.text||'').trim().slice(0,300), now = Date.now(), p = {}, st = r.st||'new';
  let line = '';
  const esc = function(x){ return String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); };   // 323: 메모의 <!channel>·<@U…> 가 Slack 에서 전체 알림·멘션이 되지 않게
  const PT_HOLD = {stock:'재고 없음', etc:'기타'};   // 사유는 두 가지만(사용자 결정 2026-12-04)
  if(op === 'claim'){ if(r.st !== 'new') return {ok:false,err:'이미 담당자가 있습니다 ('+(r.who||'')+')',ver:NOTIFY_VER}; p.st = 'claim'; p.who = name; p.whoAt = now; line = '[출고 담당] '+name; }
  else if(op === 'ship'){ if(['new','claim','hold'].indexOf(st) < 0) return {ok:false,err:st === 'ship' ? '이미 출고한 신청입니다' : '완료된 신청입니다',ver:NOTIFY_VER}; p.st = 'ship'; p.src = null; p.shipBy = name; p.shipAt = now; p.shipNote = text || null; if(!r.who){ p.who = name; p.whoAt = now; } line = '[출고] '+name+(text ? ' · '+text : ''); }
  else if(op === 'hold'){ if(r.st === 'done' || r.st === 'ship') return {ok:false,err:'이미 출고·완료된 신청입니다',ver:NOTIFY_VER};
    const why = PT_HOLD[String(req.why||'')]; if(!why) return {ok:false,err:'보류 사유를 골라 주세요',ver:NOTIFY_VER};
    p.st = 'hold'; p.src = null; p.holdWhy = String(req.why); p.holdBy = name; p.holdAt = now; p.holdNote = text || null; if(!r.who){ p.who = name; p.whoAt = now; }
    line = '[출고 보류] '+name+' · '+why+(text ? ' · '+text : ''); }
  /* 329: 출고가 마지막 단계(사용자 결정 「완료는 의미 없음. 출고가 마지막 단계면 됨」) — done 은 보류에서 「출고 안 함 종결」만 */
  else if(op === 'done'){ if(st !== 'hold') return {ok:false,err:'보류한 신청만 「출고 안 함」으로 끝낼 수 있습니다',ver:NOTIFY_VER}; p.st = 'done'; p.doneBy = name; p.doneAt = now; p.noShip = true; if(!r.who){ p.who = name; p.whoAt = now; }
    line = '[종결 · 출고 안 함] '+name+(text ? ' · '+text : ''); }   // 엑셀 「출고 여부」 = 출고 안 함
  else if(op === 'reopen'){   // 329: 출고 안 함 종결 → 보류로 되돌림, 출고 → 출고 취소(잘못 누른 것)
    if(st === 'done'){ p.st = r.holdAt ? 'hold' : (r.who ? 'claim' : 'new'); p.doneBy = null; p.doneAt = null; p.noShip = null; line = '[다시 열림] '+name; }
    else if(st === 'ship'){ p.st = r.holdAt ? 'hold' : (r.who ? 'claim' : 'new'); p.shipAt = null; p.shipBy = null; p.shipNote = null; p.src = null; p.chk = null; line = '[출고 취소] '+name+(text ? ' · '+text : ''); }
    else return {ok:false,err:'출고했거나 종결한 신청만 되돌릴 수 있습니다',ver:NOTIFY_VER}; }
  else return {ok:false,err:'bad op',ver:NOTIFY_VER};
  let slackOk = true;
  if(P_('SLACK_BOT_TOKEN')){ try{ slackApi_('chat.postMessage',{channel:r.ch, thread_ts:r.ts, text:esc(line), username:name+' (FS Portal)', unfurl_links:false}, true); }catch(e){ slackOk = false; } }
  else slackOk = false;
  p['log/'+now+'_'+op] = {op:op, n:name, t:text||null};
  dbPatch_('talk/slack/parts/'+id, p);
  return {ok:true, slack:slackOk, ver:NOTIFY_VER};
}
/* 관리 화면 「Slack 연결 시험」 — 관리자만. 토큰·채널 초대 상태와 마지막 가져오기 결과 */
/* 208: 관리자 「목록 정리」 — 요청 여러 건을 완료로 정리(Slack 에는 아무것도 안 보냄) 또는 포털에서 삭제.
 *  삭제한 요청은 slackPull 이 마지막으로 읽은 시각 이후 글만 가져오므로 다시 들어오지 않음 */
function slackBulk_(req){
  const uid = verifyUser_(String(req.idToken||'')); if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const me = db_('talk/users/'+uid);
  if(!(db_('talk/admins/'+uid) === true && me && me.status === 'approved')) return {ok:false,err:'관리자만 할 수 있습니다',ver:NOTIFY_VER};
  const op = String(req.op||''); if(op !== 'done' && op !== 'del') return {ok:false,err:'bad op',ver:NOTIFY_VER};
  const ids = (Array.isArray(req.ids) ? req.ids : []).map(String).filter(function(id){ return /^[a-z]+_[-\w]{6,40}$/.test(id); }).slice(0,400);
  if(!ids.length) return {ok:false,err:'대상이 없습니다',ver:NOTIFY_VER};
  const now = Date.now(), name = String(me.name||'').slice(0,20), patch = {};
  ids.forEach(function(id){
    if(op === 'del') patch[id] = null;
    else { patch[id+'/st'] = 'done'; patch[id+'/doneAt'] = now; patch[id+'/doneBy'] = name; }
  });
  dbPatch_('talk/slack/req', patch);
  return {ok:true, n:ids.length, ver:NOTIFY_VER};
}
function slackTest_(req){
  const uid = verifyUser_(String(req.idToken||'')); if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const me = db_('talk/users/'+uid);
  if(!(db_('talk/admins/'+uid) === true && me && me.status === 'approved')) return {ok:false,err:'관리자만',ver:NOTIFY_VER};
  if(!P_('SLACK_BOT_TOKEN')) return {ok:false,err:'스크립트 속성 SLACK_BOT_TOKEN 이 없습니다',ver:NOTIFY_VER};
  const a = slackApi_('auth.test',{});
  const chans = Object.keys(SLACK_CH).map(function(ch){
    try{ const j = slackApi_('conversations.info',{channel:ch}); return {id:ch, name:SLACK_CH[ch].name, member:!!(j.channel&&j.channel.is_member)}; }
    catch(e){ return {id:ch, name:SLACK_CH[ch].name, member:false, err:String(e.message||e).slice(0,80)}; }
  });
  const trig = ScriptApp.getProjectTriggers().some(function(t){ return t.getHandlerFunction() === 'slackPull'; });
  if(req.pull) slackPull(true);
  let diag = null; try{ diag = slkDiag_(); }catch(e){ diag = [{err:String(e.message||e).slice(0,200)}]; }
  return {ok:true, team:a.team, bot:a.user, chans:chans, trigger:trig, diag:diag, ver:NOTIFY_VER};
}
/* 285: 「연결 시험」 진단 — 아직 ✅ 확인이 안 된 최근 요청(2일, 6건까지)마다 연결된 Slack 글이 기록에 있는지·그 글의 반응,
 *  같은 병원·장비로 2시간 안에 올라온 요청 채널 글과 그 반응을 돌려줌(저장 없음). 이름·본문은 돌려주지 않음 */
function slkDiag_(){
  const t0 = Date.now() - 2*864e5;
  const all = dbQuery_('talk/slack/req','orderBy="at"&startAt='+t0) || {};
  const ids = Object.keys(all).filter(function(id){ const r = all[id]; return r && !r.ack && r.st !== 'done' && !r.multi; })
    .sort(function(a,b){ return (+all[b].at||0) - (+all[a].at||0); }).slice(0,6);
  if(!ids.length) return [];
  const hist = {}, oldest = String(t0/1000 - 3600);
  Object.keys(SLACK_CH).forEach(function(ch){
    if(SLACK_CH[ch].type !== 'req') return;
    let cursor = '', page = 0;
    do{ const prm = {channel:ch, oldest:oldest, limit:200}; if(cursor) prm.cursor = cursor;
      const j = slackApi_('conversations.history', prm); (j.messages||[]).forEach(function(m){ hist[ch+'|'+m.ts] = m; });
      cursor = j.response_metadata && j.response_metadata.next_cursor || ''; }while(cursor && ++page < 3);
  });
  const rxOf = function(m){ return m ? ((m.reactions||[]).map(function(x){ return x.name+'×'+(x.users||[]).length; }).join(', ') || '반응 없음') : '기록에 없음'; };
  const chn = function(ch){ return SLACK_CH[ch] ? SLACK_CH[ch].name : String(ch||'-'); };
  return ids.map(function(id){
    const r = all[id], key = slkSibKey_(r);
    const near = Object.keys(hist).filter(function(k){
      const m = hist[k]; if(Math.abs(+m.ts - +r.ts) > 7200 || k === r.ch+'|'+r.ts) return false;
      const f = slkParse_(slkClean_(String(m.text||''))); return !!(f && key && slkSibKey_({f:f}) === key);
    }).map(function(k){ const ch = k.split('|')[0], ts = k.split('|')[1];
      const o = Object.keys(all).filter(function(x){ return all[x] && all[x].ch === ch && all[x].ts === ts; })[0] || '';
      return {ch:chn(ch), ts:ts, rx:rxOf(hist[k]), sub:hist[k].subtype||'', linked:o}; });
    return {id:id, ch:chn(r.ch), ts:r.ts, st:r.st, key:key || '(병원·장비 없음)', rx:rxOf(hist[r.ch+'|'+r.ts]), near:near};
  });
}
/* 290: 요청 채널 글 집계 — 학술요청이 야간·주말에 얼마나 오는지(사용자 질문). 관리자만, 저장 없음, 이름·본문·병원은 돌려주지 않음.
 *  대상 = handover 두 채널(#group-sysmex-talk 은 같은 글이 겹쳐 올라와 제외), 맨 위 글만(스레드 답글 제외), CS쉐어링 묶음 글은 접수 건마다.
 *  종류 = 학술(양식 <학술요청>·「학술 요청」) / 기술(<기술요청>·그 밖 접수) / 그 밖(양식 없는 안내·완료 글). 학술 중 머리말로 FS 팀에 다시 넘긴 것은 fwd.
 *  시간대(한국 시간) = 평일 주간 09~18시 / 평일 야간 / 주말(토·일). 공휴일은 따로 모르므로 평일로 셈(→ CS쉐어링의 평일 주간 = 대개 공휴일). */
function slkStatBand_(ms){
  const d = new Date(ms + 9*3600e3), wd = d.getUTCDay(), h = d.getUTCHours();
  if(wd === 0 || wd === 6) return 'we';
  return (h >= 9 && h < 18) ? 'wd' : 'wn';
}
function slkStatKind_(b){
  if(/<\s*학술\s*요청\s*>|학술\s*(?:요청|문의)/.test(b)) return 'acad';
  if(/<\s*기술\s*요청\s*>|\[CS쉐어링 접수\]/.test(b)) return 'tech';
  return 'etc';
}
/* 291: 학술요청 장비군 — 모델 번호를 장비군으로(XN-350/450/550·XN-L → XN-L, 그 밖은 앞 글자 XN·XR·CN·CS·UF·UC·HISCL…). 모르면 '-' */
function slkStatEq_(f){
  const raw = f && f.eq ? String(f.eq).toUpperCase().replace(/\s+/g,'') : ''; if(!raw) return '-';
  if(/^XN-?L\b|^XN-?(3|4|5)\d0\b/.test(raw)) return 'XN-L';
  const m = /^([A-Z]+)/.exec(raw); return m ? m[1] : '-';
}
/* 291: 학술요청 분야 — 장비군으로 정하고, 모르면 '미분류'.
 * 293: 장비가 없으면 글의 분야 말(2점)과 검사 코드(1점)를 세어 가장 많은 분야로(사용자 지시 「검사코드로 유추」). 같으면 응고 > 면역 > 뇨화학 > 혈액 */
const SLK_FLD = {XN:'혈액','XN-L':'혈액',XR:'혈액',XS:'혈액',XE:'혈액',XT:'혈액',XP:'혈액',KX:'혈액',POCH:'혈액',SP:'혈액',DI:'혈액',RET:'혈액',
  CS:'응고',CA:'응고',CN:'응고',HISCL:'면역',HI:'면역',UF:'뇨화학',UC:'뇨화학',UD:'뇨화학',AX:'뇨화학',UX:'뇨화학'};
const SLK_FLD_RE = [
  ['응고', /응고|fibrinogen|피브리노겐|안티트롬빈|루푸스|D-?다이머/gi,
           /\bPT\b|\bPT-?INR\b|\bA?PTT\b|\bINR\b|\bFBG\b|\bFIB\b|\bD-?DIMER\b|\bDD\b|\bFDP\b|\bAT-?(?:III|3)\b|\bLA\b|\bF(?:VIII|IX|8|9)\b|\bvWF\b|\bTT\b/gi],
  ['면역', /면역|HISCL|종양\s*표지|갑상선|감염|호르몬|매독|페리틴|트로포닌|프로칼시토닌|인슐린|코티솔/gi,
           /\bHBS?AG\b|\bANTI-?HB[SCE]\b|\bHB[SE]AB\b|\bHCV\b|\bHIV\b|\bHTLV\b|\bTP-?AB\b|\bTSH\b|\bF?T[34]\b|\bCEA\b|\bAFP\b|\bPSA\b|\bCA\s?(?:19-?9|125|15-?3)\b|\bPIVKA|\bFERRITIN\b|\bTROPONIN|\bTN[IT]\b|\b(?:NT-?PRO)?BNP\b|\bKL-?6\b|\bPROGRP\b|\bPCT\b/gi],
  ['뇨화학', /뇨|소변|요\s*침사|요\s*화학|요\s*비중|요\s*단백|요\s*당|잠혈|케톤|아질산|유로빌리|원주|urine/gi,
           /\bS\.?G\b|\bKET\b|\bBLD\b|\bURO\b|\bNIT\b|\bCAST\b|\bBACT\b|\bYLC\b|\bUACR\b/gi],
  ['혈액', /혈액|백혈구|적혈구|혈소판|혈색소|망상|도말|감별/gi,
           /\bCBC\b|\bWBC\b|\bRBC\b|\bPLT(?:-?F)?\b|\bHGB\b|\bHB\b|\bHCT\b|\bMCV\b|\bMCHC?\b|\bRDW\b|\bMPV\b|\bNEUT|\bLYMPH|\bMONO\b|\bEO\b|\bBASO\b|\bRET\b|\bIRF\b|\bIPF\b|\bNRBC\b|\bIG\b|\bWPC\b|\bDIFF\b|\bSLIDE\b/gi]];
function slkStatFld_(e, b){
  if(SLK_FLD[e]) return SLK_FLD[e];
  const t = String(b||'').replace(/혈액\s*응고/g, '응고');   // 「혈액응고」는 응고
  let best = '미분류', bs = 0;
  SLK_FLD_RE.forEach(function(x){
    const sc = 2*((t.match(x[1])||[]).length) + ((t.match(x[2])||[]).length);
    if(sc > bs){ bs = sc; best = x[0]; }
  });
  return best;
}
/* 292: 야간 접수(CS쉐어링 요청)를 지역 × 기관 유형(수탁기관·병원)으로 — 요청함 자료(talk/slack/req) 기준.
 *  지역 = 기관명 (지역)(slkNightRegion_: 수도권·강원·제주 / CENTRAL / SOUTH), 수탁기관 = 의료재단·녹십자·이원·씨젠·삼광·서울의과학연구소 등,
 *  방문 = 담당·확인자의 현장 「이동」(mv) 또는 「마칩니다」 자동 완료(autoFin) 글이 있는 건(현장 글 기준이라 실제보다 적을 수 있음) */
const SLK_LAB_RE = /의료재단|녹십자|씨젠|삼광|서울의과학연구소|\bSCL\b|랩지노믹스|이원\s*의료|수탁/i;
function slkNightStats_(t0){
  const all = dbQuery_('talk/slack/req','orderBy="at"&startAt='+t0) || {}, out = {};
  Object.keys(all).forEach(function(id){
    const r = all[id]; if(!r || r.kind !== 'night' || !r.f) return;
    const f = r.f, a = f.area || ((/\(([^)]+)\)\s*$/.exec(f.hosp||'') || [])[1]) || '';
    const g = slkNightRegion_(a) || '-', ty = SLK_LAB_RE.test(String(f.hosp||'')) ? 'lab' : 'hosp';
    const R = out[g] || (out[g] = {lab:{n:0, v:0}, hosp:{n:0, v:0}});
    R[ty].n++; if(r.mv || r.autoFin) R[ty].v++;
  });
  return out;
}
/* 293: 요청 채널 집계를 포털 DB 에 계속 쌓기(사용자 요청 「Slack 데이터를 계속 누적」) — Slack 기록은 오래 두면 볼 수 없게 될 수 있어
 *  글(접수 건)마다 작은 기록을 talk/slack/stat/{채널_ts[_묶음 순번]} 에 둠: t 시각 · c 채널(cso|night) · k 종류(a 학술·t 기술·e 그 밖) · m 묶음 글.
 *  학술요청만 e 장비군 · fw 머리말 전달 · h 기관명 · r 장비 칸 · q 글(전화번호 가림, 600자 — 분야를 나중 규칙으로 다시 정할 수 있게).
 *  쌓는 곳 = slackPull(새 글마다) + 집계를 누를 때 최근 7일 다시 읽기(빠진 글 채움). 처음 한 번은 Slack 기록 400일치를 읽어 채움(SLK_STAT_BF) */
function slkMask_(x){ return String(x||'').replace(/(\d{2,4})[-. ]?(\d{3,4})[-. ]?(\d{4})/g, '$1-****-$3'); }
function slkStatRecs_(C, m){
  if(m.thread_ts && m.thread_ts !== m.ts) return [];
  if(/^(channel_join|channel_leave|channel_topic|channel_purpose)$/.test(m.subtype||'')) return [];
  if(m.bot_id && m.username && /FS (?:포털|Portal)/.test(m.username)) return [];   // 포털에서 보낸 글
  const raw = String(m.text||''), text = slkClean_(raw); if(!text.trim()) return [];
  const ms = Math.round(+m.ts*1000), multi = (text.match(/\[CS쉐어링 접수\]/g)||[]).length > 1;
  const blocks = multi ? text.split(/(?=\[CS쉐어링 접수\])/).filter(function(b){ return /\[CS쉐어링 접수\]/.test(b); }) : [text];
  return blocks.map(function(b, bi){
    const kd = slkStatKind_(b), v = {t:ms, c:C.k, k:kd === 'acad' ? 'a' : kd === 'tech' ? 't' : 'e'};
    if(multi) v.m = 1;
    if(kd === 'acad'){
      const pf = slkParse_(b) || {};
      v.e = slkStatEq_(pf); if(!multi && slkHeadTeam_(raw, text)) v.fw = 1;
      if(pf.hosp) v.h = slkMask_(pf.hosp).slice(0,60);
      if(pf.eq) v.r = slkMask_(pf.eq).slice(0,40);
      v.q = slkMask_(b).slice(0,600);
    }
    return {k:C.k + '_' + String(m.ts).replace('.', '') + (multi ? '_' + bi : ''), v:v};
  });
}
function slkStatScan_(t0){   // Slack 기록을 읽어 talk/slack/stat 에 씀(같은 키는 덮어씀)
  const res = {n:0, more:{}};
  Object.keys(SLACK_CH).forEach(function(ch){
    const C = SLACK_CH[ch]; if(C.type !== 'req') return;
    let cursor = '', page = 0, upd = {};
    do{
      const prm = {channel:ch, oldest:String(t0/1000), limit:200}; if(cursor) prm.cursor = cursor;
      const j = slackApi_('conversations.history', prm);
      (j.messages||[]).forEach(function(m){ if(+m.ts*1000 < t0) return; slkStatRecs_(C, m).forEach(function(x){ upd['slack/stat/'+x.k] = x.v; res.n++; }); });
      if(Object.keys(upd).length >= 300){ dbTalk_(upd); upd = {}; }
      cursor = j.response_metadata && j.response_metadata.next_cursor || '';
    }while(cursor && ++page < 60);
    if(Object.keys(upd).length) dbTalk_(upd);
    if(cursor) res.more[C.k] = true;
  });
  return res;
}
function slackStats_(req){
  const uid = verifyUser_(String(req.idToken||'')); if(!uid) return {ok:false,err:'auth',ver:NOTIFY_VER};
  const me = db_('talk/users/'+uid);
  if(!(db_('talk/admins/'+uid) === true && me && me.status === 'approved')) return {ok:false,err:'관리자만',ver:NOTIFY_VER};
  const now = Date.now(), days = +req.days === 0 ? 0 : Math.max(1, Math.min(3650, +req.days || 28)), t0 = days ? now - days*864e5 : 0;
  const z = function(){ return {wd:0, wn:0, we:0}; };
  const out = {ok:true, days:days, from:t0, to:now, ch:{}, eq:{}, eqB:{}, fld:{}, week:{}, ver:NOTIFY_VER};
  // 쌓기: 처음 한 번 400일, 그 뒤로는 누를 때마다 최근 7일(빠진 글 채움·고친 규칙 반영). 토큰이 없으면 쌓아 둔 것만으로
  let scan = null;
  if(P_('SLACK_BOT_TOKEN')){
    const PS = PropertiesService.getScriptProperties(), bf = PS.getProperty('SLK_STAT_BF');
    try{ scan = slkStatScan_(now - (bf ? 7 : 400)*864e5); if(!bf) PS.setProperty('SLK_STAT_BF', String(now)); out.scanned = scan.n; out.firstFill = !bf; }
    catch(e){ out.scanErr = String(e.message||e).slice(0,160); }
  }else out.scanErr = '스크립트 속성 SLACK_BOT_TOKEN 이 없어 쌓아 둔 기록만 셉니다';
  const ov = db_('talk/slack/acadfld') || {};   // 291: 관리자가 직접 정한 분야
  out.manual = 0;
  try{ out.night = slkNightStats_(t0); }catch(e){ out.nightErr = String(e.message||e).slice(0,120); }
  const all = dbQuery_('talk/slack/stat', 'orderBy="t"&startAt='+t0) || {};
  try{ const f = dbQuery_('talk/slack/stat', 'orderBy="t"&limitToFirst=1') || {}; const k = Object.keys(f)[0]; if(k) out.since = f[k].t; }catch(e){}
  const names = {}; Object.keys(SLACK_CH).forEach(function(ch){ names[SLACK_CH[ch].k] = SLACK_CH[ch].name; });
  ['cso','night'].forEach(function(k){ out.ch[k] = {name:names[k]||k, k:k, msgs:0, blocks:0, acad:z(), tech:z(), etc:z(), fwd:0, more:!!(scan && scan.more[k])}; });
  const keys = Object.keys(all).filter(function(sk){ const v = all[sk]; return v && +v.t >= t0 && out.ch[v.c]; });
  let lo = now; keys.forEach(function(sk){ if(+all[sk].t < lo) lo = +all[sk].t; });
  const monthly = (now - (t0 || lo)) > 120*864e5; out.per = monthly ? 'm' : 'w';
  const seen = {}, unk = [];
  keys.forEach(function(sk){
    const v = all[sk], R = out.ch[v.c], ms = +v.t, band = slkStatBand_(ms);
    const mid = sk.split('_').slice(0,2).join('_'); if(!seen[mid]){ seen[mid] = 1; R.msgs++; }
    const kd = v.k === 'a' ? 'acad' : v.k === 't' ? 'tech' : 'etc'; R.blocks++; R[kd][band]++;
    const wk = monthly ? Utilities.formatDate(new Date(ms), 'Asia/Seoul', 'yy/MM')
      : Utilities.formatDate(new Date(ms - ((new Date(ms + 9*3600e3).getUTCDay()+6)%7)*864e5), 'Asia/Seoul', 'MM/dd');
    const W = out.week[wk] || (out.week[wk] = {acad:0, night:0, all:0}); W.all++;
    if(kd !== 'acad') return;
    if(v.fw) R.fwd++;
    const e = v.e || '-', E = out.eqB[e] || (out.eqB[e] = z()); E[band]++;
    const auto = slkStatFld_(e, v.q || ''), man = /^(혈액|응고|면역|뇨화학)$/.test(ov[sk]||'') ? ov[sk] : '';
    const fd = man || auto, F = out.fld[fd] || (out.fld[fd] = z()); F[band]++;
    if(man) out.manual++;
    if(auto === '미분류' || man){
      const pf = slkParse_(v.q || '') || {};
      unk.push({k:sk, at:ms, src:v.c, hosp:v.h||'', eq:v.r||'', req:slkMask_(pf.req || pf.sym || String(v.q||'').replace(/\s+/g,' ')).slice(0,160), fld:man});
    }
    if(e !== '-') out.eq[e] = (out.eq[e]||0) + 1;
    W.acad++; if(band !== 'wd') W.night++;
  });
  unk.sort(function(x, y){ return (x.fld ? 1 : 0) - (y.fld ? 1 : 0) || y.at - x.at; });
  out.unkN = unk.filter(function(u){ return !u.fld; }).length; out.unk = unk.slice(0, 200);
  return out;
}
function installSlackTrigger(){
  ScriptApp.getProjectTriggers().forEach(function(t){ if(t.getHandlerFunction() === 'slackPull') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('slackPull').timeBased().everyMinutes(1).create();
  slackPull(true);
  Logger.log('✅ 1분마다 Slack 요청 가져오기 시작');
}
function removeSlackTrigger(){
  ScriptApp.getProjectTriggers().forEach(function(t){ if(t.getHandlerFunction() === 'slackPull') ScriptApp.deleteTrigger(t); });
  Logger.log('Slack 가져오기 멈춤');
}
