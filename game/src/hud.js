// Instrument HUD: top banner, compass ribbon, minimap, manifest, big gauges.
import { W, H, PAL, clamp, fmt, angNorm } from './config.js';
import { ISLANDS, STORMS } from './world.js';
import { headingDeg, altFt, speedKt, bearingTo } from './plane.js';
import { project } from './render.js';

function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function panel(c, x, y, w, h) {
  c.fillStyle = PAL.panel; rr(c, x, y, w, h, 14); c.fill();
  c.strokeStyle = PAL.panelEdge; c.lineWidth = 2.5; rr(c, x, y, w, h, 14); c.stroke();
}
function text(c, s, x, y, size, col = PAL.cream, align = 'left', weight = 800) {
  c.font = `${weight} ${size}px system-ui`; c.textAlign = align; c.fillStyle = col; c.fillText(s, x, y);
}

export function drawHUD(c, G) {
  const p = G.plane;
  // top banner
  panel(c, 14, 12, 520, 58);
  text(c, '✉ ' + G.sortieName, 30, 38, 23, PAL.gold);
  const o = G.objectives[G.objIndex];
  text(c, o ? o.label : 'Sortie complete!', 30, 61, 16, PAL.cream, 'left', 600);
  panel(c, W - 356, 12, 342, 58);
  text(c, 'SCORE ' + fmt(G.score), W - 30, 38, 24, PAL.cream, 'right');
  text(c, G.combo > 1 ? `COMBO x${G.combo} 🔥` : `MAIL ✉ x${p.cargo}   ${fmt(G.time)}s`, W - 30, 61, 16,
    G.combo > 1 ? PAL.amber : PAL.cream, 'right', 700);
  drawCompass(c, G);
  drawMinimap(c, G);
  drawManifest(c, G);
  drawGauges(c, G);
  drawTargetMarker(c, G);
  if (G.callout) {
    const a = clamp(G.callout.t / 0.25, 0, 1) * clamp((2.2 - G.callout.t) / 0.4, 0, 1);
    const pop = 1 + Math.max(0, 0.35 - G.callout.t) * 0.9;
    c.save(); c.globalAlpha = a; c.translate(W / 2, 196); c.scale(pop, pop);
    c.font = '900 54px system-ui'; c.textAlign = 'center';
    c.lineWidth = 10; c.strokeStyle = 'rgba(43,20,44,0.9)'; c.strokeText(G.callout.text, 0, 0);
    c.fillStyle = PAL.gold; c.fillText(G.callout.text, 0, 0); c.restore();
  }
  if (p.fuel < 22 && Math.sin(G.t * 6) > 0) {
    c.save(); c.strokeStyle = 'rgba(255,60,40,0.75)'; c.lineWidth = 10; c.strokeRect(5, 5, W - 10, H - 10); c.restore();
  }
  if (G.flash > 0) { c.save(); c.globalAlpha = G.flash * 2.2; c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.restore(); }
}
function drawCompass(c, G) {
  const cx = W / 2, y = 14, wdt = 380;
  panel(c, cx - wdt / 2, y, wdt, 44);
  const deg = headingDeg(G.plane);
  c.save(); rr(c, cx - wdt / 2 + 4, y + 3, wdt - 8, 38, 10); c.clip();
  const pts = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  for (let d = -60; d <= 60; d += 15) {
    const hd = ((Math.round(deg / 15) * 15 + d) % 360 + 360) % 360;
    const x = cx + (hd - deg + (hd - deg > 180 ? -360 : hd - deg < -180 ? 360 : 0)) * 3.1;
    if (hd % 45 === 0) text(c, pts[hd / 45], x, y + 30, 19, hd === 0 ? PAL.coral : PAL.cream, 'center');
    else { c.fillStyle = 'rgba(255,243,214,0.55)'; c.fillRect(x - 1, y + 22, 2, 9); }
  }
  c.restore();
  c.fillStyle = PAL.gold;
  c.beginPath(); c.moveTo(cx - 8, y + 2); c.lineTo(cx + 8, y + 2); c.lineTo(cx, y + 14); c.closePath(); c.fill();
  text(c, String(Math.round(deg)).padStart(3, '0') + '°', cx, y + 62, 15, PAL.cream, 'center');
}
function drawMinimap(c, G) {
  const x = 14, y = 82, wdt = 216, hgt = 216;
  panel(c, x, y, wdt, hgt + 40);
  text(c, 'ARCHIPELAGO', x + 14, y + 26, 15, PAL.gold);
  const mx = wx => x + 12 + (wx + 4200) / 8400 * (wdt - 24);
  const my = wy => y + 36 + (wy + 4800) / 9600 * (hgt - 16);
  c.save(); rr(c, x + 8, y + 32, wdt - 16, hgt - 8, 10); c.clip();
  const sea = c.createLinearGradient(0, y, 0, y + hgt);
  sea.addColorStop(0, '#7a3a6e'); sea.addColorStop(1, '#0b6e8c');
  c.fillStyle = sea; c.fillRect(x + 8, y + 32, wdt - 16, hgt - 8);
  for (const s of STORMS) { c.fillStyle = 'rgba(58,51,88,0.85)'; c.beginPath(); c.arc(mx(s.x), my(s.y), s.r / 8400 * (wdt - 24), 0, 6.29); c.fill(); }
  for (const isl of ISLANDS) {
    c.fillStyle = PAL.sand; c.beginPath(); c.arc(mx(isl.x), my(isl.y), Math.max(3, isl.r / 8400 * (wdt - 24)), 0, 6.29); c.fill();
    c.fillStyle = PAL.leaf; c.beginPath(); c.arc(mx(isl.x), my(isl.y), Math.max(2, isl.r / 8400 * (wdt - 24) * 0.7), 0, 6.29); c.fill();
  }
  // route
  c.strokeStyle = 'rgba(255,181,46,0.9)'; c.lineWidth = 2; c.setLineDash([5, 4]);
  c.beginPath(); c.moveTo(mx(G.plane.x), my(G.plane.y));
  for (let i = G.objIndex; i < G.objectives.length; i++) c.lineTo(mx(G.objectives[i].x), my(G.objectives[i].y));
  c.stroke(); c.setLineDash([]);
  const o = G.objectives[G.objIndex];
  if (o) {
    const pulse = 5 + Math.sin(G.t * 5) * 2;
    c.strokeStyle = PAL.gold; c.lineWidth = 2.5;
    c.beginPath(); c.arc(mx(o.x), my(o.y), pulse + 4, 0, 6.29); c.stroke();
    c.fillStyle = PAL.coral; c.beginPath(); c.arc(mx(o.x), my(o.y), 4, 0, 6.29); c.fill();
  }
  // plane arrow
  c.save(); c.translate(mx(G.plane.x), my(G.plane.y)); c.rotate(G.plane.heading);
  c.fillStyle = '#fff'; c.strokeStyle = PAL.red; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 7); c.lineTo(0, 3); c.lineTo(-6, 7); c.closePath(); c.fill(); c.stroke();
  c.restore(); c.restore();
  const windDeg = Math.round(((Math.atan2(G.plane.windX, -G.plane.windY) * 180 / Math.PI) + 360) % 360);
  text(c, `WIND ${windDeg}° ${Math.round(Math.hypot(G.plane.windX, G.plane.windY))}kt`, x + 14, y + hgt + 30, 14, PAL.cream, 'left', 700);
}
function drawManifest(c, G) {
  const wdt = 272, x = W - wdt - 14, y = 82, rows = G.objectives.length;
  panel(c, x, y, wdt, 44 + rows * 30);
  text(c, '📋 MANIFEST', x + 14, y + 28, 16, PAL.gold);
  G.objectives.forEach((o, i) => {
    const ry = y + 58 + i * 30;
    const icon = { ring: '◎', drop: '✉', land: '⚓', rescue: '🛟', photo: '📷', storm: '⛈' }[o.type];
    text(c, o.done ? '✓' : icon, x + 14, ry, 17, o.done ? '#37d67a' : i === G.objIndex ? PAL.gold : 'rgba(255,243,214,0.6)');
    c.save(); if (o.done) c.globalAlpha = 0.55;
    text(c, o.label, x + 42, ry, 12.5, i === G.objIndex ? PAL.cream : 'rgba(255,243,214,0.75)', 'left', i === G.objIndex ? 800 : 600);
    c.restore();
  });
}
function gauge(c, cx, cy, r, label, value, frac, col, sub) {
  c.fillStyle = 'rgba(30,14,34,0.92)'; c.beginPath(); c.arc(cx, cy, r, 0, 6.29); c.fill();
  c.strokeStyle = PAL.panelEdge; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, r, 0, 6.29); c.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    c.strokeStyle = 'rgba(255,243,214,0.6)'; c.lineWidth = i % 5 === 0 ? 3 : 1.6;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    c.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3)); c.stroke();
  }
  c.strokeStyle = col; c.lineWidth = 6; c.lineCap = 'round';
  c.beginPath(); c.arc(cx, cy, r - 13, Math.PI * 0.75, Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5); c.stroke();
  const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  c.strokeStyle = '#fff'; c.lineWidth = 3.4;
  c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(na) * (r - 18), cy + Math.sin(na) * (r - 18)); c.stroke();
  c.fillStyle = PAL.gold; c.beginPath(); c.arc(cx, cy, 5, 0, 6.29); c.fill();
  text(c, value, cx, cy + r * 0.52, r * 0.34, PAL.cream, 'center', 900);
  text(c, label, cx, cy + r + 17, 13, PAL.gold, 'center');
  if (sub) text(c, sub, cx, cy - r * 0.42, 12, 'rgba(255,243,214,0.75)', 'center', 600);
}
function drawGauges(c, G) {
  const p = G.plane, cy = H - 92;
  panel(c, 14, H - 168, 452, 154);
  gauge(c, 96, cy, 56, 'ALTITUDE ft', fmt(altFt(p)), altFt(p) / 2600, '#37c8d6', p.vspeed > 6 ? '▲ climb' : p.vspeed < -6 ? '▼ sink' : 'level');
  gauge(c, 240, cy, 56, 'AIRSPEED kt', String(Math.round(speedKt(p))), speedKt(p) / 170, PAL.amber, p.speed < 42 ? 'STALL!' : '');
  gauge(c, 384, cy, 56, 'HEADING', String(Math.round(headingDeg(p))).padStart(3, '0') + '°', headingDeg(p) / 360, '#b388ff');
  panel(c, W - 466, H - 168, 452, 154);
  gauge(c, W - 384, cy, 56, 'FUEL', Math.round(p.fuel) + '%', p.fuel / 100, p.fuel < 22 ? PAL.coral : '#37d67a');
  gauge(c, W - 240, cy, 56, 'HULL', Math.round(p.hull) + '%', p.hull / 100, p.hull < 35 ? PAL.coral : PAL.gold);
  // throttle quadrant
  const tx = W - 118, ty = H - 148, th = 104;
  text(c, 'THR', tx + 16, ty - 8, 13, PAL.gold, 'center');
  c.fillStyle = 'rgba(255,243,214,0.18)'; rr(c, tx, ty, 32, th, 8); c.fill();
  const fh = th * p.throttle;
  const tg = c.createLinearGradient(0, ty + th, 0, ty);
  tg.addColorStop(0, '#37d67a'); tg.addColorStop(0.7, PAL.gold); tg.addColorStop(1, PAL.coral);
  c.fillStyle = tg; rr(c, tx, ty + th - fh, 32, fh, 8); c.fill();
  text(c, Math.round(p.throttle * 100) + '%', tx + 16, ty + th + 20, 14, PAL.cream, 'center');
  // cargo pips centre-bottom
  for (let i = 0; i < 6; i++) {
    c.save(); c.globalAlpha = i < p.cargo ? 1 : 0.22;
    text(c, '✉', W / 2 - 75 + i * 30, H - 18, 22, PAL.gold, 'center'); c.restore();
  }
}
function drawTargetMarker(c, G) {
  const o = G.objectives[G.objIndex]; if (!o) return;
  const p = G.plane, d = Math.hypot(p.x - o.x, p.y - o.y);
  const q = project(G, o.x, o.y, o.alt || 0);
  const label = `${Math.round(d / 10) / 100} km`;
  if (q && q.x > 250 && q.x < W - 250 && q.y > 90 && q.y < H - 190) {
    c.save(); c.translate(q.x, q.y - 64); c.rotate(Math.PI / 4);
    c.fillStyle = PAL.gold; c.fillRect(-9, -9, 18, 18);
    c.strokeStyle = PAL.ink; c.lineWidth = 2.4; c.strokeRect(-9, -9, 18, 18); c.restore();
    text(c, label, q.x, q.y - 86, 16, PAL.cream, 'center');
  } else {
    const b = bearingTo(p, o.x, o.y);
    const ex = clamp(W / 2 + Math.sin(b) * 470, 270, W - 270), ey = clamp(330 - Math.cos(b) * 190, 130, 470);
    c.save(); c.translate(ex, ey); c.rotate(b);
    c.fillStyle = PAL.gold; c.strokeStyle = PAL.ink; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(0, -24); c.lineTo(15, 12); c.lineTo(0, 4); c.lineTo(-15, 12); c.closePath(); c.fill(); c.stroke();
    c.restore();
    text(c, label, ex, ey + 38, 16, PAL.cream, 'center');
  }
}
