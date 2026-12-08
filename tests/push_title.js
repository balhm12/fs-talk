// 341: 알림 제목은 보낸 사람 이름이 먼저(포털 글·Slack 글 한 건)
const assert=require('assert'),gs=require('fs').readFileSync(__dirname+'/../apps-script/notify.gs','utf8');
assert(/: \(msg\.name\|\|''\) \+ ' · ' \+ roomName_\(room\);/.test(gs),'포털 방 글: 이름 · 방');
assert(/'👥 ' \+ \(msg\.name\|\|''\) \+ ' · ' \+ groupName/.test(gs),'그룹: 이름 · 그룹');
assert(/hits\.length === 1 \? last\.p\.name \+ ' · ' \+ rl/.test(gs),'Slack 한 건: 이름 · 방');
assert(!/roomName_\(room\) \+ ' · ' \+ \(msg\.name/.test(gs)&&!/\+ ' · ' \+ last\.p\.name \+ ' \(Slack\)'/.test(gs),'방 이름이 먼저 오는 옛 형식 없음');
console.log('push_title ok');
