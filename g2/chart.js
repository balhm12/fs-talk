// 380-4: G2 그래프 — 휴대폰 WebView 캔버스로 그려 PNG 로 안경 이미지 상자에 보낸다(안경이 흑백 16단계로 바꿈).
// 이미지 상자 크기: 가로 20~288, 세로 20~144 (SDK). 검정 바탕에 밝기만 다르게(색 없음).
const G = {bg:'#000', fg:'#fff', mid:'#9a9a9a', dim:'#555', font:'"Noto Sans KR","Malgun Gothic",sans-serif'};
function canvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = G.bg; x.fillRect(0, 0, w, h); x.textBaseline = 'middle'; return [c, x]; }
const txt = (x, s, px, py, size, color, align) => { x.font = (size || 14) + 'px ' + G.font; x.fillStyle = color || G.fg; x.textAlign = align || 'left'; x.fillText(String(s), px, py); };
/** 그래프 세로 범위 — 정한 min·max 가 있어도 실제 값이 그 밖이면 넓혀서 모든 값이 그림 안에 들어오게(낮은 만족도가 사라지지 않게) */
export function chartRange(o){
  const vals = (o.bars || []).concat(o.line || []).filter(v => v != null && !isNaN(v));
  const min = Math.min(o.min ?? 0, ...vals), max = Math.max(o.max ?? 1, ...vals);
  return [min, max > min ? max : min + 1];
}
/** 막대(+선) — labels·bars(숫자 또는 null), line(같은 길이, 선택), min·max, title, fmt */
export function barChart(o){
  const w = o.w || 280, h = o.h || 140, [c, x] = canvas(w, h);
  const top = o.title ? 22 : 6, bot = h - 20, left = 6, right = w - 6, n = (o.labels || []).length || 1;
  const [min, max] = chartRange(o), Y = v => bot - (v - min) / (max - min || 1) * (bot - top);
  if(o.title) txt(x, o.title, left, 10, 13, G.mid);
  x.strokeStyle = G.dim; x.lineWidth = 1; x.beginPath(); x.moveTo(left, bot + .5); x.lineTo(right, bot + .5); x.stroke();
  const step = (right - left) / n, bw = Math.max(4, step * .55);
  (o.bars || []).forEach((v, i) => { const cx = left + step * (i + .5);
    if(v != null){ x.fillStyle = i === n - 1 ? G.fg : G.mid; x.fillRect(Math.round(cx - bw / 2), Math.round(Y(v)), Math.round(bw), Math.max(1, Math.round(bot - Y(v))));
      if(o.fmt) txt(x, o.fmt(v), cx, Math.max(top + 6, Y(v) - 8), 11, G.fg, 'center'); }
    txt(x, o.labels[i], cx, h - 9, 11, i === n - 1 ? G.fg : G.mid, 'center'); });
  if(o.line){ x.strokeStyle = G.fg; x.lineWidth = 2; x.setLineDash([4, 3]); x.beginPath(); let st = false;
    o.line.forEach((v, i) => { if(v == null) return; const px = left + step * (i + .5); st ? x.lineTo(px, Y(v)) : x.moveTo(px, Y(v)); st = true; }); x.stroke(); x.setLineDash([]);
    o.line.forEach((v, i) => { if(v == null) return; const px = Math.round(left + step * (i + .5)), py = Math.round(Y(v)); x.fillStyle = G.bg; x.fillRect(px - 5, py - 5, 10, 10); x.fillStyle = G.fg; x.fillRect(px - 3, py - 3, 6, 6); }); }   // 점마다 네모 표시 — 한 달치만 있어도 보이게
  return c;
}
/** 목표 대비 막대(불릿) — items:[{label, value, target, max, good:'high'|'low', unit}] */
export function bulletChart(o){
  const w = o.w || 280, h = o.h || 140, [c, x] = canvas(w, h), items = o.items || [];
  const rowH = (h - (o.title ? 22 : 4)) / Math.max(1, items.length), top0 = o.title ? 22 : 4, L = 74, R = w - 52;
  if(o.title) txt(x, o.title, 6, 10, 13, G.mid);
  items.forEach((it, i) => { const cy = top0 + rowH * (i + .5), X = v => L + Math.max(0, Math.min(1, v / (it.max || 1))) * (R - L);
    txt(x, it.label, 6, cy, 13, G.mid);
    x.fillStyle = G.dim; x.fillRect(L, cy - 7, R - L, 14);
    if(it.value != null){ const ok = it.target == null ? true : it.good === 'low' ? it.value <= it.target : it.value >= it.target;
      x.fillStyle = ok ? G.fg : G.mid; x.fillRect(L, cy - 7, Math.max(2, X(it.value) - L), 14); }
    if(it.target != null){ x.fillStyle = G.fg; x.fillRect(Math.round(X(it.target)) - 1, cy - 11, 3, 22); }
    txt(x, it.value == null ? '–' : (Math.round(it.value * 10) / 10) + (it.unit || ''), w - 4, cy, 13, G.fg, 'right'); });
  return c;
}
/** 캔버스 → 안경 이미지 데이터(PNG 바이트 배열) */
export async function pngBytes(c){
  const b = await new Promise(r => c.toBlob(r, 'image/png'));
  return Array.from(new Uint8Array(await b.arrayBuffer()));
}
