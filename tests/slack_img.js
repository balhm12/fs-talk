// 359: Slack 글 사진 → 드라이브(줄인 사진), 같은 파일은 한 번만, 권한 없으면 멈추고 안내, NEW CRM 지난 글 사진 채우기
const assert=require('assert');const t=require('./slack_pull.js');t.cache.at='tok';
const CH='C0CSMM0EYAW',now=Date.now()/1000;
const made=[];let dl=0,deny=false;
globalThis.DriveApp={getFoldersByName:()=>({hasNext:()=>false}),createFolder:n=>({getFoldersByName:()=>({hasNext:()=>false}),createFolder:x=>({createFile:b=>{const f={id:'D'+(made.length+1),b,setDescription(){},setSharing(){},setTrashed(){},getId(){return this.id}};made.push(f);return f;}})}),Access:{ANYONE_WITH_LINK:1},Permission:{VIEW:1}};
const orig=t.ctx.UrlFetchApp.fetch;
t.ctx.UrlFetchApp.fetch=function(u,o={}){
  if(u.startsWith('https://files.example.invalid/')){dl++;const ok=!deny;return {getResponseCode:()=>200,getHeaders:()=>({'Content-Type':ok?'image/jpeg':'text/html'}),getBlob:()=>({getBytes:()=>[1,2,3],setName(){return this}}),getContentText:()=>''};}
  if(deny&&u.startsWith('https://slack.com/api/files.info'))return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:false,error:'missing_scope'})};
  return orig.call(this,u,o);};
const img=(id,w)=>({id,mimetype:'image/png',name:id+'.png',thumb_1024:'https://files.example.invalid/'+id,thumb_1024_w:1024,thumb_1024_h:768,original_w:2000,original_h:1500});
const pdf={id:'FPDF',mimetype:'application/pdf',name:'a.pdf'};
t.props['SLK_CHAN_ALL_'+CH]='1';t.props['SLK_CHAN_BF_'+CH]='1';
t.hist[CH]=[{ts:(now-20).toFixed(6),user:'U2',subtype:'file_share',text:'저장 오류',files:[img('FA1'),pdf]},{ts:(now-10).toFixed(6),user:'U2',subtype:'file_share',text:'',files:[img('FA2'),img('FA3')]}];
t.g.slackPull(true);
const room=t.db.talk.msgs.sk_crm;const byTs=ts=>Object.values(room).find(v=>v.slk.ts===ts);
const m1=byTs(t.hist[CH][0].ts),m2=byTs(t.hist[CH][1].ts);
assert(m1&&m1.slk.img&&m1.slk.img.length===1&&m1.slk.img[0].mime==='image/jpeg'&&m1.slk.img[0].w===1024,'사진 1장 드라이브로·크기');
assert(/\(첨부 1개 — Slack 에서 보기\)$/.test(m1.text),'PDF 는 첨부 표시로: '+m1.text);
assert(m2&&m2.slk.img.length===2&&m2.text==='','사진만 있는 글: 글 없이 사진 2장');
assert(t.db.talk.slack.imgs&&t.db.talk.slack.imgs.FA1&&t.db.talk.slack.imgs.FA1.id,'받은 사진 기록');
const dl1=dl;assert(dl1===3,'세 장 받음: '+dl1);
// 같은 파일 다시 → 다시 받지 않음(지난 사진 채우기도 이미 받은 것은 건너뜀)
delete t.props['SLK_IMG_DONE_'+CH];delete t.cache['slkImgBf_'+CH];t.g.slackPull(true);
assert(dl===dl1,'다시 받지 않음');
assert(t.props['SLK_IMG_DONE_'+CH]==='1','지난 사진 채우기 끝 표시');
// 권한 없음 → 멈추고 안내, 사진은 첨부 표시로
deny=true;t.hist[CH].unshift({ts:(now-5).toFixed(6),user:'U2',subtype:'file_share',text:'새 글',files:[img('FB1')]});
t.props['SLK_TS_'+CH]=(now-15).toFixed(6);t.g.slackPull(true);
const m3=byTs(t.hist[CH][0].ts);
assert(m3&&!m3.slk.img&&/\(첨부 1개/.test(m3.text),'권한 없으면 첨부 표시');
assert(!t.db.talk.slack.meta.err,'373: 권한 없음은 오류로 띄우지 않음: '+t.db.talk.slack.meta.err);
assert(+t.db.talk.slack.meta.imgOff>0,'373: 권한 없음 안내(imgOff)');
// 373: 6시간 동안은 사진 받기를 다시 시도하지 않음(파일 요청 0)
{const before=dl;t.hist[CH].unshift({ts:(now-3).toFixed(6),user:'U2',subtype:'file_share',text:'또 새 글',files:[img('FB2')]});t.g.slackPull(true);
 assert(dl===before,'373: 쉬는 동안 사진 요청 안 함');assert(!t.db.talk.slack.meta.err,'373: 다음 실행에도 오류 없음');}
assert(!t.db.talk.slack.imgs.FB1,'권한 없을 때는 실패 기록을 남기지 않음(권한 받은 뒤 다시 받게)');
console.log('slack_img 359: 통과');
