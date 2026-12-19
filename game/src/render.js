// Pseudo-3D golden-hour renderer: sky, sea, islands, props, rings, floatplane.
import { W, H, PAL, clamp, lerp, rng, angNorm } from './config.js';
import { ISLANDS, SHIPS, BALLOONS, STORMS, REFUEL, islandProps } from './world.js';

const F = 760;
export function project(G, wx, wy, wz = 0) {
  const p = G.plane, dx = wx - p.x, dy = wy - p.y;
  const sh = Math.sin(p.heading), ch = Math.cos(p.heading);
  const fwd = dx * sh - dy * ch, rgt = dx * ch + dy * sh;
  if (fwd < 30) return null;
  const horizon = 318 + p.pitch * 70, camAlt = p.alt + 95;
  return { x: W / 2 + rgt / fwd * F, y: horizon + (camAlt - wz) / fwd * 620, s: F / fwd, fwd, horizon };
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function ell(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, 6.29); c.fill(); }

export function drawScene(c, G) {
  const p = G.plane, horizon = 318 + p.pitch * 70;
  // sky
  const sky = c.createLinearGradient(0, 0, 0, horizon + 40);
  sky.addColorStop(0, PAL.sky1); sky.addColorStop(0.45, PAL.sky2); sky.addColorStop(0.78, PAL.sky3); sky.addColorStop(1, PAL.sky4);
  c.fillStyle = sky; c.fillRect(0, 0, W, horizon + 42);
  // sun toward the west
  const sunDiff = angNorm(-Math.PI / 2 - p.heading);
  const sunX = W / 2 + Math.tan(clamp(sunDiff, -1.2, 1.2)) * F, sunY = horizon - 78;
  const glow = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, 300);
  glow.addColorStop(0, 'rgba(255,236,170,0.95)'); glow.addColorStop(0.25, 'rgba(255,170,80,0.45)'); glow.addColorStop(1, 'rgba(255,140,80,0)');
  c.fillStyle = glow; c.fillRect(sunX - 300, sunY - 300, 600, 600);
  ell(c, sunX, sunY, 46, 46, '#fff0b8'); ell(c, sunX, sunY, 36, 36, '#ffe27a');
  drawClouds(c, G, horizon);
  // sea
  const sea = c.createLinearGradient(0, horizon, 0, H);
  sea.addColorStop(0, '#f7a56b'); sea.addColorStop(0.12, '#2fb3b8'); sea.addColorStop(0.5, PAL.sea); sea.addColorStop(1, PAL.seaDeep);
  c.fillStyle = sea; c.fillRect(0, horizon, W, H - horizon);
  // sun glitter path
  c.save(); c.globalAlpha = 0.35; c.fillStyle = '#ffd98a';
  c.beginPath(); c.moveTo(sunX - 26, horizon); c.lineTo(sunX + 26, horizon);
  c.lineTo(sunX + 190, H); c.lineTo(sunX - 190, H); c.closePath(); c.fill(); c.restore();
  drawSeaSparkle(c, G, horizon);
  // world objects far -> near
  const items = [];
  const add = (x, y, z, fn) => { const q = project(G, x, y, z); if (q && q.fwd < 7200) items.push({ fwd: q.fwd, q, fn }); };
  for (const isl of ISLANDS) add(isl.x, isl.y, 0, q => drawIsland(c, G, isl, q));
  for (const s of SHIPS) add(s.x, s.y, 0, q => drawShip(c, s, q));
  for (const b of BALLOONS) add(b.x, b.y, b.z + Math.sin(G.t * 0.4 + b.ph) * 18, q => drawBalloon(c, b, q));
  for (const s of STORMS) add(s.x, s.y, 300, q => drawStorm(c, G, s, q));
  for (const b of REFUEL) add(b.x, b.y, 0, q => drawBuoy(c, q, '#37d67a', 'FUEL'));
  G.objectives.forEach((o, i) => { if (!o.done && i >= G.objIndex) add(o.x, o.y, o.alt || 0, q => drawObjective(c, G, o, q, i === G.objIndex)); });
  for (const s of G.sacks) if (!s.done) add(s.x, s.y, s.alt, q => drawSack(c, q));
  items.sort((a, b) => b.fwd - a.fwd);
  for (const it of items) it.fn(it.q);
  drawParticles(c, G);
  drawBirds(c, G);
}
function drawClouds(c, G, horizon) {
  const r = rng(777);
  for (let i = 0; i < 26; i++) {
    const az = r() * 6.28, el = 30 + r() * 190, wdt = 90 + r() * 220;
    const diff = angNorm(az - G.plane.heading);
    if (Math.abs(diff) > 1.25) continue;
    const x = W / 2 + Math.tan(diff) * F, y = horizon - el, a = 0.16 + r() * 0.3;
    c.save(); c.globalAlpha = a; c.fillStyle = i % 3 ? '#ffd9c2' : '#ffb7c9';
    ell(c, x, y, wdt, wdt * 0.16, c.fillStyle); ell(c, x - wdt * 0.4, y + 6, wdt * 0.55, wdt * 0.12, c.fillStyle);
    ell(c, x + wdt * 0.42, y + 5, wdt * 0.6, wdt * 0.13, c.fillStyle); c.restore();
  }
}
function drawSeaSparkle(c, G, horizon) {
  c.save(); c.strokeStyle = 'rgba(255,240,200,0.5)'; c.lineWidth = 2;
  const r = rng(4242);
  for (let i = 0; i < 130; i++) {
    const gx = Math.floor((G.plane.x + (r() - 0.5) * 9000) / 260) * 260 + (i % 7) * 31;
    const gy = Math.floor((G.plane.y + (r() - 0.5) * 9000) / 260) * 260 + (i % 5) * 43;
    const q = project(G, gx, gy, 0);
    if (!q || q.y < horizon + 4 || q.y > H) continue;
    const len = clamp(46 * q.s, 3, 60), wob = Math.sin(G.t * 2 + i) * 3;
    c.globalAlpha = clamp(q.s * 0.8, 0.08, 0.55);
    c.beginPath(); c.moveTo(q.x - len / 2 + wob, q.y); c.lineTo(q.x + len / 2 + wob, q.y); c.stroke();
  }
  c.restore();
}
function drawIsland(c, G, isl, q) {
  const rx = clamp(isl.r * q.s * 0.92, 2, 900), ry = rx * 0.30;
  if (q.x < -rx - 80 || q.x > W + rx + 80) return;
  ell(c, q.x, q.y + ry * 0.35, rx * 1.12, ry * 0.8, 'rgba(255,240,200,0.35)');       // shallows
  ell(c, q.x, q.y, rx, ry, PAL.sand);
  ell(c, q.x, q.y - ry * 0.22, rx * 0.84, ry * 0.82, isl.kind === 'volcano' ? '#6b4a5e' : PAL.leaf);
  ell(c, q.x - rx * 0.2, q.y - ry * 0.4, rx * 0.5, ry * 0.5, isl.kind === 'volcano' ? '#7d5a6b' : '#3fbf72');
  const u = rx / 100; // unit scale
  if (isl.kind === 'volcano' || isl.kind === 'peak') {
    const hgt = rx * (isl.kind === 'volcano' ? 0.62 : 0.5);
    c.fillStyle = isl.kind === 'volcano' ? '#5e3d55' : '#7a6a8c';
    c.beginPath(); c.moveTo(q.x - rx * 0.55, q.y - ry * 0.3); c.lineTo(q.x, q.y - ry * 0.3 - hgt); c.lineTo(q.x + rx * 0.55, q.y - ry * 0.3); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,220,190,0.5)';
    c.beginPath(); c.moveTo(q.x, q.y - ry * 0.3 - hgt); c.lineTo(q.x + rx * 0.55, q.y - ry * 0.3); c.lineTo(q.x + rx * 0.18, q.y - ry * 0.3); c.closePath(); c.fill();
    if (isl.kind === 'volcano') {
      ell(c, q.x, q.y - ry * 0.3 - hgt + 3 * u, rx * 0.13, ry * 0.16, '#ff6a2a');
      for (let i = 0; i < 5; i++) {
        const ph = (G.t * 0.14 + i / 5) % 1;
        c.save(); c.globalAlpha = 0.5 * (1 - ph);
        ell(c, q.x + ph * rx * 0.5, q.y - ry * 0.3 - hgt - ph * rx * 0.8, rx * (0.1 + ph * 0.22), rx * (0.07 + ph * 0.14), '#e8d8e8');
        c.restore();
      }
    } else ell(c, q.x, q.y - ry * 0.3 - hgt + 4 * u, rx * 0.12, ry * 0.14, '#fff3d6');
  }
  if (isl.kind === 'lighthouse') {
    const bx = q.x + rx * 0.25, by = q.y - ry * 0.5, th = rx * 0.85;
    c.fillStyle = '#fff3d6'; c.beginPath();
    c.moveTo(bx - 9 * u, by); c.lineTo(bx - 6 * u, by - th); c.lineTo(bx + 6 * u, by - th); c.lineTo(bx + 9 * u, by); c.closePath(); c.fill();
    c.fillStyle = PAL.red;
    for (let i = 0; i < 3; i++) c.fillRect(bx - (8 - i) * u, by - th * (0.25 + i * 0.27), (16 - i * 2) * u, th * 0.13);
    ell(c, bx, by - th - 5 * u, 8 * u, 7 * u, '#ffe27a');
    const ba = G.t * 0.7 + isl.hue;
    c.save(); c.globalAlpha = 0.30; c.fillStyle = '#fff0b8';
    c.beginPath(); c.moveTo(bx, by - th - 5 * u);
    c.lineTo(bx + Math.cos(ba) * rx * 1.7, by - th + Math.sin(ba) * rx * 0.35);
    c.lineTo(bx + Math.cos(ba) * rx * 1.7, by - th + Math.sin(ba) * rx * 0.35 + 16 * u); c.closePath(); c.fill(); c.restore();
  }
  for (const pr of islandProps(isl)) {
    const px = q.x + pr.dx * rx, py = q.y - ry * 0.25 + pr.dy * ry, ps = u * pr.s;
    if (ps < 0.25) continue;
    if (isl.kind === 'village' || isl.kind === 'port') {
      if (pr.t < 0.55) { // hut
        c.fillStyle = '#fff0d0'; c.fillRect(px - 9 * ps, py - 11 * ps, 18 * ps, 11 * ps);
        c.fillStyle = pr.t < 0.28 ? PAL.red : PAL.teal;
        c.beginPath(); c.moveTo(px - 12 * ps, py - 11 * ps); c.lineTo(px, py - 20 * ps); c.lineTo(px + 12 * ps, py - 11 * ps); c.closePath(); c.fill();
        c.fillStyle = '#ffe27a'; c.fillRect(px - 3 * ps, py - 8 * ps, 6 * ps, 6 * ps);
      } else palm(c, px, py, ps);
    } else if (isl.kind !== 'volcano' && isl.kind !== 'peak') palm(c, px, py, ps);
    else if (pr.t < 0.5) { c.fillStyle = '#4e7a52'; ell(c, px, py - 4 * ps, 9 * ps, 6 * ps, '#4e7a52'); }
  }
  if (isl.kind === 'port') { // dock + crates
    c.fillStyle = '#8a5a3a'; c.fillRect(q.x - rx * 0.2, q.y + ry * 0.55, rx * 0.75, Math.max(2, 5 * u));
    const cols = ['#ff5a4e', '#ffb52e', '#12a5b4'];
    for (let i = 0; i < 5; i++) { c.fillStyle = cols[i % 3]; c.fillRect(q.x - rx * 0.1 + i * 17 * u, q.y + ry * 0.32, 14 * u, 12 * u); }
  }
  if (rx > 46) { // name plate
    c.save(); c.font = `700 ${clamp(15 * u, 11, 21)}px system-ui`; c.textAlign = 'center';
    const tw = c.measureText(isl.name).width + 18;
    c.fillStyle = 'rgba(43,20,44,0.72)'; rr(c, q.x - tw / 2, q.y + ry * 0.72, tw, 24, 12); c.fill();
    c.fillStyle = PAL.cream; c.fillText(isl.name, q.x, q.y + ry * 0.72 + 17); c.restore();
  }
}
function palm(c, x, y, s) {
  c.strokeStyle = '#7a4a2a'; c.lineWidth = Math.max(1, 3.4 * s); c.lineCap = 'round';
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 5 * s, y - 16 * s, x + 11 * s, y - 27 * s); c.stroke();
  c.strokeStyle = PAL.leafDark; c.lineWidth = Math.max(1, 3 * s);
  for (let i = 0; i < 6; i++) {
    const a = -0.3 - i * 0.52;
    c.beginPath(); c.moveTo(x + 11 * s, y - 27 * s);
    c.quadraticCurveTo(x + 11 * s + Math.cos(a) * 15 * s, y - 27 * s + Math.sin(a) * 11 * s - 4 * s,
      x + 11 * s + Math.cos(a) * 23 * s, y - 27 * s + Math.sin(a) * 15 * s + 6 * s); c.stroke();
  }
  ell(c, x + 9 * s, y - 25 * s, 3.4 * s, 3.4 * s, '#8a5a3a'); ell(c, x + 14 * s, y - 24 * s, 3.4 * s, 3.4 * s, '#8a5a3a');
}
function drawShip(c, s, q) {
  const u = clamp(q.s, 0.02, 2.2); if (u < 0.05) return;
  c.save(); c.translate(q.x, q.y);
  c.fillStyle = 'rgba(255,255,255,0.4)'; ell(c, -46 * u, 8 * u, 52 * u, 6 * u, 'rgba(255,255,255,0.35)');
  c.fillStyle = ['#37474f', '#6d2a3a', '#24506b'][s.hue];
  c.beginPath(); c.moveTo(-52 * u, 0); c.lineTo(58 * u, 0); c.lineTo(44 * u, 15 * u); c.lineTo(-40 * u, 15 * u); c.closePath(); c.fill();
  const cols = ['#ff5a4e', '#ffb52e', '#12a5b4', '#2fae5f'];
  for (let i = 0; i < 4; i++) { c.fillStyle = cols[(i + s.hue) % 4]; c.fillRect((-44 + i * 21) * u, -17 * u, 19 * u, 16 * u); }
  c.fillStyle = '#fff3d6'; c.fillRect(38 * u, -30 * u, 15 * u, 30 * u);
  c.fillStyle = '#2b1a2e'; c.fillRect(41 * u, -26 * u, 9 * u, 6 * u);
  c.restore();
}
function drawBalloon(c, b, q) {
  const u = clamp(q.s, 0.02, 2.4); if (u < 0.05) return;
  const cols = [['#ff5a4e', '#fff3d6'], ['#12a5b4', '#ffb52e'], ['#b83a6e', '#ffd166'], ['#2fae5f', '#fff3d6']][b.hue];
  c.save(); c.translate(q.x, q.y);
  for (let i = -2; i <= 2; i++) { c.fillStyle = cols[Math.abs(i) % 2]; ell(c, i * 13 * u, 0, 15 * u, 30 * u, c.fillStyle); }
  c.strokeStyle = 'rgba(43,26,46,0.6)'; c.lineWidth = Math.max(1, 1.6 * u);
  c.beginPath(); c.moveTo(-14 * u, 24 * u); c.lineTo(-8 * u, 44 * u); c.moveTo(14 * u, 24 * u); c.lineTo(8 * u, 44 * u); c.stroke();
  c.fillStyle = '#8a5a3a'; c.fillRect(-10 * u, 44 * u, 20 * u, 13 * u);
  c.restore();
}
function drawStorm(c, G, s, q) {
  const rx = clamp(s.r * q.s * 0.8, 4, 700); if (rx < 14) return;
  c.save();
  for (let i = 0; i < 7; i++) {
    const ox = (i - 3) * rx * 0.24, oy = Math.sin(i * 2.4) * rx * 0.07;
    c.globalAlpha = 0.88; ell(c, q.x + ox, q.y + oy, rx * 0.34, rx * 0.20, i % 2 ? '#3a3358' : '#4a4270');
  }
  c.globalAlpha = 0.5; c.strokeStyle = '#bcd8ff'; c.lineWidth = Math.max(1, rx * 0.008);
  const r = rng(99);
  for (let i = 0; i < 40; i++) {
    const x = q.x + (r() - 0.5) * rx * 1.5, y = q.y + rx * 0.16 + r() * rx * 0.5;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - rx * 0.03, y + rx * 0.09); c.stroke();
  }
  if (Math.sin(G.t * 2.7 + s.x) > 0.93) {
    c.globalAlpha = 0.95; c.strokeStyle = '#ffe27a'; c.lineWidth = Math.max(2, rx * 0.02);
    c.beginPath(); let x = q.x, y = q.y + rx * 0.1; c.moveTo(x, y);
    for (let i = 0; i < 4; i++) { x += (i % 2 ? 1 : -1) * rx * 0.06; y += rx * 0.14; c.lineTo(x, y); } c.stroke();
  }
  c.restore();
}
function drawBuoy(c, q, col, label) {
  const u = clamp(q.s, 0.02, 2.6); if (u < 0.06) return;
  ell(c, q.x, q.y + 4 * u, 26 * u, 7 * u, 'rgba(255,255,255,0.4)');
  c.fillStyle = col; c.beginPath(); c.moveTo(q.x - 13 * u, q.y + 4 * u); c.lineTo(q.x, q.y - 30 * u); c.lineTo(q.x + 13 * u, q.y + 4 * u); c.closePath(); c.fill();
  c.fillStyle = '#fff3d6'; c.fillRect(q.x - 8 * u, q.y - 16 * u, 16 * u, 6 * u);
  ell(c, q.x, q.y - 33 * u, 5 * u, 5 * u, '#ffe27a');
  if (u > 0.3) { c.font = `800 ${clamp(13 * u, 10, 18)}px system-ui`; c.textAlign = 'center'; c.fillStyle = PAL.cream; c.fillText(label, q.x, q.y + 26 * u); }
}
function drawObjective(c, G, o, q, active) {
  const pulse = 1 + Math.sin(G.t * 4) * 0.05;
  if (o.type === 'ring') {
    const rx = clamp(150 * q.s, 3, 340) * pulse, ry = rx * 0.94;
    c.save(); c.globalAlpha = active ? 1 : 0.4;
    c.strokeStyle = 'rgba(255,181,46,0.45)'; c.lineWidth = clamp(rx * 0.16, 2, 26);
    c.beginPath(); c.ellipse(q.x, q.y, rx, ry, 0, 0, 6.29); c.stroke();
    c.strokeStyle = PAL.gold; c.lineWidth = clamp(rx * 0.07, 2, 13);
    c.beginPath(); c.ellipse(q.x, q.y, rx, ry, 0, 0, 6.29); c.stroke();
    c.strokeStyle = '#fff3d6'; c.lineWidth = clamp(rx * 0.03, 1, 6);
    c.beginPath(); c.ellipse(q.x, q.y, rx * 0.9, ry * 0.9, 0, 0, 6.29); c.stroke();
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28 + G.t * 0.8; ell(c, q.x + Math.cos(a) * rx, q.y + Math.sin(a) * ry, clamp(rx * 0.045, 1.5, 8), clamp(rx * 0.045, 1.5, 8), '#ffe27a'); }
    if (active && rx > 26) {
      c.fillStyle = PAL.cream; c.font = `900 ${clamp(rx * 0.34, 16, 54)}px system-ui`; c.textAlign = 'center';
      c.fillText('✉', q.x, q.y + rx * 0.12);
    }
    c.restore();
  } else if (o.type === 'drop' || o.type === 'land') {
    const rx = clamp((o.type === 'drop' ? 300 : 420) * q.s, 3, 460);
    c.save(); c.globalAlpha = active ? 0.95 : 0.35;
    for (let i = 3; i >= 1; i--) {
      c.strokeStyle = i % 2 ? PAL.coral : PAL.cream; c.lineWidth = clamp(rx * 0.045, 1.5, 9);
      c.beginPath(); c.ellipse(q.x, q.y, rx * i / 3, rx * i / 3 * 0.3, 0, 0, 6.29); c.stroke();
    }
    c.restore();
    drawBuoy(c, q, o.type === 'drop' ? PAL.coral : PAL.gold, o.type === 'drop' ? 'MAIL' : 'LAND HERE');
    if (o.type === 'land') for (let i = -2; i <= 2; i++) {
      const bq = project(G, o.x + i * 170, o.y, 0); if (bq) drawBuoy(c, bq, PAL.gold, '');
    }
  } else if (o.type === 'rescue') {
    const u = clamp(q.s, 0.02, 2.6);
    c.fillStyle = '#ff8a3d'; rr(c, q.x - 30 * u, q.y - 8 * u, 60 * u, 16 * u, 8 * u); c.fill();
    ell(c, q.x, q.y - 22 * u, 8 * u, 8 * u, '#f2c49b');
    c.strokeStyle = '#2b1a2e'; c.lineWidth = Math.max(1.5, 4 * u); c.lineCap = 'round';
    const wv = Math.sin(G.t * 6) * 10 * u;
    c.beginPath(); c.moveTo(q.x, q.y - 14 * u); c.lineTo(q.x + 16 * u + wv, q.y - 34 * u); c.stroke();
    if (active) { c.font = `800 ${clamp(15 * u, 11, 20)}px system-ui`; c.textAlign = 'center'; c.fillStyle = PAL.cream; c.fillText('SOS — fly low!', q.x, q.y - 48 * u); }
  } else if (o.type === 'photo') {
    const rx = clamp(320 * q.s, 4, 380);
    c.save(); c.strokeStyle = '#fff3d6'; c.lineWidth = clamp(rx * 0.03, 2, 7); c.setLineDash([14, 10]);
    c.beginPath(); c.ellipse(q.x, q.y - rx * 0.35, rx, rx * 0.62, 0, 0, 6.29); c.stroke(); c.setLineDash([]);
    if (active && rx > 40) { c.font = `${clamp(rx * 0.3, 20, 64)}px system-ui`; c.textAlign = 'center'; c.fillText('📷', q.x, q.y - rx * 0.35 + rx * 0.1); }
    c.restore();
  } else if (o.type === 'storm') {
    const rx = clamp(300 * q.s, 4, 420) * pulse;
    c.save(); c.strokeStyle = '#bcd8ff'; c.lineWidth = clamp(rx * 0.04, 2, 10); c.setLineDash([18, 12]);
    c.beginPath(); c.ellipse(q.x, q.y, rx, rx * 0.8, 0, 0, 6.29); c.stroke(); c.restore();
  }
}
function drawSack(c, q) {
  const u = clamp(q.s, 0.05, 2.2);
  c.fillStyle = PAL.coral; c.beginPath(); c.arc(q.x, q.y - 16 * u, 17 * u, Math.PI, 0); c.fill();
  c.fillStyle = PAL.cream; c.beginPath(); c.arc(q.x, q.y - 16 * u, 10 * u, Math.PI, 0); c.fill();
  c.strokeStyle = 'rgba(43,26,46,0.7)'; c.lineWidth = Math.max(1, 1.6 * u);
  c.beginPath(); c.moveTo(q.x - 16 * u, q.y - 16 * u); c.lineTo(q.x, q.y + 4 * u); c.lineTo(q.x + 16 * u, q.y - 16 * u); c.stroke();
  c.fillStyle = '#c98d4e'; rr(c, q.x - 10 * u, q.y + 3 * u, 20 * u, 17 * u, 5 * u); c.fill();
  c.fillStyle = PAL.red; c.fillRect(q.x - 10 * u, q.y + 9 * u, 20 * u, 4 * u);
}
function drawParticles(c, G) {
  for (const pt of G.particles) {
    const q = project(G, pt.x, pt.y, pt.z); if (!q) continue;
    c.save(); c.globalAlpha = clamp(pt.life, 0, 1) * 0.9;
    ell(c, q.x, q.y, clamp(pt.size * q.s, 1, 26), clamp(pt.size * q.s, 1, 26), pt.color); c.restore();
  }
}
function drawBirds(c, G) {
  c.strokeStyle = 'rgba(43,26,46,0.75)'; c.lineWidth = 2.4; c.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const x = ((i * 211 + G.t * (14 + i * 3)) % (W + 120)) - 60, y = 90 + (i % 4) * 34 + Math.sin(G.t * 2 + i) * 6;
    const flap = Math.sin(G.t * 9 + i * 1.7) * 6;
    c.beginPath(); c.moveTo(x - 11, y + flap); c.quadraticCurveTo(x - 4, y - 4, x, y);
    c.quadraticCurveTo(x + 4, y - 4, x + 11, y + flap); c.stroke();
  }
}
// The hero floatplane, drawn large from chase view. scale 1 ≈ 470px wingspan.
export function drawPlane(c, x, y, s, bank, pitch, paint, t, spray = 0, throttle = 0.6) {
  c.save(); c.translate(x, y + pitch * 26 * s); c.rotate(bank * 0.55); c.scale(s, s);
  if (spray > 0.05) {
    c.save(); c.globalAlpha = spray * 0.75; c.fillStyle = '#ffffff';
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1, ph = (t * 2.2 + i / 26) % 1;
      ell(c, side * (52 + ph * 130), 96 + ph * 26 - Math.sin(ph * 3.14) * 30, 5 + ph * 13, 4 + ph * 8, '#ffffff');
    }
    c.restore();
  }
  // tail
  c.fillStyle = paint.body;
  c.beginPath(); c.moveTo(-16, -38); c.lineTo(0, -104); c.lineTo(20, -100); c.lineTo(24, -34); c.closePath(); c.fill();
  c.fillStyle = paint.accent; c.beginPath(); c.moveTo(-4, -96); c.lineTo(2, -104); c.lineTo(20, -100); c.lineTo(17, -82); c.lineTo(-2, -84); c.closePath(); c.fill();
  c.fillStyle = paint.trim; rr(c, -86, -52, 172, 20, 10); c.fill();
  c.fillStyle = paint.body; rr(c, -86, -52, 34, 20, 10); c.fill(); rr(c, 52, -52, 34, 20, 10); c.fill();
  // main wing (high wing)
  const wingGrad = c.createLinearGradient(-235, 0, 235, 0);
  wingGrad.addColorStop(0, paint.body); wingGrad.addColorStop(0.5, paint.trim); wingGrad.addColorStop(1, paint.body);
  c.fillStyle = wingGrad; rr(c, -238, -34, 476, 42, 21); c.fill();
  c.fillStyle = paint.accent; rr(c, -238, -34, 52, 42, 21); c.fill(); rr(c, 186, -34, 52, 42, 21); c.fill();
  c.fillStyle = 'rgba(43,26,46,0.18)'; rr(c, -238, -6, 476, 14, 7); c.fill();
  // struts
  c.strokeStyle = 'rgba(43,26,46,0.55)'; c.lineWidth = 6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-120, 2); c.lineTo(-52, 62); c.moveTo(120, 2); c.lineTo(52, 62); c.stroke();
  // fuselage
  const body = c.createLinearGradient(0, -46, 0, 84);
  body.addColorStop(0, paint.trim); body.addColorStop(0.45, paint.body); body.addColorStop(1, paint.body);
  c.fillStyle = body;
  c.beginPath();
  c.moveTo(-58, 74); c.quadraticCurveTo(-72, 6, -52, -34); c.quadraticCurveTo(-30, -58, 0, -58);
  c.quadraticCurveTo(30, -58, 52, -34); c.quadraticCurveTo(72, 6, 58, 74);
  c.quadraticCurveTo(30, 92, 0, 92); c.quadraticCurveTo(-30, 92, -58, 74); c.closePath(); c.fill();
  c.fillStyle = paint.accent; c.fillRect(-60, 34, 120, 15);
  // canopy + pilot
  const glass = c.createLinearGradient(0, -56, 0, -6);
  glass.addColorStop(0, '#bfeaff'); glass.addColorStop(1, '#2a7aa8');
  c.fillStyle = glass;
  c.beginPath(); c.moveTo(-40, -8); c.quadraticCurveTo(-42, -52, 0, -54); c.quadraticCurveTo(42, -52, 40, -8); c.closePath(); c.fill();
  ell(c, 0, -26, 15, 16, '#f2c49b');                       // pilot head
  c.fillStyle = paint.body; c.beginPath(); c.arc(0, -32, 16, Math.PI, 0); c.fill();  // cap
  c.fillStyle = '#2b1a2e'; ell(c, -6, -26, 2.6, 3.4, '#2b1a2e'); ell(c, 6, -26, 2.6, 3.4, '#2b1a2e');
  c.strokeStyle = '#2b1a2e'; c.lineWidth = 2.6;
  c.beginPath(); c.arc(0, -19, 6, 0.25, Math.PI - 0.25); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(-28, -44); c.quadraticCurveTo(-16, -50, -6, -48); c.stroke();
  // mail sacks on the sides
  for (const side of [-1, 1]) {
    c.fillStyle = '#c98d4e'; rr(c, side * 62 - 17, 26, 34, 40, 10); c.fill();
    c.fillStyle = PAL.red; c.fillRect(side * 62 - 17, 40, 34, 8);
    c.fillStyle = PAL.cream; c.font = '900 17px system-ui'; c.textAlign = 'center';
    c.fillText('✉', side * 62, 60);
  }
  // pontoons
  for (const side of [-1, 1]) {
    c.strokeStyle = 'rgba(43,26,46,0.6)'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(side * 34, 76); c.lineTo(side * 62, 104); c.moveTo(side * 10, 84); c.lineTo(side * 62, 104); c.stroke();
    const pg = c.createLinearGradient(0, 96, 0, 128);
    pg.addColorStop(0, paint.trim); pg.addColorStop(1, paint.body);
    c.fillStyle = pg; rr(c, side * 62 - 62, 100, 124, 27, 14); c.fill();
    c.fillStyle = paint.accent; rr(c, side * 62 - 62, 100, 26, 27, 13); c.fill();
  }
  // prop blur at the nose (below canopy, chase view)
  c.save(); c.translate(0, 62);
  c.globalAlpha = 0.16 + throttle * 0.14; ell(c, 0, 0, 88, 30, '#ffffff');
  c.globalAlpha = 0.5; c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 3;
  c.beginPath(); c.ellipse(0, 0, 88, 30, 0, 0, 6.29); c.stroke();
  c.restore();
  ell(c, 0, 62, 15, 13, paint.accent); ell(c, 0, 62, 7, 6, '#2b1a2e');
  c.restore();
}
