// 380: 안경 앱 꾸러미용 build/ 만들기 — 화면 파일 + SDK 한 파일 복사, 버전은 G2_VERSION(없으면 app.json 그대로)
import fs from 'node:fs';
import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname), out = path.join(here, 'build'), dist = path.join(out, 'dist');
fs.rmSync(out, {recursive:true, force:true}); fs.mkdirSync(dist, {recursive:true});
for(const f of ['index.html', 'main.js', 'view.js', 'chart.js']) fs.copyFileSync(path.join(here, f), path.join(dist, f));
fs.copyFileSync(path.join(here, 'node_modules/@evenrealities/even_hub_sdk/dist/index.js'), path.join(dist, 'sdk.js'));
const app = JSON.parse(fs.readFileSync(path.join(here, 'app.json'), 'utf8'));
if(process.env.G2_VERSION){ if(!/^\d+\.\d+\.\d+$/.test(process.env.G2_VERSION)) throw new Error('G2_VERSION 형식'); app.version = process.env.G2_VERSION; }
fs.writeFileSync(path.join(out, 'app.json'), JSON.stringify(app, null, 2));
console.log('build/ 준비됨 — 버전 ' + app.version);
