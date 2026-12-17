// 364: 권한(files:read)이 없던 동안 「첨부 n개」로 들어온 지난 사진(원글·댓글·팀방 복사본)을 권한이 생긴 뒤 다시 받음
const assert=require('assert');const t=require('./slack_pull.js');t.cache.at='tok';
const CH='C0CSMM0EYAW',now=Date.now()/1000;let deny=true,dl=0;const made=[];
globalThis.DriveApp={getFoldersByName:()=>({hasNext:()=>false}),createFolder:n=>({getFoldersByName:()=>({hasNext:()=>false}),createFolder:x=>({createFile:b=>{const f={id:'D'+(made.length+1),setDescription(){},setSharing(){},setTrashed(){},getId(){return this.id}};made.push(f);return f;}})}),Access:{ANYONE_WITH_LINK:1},Permission:{VIEW:1}};
const orig=t.ctx.UrlFetchApp.fetch;
t.ctx.UrlFetchApp.fetch=function(u,o={}){
  if(u.startsWith('https://files.example.invalid/')){dl++;return {getResponseCode:()=>200,getHeaders:()=>({'Content-Type':deny?'text/html':'image/jpeg'}),getBlob:()=>({getBytes:()=>[1,2,3],setName(){return this}}),getContentText:()=>''};}
  if(deny&&u.startsWith('https://slack.com/api/files.info'))return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({ok:false,error:'missing_scope'})};
  return orig.call(this,u,o);};
const img=id=>({id,mimetype:'image/png',name:id+'.png',thumb_1024:'https://files.example.invalid/'+id,thumb_1024_w:800,thumb_1024_h:600});
t.props['SLK_CHAN_ALL_'+CH]='1';t.props['SLK_CHAN_BF_'+CH]='1';t.props['SLK_IMG_DONE_'+CH]='1';t.props['SLK_THR_DONE_'+CH]='1';
const p1=(now-50).toFixed(6);
t.hist[CH]=[{ts:p1,user:'U2',subtype:'file_share',text:'화면 오류',files:[img('FX1'),{id:'FPDF',mimetype:'application/pdf',name:'a.pdf'}],reply_count:1,latest_reply:(now-40).toFixed(6)}];
t.replies[CH+'|'+p1]=[{ts:(now-40).toFixed(6),user:'U3',subtype:'file_share',text:'이렇게 해 보세요',files:[img('FX2')]}];
t.props['SLK_TS_'+CH]=(now-60).toFixed(6);
t.g.slackPull(true);
const room=()=>t.db.talk.msgs.sk_crm,mm=()=>Object.values(room()).find(v=>v.slk&&v.slk.ts===p1);
assert(mm()&&!mm().slk.img&&/\(첨부 2개/.test(mm().text),'권한 없을 때: 첨부 2개로 들어옴 '+(mm()&&mm().text));
assert(mm().slk.th&&/\(첨부 1개/.test(mm().slk.th[0].t),'댓글 사진도 첨부 표시');
assert(!t.props['SLK_IMGFIX_DONE_'+CH],'권한 없을 때는 끝 표시 안 함');
// 권한이 생김 → 4분 간격 기다림 없이 다음 실행
assert(+t.props.SLK_IMG_NOPERM>0,'373: 권한 없음 기억(6시간 쉼)');
// 373: 6시간이 지나 다시 확인할 때가 됨
deny=false;delete t.props.SLK_IMG_NOPERM;for(const k of Object.keys(t.cache))if(/^slkImgFix|^slkThr/.test(k))delete t.cache[k];
t.g.slackPull(true);
assert(mm().slk.img&&mm().slk.img.length===1,'원글 사진 받음: '+JSON.stringify(mm().slk));
assert(/^화면 오류\n\(첨부 1개 — Slack 에서 보기\)$/.test(mm().text),'PDF 만 첨부로 남음: '+mm().text);
assert(mm().slk.th[0].img&&mm().slk.th[0].img.length===1&&!/첨부/.test(mm().slk.th[0].t),'댓글 사진 받음');
assert(t.props['SLK_IMGFIX_DONE_'+CH]==='1','다 하면 끝 표시');
const n=dl;delete t.cache.slkImgFix;t.g.slackPull(true);assert(dl===n,'끝난 뒤 다시 안 받음');
console.log('slack_img_fix 364: 통과');
