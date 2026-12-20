// Instrument HUD v2 — SQUALL-style maximal frame: top mission/weather/score
// strips, left archipelago panel, right manifest, bottom gauge cluster with
// attitude ball, ribbon callouts, corner badges and a soft vignette.
import { W, H, PAL, clamp, fmt, angNorm } from './config.js';
import { ISLANDS, STORMS } from './world.js';
import { headingDeg, altFt, speedKt, bearingTo } from './plane.js';
import { project } from './render.js';

let vignetteCache = null;
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function panel(c, x, y, w, h) {
  c.fillStyle = 'rgba(42,21,48,0.92)'; rr(c, x, y, w, h, 14); c.fill();
  c.fillStyle = 'rgba(255,214,170,0.10)'; rr(c, x + 3, y + 3, w - 6, Math.min(20, h * 0.3), 11); c.fill();
  c.strokeStyle = PAL.panelEdge; c.lineWidth = 2.5; rr(c, x, y, w, h, 14); c.stroke();
  c.strokeStyle = 'rgba(255,243,214,0.22)'; c.lineWidth = 1.4; rr(c, x + 3.5, y + 3.5, w - 7, h - 7, 11); c.stroke();
}
function text(c, s, x, y, size, col = PAL.cream, align = 'left', weight = 800) {
  c.font = `${weight} ${size}px system-ui`; c.textAlign = align; c.fillStyle = col; c.fillText(s, x, y);
}
function bar(c, x, y, w, h, frac, col) {
  c.fillStyle = 'rgba(255,243,214,0.16)'; rr(c, x, y, w, h, h / 2); c.fill();
  if (frac > 0.01) {
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, col); g.addColorStop(1, '#ffe27a');
    c.fillStyle = g; rr(c, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2); c.fill();
  }
}

export function drawHUD(c, G) {
  const p = G.plane, o = G.objectives[G.objIndex];
  // ---------- top-left: mission strip with leg pips + distance
  panel(c, 12, 10, 452, 66);
  text(c, '✉ ' + G.sortieName.toUpperCase(), 28, 40, 27, PAL.gold);
  text(c, G.sortieIndex >= 0 ? `SORTIE ${G.sortieIndex + 1}/18` : 'FREE FLIGHT', 448, 38, 14, 'rgba(255,243,214,0.75)', 'right', 700);
  text(c, o ? '▸ ' + o.label : 'Sortie complete!', 28, 62, 16.5, PAL.cream, 'left', 700);
  if (o) {
    const d = Math.hypot(p.x - o.x, p.y - o.y);
    text(c, (d / 1000).toFixed(2) + ' km', 448, 62, 16, '#7fe8dd', 'right', 900);
  }
  G.objectives.forEach((ob, i) => { // leg pips under the strip
    const x = 28 + i * 26, y = 86;
    c.fillStyle = ob.done ? '#37d67a' : i === G.objIndex ? PAL.gold : 'rgba(255,243,214,0.3)';
    c.beginPath(); c.arc(x, y, i === G.objIndex ? 8 : 6.4, 0, 6.29); c.fill();
    c.strokeStyle = 'rgba(43,20,44,0.9)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, i === G.objIndex ? 8 : 6.4, 0, 6.29); c.stroke();
    if (ob.done) text(c, '✓', x, y + 4.4, 11, '#12351f', 'center', 900);
  });
  // ---------- top-right: score + combo fire meter + clock
  panel(c, W - 464, 10, 452, 66);
  text(c, 'SCORE', W - 448, 34, 14, 'rgba(255,243,214,0.75)', 'left', 700);
  text(c, fmt(G.score), W - 448, 66, 35, PAL.cream, 'left', 900);
  text(c, `⏱ ${fmt(G.time)}s`, W - 28, 36, 17, PAL.cream, 'right', 800);
  text(c, `BEST ${fmt(Math.max(G.best, G.score))}`, W - 28, 58, 13.5, 'rgba(255,243,214,0.7)', 'right', 700);
  const comboFrac = G.combo > 0 ? clamp(G.comboTimer / 14, 0, 1) : 0;
  text(c, G.combo > 1 ? `🔥 COMBO x${G.combo}` : 'COMBO —', W - 268, 38, 22,
    G.combo > 1 ? PAL.amber : 'rgba(255,243,214,0.55)', 'left', 900);
  bar(c, W - 268, 46, 150, 14, comboFrac, PAL.coral);
  drawCompass(c, G);
  drawMinimap(c, G);
  drawWeather(c, G);
  drawManifest(c, G);
  drawGauges(c, G);
  drawTargetMarker(c, G);
  // corner badges: medals + cargo
  panel(c, 12, H - 44, 196, 34);
  text(c, `🏅 MEDALS ${G.medals.size}/12`, 26, H - 21, 15, PAL.gold);
  panel(c, W - 208, H - 44, 196, 34);
  text(c, `✉ MAIL x${p.cargo} · ${Math.round(p.cargo * 18)} kg`, W - 194, H - 21, 15, PAL.cream);
  // ---------- ribbon callout
  if (G.callout) {
    const a = clamp(G.callout.t / 0.22, 0, 1) * clamp((2.2 - G.callout.t) / 0.4, 0, 1);
    const pop = 1 + Math.max(0, 0.32 - G.callout.t) * 1.05;
    c.save(); c.globalAlpha = a; c.translate(W / 2, 172); c.scale(pop, pop);
    c.font = '900 51px system-ui';
    const tw = c.measureText(G.callout.text).width, bw = tw + 78;
    // ribbon tails
    c.fillStyle = '#b83a6e';
    c.beginPath(); c.moveTo(-bw / 2 - 6, -30); c.lineTo(-bw / 2 - 40, -40); c.lineTo(-bw / 2 - 29, 0);
    c.lineTo(-bw / 2 - 40, 40); c.lineTo(-bw / 2 - 6, 30); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(bw / 2 + 6, -30); c.lineTo(bw / 2 + 40, -40); c.lineTo(bw / 2 + 29, 0);
    c.lineTo(bw / 2 + 40, 40); c.lineTo(bw / 2 + 6, 30); c.closePath(); c.fill();
    const rg = c.createLinearGradient(0, -42, 0, 42);
    rg.addColorStop(0, 'rgba(88,36,84,0.96)'); rg.addColorStop(0.5, 'rgba(58,24,62,0.96)'); rg.addColorStop(1, 'rgba(40,17,46,0.96)');
    c.fillStyle = rg; rr(c, -bw / 2, -38, bw, 76, 18); c.fill();
    c.strokeStyle = PAL.gold; c.lineWidth = 3.4; rr(c, -bw / 2, -38, bw, 76, 18); c.stroke();
    c.strokeStyle = 'rgba(255,243,214,0.35)'; c.lineWidth = 1.6; rr(c, -bw / 2 + 5, -33, bw - 10, 66, 14); c.stroke();
    for (const sx of [-bw / 2 + 26, bw / 2 - 26]) text(c, '★', sx, 9, 26, PAL.gold, 'center', 900);
    // twinkling mini-stars along the ribbon edges
    for (let i = 0; i < 7; i++) {
      const sx = -bw / 2 + 52 + i * (bw - 104) / 6, tw2 = 0.55 + 0.45 * Math.sin(G.t * 7 + i * 1.7);
      c.save(); c.globalAlpha = tw2;
      text(c, '✦', sx, i % 2 ? -24 : 32, 13, '#ffe9a8', 'center', 900);
      c.restore();
    }
    c.textAlign = 'center';
    c.lineWidth = 9; c.strokeStyle = 'rgba(43,20,44,0.9)'; c.strokeText(G.callout.text, 0, 17);
    const tg = c.createLinearGradient(0, -30, 0, 26);
    tg.addColorStop(0, '#fff3c4'); tg.addColorStop(0.55, PAL.gold); tg.addColorStop(1, PAL.amber);
    c.fillStyle = tg; c.fillText(G.callout.text, 0, 17);
    c.restore();
  }
  // vignette (pre-rendered once)
  if (!vignetteCache) {
    vignetteCache = document.createElement('canvas');
    vignetteCache.width = W; vignetteCache.height = H;
    const vc = vignetteCache.getContext('2d');
    const vg = vc.createRadialGradient(W / 2, H / 2, H * 0.52, W / 2, H / 2, H * 0.98);
    vg.addColorStop(0, 'rgba(30,10,40,0)'); vg.addColorStop(1, 'rgba(30,10,40,0.34)');
    vc.fillStyle = vg; vc.fillRect(0, 0, W, H);
  }
  c.drawImage(vignetteCache, 0, 0);
  if (p.inStorm) { // storm edge tint
    const sg = c.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 0.95);
    sg.addColorStop(0, 'rgba(40,50,110,0)'); sg.addColorStop(1, 'rgba(40,50,110,0.4)');
    c.fillStyle = sg; c.fillRect(0, 0, W, H);
  }
  if (p.fuel < 22 && Math.sin(G.t * 6) > 0) {
    c.save(); c.strokeStyle = 'rgba(255,60,40,0.8)'; c.lineWidth = 11; c.strokeRect(5.5, 5.5, W - 11, H - 11); c.restore();
    text(c, '⚠ LOW FUEL', W / 2, 128, 21, PAL.coral, 'center', 900);
  }
  if (G.flash > 0) { c.save(); c.globalAlpha = G.flash * 2.2; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.restore(); }
}
function drawCompass(c, G) {
  const cx = W / 2, y = 10, wdt = 336;
  panel(c, cx - wdt / 2, y, wdt, 50);
  const deg = headingDeg(G.plane);
  c.save(); rr(c, cx - wdt / 2 + 4, y + 3, wdt - 8, 44, 11); c.clip();
  const pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  for (let d = -75; d <= 75; d += 15) {
    const hd = ((Math.round(deg / 15) * 15 + d) % 360 + 360) % 360;
    let rel = hd - deg; if (rel > 180) rel -= 360; if (rel < -180) rel += 360;
    const x = cx + rel * 2.15;
    if (hd % 45 === 0) text(c, pts[hd / 45], x, y + 33, 20, hd === 0 ? PAL.coral : PAL.cream, 'center', 900);
    else { c.fillStyle = 'rgba(255,243,214,0.55)'; c.fillRect(x - 1, y + 24, 2, 10); }
  }
  // objective bearing bug
  const o = G.objectives[G.objIndex];
  if (o) {
    const b = bearingTo(G.plane, o.x, o.y) * 180 / Math.PI;
    if (Math.abs(b) < 78) {
      c.fillStyle = '#37d67a';
      c.beginPath(); c.moveTo(cx + b * 2.15 - 7, y + 44); c.lineTo(cx + b * 2.15 + 7, y + 44);
      c.lineTo(cx + b * 2.15, y + 33); c.closePath(); c.fill();
    }
  }
  c.restore();
  c.fillStyle = PAL.gold;
  c.beginPath(); c.moveTo(cx - 9, y + 1); c.lineTo(cx + 9, y + 1); c.lineTo(cx, y + 15); c.closePath(); c.fill();
  panel(c, cx - 44, y + 54, 88, 30);
  text(c, String(Math.round(deg)).padStart(3, '0') + '°', cx, y + 76, 19, PAL.cream, 'center', 900);
}
function drawMinimap(c, G) {
  const x = 12, y = 100, wdt = 238, hgt = 238;
  panel(c, x, y, wdt, hgt + 74);
  text(c, '🗺 ARCHIPELAGO', x + 14, y + 27, 15.5, PAL.gold);
  text(c, '12 ISLES', x + wdt - 14, y + 27, 12.5, 'rgba(255,243,214,0.7)', 'right', 700);
  const mx = wx => x + 12 + (wx + 4200) / 8400 * (wdt - 24);
  const my = wy => y + 38 + (wy + 4800) / 9600 * (hgt - 14);
  c.save(); rr(c, x + 8, y + 34, wdt - 16, hgt - 6, 10); c.clip();
  const sea = c.createLinearGradient(0, y, 0, y + hgt);
  sea.addColorStop(0, '#8a3a72'); sea.addColorStop(0.5, '#14586e'); sea.addColorStop(1, '#0b6e8c');
  c.fillStyle = sea; c.fillRect(x + 8, y + 34, wdt - 16, hgt - 6);
  c.strokeStyle = 'rgba(255,243,214,0.14)'; c.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    c.beginPath(); c.moveTo(x + 8 + i * (wdt - 16) / 6, y + 34); c.lineTo(x + 8 + i * (wdt - 16) / 6, y + 28 + hgt); c.stroke();
    c.beginPath(); c.moveTo(x + 8, y + 34 + i * (hgt - 6) / 6); c.lineTo(x + wdt - 8, y + 34 + i * (hgt - 6) / 6); c.stroke();
  }
  for (const s of STORMS) {
    const sx = mx(s.x), sy = my(s.y);
    c.fillStyle = 'rgba(46,40,80,0.55)';
    c.beginPath(); c.arc(sx, sy, s.r / 8400 * (wdt - 24), 0, 6.29); c.fill();
    // drawn storm glyph: cloud puffs + lightning bolt (emoji rendered as a dark blob)
    c.fillStyle = '#cfd6ff';
    for (const [ox, oy, orr] of [[-6, 1, 5.2], [0, -2.4, 6.4], [6, 1, 5.2]])
      { c.beginPath(); c.arc(sx + ox, sy + oy, orr, 0, 6.29); c.fill(); }
    c.fillRect(sx - 10, sy + 0.5, 20, 4.4);
    c.fillStyle = '#ffe27a';
    c.beginPath(); c.moveTo(sx + 1.6, sy + 3); c.lineTo(sx - 3.4, sy + 10.5);
    c.lineTo(sx - 0.2, sy + 10.5); c.lineTo(sx - 2, sy + 16);
    c.lineTo(sx + 4.4, sy + 8); c.lineTo(sx + 1.2, sy + 8); c.closePath(); c.fill();
  }
  for (const isl of ISLANDS) {
    const r = Math.max(3.4, isl.r / 8400 * (wdt - 24));
    c.fillStyle = PAL.sand; c.beginPath(); c.arc(mx(isl.x), my(isl.y), r, 0, 6.29); c.fill();
    c.fillStyle = isl.kind === 'volcano' ? '#8a5a7a' : PAL.leaf;
    c.beginPath(); c.arc(mx(isl.x), my(isl.y), r * 0.68, 0, 6.29); c.fill();
    if (isl.kind === 'lighthouse') text(c, '✦', mx(isl.x), my(isl.y) + 4, 11, '#ffe27a', 'center', 900);
  }
  c.strokeStyle = 'rgba(255,181,46,0.95)'; c.lineWidth = 2.2; c.setLineDash([5, 4]); c.lineDashOffset = -G.t * 16;
  c.beginPath(); c.moveTo(mx(G.plane.x), my(G.plane.y));
  for (let i = G.objIndex; i < G.objectives.length; i++) c.lineTo(mx(G.objectives[i].x), my(G.objectives[i].y));
  c.stroke(); c.setLineDash([]);
  const o = G.objectives[G.objIndex];
  if (o) {
    const pulse = 6 + Math.sin(G.t * 5) * 2.4;
    c.strokeStyle = PAL.gold; c.lineWidth = 2.6;
    c.beginPath(); c.arc(mx(o.x), my(o.y), pulse + 4, 0, 6.29); c.stroke();
    c.fillStyle = PAL.coral; c.beginPath(); c.arc(mx(o.x), my(o.y), 4.4, 0, 6.29); c.fill();
  }
  c.save(); c.translate(mx(G.plane.x), my(G.plane.y)); c.rotate(G.plane.heading);
  c.fillStyle = '#fff'; c.strokeStyle = PAL.red; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 3.4); c.lineTo(-7, 8); c.closePath(); c.fill(); c.stroke();
  c.restore(); c.restore();
  // nearest islands list
  const near = ISLANDS.map(isl => ({ isl, d: Math.hypot(G.plane.x - isl.x, G.plane.y - isl.y) }))
    .sort((a, b) => a.d - b.d).slice(0, 2);
  near.forEach((n, i) => {
    text(c, '⚓ ' + n.isl.name, x + 14, y + hgt + 34 + i * 22, 13.5, PAL.cream, 'left', 700);
    text(c, (n.d / 1000).toFixed(1) + ' km', x + wdt - 14, y + hgt + 34 + i * 22, 13, '#7fe8dd', 'right', 800);
  });
}
function drawWeather(c, G) {
  const x = 12, y = 100 + 238 + 82, wdt = 238, hgt = 76;
  panel(c, x, y, wdt, hgt);
  const p = G.plane;
  const windDeg = Math.round(((Math.atan2(p.windX, -p.windY) * 180 / Math.PI) + 360) % 360);
  const windKt = Math.round(Math.hypot(p.windX, p.windY));
  text(c, p.inStorm ? '⛈ STORM CELL!' : '🌤 GOLDEN HOUR', x + 14, y + 26, 15.5, p.inStorm ? PAL.coral : PAL.gold);
  // wind arrow dial
  const cx = x + wdt - 36, cy = y + 30;
  c.strokeStyle = 'rgba(255,243,214,0.5)'; c.lineWidth = 1.8;
  c.beginPath(); c.arc(cx, cy, 19, 0, 6.29); c.stroke();
  c.save(); c.translate(cx, cy); c.rotate(windDeg * Math.PI / 180);
  c.fillStyle = '#7fe8dd';
  c.beginPath(); c.moveTo(0, -15); c.lineTo(5.4, 6); c.lineTo(0, 2); c.lineTo(-5.4, 6); c.closePath(); c.fill();
  c.restore();
  text(c, `WIND ${String(windDeg).padStart(3, '0')}° ${windKt}kt`, x + 14, y + 50, 14.5, PAL.cream, 'left', 800);
  text(c, p.inStorm ? 'TURBULENCE — HULL!' : `GUST ${p.gust >= 0 ? '+' : ''}${Math.round(p.gust * 9)}kt · VIS 10km`,
    x + 14, y + 68, 12.5, p.inStorm ? PAL.coral : 'rgba(255,243,214,0.75)', 'left', 700);
}
function drawManifest(c, G) {
  const wdt = 292, x = W - wdt - 12, y = 100, rows = G.objectives.length;
  const hgt = 52 + rows * 31 + 148;
  panel(c, x, y, wdt, hgt);
  text(c, '📋 MANIFEST', x + 14, y + 30, 17, PAL.gold);
  text(c, `${G.objIndex}/${rows} LEGS`, x + wdt - 14, y + 30, 13, 'rgba(255,243,214,0.75)', 'right', 800);
  G.objectives.forEach((o, i) => {
    const ry = y + 62 + i * 31;
    if (i === G.objIndex) {
      c.fillStyle = 'rgba(255,181,46,0.18)'; rr(c, x + 8, ry - 21, wdt - 16, 28, 8); c.fill();
      c.strokeStyle = 'rgba(255,181,46,0.65)'; c.lineWidth = 1.6; rr(c, x + 8, ry - 21, wdt - 16, 28, 8); c.stroke();
    }
    const icon = { ring: '◎', drop: '✉', land: '⚓', rescue: '🛟', photo: '📷', storm: '⛈' }[o.type];
    text(c, o.done ? '✓' : icon, x + 16, ry, 18, o.done ? '#37d67a' : i === G.objIndex ? PAL.gold : 'rgba(255,243,214,0.6)');
    c.save(); if (o.done) c.globalAlpha = 0.55;
    text(c, o.label, x + 46, ry, 13.5, i === G.objIndex ? PAL.cream : 'rgba(255,243,214,0.78)', 'left', i === G.objIndex ? 800 : 600);
    c.restore();
  });
  const by = y + 52 + rows * 31 + 8;
  c.strokeStyle = 'rgba(255,181,46,0.4)'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(x + 14, by); c.lineTo(x + wdt - 14, by); c.stroke();
  // cargo hold visual
  text(c, 'CARGO HOLD', x + 14, by + 24, 13, PAL.gold, 'left', 800);
  for (let i = 0; i < 6; i++) {
    const sx = x + 118 + i * 27;
    c.save(); c.globalAlpha = i < G.plane.cargo ? 1 : 0.2;
    c.fillStyle = '#c98d4e'; rr(c, sx, by + 6, 23, 21, 5); c.fill();
    c.fillStyle = PAL.red; c.fillRect(sx, by + 14, 23, 4.4);
    text(c, '✉', sx + 11.5, by + 22, 12, PAL.cream, 'center', 900);
    c.restore();
  }
  // combo fire meter + stats mini-grid
  text(c, G.combo > 1 ? `🔥 COMBO x${G.combo}` : 'COMBO', x + 14, by + 56, 15,
    G.combo > 1 ? PAL.amber : 'rgba(255,243,214,0.6)', 'left', 900);
  bar(c, x + 118, by + 45, wdt - 132, 12, G.combo > 0 ? clamp(G.comboTimer / 14, 0, 1) : 0, PAL.coral);
  // tailwind streak meter: ride the wind to charge the +500 bonus
  const tw = G.tailwind || 0;
  text(c, '🌬 TAILWIND', x + 14, by + 86, 14,
    tw >= 60 ? '#7df0ff' : 'rgba(255,243,214,0.75)', 'left', 900);
  bar(c, x + 122, by + 75, wdt - 178, 12, tw / 100, '#37c8d6');
  text(c, tw >= 85 ? 'MAX!' : Math.round(tw) + '%', x + wdt - 14, by + 86, 14, '#7df0ff', 'right', 900);
  const stats = [['◎ RINGS', G.stats.rings], ['✉ PERFECT', G.stats.perfect],
    ['📷 PHOTOS', G.stats.photos], ['🛟 RESCUES', G.stats.rescues]];
  stats.forEach(([k, v], i) => {
    const sx = x + 14 + (i % 2) * 140, sy = by + 114 + Math.floor(i / 2) * 24;
    text(c, k, sx, sy, 12.5, 'rgba(255,243,214,0.75)', 'left', 700);
    text(c, String(v), sx + 118, sy, 15, PAL.cream, 'right', 900);
  });
  // pilot card fills the right column down to the gauge cluster
  const py = y + hgt + 10, ph = Math.min(112, H - 206 - py);
  if (ph > 62) {
    panel(c, x, py, wdt, ph);
    // pilot portrait medallion
    const pcx = x + 42, pcy = py + ph / 2;
    c.fillStyle = PAL.gold; c.beginPath(); c.arc(pcx, pcy, 30, 0, 6.29); c.fill();
    c.fillStyle = '#7cc7e8'; c.beginPath(); c.arc(pcx, pcy, 26, 0, 6.29); c.fill();
    c.fillStyle = '#f2c49b'; c.beginPath(); c.arc(pcx, pcy + 3, 15, 0, 6.29); c.fill();
    c.fillStyle = PAL.red; c.beginPath(); c.arc(pcx, pcy - 3, 16, Math.PI, 0); c.fill();
    c.fillStyle = '#2b1a2e'; rr(c, pcx - 13, pcy - 6, 26, 8, 4); c.fill();
    c.fillStyle = '#9fe0f5';
    c.beginPath(); c.arc(pcx - 6.4, pcy - 2, 4.6, 0, 6.29); c.fill();
    c.beginPath(); c.arc(pcx + 6.4, pcy - 2, 4.6, 0, 6.29); c.fill();
    c.strokeStyle = '#2b1a2e'; c.lineWidth = 2.4;
    c.beginPath(); c.arc(pcx, pcy + 7, 5.6, 0.3, Math.PI - 0.3); c.stroke();
    text(c, 'CAPT. MARA SOL', x + 84, py + 30, 16, PAL.cream, 'left', 900);
    text(c, 'Sunpost Air Mail · SP-01', x + 84, py + 50, 12.5, 'rgba(255,243,214,0.75)', 'left', 700);
    text(c, `🏅 ${G.medals.size}/12 · BEST ${fmt(Math.max(G.best, G.score))}`, x + 84, py + 72, 13, PAL.gold, 'left', 800);
    if (ph > 92) text(c, `TOTAL ${fmt(G.totalScore + G.score)} PTS`, x + 84, py + 94, 12.5, 'rgba(255,243,214,0.75)', 'left', 700);
  }
}
function gauge(c, cx, cy, r, label, value, frac, col, sub) {
  c.fillStyle = '#3d2444'; c.beginPath(); c.arc(cx, cy, r + 5, 0, 6.29); c.fill();
  c.strokeStyle = PAL.panelEdge; c.lineWidth = 2.6; c.beginPath(); c.arc(cx, cy, r + 5, 0, 6.29); c.stroke();
  c.fillStyle = 'rgba(22,10,28,0.96)'; c.beginPath(); c.arc(cx, cy, r, 0, 6.29); c.fill();
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * 0.75 + i / 20 * Math.PI * 1.5, major = i % 5 === 0;
    c.strokeStyle = major ? 'rgba(255,243,214,0.9)' : 'rgba(255,243,214,0.4)';
    c.lineWidth = major ? 3.2 : 1.6;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * (r - (major ? 12 : 8)), cy + Math.sin(a) * (r - (major ? 12 : 8)));
    c.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3)); c.stroke();
  }
  c.strokeStyle = col; c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath(); c.arc(cx, cy, r - 16, Math.PI * 0.75, Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5); c.stroke();
  const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  c.save(); c.shadowColor = col; c.shadowBlur = 9; // needle glow
  c.strokeStyle = '#fff'; c.lineWidth = 3.8;
  c.beginPath(); c.moveTo(cx - Math.cos(na) * 9, cy - Math.sin(na) * 9);
  c.lineTo(cx + Math.cos(na) * (r - 20), cy + Math.sin(na) * (r - 20)); c.stroke();
  c.restore();
  c.fillStyle = PAL.gold; c.beginPath(); c.arc(cx, cy, 5.6, 0, 6.29); c.fill();
  c.fillStyle = 'rgba(22,10,28,0.85)'; rr(c, cx - r * 0.52, cy + r * 0.2, r * 1.04, r * 0.42, 6); c.fill();
  text(c, value, cx, cy + r * 0.5, r * 0.44, PAL.cream, 'center', 900);
  text(c, label, cx, cy - r - 13, 14.5, PAL.gold, 'center', 900);
  if (sub) text(c, sub, cx, cy - r * 0.4, 12.5, sub === 'STALL!' ? PAL.coral : 'rgba(255,243,214,0.8)', 'center', 800);
  // glass glint
  c.save(); c.globalAlpha = 0.16; c.fillStyle = '#fff';
  c.beginPath(); c.ellipse(cx - r * 0.34, cy - r * 0.42, r * 0.42, r * 0.2, -0.7, 0, 6.29); c.fill(); c.restore();
}
function attitude(c, cx, cy, r, bank, pitch) {
  c.fillStyle = '#3d2444'; c.beginPath(); c.arc(cx, cy, r + 5, 0, 6.29); c.fill();
  c.strokeStyle = PAL.panelEdge; c.lineWidth = 2.6; c.beginPath(); c.arc(cx, cy, r + 5, 0, 6.29); c.stroke();
  c.save(); c.beginPath(); c.arc(cx, cy, r, 0, 6.29); c.clip();
  c.translate(cx, cy); c.rotate(-bank * 0.85); c.translate(0, pitch * r * 0.55);
  const skyG = c.createLinearGradient(0, -r * 1.6, 0, 0);
  skyG.addColorStop(0, '#3a7bd5'); skyG.addColorStop(1, '#9fd8f0');
  c.fillStyle = skyG; c.fillRect(-r * 1.7, -r * 1.7, r * 3.4, r * 1.7);
  const gndG = c.createLinearGradient(0, 0, 0, r * 1.7);
  gndG.addColorStop(0, '#c98d4e'); gndG.addColorStop(1, '#7a4a2a');
  c.fillStyle = gndG; c.fillRect(-r * 1.7, 0, r * 3.4, r * 1.7);
  c.fillStyle = '#fff'; c.fillRect(-r * 1.7, -1.6, r * 3.4, 3.2);
  c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2.2;
  for (const [fy, fw] of [[-0.42, 0.34], [-0.8, 0.22], [0.42, 0.34], [0.8, 0.22]]) {
    c.beginPath(); c.moveTo(-r * fw, r * fy); c.lineTo(r * fw, r * fy); c.stroke();
  }
  c.restore();
  // fixed aircraft symbol + bank ticks
  c.strokeStyle = PAL.gold; c.lineWidth = 4.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(cx - r * 0.62, cy); c.lineTo(cx - r * 0.2, cy); c.lineTo(cx - r * 0.2, cy + r * 0.14);
  c.moveTo(cx + r * 0.62, cy); c.lineTo(cx + r * 0.2, cy); c.lineTo(cx + r * 0.2, cy + r * 0.14); c.stroke();
  c.fillStyle = PAL.gold; c.beginPath(); c.arc(cx, cy, 4.4, 0, 6.29); c.fill();
  for (const ba of [-0.52, -0.26, 0, 0.26, 0.52]) {
    c.strokeStyle = 'rgba(255,243,214,0.85)'; c.lineWidth = ba === 0 ? 3.4 : 2.2;
    c.beginPath();
    c.moveTo(cx + Math.sin(ba) * (r - 2), cy - Math.cos(ba) * (r - 2));
    c.lineTo(cx + Math.sin(ba) * (r - 11), cy - Math.cos(ba) * (r - 11)); c.stroke();
  }
  c.save(); c.translate(cx, cy); c.rotate(-bank * 0.85);
  c.fillStyle = PAL.coral;
  c.beginPath(); c.moveTo(-6, -r + 13); c.lineTo(6, -r + 13); c.lineTo(0, -r + 23); c.closePath(); c.fill();
  c.restore();
  text(c, 'ATTITUDE', cx, cy - r - 16, 13, PAL.gold, 'center', 900);
}
function drawGauges(c, G) {
  const p = G.plane, cy = H - 104;
  // left cluster: altitude / airspeed / attitude / heading
  panel(c, 12, H - 196, 512, 142);
  gauge(c, 80, cy, 55, 'ALTITUDE ft', fmt(altFt(p)), altFt(p) / 2600, '#37c8d6',
    p.vspeed > 6 ? '▲ CLIMB' : p.vspeed < -6 ? '▼ SINK' : 'LEVEL');
  gauge(c, 208, cy, 55, 'AIRSPEED kt', String(Math.round(speedKt(p))), speedKt(p) / 170, PAL.amber,
    p.speed < 42 ? 'STALL!' : '');
  attitude(c, 336, cy, 52, p.bank, p.pitch);
  gauge(c, 464, cy, 55, 'HEADING', String(Math.round(headingDeg(p))).padStart(3, '0') + '°', headingDeg(p) / 360, '#b388ff');
  // centre-bottom cargo pips in the gap between clusters
  for (let i = 0; i < 6; i++) {
    c.save(); c.globalAlpha = i < p.cargo ? 1 : 0.22;
    text(c, '✉', W / 2 - 75 + i * 30, H - 16, 23, PAL.gold, 'center', 900); c.restore();
  }
  // right cluster: fuel / hull / vertical-speed tape / throttle quadrant
  panel(c, W - 524, H - 196, 512, 142);
  gauge(c, W - 464, cy, 55, 'FUEL', Math.round(p.fuel) + '%', p.fuel / 100, p.fuel < 22 ? PAL.coral : '#37d67a',
    p.fuel < 22 ? 'LOW!' : '');
  gauge(c, W - 336, cy, 55, 'HULL', Math.round(p.hull) + '%', p.hull / 100, p.hull < 35 ? PAL.coral : PAL.gold,
    p.hull < 35 ? 'DAMAGE' : '');
  const tx = W - 238, ty = H - 176, th = 94;
  text(c, 'V/S', tx + 17, ty - 4, 12.5, PAL.gold, 'center', 900);
  c.fillStyle = 'rgba(255,243,214,0.14)'; rr(c, tx, ty + 4, 34, th, 8); c.fill();
  const vsFrac = clamp(p.vspeed / 60, -1, 1);
  c.fillStyle = vsFrac >= 0 ? '#37d67a' : PAL.coral;
  const vh = Math.abs(vsFrac) * th / 2;
  rr(c, tx + 3, vsFrac >= 0 ? ty + 4 + th / 2 - vh : ty + 4 + th / 2, 28, Math.max(4, vh), 5); c.fill();
  c.fillStyle = '#fff'; c.fillRect(tx, ty + 4 + th / 2 - 1.4, 34, 2.8);
  text(c, (p.vspeed >= 0 ? '+' : '') + Math.round(p.vspeed * 10), tx + 17, ty + th + 24, 13.5, PAL.cream, 'center', 900);
  const qx = W - 150, qy = H - 176, qh = 94;
  text(c, 'THROTTLE', qx + 26, qy - 4, 12.5, PAL.gold, 'center', 900);
  c.fillStyle = 'rgba(255,243,214,0.14)'; rr(c, qx, qy + 4, 52, qh, 9); c.fill();
  for (let i = 0; i <= 4; i++) {
    c.fillStyle = 'rgba(255,243,214,0.5)';
    c.fillRect(qx + 54, qy + 4 + i * qh / 4 - 1, 9, 2);
  }
  const fh = qh * p.throttle;
  const tg = c.createLinearGradient(0, qy + qh, 0, qy);
  tg.addColorStop(0, '#37d67a'); tg.addColorStop(0.7, PAL.gold); tg.addColorStop(1, PAL.coral);
  c.fillStyle = tg; rr(c, qx + 4, qy + 4 + qh - fh, 44, Math.max(8, fh - 4), 7); c.fill();
  // throttle lever knob
  c.fillStyle = '#2b1a2e'; rr(c, qx - 4, qy + 4 + qh - fh - 9, 60, 17, 8); c.fill();
  c.strokeStyle = PAL.gold; c.lineWidth = 2.4; rr(c, qx - 4, qy + 4 + qh - fh - 9, 60, 17, 8); c.stroke();
  text(c, Math.round(p.throttle * 100) + '%', qx + 26, qy + qh + 28, 16, PAL.cream, 'center', 900);
}
function drawTargetMarker(c, G) {
  const o = G.objectives[G.objIndex]; if (!o) return;
  const p = G.plane, d = Math.hypot(p.x - o.x, p.y - o.y);
  const q = project(G, o.x, o.y, o.alt || 0);
  const label = `${(d / 1000).toFixed(2)} km`;
  if (q && q.x > 270 && q.x < W - 270 && q.y > 120 && q.y < H - 230) {
    c.save(); c.translate(q.x, q.y - 74); c.rotate(Math.PI / 4);
    c.fillStyle = PAL.gold; c.fillRect(-10, -10, 20, 20);
    c.strokeStyle = PAL.ink; c.lineWidth = 2.6; c.strokeRect(-10, -10, 20, 20); c.restore();
    c.font = '900 17px system-ui'; c.textAlign = 'center';
    c.lineWidth = 4.4; c.strokeStyle = 'rgba(43,20,44,0.85)';
    c.strokeText(label, q.x, q.y - 98);
    c.fillStyle = PAL.cream; c.fillText(label, q.x, q.y - 98);
  } else {
    const b = bearingTo(p, o.x, o.y);
    const ex = clamp(W / 2 + Math.sin(b) * 440, 290, W - 290), ey = clamp(330 - Math.cos(b) * 180, 150, 450);
    c.save(); c.translate(ex, ey); c.rotate(b);
    c.fillStyle = PAL.gold; c.strokeStyle = PAL.ink; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(0, -27); c.lineTo(17, 14); c.lineTo(0, 5); c.lineTo(-17, 14); c.closePath(); c.fill(); c.stroke();
    c.restore();
    c.font = '900 17px system-ui'; c.textAlign = 'center';
    c.lineWidth = 4.4; c.strokeStyle = 'rgba(43,20,44,0.85)';
    c.strokeText(label, ex, ey + 42);
    c.fillStyle = PAL.cream; c.fillText(label, ex, ey + 42);
  }
}
