// Pseudo-3D golden-hour renderer v2: layered sky/sea, detailed islands,
// dramatic weather, glowing objectives and a richly-built hero floatplane.
import { W, H, PAL, clamp, rng, angNorm } from './config.js';
import { ISLANDS, SHIPS, BALLOONS, STORMS, REFUEL, islandProps } from './world.js';

const F = 760;
let skyCache = null, seaCache = null;
export function project(G, wx, wy, wz = 0) {
  const p = G.plane, dx = wx - p.x, dy = wy - p.y;
  const sh = Math.sin(p.heading), ch = Math.cos(p.heading);
  const fwd = dx * sh - dy * ch, rgt = dx * ch + dy * sh;
  if (fwd < 30) return null;
  const horizon = 318 + p.pitch * 70, camAlt = p.alt + 95;
  return { x: W / 2 + rgt / fwd * F, y: horizon + (camAlt - wz) / fwd * 620, s: F / fwd, fwd, horizon };
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function ell(c, x, y, rx, ry, col) {
  c.fillStyle = col; c.beginPath();
  c.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, 6.29); c.fill();
}
function poly(c, pts, col) {
  c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fill();
}

export function drawScene(c, G) {
  const p = G.plane, horizon = 318 + p.pitch * 70;
  // ---- sky: deep violet zenith melting into amber at the horizon
  const skyKey = Math.round(horizon / 10);
  if (!skyCache || skyCache.key !== skyKey) {
    const sky = c.createLinearGradient(0, 0, 0, horizon + 46);
    sky.addColorStop(0, '#241448'); sky.addColorStop(0.34, PAL.sky1);
    sky.addColorStop(0.62, PAL.sky2); sky.addColorStop(0.85, PAL.sky3); sky.addColorStop(1, PAL.sky4);
    skyCache = { key: skyKey, grad: sky };
  }
  c.fillStyle = skyCache.grad; c.fillRect(0, 0, W, horizon + 48);
  drawStars(c, G, horizon);
  // ---- sun in the west with god rays
  const sunDiff = angNorm(-Math.PI / 2 - p.heading);
  const sunX = W / 2 + Math.tan(clamp(sunDiff, -1.25, 1.25)) * F, sunY = horizon - 74;
  if (Math.abs(sunDiff) < 1.5) {
    c.save();
    for (let i = 0; i < 9; i++) {
      const a = -0.9 + i * 0.22 + Math.sin(G.t * 0.13 + i) * 0.02, len = 560;
      poly(c, [[sunX, sunY], [sunX + Math.cos(a - 0.03) * len, sunY + Math.sin(a - 0.03) * len],
        [sunX + Math.cos(a + 0.03) * len, sunY + Math.sin(a + 0.03) * len]], 'rgba(255,205,120,0.10)');
    }
    const glow = c.createRadialGradient(sunX, sunY, 6, sunX, sunY, 260);
    glow.addColorStop(0, 'rgba(255,240,185,0.95)'); glow.addColorStop(0.22, 'rgba(255,175,85,0.5)');
    glow.addColorStop(1, 'rgba(255,140,80,0)');
    c.fillStyle = glow; c.fillRect(sunX - 260, sunY - 260, 520, 520);
    c.restore();
    ell(c, sunX, sunY, 50, 50, '#fff3c4'); ell(c, sunX, sunY, 39, 39, '#ffe27a');
    ell(c, sunX - 10, sunY - 12, 20, 15, 'rgba(255,255,240,0.85)');
  }
  drawCloudLayer(c, G, horizon, 0.4, 13, 185, 0.42);  // far, high, pink
  drawDistantPeaks(c, G, horizon);
  drawCloudLayer(c, G, horizon, 0.75, 12, 128, 0.66); // mid band fills the sky
  drawCloudLayer(c, G, horizon, 1.0, 14, 95, 0.88);   // near, lit bellies
  // ---- sea
  const seaKey = Math.round(horizon / 10);
  if (!seaCache || seaCache.key !== seaKey) {
    const sea = c.createLinearGradient(0, horizon, 0, H);
    sea.addColorStop(0, '#f9b06e'); sea.addColorStop(0.10, '#35b8bc');
    sea.addColorStop(0.42, PAL.sea); sea.addColorStop(0.78, '#0d84a0'); sea.addColorStop(1, PAL.seaDeep);
    seaCache = { key: seaKey, grad: sea };
  }
  c.fillStyle = seaCache.grad; c.fillRect(0, horizon, W, H - horizon);
  drawWaveBands(c, G, horizon);
  // sun glitter path with animated dashes
  if (Math.abs(sunDiff) < 1.5) {
    c.save();
    const path = c.createLinearGradient(0, horizon, 0, H);
    path.addColorStop(0, 'rgba(255,220,140,0.55)'); path.addColorStop(1, 'rgba(255,190,90,0.10)');
    c.fillStyle = path;
    poly(c, [[sunX - 30, horizon], [sunX + 30, horizon], [sunX + 230, H], [sunX - 230, H]], path);
    c.strokeStyle = 'rgba(255,246,205,0.85)'; c.lineCap = 'round';
    const r = rng(9182);
    for (let i = 0; i < 52; i++) {
      const fy = horizon + Math.pow(r(), 1.6) * (H - horizon);
      const spread = 26 + (fy - horizon) * 0.52;
      const x = sunX + (r() - 0.5) * 2 * spread + Math.sin(G.t * 2.4 + i * 1.7) * 5;
      const len = 8 + (fy - horizon) * 0.09 * (0.5 + r());
      c.globalAlpha = 0.25 + r() * 0.6; c.lineWidth = 1.6 + (fy - horizon) / 130;
      c.beginPath(); c.moveTo(x - len / 2, fy); c.lineTo(x + len / 2, fy); c.stroke();
    }
    c.restore();
  }
  drawSeaSparkle(c, G, horizon);
  // ---- world objects far -> near
  const items = [];
  const add = (x, y, z, fn) => { const q = project(G, x, y, z); if (q && q.fwd < 7600) items.push({ fwd: q.fwd, q, fn }); };
  for (const isl of ISLANDS) add(isl.x, isl.y, 0, q => drawIsland(c, G, isl, q));
  for (const s of SHIPS) add(s.x, s.y, 0, q => drawShip(c, G, s, q));
  for (const b of BALLOONS) add(b.x, b.y, b.z + Math.sin(G.t * 0.4 + b.ph) * 18, q => drawBalloon(c, G, b, q));
  for (const s of STORMS) add(s.x, s.y, 330, q => drawStorm(c, G, s, q));
  for (const b of REFUEL) add(b.x, b.y, 0, q => drawBuoy(c, G, q, '#37d67a', 'FUEL'));
  G.objectives.forEach((o, i) => { if (!o.done && i >= G.objIndex) add(o.x, o.y, o.alt || 0, q => drawObjective(c, G, o, q, i === G.objIndex)); });
  for (const s of G.sacks) if (!s.done) add(s.x, s.y, s.alt, q => drawSack(c, G, q));
  items.sort((a, b) => b.fwd - a.fwd);
  for (const it of items) it.fn(it.q);
  drawParticles(c, G);
  drawBirds(c, G);
  drawSpeedLines(c, G);
  drawForegroundWisps(c, G, horizon);
}

// Low cloud wisps + foam streaks sweeping past the camera: foreground depth
// so no corner of the frame sits empty, even at thumbnail size.
function drawForegroundWisps(c, G, horizon) {
  const r = rng(4242);
  c.save();
  for (let i = 0; i < 7; i++) {
    const speed = 26 + i * 9;
    const x = ((r() * 1600 + G.t * speed) % 1700) - 210;
    const y = horizon + 120 + r() * 300, rx = 130 + r() * 190;
    const g = c.createRadialGradient(x, y, 4, x, y, rx);
    g.addColorStop(0, 'rgba(255,226,200,0.20)'); g.addColorStop(1, 'rgba(255,226,200,0)');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(x, y, rx, rx * 0.20, 0, 0, 6.29); c.fill();
  }
  c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const fy = horizon + 190 + Math.pow(r(), 1.4) * (H - horizon - 190);
    const x = ((r() * 1500 + G.t * (14 + (fy - horizon) * 0.12)) % 1560) - 140;
    const len = 22 + (fy - horizon) * 0.16 * (0.5 + r());
    c.globalAlpha = 0.16 + r() * 0.34; c.lineWidth = 1.4 + (fy - horizon) / 150;
    c.beginPath(); c.moveTo(x - len / 2, fy); c.lineTo(x + len / 2, fy); c.stroke();
  }
  c.restore();
}
function drawStars(c, G, horizon) {
  const r = rng(31337);
  c.save(); c.fillStyle = '#fff6dd';
  for (let i = 0; i < 64; i++) {
    const az = r() * 6.28, el = 130 + r() * 300;
    const diff = angNorm(az - G.plane.heading);
    if (Math.abs(diff) > 1.3) continue;
    const x = W / 2 + Math.tan(diff) * F, y = horizon - el;
    if (y < 4) continue;
    c.globalAlpha = (0.25 + r() * 0.65) * clamp((el - 120) / 200, 0, 1) * (0.7 + 0.3 * Math.sin(G.t * 3 + i));
    const s = r() < 0.12 ? 2.2 : 1.3;
    c.fillRect(x, y, s, s);
  }
  c.restore();
}
function drawDistantPeaks(c, G, horizon) {
  // two parallax silhouette ranges on the horizon
  for (const [seed, col, amp, base] of [[555, 'rgba(74,44,96,0.55)', 54, 6], [777, 'rgba(52,30,74,0.72)', 36, 2]]) {
    const r = rng(seed), pts = [];
    for (let i = 0; i <= 14; i++) {
      const az = i / 14 * 6.28, hgt = amp * (0.35 + r() * 0.9);
      const diff = angNorm(az - G.plane.heading);
      pts.push([W / 2 + Math.tan(clamp(diff, -1.35, 1.35)) * F, horizon + base - hgt, Math.abs(diff)]);
    }
    c.fillStyle = col; c.beginPath(); c.moveTo(-60, horizon + base + 4);
    for (const [x, y, d] of pts) if (d < 1.4) c.lineTo(x, y);
    c.lineTo(W + 60, horizon + base + 4); c.closePath(); c.fill();
  }
}
function drawCloudLayer(c, G, horizon, depth, count, maxEl, alpha) {
  const r = rng(depth < 1 ? 777 : 424);
  for (let i = 0; i < count; i++) {
    const az = r() * 6.28, el = 26 + r() * maxEl, wdt = (80 + r() * 230) * depth;
    const diff = angNorm(az - G.plane.heading);
    if (Math.abs(diff) > 1.3) continue;
    const x = W / 2 + Math.tan(diff) * F, y = horizon - el;
    const lit = depth < 1 ? '#ffb7c9' : '#ffd9c2', shade = depth < 1 ? '#c96a9e' : '#e88a7a';
    c.save(); c.globalAlpha = alpha * (0.35 + r() * 0.4);
    ell(c, x, y + wdt * 0.045, wdt, wdt * 0.15, shade);
    ell(c, x - wdt * 0.42, y + wdt * 0.03, wdt * 0.55, wdt * 0.115, shade);
    ell(c, x + wdt * 0.44, y + wdt * 0.035, wdt * 0.6, wdt * 0.125, shade);
    ell(c, x - wdt * 0.12, y - wdt * 0.05, wdt * 0.62, wdt * 0.14, lit);
    ell(c, x + wdt * 0.3, y - wdt * 0.035, wdt * 0.45, wdt * 0.11, lit);
    ell(c, x - wdt * 0.05, y - wdt * 0.085, wdt * 0.34, wdt * 0.09, '#fff0dd');
    c.restore();
  }
}
function drawWaveBands(c, G, horizon) {
  c.save(); c.lineCap = 'round';
  for (let i = 0; i < 15; i++) {
    const fy = horizon + 14 + Math.pow(i / 15, 1.7) * (H - horizon - 8);
    const amp = 2 + i * 0.55, wl = 130 + i * 26;
    c.strokeStyle = i % 3 ? 'rgba(255,255,255,0.10)' : 'rgba(6,80,110,0.16)';
    c.lineWidth = 1.4 + i * 0.16;
    c.beginPath();
    for (let x = -40; x <= W + 40; x += 72) {
      const y = fy + Math.sin(x / wl * 6.28 + G.t * (0.7 + i * 0.05) + i * 2.1) * amp;
      x === -40 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.stroke();
  }
  c.restore();
}
function drawSeaSparkle(c, G, horizon) {
  c.save(); c.strokeStyle = 'rgba(255,240,200,0.5)'; c.lineCap = 'round';
  const r = rng(4242);
  for (let i = 0; i < 84; i++) {
    const gx = Math.floor((G.plane.x + (r() - 0.5) * 9000) / 260) * 260 + (i % 7) * 31;
    const gy = Math.floor((G.plane.y + (r() - 0.5) * 9000) / 260) * 260 + (i % 5) * 43;
    const q = project(G, gx, gy, 0);
    if (!q || q.y < horizon + 4 || q.y > H) continue;
    const len = clamp(46 * q.s, 3, 60), wob = Math.sin(G.t * 2 + i) * 3;
    c.globalAlpha = clamp(q.s * 0.8, 0.08, 0.55); c.lineWidth = clamp(2.4 * q.s, 1, 3.4);
    c.beginPath(); c.moveTo(q.x - len / 2 + wob, q.y); c.lineTo(q.x + len / 2 + wob, q.y); c.stroke();
  }
  c.restore();
}
function drawIsland(c, G, isl, q) {
  const rx = clamp(isl.r * q.s * 0.92, 2, 940), ry = rx * 0.30;
  if (q.x < -rx - 90 || q.x > W + rx + 90) return;
  const u = rx / 100;
  // reflection + shallows + foam ring
  ell(c, q.x, q.y + ry * 0.85, rx * 0.94, ry * 0.5, 'rgba(20,90,110,0.28)');
  ell(c, q.x, q.y + ry * 0.38, rx * 1.16, ry * 0.86, 'rgba(140,240,225,0.38)');
  c.save(); c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = clamp(2.6 * u, 1, 5);
  c.setLineDash([16 * u + 4, 11 * u + 3]); c.lineDashOffset = -G.t * 14;
  c.beginPath(); c.ellipse(q.x, q.y + ry * 0.3, rx * 1.1, ry * 0.82, 0, 0, 6.29); c.stroke(); c.restore();
  // cliff base then beach then layered canopy
  ell(c, q.x, q.y + ry * 0.16, rx * 0.99, ry * 0.92, '#8a5a44');
  ell(c, q.x, q.y, rx, ry, PAL.sand);
  ell(c, q.x, q.y - ry * 0.1, rx * 0.9, ry * 0.86, '#f2c877');
  const canopy = isl.kind === 'volcano' ? '#6b4a5e' : PAL.leaf;
  ell(c, q.x, q.y - ry * 0.24, rx * 0.84, ry * 0.82, canopy);
  if (isl.kind === 'atoll') {
    ell(c, q.x, q.y - ry * 0.2, rx * 0.52, ry * 0.5, '#37c8d6');       // lagoon
    ell(c, q.x - rx * 0.08, q.y - ry * 0.24, rx * 0.36, ry * 0.34, '#7fe8dd');
  } else if (isl.kind !== 'volcano') {
    const r = rng(2000 + isl.hue * 131); if (rx < 56) { /* far: flat canopy only */ } else
    for (let i = 0; i < 12; i++) {                                        // canopy blobs
      const a = r() * 6.28, d = Math.sqrt(r()) * 0.72;
      const bx = q.x + Math.cos(a) * d * rx, by = q.y - ry * 0.26 + Math.sin(a) * d * ry * 0.72;
      const br = rx * (0.09 + r() * 0.13);
      ell(c, bx, by, br, br * 0.55, ['#2fae5f', '#3fbf72', '#57cc7e', '#1c7a44'][i % 4]);
      ell(c, bx - br * 0.3, by - br * 0.22, br * 0.55, br * 0.3, 'rgba(190,255,170,0.5)');
    }
  }
  if (isl.kind === 'volcano' || isl.kind === 'peak') {
    const hgt = rx * (isl.kind === 'volcano' ? 0.68 : 0.54), topY = q.y - ry * 0.3 - hgt;
    poly(c, [[q.x - rx * 0.58, q.y - ry * 0.28], [q.x - rx * 0.1, topY + hgt * 0.3], [q.x, topY],
      [q.x + rx * 0.58, q.y - ry * 0.28]], isl.kind === 'volcano' ? '#5e3d55' : '#6a5a86');
    poly(c, [[q.x, topY], [q.x + rx * 0.58, q.y - ry * 0.28], [q.x + rx * 0.16, q.y - ry * 0.28]],
      'rgba(255,214,180,0.45)');                                          // sunlit face
    c.strokeStyle = 'rgba(30,16,40,0.35)'; c.lineWidth = clamp(2 * u, 1, 4);
    for (let i = -2; i <= 2; i++) {                                       // ridge lines
      c.beginPath(); c.moveTo(q.x + i * rx * 0.05, topY + hgt * 0.16);
      c.lineTo(q.x + i * rx * 0.24, q.y - ry * 0.3); c.stroke();
    }
    if (isl.kind === 'volcano') {
      ell(c, q.x, topY + 3 * u, rx * 0.14, ry * 0.17, '#ff6a2a');
      ell(c, q.x, topY + 2 * u, rx * 0.08, ry * 0.1, '#ffc44d');
      c.strokeStyle = '#ff8a3d'; c.lineWidth = clamp(4.5 * u, 1.4, 7); c.lineCap = 'round';
      for (const dir of [-1, 1]) {                                        // lava streams
        c.beginPath(); c.moveTo(q.x + dir * rx * 0.05, topY + hgt * 0.08);
        c.quadraticCurveTo(q.x + dir * rx * 0.22, topY + hgt * 0.45, q.x + dir * rx * 0.34, q.y - ry * 0.34);
        c.stroke();
      }
      const lavaGlow = c.createRadialGradient(q.x, topY, 2, q.x, topY, rx * 0.55);
      lavaGlow.addColorStop(0, 'rgba(255,140,50,0.55)'); lavaGlow.addColorStop(1, 'rgba(255,140,50,0)');
      c.fillStyle = lavaGlow; c.fillRect(q.x - rx * 0.55, topY - rx * 0.55, rx * 1.1, rx * 1.1);
      for (let i = 0; i < 13; i++) {                                      // eruption plume
        const ph = (G.t * 0.1 + i / 13) % 1;
        c.save(); c.globalAlpha = 0.62 * (1 - ph);
        ell(c, q.x + ph * rx * 0.95 + Math.sin(ph * 9 + i) * rx * 0.06,
          topY - ph * rx * 1.55, rx * (0.1 + ph * 0.34), rx * (0.07 + ph * 0.2),
          i % 2 ? '#f0e2f0' : '#cbb8d8');
        c.restore();
      }
      const er = rng(4242);                                               // ember sparks
      for (let i = 0; i < 16; i++) {
        const ph = (G.t * 0.35 + er()) % 1;
        ell(c, q.x + (er() - 0.5) * rx * 0.5 + ph * rx * 0.4, topY - ph * rx * 0.85,
          clamp(rx * 0.016, 1, 4), clamp(rx * 0.016, 1, 4), i % 2 ? '#ffb52e' : '#ff6a2a');
      }
    } else {
      poly(c, [[q.x - rx * 0.13, topY + hgt * 0.2], [q.x, topY], [q.x + rx * 0.13, topY + hgt * 0.2],
        [q.x + rx * 0.05, topY + hgt * 0.27], [q.x, topY + hgt * 0.2], [q.x - rx * 0.05, topY + hgt * 0.27]], '#fff3d6');
    }
  }
  if (isl.kind === 'lighthouse') {
    const bx = q.x + rx * 0.25, by = q.y - ry * 0.5, th = rx * 0.92;
    ell(c, bx, by + 3 * u, 20 * u, 6 * u, 'rgba(30,16,40,0.3)');
    poly(c, [[bx - 10 * u, by], [bx - 6.5 * u, by - th], [bx + 6.5 * u, by - th], [bx + 10 * u, by]], '#fff3d6');
    poly(c, [[bx, by], [bx, by - th], [bx + 6.5 * u, by - th], [bx + 10 * u, by]], 'rgba(214,170,150,0.55)');
    c.fillStyle = PAL.red;
    for (let i = 0; i < 3; i++) c.fillRect(bx - (8.6 - i * 1.1) * u, by - th * (0.24 + i * 0.27), (17.2 - i * 2.2) * u, th * 0.13);
    c.fillStyle = '#2b1a2e'; c.fillRect(bx - 8 * u, by - th - 4 * u, 16 * u, 5 * u);
    ell(c, bx, by - th - 9 * u, 7.5 * u, 7 * u, '#ffe27a');
    poly(c, [[bx - 9 * u, by - th - 13 * u], [bx, by - th - 24 * u], [bx + 9 * u, by - th - 13 * u]], PAL.red);
    const ba = G.t * 0.7 + isl.hue;
    for (const dir of [0, Math.PI]) {                                     // twin rotating beams
      c.save(); c.globalAlpha = 0.26; c.fillStyle = '#fff0b8';
      const ex = bx + Math.cos(ba + dir) * rx * 1.9, ey = by - th - 9 * u + Math.sin(ba + dir) * rx * 0.34;
      poly(c, [[bx, by - th - 9 * u], [ex, ey - 13 * u], [ex, ey + 13 * u]], '#fff0b8'); c.restore();
    }
    const lamp = c.createRadialGradient(bx, by - th - 9 * u, 2, bx, by - th - 9 * u, 46 * u);
    lamp.addColorStop(0, 'rgba(255,240,170,0.8)'); lamp.addColorStop(1, 'rgba(255,240,170,0)');
    c.fillStyle = lamp; c.fillRect(bx - 46 * u, by - th - 55 * u, 92 * u, 92 * u);
  }
  for (const pr of (rx > 62 ? islandProps(isl).slice(0, rx > 190 ? 22 : 11) : [])) {
    const px = q.x + pr.dx * rx, py = q.y - ry * 0.25 + pr.dy * ry, ps = u * pr.s;
    if (ps < 0.22) continue;
    if (isl.kind === 'village' || isl.kind === 'port') {
      if (pr.t < 0.58) hut(c, px, py, ps, pr.t);
      else palm(c, px, py, ps);
    } else if (isl.kind !== 'volcano' && isl.kind !== 'peak') palm(c, px, py, ps);
    else if (pr.t < 0.55) ell(c, px, py - 4 * ps, 10 * ps, 6.5 * ps, '#4e7a52');
  }
  if (isl.kind === 'port') { // dock, crane, crate stacks, moored boats
    c.fillStyle = '#8a5a3a'; c.fillRect(q.x - rx * 0.24, q.y + ry * 0.52, rx * 0.85, Math.max(2, 6 * u));
    c.fillStyle = '#6d452a';
    for (let i = 0; i < 6; i++) c.fillRect(q.x - rx * 0.2 + i * rx * 0.15, q.y + ry * 0.52, 3.4 * u, 11 * u);
    const cols = ['#ff5a4e', '#ffb52e', '#12a5b4', '#2fae5f'];
    for (let i = 0; i < 6; i++) {
      c.fillStyle = cols[i % 4]; c.fillRect(q.x - rx * 0.14 + i * 18 * u, q.y + ry * 0.3, 15 * u, 13 * u);
      if (i % 2) { c.fillStyle = cols[(i + 1) % 4]; c.fillRect(q.x - rx * 0.14 + i * 18 * u, q.y + ry * 0.3 - 13 * u, 15 * u, 13 * u); }
    }
    const cxp = q.x + rx * 0.42, cyp = q.y + ry * 0.5;                    // harbour crane
    c.strokeStyle = '#37474f'; c.lineWidth = clamp(4.4 * u, 1.6, 6); c.lineCap = 'round';
    c.beginPath(); c.moveTo(cxp, cyp); c.lineTo(cxp, cyp - 62 * u);
    c.lineTo(cxp + 52 * u, cyp - 62 * u); c.moveTo(cxp, cyp - 62 * u); c.lineTo(cxp - 26 * u, cyp); c.stroke();
    c.lineWidth = clamp(1.8 * u, 1, 3);
    c.beginPath(); c.moveTo(cxp + 44 * u, cyp - 62 * u); c.lineTo(cxp + 44 * u, cyp - 34 * u); c.stroke();
    c.fillStyle = '#ffb52e'; c.fillRect(cxp + 36 * u, cyp - 34 * u, 16 * u, 13 * u);
    for (const dir of [-1, 1]) {                                          // moored boats
      const bx2 = q.x + dir * rx * 0.72, by2 = q.y + ry * 0.78;
      poly(c, [[bx2 - 20 * u, by2], [bx2 + 20 * u, by2], [bx2 + 13 * u, by2 + 8 * u], [bx2 - 13 * u, by2 + 8 * u]],
        dir < 0 ? PAL.red : PAL.teal);
      c.strokeStyle = '#fff3d6'; c.lineWidth = clamp(2 * u, 1, 3);
      c.beginPath(); c.moveTo(bx2, by2); c.lineTo(bx2, by2 - 24 * u); c.stroke();
      poly(c, [[bx2, by2 - 24 * u], [bx2, by2 - 3 * u], [bx2 + 13 * u, by2 - 3 * u]], '#fff3d6');
    }
  }
  if (rx > 44) { // name plate above the island (below was hidden behind the wing)
    c.save(); c.font = `800 ${clamp(15 * u, 11, 21)}px system-ui`; c.textAlign = 'center';
    const tw = c.measureText(isl.name).width + 22, py2 = q.y - ry * 0.78 - 12;
    const px2 = q.x - rx * 0.52; // offset left so the plane never covers the plate
    c.strokeStyle = 'rgba(255,243,214,0.7)'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(q.x - rx * 0.2, q.y - ry * 0.45); c.lineTo(px2, py2 + 25); c.stroke();
    c.fillStyle = 'rgba(43,20,44,0.78)'; rr(c, px2 - tw / 2, py2, tw, 25, 12); c.fill();
    c.strokeStyle = 'rgba(255,181,46,0.8)'; c.lineWidth = 1.6; rr(c, px2 - tw / 2, py2, tw, 25, 12); c.stroke();
    c.fillStyle = PAL.cream; c.fillText(isl.name, px2, py2 + 18); c.restore();
  }
}
function hut(c, x, y, s, t) {
  ell(c, x + 3 * s, y + 2 * s, 13 * s, 3.6 * s, 'rgba(30,60,40,0.35)');
  c.fillStyle = t < 0.2 ? '#ffe3c2' : '#fff0d0'; c.fillRect(x - 9 * s, y - 11 * s, 18 * s, 11 * s);
  c.fillStyle = 'rgba(190,140,110,0.6)'; c.fillRect(x + 3 * s, y - 11 * s, 6 * s, 11 * s);
  poly(c, [[x - 12.5 * s, y - 11 * s], [x, y - 21 * s], [x + 12.5 * s, y - 11 * s]],
    t < 0.28 ? PAL.red : t < 0.44 ? PAL.teal : '#b83a6e');
  c.fillStyle = '#ffe27a'; c.fillRect(x - 6.5 * s, y - 8.5 * s, 5 * s, 5 * s);
  c.fillRect(x + 2.5 * s, y - 8.5 * s, 5 * s, 5 * s);
  c.fillStyle = '#7a4a2a'; c.fillRect(x - 2 * s, y - 7 * s, 4.4 * s, 7 * s);
  if (t > 0.48) { c.fillStyle = '#8a8a96'; c.fillRect(x + 5 * s, y - 19 * s, 3.4 * s, 7 * s); }
}
function palm(c, x, y, s) {
  ell(c, x + 4 * s, y + 1.5 * s, 10 * s, 3 * s, 'rgba(30,60,40,0.3)');
  c.strokeStyle = '#7a4a2a'; c.lineWidth = Math.max(1, 3.6 * s); c.lineCap = 'round';
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 5 * s, y - 16 * s, x + 11 * s, y - 27 * s); c.stroke();
  c.strokeStyle = 'rgba(255,220,180,0.5)'; c.lineWidth = Math.max(0.7, 1.3 * s);
  c.beginPath(); c.moveTo(x + 1.4 * s, y - 2 * s); c.quadraticCurveTo(x + 6 * s, y - 16 * s, x + 11.6 * s, y - 26 * s); c.stroke();
  for (let i = 0; i < 7; i++) {
    const a = -0.25 - i * 0.47;
    c.strokeStyle = i % 2 ? PAL.leafDark : '#27a35a'; c.lineWidth = Math.max(1, 3.1 * s);
    c.beginPath(); c.moveTo(x + 11 * s, y - 27 * s);
    c.quadraticCurveTo(x + 11 * s + Math.cos(a) * 15 * s, y - 27 * s + Math.sin(a) * 11 * s - 5 * s,
      x + 11 * s + Math.cos(a) * 24 * s, y - 27 * s + Math.sin(a) * 15 * s + 7 * s); c.stroke();
  }
  ell(c, x + 8.6 * s, y - 24.6 * s, 3.6 * s, 3.6 * s, '#8a5a3a');
  ell(c, x + 14 * s, y - 23.6 * s, 3.6 * s, 3.6 * s, '#a06a3a');
}
function drawShip(c, G, s, q) {
  const u = clamp(q.s, 0.02, 2.4); if (u < 0.05) return;
  c.save(); c.translate(q.x, q.y);
  // V wake + bow foam
  c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = Math.max(1, 2.4 * u); c.lineCap = 'round';
  for (const dir of [-1, 1]) {
    c.beginPath(); c.moveTo(-52 * u, 10 * u);
    c.quadraticCurveTo(-110 * u, 10 * u + dir * 16 * u, -185 * u, 12 * u + dir * 34 * u); c.stroke();
  }
  ell(c, -70 * u, 11 * u, 58 * u, 6 * u, 'rgba(255,255,255,0.35)');
  ell(c, 56 * u, 12 * u, 22 * u, 5 * u, 'rgba(255,255,255,0.55)');
  const hull = ['#37474f', '#6d2a3a', '#24506b'][s.hue];
  poly(c, [[-56 * u, 0], [62 * u, 0], [46 * u, 16 * u], [-42 * u, 16 * u]], hull);
  c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(-56 * u, 0, 118 * u, 3.4 * u);
  c.fillStyle = PAL.coral; c.fillRect(-48 * u, 11 * u, 100 * u, 4 * u);
  const cols = ['#ff5a4e', '#ffb52e', '#12a5b4', '#2fae5f'];
  for (let row = 0; row < 2; row++) for (let i = 0; i < 4 - row; i++) {
    c.fillStyle = cols[(i + row + s.hue) % 4];
    c.fillRect((-46 + i * 21 + row * 9) * u, (-17 - row * 16) * u, 19 * u, 15 * u);
    c.strokeStyle = 'rgba(43,26,46,0.4)'; c.lineWidth = Math.max(0.7, 1.2 * u);
    c.strokeRect((-46 + i * 21 + row * 9) * u, (-17 - row * 16) * u, 19 * u, 15 * u);
  }
  c.fillStyle = '#fff3d6'; c.fillRect(38 * u, -34 * u, 16 * u, 34 * u);
  c.fillStyle = '#2b1a2e'; c.fillRect(41 * u, -30 * u, 10 * u, 7 * u);
  c.fillStyle = '#ffe27a'; for (let i = 0; i < 3; i++) c.fillRect((41 + i * 5) * u, -19 * u, 3.4 * u, 3.4 * u);
  c.fillStyle = '#37474f'; c.fillRect(43 * u, -46 * u, 6 * u, 13 * u);   // funnel
  for (let i = 0; i < 4; i++) {                                          // smoke puffs
    const ph = (G.t * 0.3 + i / 4) % 1;
    c.save(); c.globalAlpha = 0.4 * (1 - ph);
    ell(c, (46 - ph * 34) * u, (-50 - ph * 26) * u, (5 + ph * 11) * u, (4 + ph * 8) * u, '#e8d8e8');
    c.restore();
  }
  c.restore();
}
function drawBalloon(c, G, b, q) {
  const u = clamp(q.s, 0.02, 2.6); if (u < 0.05) return;
  const cols = [['#ff5a4e', '#fff3d6'], ['#12a5b4', '#ffb52e'], ['#b83a6e', '#ffd166'], ['#2fae5f', '#fff3d6']][b.hue];
  c.save(); c.translate(q.x, q.y);
  for (let i = -3; i <= 3; i++) {
    c.fillStyle = cols[Math.abs(i) % 2];
    ell(c, i * 10.5 * u, 0, 13.5 * u, 32 * u, c.fillStyle);
  }
  ell(c, -14 * u, -13 * u, 13 * u, 17 * u, 'rgba(255,255,255,0.38)');    // sheen
  c.fillStyle = cols[0]; c.fillRect(-30 * u, 8 * u, 60 * u, 7 * u);      // equator band
  c.strokeStyle = 'rgba(43,26,46,0.65)'; c.lineWidth = Math.max(1, 1.7 * u);
  c.beginPath();
  c.moveTo(-16 * u, 26 * u); c.lineTo(-9 * u, 46 * u);
  c.moveTo(16 * u, 26 * u); c.lineTo(9 * u, 46 * u);
  c.moveTo(0, 30 * u); c.lineTo(0, 46 * u); c.stroke();
  if (Math.sin(G.t * 2.2 + b.ph * 3) > 0.55) {                          // burner flame
    ell(c, 0, 40 * u, 4.4 * u, 8 * u, '#ffb52e'); ell(c, 0, 42 * u, 2.4 * u, 5 * u, '#fff3c4');
  }
  c.fillStyle = '#8a5a3a'; rr(c, -11 * u, 46 * u, 22 * u, 14 * u, 3 * u); c.fill();
  c.strokeStyle = 'rgba(43,26,46,0.5)'; c.lineWidth = Math.max(0.8, 1.4 * u);
  c.beginPath(); c.moveTo(-11 * u, 51 * u); c.lineTo(11 * u, 51 * u);
  c.moveTo(-11 * u, 56 * u); c.lineTo(11 * u, 56 * u); c.stroke();
  c.restore();
}
function drawStorm(c, G, s, q) {
  const rx = clamp(s.r * q.s * 0.8, 4, 760); if (rx < 14) return;
  c.save();
  // rainbow beside the cell
  const rbCols = ['rgba(255,90,78,', 'rgba(255,181,46,', 'rgba(255,226,122,', 'rgba(55,214,122,', 'rgba(55,200,214,', 'rgba(179,136,255,'];
  c.lineWidth = Math.max(2.5, rx * 0.05);
  rbCols.forEach((col, i) => {
    c.strokeStyle = col + '0.85)';
    c.beginPath(); c.arc(q.x + rx * 0.95, q.y + rx * 0.62, rx * (0.98 - i * 0.055), Math.PI * 0.97, Math.PI * 2.03); c.stroke();
  });
  // rain shaft
  const rain = c.createLinearGradient(0, q.y, 0, q.y + rx * 0.95);
  rain.addColorStop(0, 'rgba(150,190,235,0.4)'); rain.addColorStop(1, 'rgba(150,190,235,0.04)');
  poly(c, [[q.x - rx * 0.72, q.y + rx * 0.1], [q.x + rx * 0.72, q.y + rx * 0.1],
    [q.x + rx * 0.95, q.y + rx * 0.95], [q.x - rx * 0.5, q.y + rx * 0.95]], rain);
  c.strokeStyle = 'rgba(190,220,255,0.55)'; c.lineWidth = Math.max(1, rx * 0.008); c.lineCap = 'round';
  const r = rng(99);
  for (let i = 0; i < 64; i++) {
    const x = q.x + (r() - 0.5) * rx * 1.55, y = q.y + rx * 0.14 + ((r() + G.t * 0.55) % 1) * rx * 0.72;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x - rx * 0.035, y + rx * 0.1); c.stroke();
  }
  // towering cumulonimbus: dark base, lit anvil top
  for (let i = 0; i < 9; i++) {
    const ox = (i - 4) * rx * 0.21, oy = Math.sin(i * 2.4) * rx * 0.06;
    ell(c, q.x + ox, q.y + oy, rx * 0.34, rx * 0.21, i % 2 ? '#332c52' : '#463d6e');
  }
  for (let i = 0; i < 6; i++) {
    const ox = (i - 2.5) * rx * 0.24, oy = -rx * (0.2 + Math.sin(i * 1.9) * 0.05);
    ell(c, q.x + ox, q.y + oy, rx * 0.3, rx * 0.2, i % 2 ? '#574d86' : '#6a5f9c');
  }
  ell(c, q.x, q.y - rx * 0.42, rx * 0.78, rx * 0.17, '#8a7ab8');        // anvil
  ell(c, q.x - rx * 0.2, q.y - rx * 0.48, rx * 0.5, rx * 0.12, '#b8a6d8');
  ell(c, q.x - rx * 0.45, q.y - rx * 0.3, rx * 0.3, rx * 0.13, 'rgba(255,183,201,0.55)');
  // lightning with branches + flash glow
  const strike = G.frozen || Math.sin(G.t * 2.7 + s.x) > 0.55 || Math.sin(G.t * 4.3 + s.y) > 0.8;
  if (strike) {
    const flash = c.createRadialGradient(q.x, q.y + rx * 0.3, 4, q.x, q.y + rx * 0.3, rx * 0.9);
    flash.addColorStop(0, 'rgba(255,244,190,0.5)'); flash.addColorStop(1, 'rgba(255,244,190,0)');
    c.fillStyle = flash; c.fillRect(q.x - rx, q.y - rx * 0.6, rx * 2, rx * 1.8);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const boltPath = (x0, y0, len, seed) => {
      const br = rng(seed); const pts = [[x0, y0]]; let x = x0, y = y0;
      for (let i = 0; i < 6; i++) { x += (br() - 0.5) * rx * 0.15; y += len / 6; pts.push([x, y]); }
      return pts;
    };
    const bolt = (x0, y0, len, wdt, seed) => {
      const pts = boltPath(x0, y0, len, seed);
      for (const [col, w] of [['rgba(255,190,60,0.55)', wdt * 3.2], ['#ffe27a', wdt * 1.7], ['#ffffff', wdt]]) {
        c.strokeStyle = col; c.lineWidth = Math.max(1.6, w);
        c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke();
      }
      return pts[pts.length - 1];
    };
    // main bolt offset left of the cell centre so it reads clear of plane/island
    const [ex, ey] = bolt(q.x - rx * 0.44, q.y + rx * 0.02, rx * 1.1, rx * 0.042, 7);
    bolt(ex, ey - rx * 0.42, rx * 0.4, rx * 0.014, 21);
    bolt(q.x + rx * 0.38, q.y + rx * 0.06, rx * 0.8, rx * 0.026, 33);
  }
  c.restore();
}
function drawBuoy(c, G, q, col, label) {
  const u = clamp(q.s, 0.02, 2.8); if (u < 0.06) return;
  ell(c, q.x, q.y + 5 * u, 30 * u, 8 * u, 'rgba(255,255,255,0.4)');
  c.save(); c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = Math.max(1, 2 * u);
  c.beginPath(); c.ellipse(q.x, q.y + 6 * u, (34 + Math.sin(G.t * 2.6) * 4) * u, 9 * u, 0, 0, 6.29); c.stroke(); c.restore();
  poly(c, [[q.x - 14 * u, q.y + 4 * u], [q.x, q.y - 32 * u], [q.x + 14 * u, q.y + 4 * u]], col);
  poly(c, [[q.x, q.y - 32 * u], [q.x + 14 * u, q.y + 4 * u], [q.x, q.y + 4 * u]], 'rgba(43,26,46,0.25)');
  c.fillStyle = '#fff3d6'; c.fillRect(q.x - 8.6 * u, q.y - 17 * u, 17.2 * u, 6.5 * u);
  const blink = Math.sin(G.t * 4.4 + q.x) > 0 ? 1 : 0.25;
  c.save(); c.globalAlpha = blink;
  const lamp = c.createRadialGradient(q.x, q.y - 36 * u, 1, q.x, q.y - 36 * u, 22 * u);
  lamp.addColorStop(0, 'rgba(255,240,170,0.9)'); lamp.addColorStop(1, 'rgba(255,240,170,0)');
  c.fillStyle = lamp; c.fillRect(q.x - 22 * u, q.y - 58 * u, 44 * u, 44 * u);
  ell(c, q.x, q.y - 36 * u, 5.4 * u, 5.4 * u, '#ffe27a'); c.restore();
  if (label && u > 0.28) {
    c.font = `900 ${clamp(13.5 * u, 10, 19)}px system-ui`; c.textAlign = 'center';
    c.lineWidth = 4; c.strokeStyle = 'rgba(43,20,44,0.85)';
    c.strokeText(label, q.x, q.y + 28 * u);
    c.fillStyle = PAL.cream; c.fillText(label, q.x, q.y + 28 * u);
  }
}
function lightPillar(c, G, q, col) {
  const seaQ = { y: q.y + 320 * q.s };
  const grad = c.createLinearGradient(0, q.y, 0, seaQ.y);
  grad.addColorStop(0, col); grad.addColorStop(1, 'rgba(255,220,140,0)');
  c.save(); c.globalAlpha = 0.35 + Math.sin(G.t * 3) * 0.1; c.fillStyle = grad;
  const wdt = clamp(26 * q.s, 3, 60);
  c.fillRect(q.x - wdt / 2, q.y, wdt, seaQ.y - q.y); c.restore();
}
function drawObjective(c, G, o, q, active) {
  const pulse = 1 + Math.sin(G.t * 4) * 0.045;
  if (o.type === 'ring') {
    const rx = clamp(158 * q.s, 3, 360) * pulse, ry = rx * 0.94;
    c.save(); c.globalAlpha = active ? 1 : 0.38;
    if (active) lightPillar(c, G, { x: q.x, y: q.y + ry, s: q.s }, 'rgba(255,200,90,0.8)');
    if (active) {
      const glow = c.createRadialGradient(q.x, q.y, rx * 0.4, q.x, q.y, rx * 1.35);
      glow.addColorStop(0, 'rgba(255,205,100,0)'); glow.addColorStop(0.72, 'rgba(255,190,70,0.35)');
      glow.addColorStop(1, 'rgba(255,190,70,0)');
      c.fillStyle = glow; c.fillRect(q.x - rx * 1.4, q.y - rx * 1.4, rx * 2.8, rx * 2.8);
    }
    c.strokeStyle = 'rgba(255,181,46,0.5)'; c.lineWidth = clamp(rx * 0.2, 2, 34);
    c.beginPath(); c.ellipse(q.x, q.y, rx, ry, 0, 0, 6.29); c.stroke();
    const ringGrad = c.createLinearGradient(q.x - rx, q.y - ry, q.x + rx, q.y + ry);
    ringGrad.addColorStop(0, '#ffe27a'); ringGrad.addColorStop(0.5, PAL.gold); ringGrad.addColorStop(1, '#ff8a3d');
    c.strokeStyle = ringGrad; c.lineWidth = clamp(rx * 0.085, 2, 16);
    c.beginPath(); c.ellipse(q.x, q.y, rx, ry, 0, 0, 6.29); c.stroke();
    c.strokeStyle = '#fff8e2'; c.lineWidth = clamp(rx * 0.032, 1, 7);
    c.beginPath(); c.ellipse(q.x, q.y, rx * 0.9, ry * 0.9, 0, 0, 6.29); c.stroke();
    // rotating chevrons around the rim
    c.fillStyle = '#fff3d6';
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * 6.28 + G.t * 0.9;
      const cxp = q.x + Math.cos(a) * rx, cyp = q.y + Math.sin(a) * ry, cs = clamp(rx * 0.08, 2.5, 15);
      c.save(); c.translate(cxp, cyp); c.rotate(a + Math.PI / 2);
      poly(c, [[-cs, cs * 0.7], [0, -cs], [cs, cs * 0.7]], i % 2 ? '#fff3d6' : PAL.coral);
      c.restore();
    }
    for (let i = 0; i < 18; i++) { // sparkles (denser ring shimmer)
      const a = i / 18 * 6.28 - G.t * 1.6, sr = rx * (1.08 + 0.1 * Math.sin(G.t * 5 + i));
      ell(c, q.x + Math.cos(a) * sr, q.y + Math.sin(a) * sr * 0.94,
        clamp(rx * 0.03, 1.2, 6), clamp(rx * 0.03, 1.2, 6), '#ffe9a8');
    }
    if (active && rx > 24) {
      c.save(); c.translate(q.x, q.y + Math.sin(G.t * 2.4) * rx * 0.05);
      c.font = `900 ${clamp(rx * 0.4, 18, 62)}px system-ui`; c.textAlign = 'center';
      c.lineWidth = clamp(rx * 0.05, 3, 9); c.strokeStyle = 'rgba(43,20,44,0.75)';
      c.strokeText('✉', 0, rx * 0.14);
      c.fillStyle = '#fff8e2'; c.fillText('✉', 0, rx * 0.14); c.restore();
    }
    c.restore();
  } else if (o.type === 'drop' || o.type === 'land') {
    const rx = clamp((o.type === 'drop' ? 310 : 440) * q.s, 3, 480);
    c.save(); c.globalAlpha = active ? 0.95 : 0.35;
    if (active) lightPillar(c, G, { x: q.x, y: q.y - 10, s: q.s }, 'rgba(255,140,110,0.8)');
    for (let i = 3; i >= 1; i--) {
      c.strokeStyle = i % 2 ? PAL.coral : PAL.cream; c.lineWidth = clamp(rx * 0.05, 1.5, 10);
      c.setLineDash(i === 2 ? [18, 12] : []); c.lineDashOffset = -G.t * 30;
      c.beginPath(); c.ellipse(q.x, q.y, rx * i / 3, rx * i / 3 * 0.3, 0, 0, 6.29); c.stroke();
    }
    c.setLineDash([]); c.restore();
    drawBuoy(c, G, q, o.type === 'drop' ? PAL.coral : PAL.gold, o.type === 'drop' ? 'MAIL' : 'LAND HERE');
    if (o.type === 'land') for (let i = -2; i <= 2; i++) {
      const bq = project(G, o.x + i * 170, o.y, 0); if (bq) drawBuoy(c, G, bq, PAL.gold, '');
    }
  } else if (o.type === 'rescue') {
    const u = clamp(q.s, 0.02, 2.8);
    ell(c, q.x, q.y + 8 * u, 44 * u, 9 * u, 'rgba(255,255,255,0.45)');
    c.fillStyle = '#ff8a3d'; rr(c, q.x - 32 * u, q.y - 9 * u, 64 * u, 17 * u, 8 * u); c.fill();
    c.fillStyle = '#fff3d6'; c.fillRect(q.x - 32 * u, q.y - 3 * u, 64 * u, 5 * u);
    ell(c, q.x, q.y - 24 * u, 8.5 * u, 8.5 * u, '#f2c49b');
    poly(c, [[q.x - 8 * u, q.y - 27 * u], [q.x + 8 * u, q.y - 27 * u], [q.x + 5 * u, q.y - 34 * u], [q.x - 5 * u, q.y - 34 * u]], PAL.red);
    c.strokeStyle = '#2b1a2e'; c.lineWidth = Math.max(1.5, 4.4 * u); c.lineCap = 'round';
    const wv = Math.sin(G.t * 6) * 11 * u;
    c.beginPath(); c.moveTo(q.x, q.y - 15 * u); c.lineTo(q.x + 17 * u + wv, q.y - 37 * u);
    c.moveTo(q.x, q.y - 15 * u); c.lineTo(q.x - 15 * u - wv, q.y - 33 * u); c.stroke();
    if (active) {
      c.font = `900 ${clamp(16 * u, 11, 22)}px system-ui`; c.textAlign = 'center';
      c.lineWidth = 4; c.strokeStyle = 'rgba(43,20,44,0.85)';
      c.strokeText('SOS — fly low!', q.x, q.y - 52 * u);
      c.fillStyle = PAL.cream; c.fillText('SOS — fly low!', q.x, q.y - 52 * u);
    }
  } else if (o.type === 'photo') {
    const rx = clamp(330 * q.s, 4, 400);
    c.save(); c.strokeStyle = '#fff3d6'; c.lineWidth = clamp(rx * 0.032, 2, 8); c.setLineDash([15, 11]);
    c.lineDashOffset = -G.t * 24;
    c.beginPath(); c.ellipse(q.x, q.y - rx * 0.35, rx, rx * 0.62, 0, 0, 6.29); c.stroke(); c.setLineDash([]);
    // viewfinder corners
    c.strokeStyle = PAL.gold; c.lineWidth = clamp(rx * 0.04, 2.4, 9); c.lineCap = 'round';
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const cxp = q.x + sx * rx * 0.92, cyp = q.y - rx * 0.35 + sy * rx * 0.55, L = rx * 0.2;
      c.beginPath(); c.moveTo(cxp - sx * L, cyp); c.lineTo(cxp, cyp); c.lineTo(cxp, cyp - sy * L); c.stroke();
    }
    if (active && rx > 40) { c.font = `${clamp(rx * 0.32, 20, 68)}px system-ui`; c.textAlign = 'center'; c.fillText('📷', q.x, q.y - rx * 0.35 + rx * 0.11); }
    c.restore();
  } else if (o.type === 'storm') {
    const rx = clamp(310 * q.s, 4, 440) * pulse;
    c.save(); c.strokeStyle = '#bcd8ff'; c.lineWidth = clamp(rx * 0.045, 2, 11); c.setLineDash([19, 13]);
    c.lineDashOffset = -G.t * 40;
    c.beginPath(); c.ellipse(q.x, q.y, rx, rx * 0.8, 0, 0, 6.29); c.stroke(); c.restore();
  }
}
function drawSack(c, G, q) {
  const u = clamp(q.s, 0.05, 2.6);
  c.save(); c.translate(q.x, q.y); c.rotate(Math.sin(G.t * 2.6) * 0.14);
  // parachute canopy with gores
  for (let i = -2; i <= 2; i++) {
    c.fillStyle = i % 2 ? PAL.cream : PAL.coral;
    c.beginPath(); c.ellipse(i * 8.5 * u, -17 * u, 10 * u, 17 * u, 0, Math.PI, 0); c.fill();
  }
  c.strokeStyle = 'rgba(43,26,46,0.75)'; c.lineWidth = Math.max(1, 1.7 * u);
  c.beginPath();
  c.moveTo(-20 * u, -17 * u); c.lineTo(0, 5 * u); c.lineTo(20 * u, -17 * u);
  c.moveTo(-10 * u, -19 * u); c.lineTo(0, 5 * u); c.lineTo(10 * u, -19 * u); c.stroke();
  const sackGrad = c.createLinearGradient(0, 4 * u, 0, 24 * u);
  sackGrad.addColorStop(0, '#e0aa62'); sackGrad.addColorStop(1, '#b57a3e');
  c.fillStyle = sackGrad; rr(c, -11 * u, 4 * u, 22 * u, 19 * u, 6 * u); c.fill();
  c.fillStyle = PAL.red; c.fillRect(-11 * u, 11 * u, 22 * u, 4.4 * u);
  c.fillStyle = PAL.cream; c.font = `900 ${13 * u}px system-ui`; c.textAlign = 'center';
  c.fillText('✉', 0, 21.5 * u);
  c.restore();
}
function drawParticles(c, G) {
  for (const pt of G.particles) {
    const q = project(G, pt.x, pt.y, pt.z); if (!q) continue;
    c.save(); c.globalAlpha = clamp(pt.life, 0, 1) * 0.92;
    const s = clamp(pt.size * q.s, 1, 28);
    if (pt.star) {
      c.translate(q.x, q.y); c.rotate(G.t * 4 + pt.x);
      poly(c, [[0, -s], [s * 0.32, -s * 0.32], [s, 0], [s * 0.32, s * 0.32],
        [0, s], [-s * 0.32, s * 0.32], [-s, 0], [-s * 0.32, -s * 0.32]], pt.color);
    } else ell(c, q.x, q.y, s, s * 0.86, pt.color);
    c.restore();
  }
}
function drawBirds(c, G) {
  c.strokeStyle = 'rgba(43,26,46,0.8)'; c.lineCap = 'round';
  for (let flock = 0; flock < 5; flock++) {
    const fx = ((flock * 517 + G.t * (17 + flock * 5)) % (W + 340)) - 170;
    const fy = 64 + flock * 44 + Math.sin(G.t * 1.3 + flock * 2) * 9;
    for (let i = 0; i < 9; i++) {
      const side = i === 0 ? 0 : (i % 2 ? 1 : -1), rank = Math.ceil(i / 2);
      const x = fx - rank * 30, y = fy + side * rank * 17 + Math.sin(G.t * 2 + i) * 3;
      const flap = Math.sin(G.t * 9 + i * 1.7 + flock) * 6.5, s = 1 - rank * 0.09;
      c.lineWidth = 2.5 * s;
      c.beginPath(); c.moveTo(x - 12 * s, y + flap); c.quadraticCurveTo(x - 4 * s, y - 4.5 * s, x, y);
      c.quadraticCurveTo(x + 4 * s, y - 4.5 * s, x + 12 * s, y + flap); c.stroke();
    }
  }
}
function drawSpeedLines(c, G) {
  const sp = G.plane.speed;
  if (sp < 92 || G.state !== 'fly') return;
  const a = clamp((sp - 84) / 55, 0, 1) * 0.52;
  c.save(); c.strokeStyle = `rgba(255,246,225,${a})`; c.lineCap = 'round';
  const r = rng(60606);
  for (let i = 0; i < 24; i++) {
    const ang = r() * 6.28, rad = 330 + r() * 330;
    const x = W / 2 + Math.cos(ang) * rad, y = 360 + Math.sin(ang) * rad * 0.62;
    if (x < 250 || x > W - 250) { /* keep clear of side panels */ if (y < 520) continue; }
    const len = 34 + r() * 70 + sp * 0.4;
    c.lineWidth = 1.6 + r() * 2.2;
    c.beginPath(); c.moveTo(x, y);
    c.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len * 0.62); c.stroke();
  }
  c.restore();
}

// The hero floatplane, drawn large from chase view. scale 1 ≈ 500px wingspan.
export function drawPlane(c, x, y, s, bank, pitch, paint, t, spray = 0, throttle = 0.6) {
  c.save(); c.translate(x, y + pitch * 26 * s); c.rotate(bank * 0.55); c.scale(s, s);
  const dark = 'rgba(43,26,46,';
  if (spray > 0.04) { // pontoon spray fans + foam wake
    c.save();
    ell(c, 0, 128, 190 * spray + 60, 17, `rgba(255,255,255,${0.4 * spray})`);
    for (let i = 0; i < 44; i++) {
      const side = i % 2 ? 1 : -1, ph = (t * 2.6 + i / 44) % 1;
      c.globalAlpha = spray * (1 - ph) * 0.9;
      ell(c, side * (56 + ph * 165), 112 + ph * 30 - Math.sin(ph * 3.14) * 44,
        4 + ph * 15, 3.4 + ph * 9, '#ffffff');
    }
    c.restore();
  }
  // ---------- tail unit
  poly(c, [[-17, -34], [-6, -108], [14, -112], [26, -96], [26, -32]], paint.body);
  poly(c, [[-6, -108], [14, -112], [26, -96], [24, -78], [-2, -82]], paint.accent);
  ell(c, 9, -92, 10.5, 10.5, PAL.cream);                                  // sun roundel
  ell(c, 9, -92, 6.4, 6.4, PAL.gold);
  c.strokeStyle = dark + '0.4)'; c.lineWidth = 2.2;
  c.beginPath(); c.moveTo(19, -100); c.lineTo(20, -38); c.stroke();       // rudder hinge
  for (let i = 0; i < 5; i++) { c.fillStyle = dark + '0.45)'; c.beginPath(); c.arc(16.5, -94 + i * 13, 1.5, 0, 6.29); c.fill(); }
  if (Math.sin(t * 5.2) > 0.55) {                                         // tail beacon
    const bg = c.createRadialGradient(14, -112, 1, 14, -112, 26);
    bg.addColorStop(0, 'rgba(255,80,60,0.9)'); bg.addColorStop(1, 'rgba(255,80,60,0)');
    c.fillStyle = bg; c.fillRect(-14, -140, 56, 56);
    ell(c, 14, -112, 4, 4, '#ff5040');
  }
  // horizontal stabiliser with elevator line + tips
  const stabGrad = c.createLinearGradient(-95, 0, 95, 0);
  stabGrad.addColorStop(0, paint.body); stabGrad.addColorStop(0.5, paint.trim); stabGrad.addColorStop(1, paint.body);
  c.fillStyle = stabGrad;
  poly(c, [[-96, -44], [-88, -58], [88, -58], [96, -44], [88, -34], [-88, -34]], stabGrad);
  c.fillStyle = paint.accent; rr(c, -96, -58, 26, 24, 9); c.fill(); rr(c, 70, -58, 26, 24, 9); c.fill();
  c.strokeStyle = dark + '0.35)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-88, -40); c.lineTo(88, -40); c.stroke();
  // ---------- main wing: tapered, panelled, riveted
  const wingGrad = c.createLinearGradient(0, -44, 0, 16);
  wingGrad.addColorStop(0, paint.trim); wingGrad.addColorStop(0.55, paint.body); wingGrad.addColorStop(1, paint.body);
  c.fillStyle = wingGrad;
  poly(c, [[-252, -18], [-244, -38], [-120, -46], [120, -46], [244, -38], [252, -18],
    [240, 2], [120, 10], [-120, 10], [-240, 2]], wingGrad);
  c.fillStyle = paint.accent;                                             // wingtips
  poly(c, [[-252, -18], [-244, -38], [-196, -42], [-196, 4], [-240, 2]], paint.accent);
  poly(c, [[252, -18], [244, -38], [196, -42], [196, 4], [240, 2]], paint.accent);
  c.fillStyle = 'rgba(255,255,255,0.35)';                                 // leading-edge shine
  poly(c, [[-244, -38], [-120, -46], [120, -46], [244, -38], [242, -31], [-242, -31]], 'rgba(255,255,255,0.35)');
  c.strokeStyle = dark + '0.32)'; c.lineWidth = 2.2;                      // aileron + flap lines
  const ail = bank * 7;
  c.beginPath();
  c.moveTo(-196, -8 - ail); c.lineTo(-86, -4); c.moveTo(196, -8 + ail); c.lineTo(86, -4);
  c.moveTo(-84, -3); c.lineTo(-84, 8); c.moveTo(84, -3); c.lineTo(84, 8);
  c.moveTo(-150, -42); c.lineTo(-150, 4); c.moveTo(150, -42); c.lineTo(150, 4); c.stroke();
  c.fillStyle = dark + '0.4)';                                            // rivet rows
  for (let i = 0; i < 25; i++) {
    const rx2 = -228 + i * 19;
    c.beginPath(); c.arc(rx2, -30 + Math.abs(rx2) * 0.016, 1.6, 0, 6.29); c.fill();
    c.beginPath(); c.arc(rx2, -13, 1.4, 0, 6.29); c.fill();
  }
  for (const side of [-1, 1]) {                                           // roundels + nav lights
    ell(c, side * 168, -19, 17, 13.5, PAL.cream);
    ell(c, side * 168, -19, 11.5, 9, side < 0 ? PAL.coral : PAL.teal);
    ell(c, side * 168, -19, 5.6, 4.4, PAL.gold);
    const navCol = side < 0 ? '255,70,55' : '60,255,140';
    const blink = side < 0 ? 1 : (Math.sin(t * 4.4) > 0 ? 1 : 0.3);
    c.save(); c.globalAlpha = blink;
    const ng = c.createRadialGradient(side * 248, -20, 1, side * 248, -20, 30);
    ng.addColorStop(0, `rgba(${navCol},0.95)`); ng.addColorStop(1, `rgba(${navCol},0)`);
    c.fillStyle = ng; c.fillRect(side * 248 - 32, -52, 64, 64);
    ell(c, side * 248, -20, 4.6, 4.6, `rgb(${navCol})`); c.restore();
  }
  ell(c, -104, -24, 8, 5.4, dark + '0.28)');                              // fuel caps
  ell(c, 104, -24, 8, 5.4, dark + '0.28)');
  // wing struts: twin spars + jury struts
  c.strokeStyle = dark + '0.6)'; c.lineCap = 'round';
  for (const side of [-1, 1]) {
    c.lineWidth = 6.4;
    c.beginPath(); c.moveTo(side * 128, 0); c.lineTo(side * 54, 64);
    c.moveTo(side * 104, 2); c.lineTo(side * 40, 68); c.stroke();
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(side * 92, 30); c.lineTo(side * 72, 34); c.stroke();
  }
  // ---------- fuselage with shading, cheatline, panels, windows
  const body = c.createLinearGradient(-66, 0, 66, 0);
  body.addColorStop(0, paint.body); body.addColorStop(0.32, paint.trim);
  body.addColorStop(0.55, paint.body); body.addColorStop(1, paint.body);
  c.fillStyle = body;
  c.beginPath();
  c.moveTo(-60, 76); c.quadraticCurveTo(-76, 8, -54, -36); c.quadraticCurveTo(-32, -62, 0, -62);
  c.quadraticCurveTo(32, -62, 54, -36); c.quadraticCurveTo(76, 8, 60, 76);
  c.quadraticCurveTo(32, 96, 0, 96); c.quadraticCurveTo(-32, 96, -60, 76); c.closePath(); c.fill();
  c.save(); c.clip();
  c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(-52, -62, 26, 160);  // sun side sheen
  c.fillStyle = dark + '0.20)'; c.fillRect(34, -62, 42, 160);             // shaded side
  c.fillStyle = paint.accent; c.fillRect(-76, 30, 152, 17);               // cheatline
  c.fillStyle = PAL.cream; c.fillRect(-76, 26, 152, 4); c.fillRect(-76, 47, 152, 4);
  c.strokeStyle = dark + '0.3)'; c.lineWidth = 2;                         // panel lines
  for (const py of [-2, 58, 78]) { c.beginPath(); c.moveTo(-76, py); c.lineTo(76, py); c.stroke(); }
  c.beginPath(); c.moveTo(-30, -62); c.lineTo(-30, 96); c.moveTo(30, -62); c.lineTo(30, 96); c.stroke();
  c.fillStyle = dark + '0.42)';                                           // rivets
  for (let i = 0; i < 12; i++) {
    c.beginPath(); c.arc(-30, -52 + i * 13, 1.5, 0, 6.29); c.fill();
    c.beginPath(); c.arc(30, -52 + i * 13, 1.5, 0, 6.29); c.fill();
  }
  c.restore();
  // cabin windows + door + registration
  for (const side of [-1, 1]) {
    const winGrad = c.createLinearGradient(0, 2, 0, 24);
    winGrad.addColorStop(0, '#cdeffd'); winGrad.addColorStop(1, '#2a7aa8');
    c.fillStyle = winGrad; rr(c, side * 44 - 11, 2, 22, 21, 6); c.fill();
    c.strokeStyle = dark + '0.55)'; c.lineWidth = 2.4; rr(c, side * 44 - 11, 2, 22, 21, 6); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(side * 44 - 6, 19); c.lineTo(side * 44 + 3, 6); c.stroke();
  }
  c.strokeStyle = dark + '0.45)'; c.lineWidth = 2.2; rr(c, -17, 52, 34, 40, 7); c.stroke();
  ell(c, 11, 72, 2.6, 2.6, dark + '0.6)');
  c.fillStyle = PAL.cream; c.font = '900 15px system-ui'; c.textAlign = 'center';
  c.fillText('SP-01', 0, 67);
  // exhaust stacks with flickering flames
  for (const side of [-1, 1]) {
    c.fillStyle = '#4a4a55'; rr(c, side * 58 - 6, 52, 12, 20, 4); c.fill();
    if (throttle > 0.45) {
      const fl = (throttle - 0.4) * (0.8 + Math.sin(t * 41 + side * 3) * 0.35);
      ell(c, side * 58, 76 + fl * 12, 5.4, 7 + fl * 15, 'rgba(255,150,60,0.85)');
      ell(c, side * 58, 74 + fl * 9, 3, 5 + fl * 9, 'rgba(255,230,160,0.95)');
    }
  }
  // ---------- canopy, pilot, scarf
  const glass = c.createLinearGradient(0, -62, 0, -4);
  glass.addColorStop(0, '#d8f4ff'); glass.addColorStop(0.55, '#7cc7e8'); glass.addColorStop(1, '#2a7aa8');
  c.fillStyle = glass;
  c.beginPath(); c.moveTo(-43, -6); c.quadraticCurveTo(-46, -58, 0, -60);
  c.quadraticCurveTo(46, -58, 43, -6); c.closePath(); c.fill();
  // scarf fluttering behind the pilot
  c.strokeStyle = PAL.coral; c.lineWidth = 7; c.lineCap = 'round';
  c.beginPath(); c.moveTo(10, -14);
  c.quadraticCurveTo(34, -20 + Math.sin(t * 11) * 5, 52, -8 + Math.sin(t * 13 + 1) * 8); c.stroke();
  c.strokeStyle = PAL.gold; c.lineWidth = 3;
  c.beginPath(); c.moveTo(46, -11 + Math.sin(t * 13 + 1) * 8); c.lineTo(56, -4 + Math.sin(t * 15) * 8); c.stroke();
  ell(c, 0, -27, 16, 17, '#f2c49b');                                      // pilot head
  c.fillStyle = paint.body; c.beginPath(); c.arc(0, -34, 17, Math.PI, 0); c.fill(); // cap
  c.fillRect(-17, -36, 34, 5);
  ell(c, 0, -44, 5, 4, PAL.gold);                                         // cap badge
  c.fillStyle = '#2b1a2e'; rr(c, -14, -33, 28, 9, 4.5); c.fill();         // goggles strap
  ell(c, -7, -28.5, 5.6, 4.6, '#9fe0f5'); ell(c, 7, -28.5, 5.6, 4.6, '#9fe0f5');
  ell(c, -8.6, -30, 1.9, 1.5, '#ffffff'); ell(c, 5.4, -30, 1.9, 1.5, '#ffffff');
  c.strokeStyle = '#2b1a2e'; c.lineWidth = 2.8;
  c.beginPath(); c.arc(0, -19, 6.4, 0.3, Math.PI - 0.3); c.stroke();      // grin
  ell(c, -11, -20, 3.6, 2.6, 'rgba(255,130,110,0.65)');
  ell(c, 11, -20, 3.6, 2.6, 'rgba(255,130,110,0.65)');
  c.strokeStyle = dark + '0.6)'; c.lineWidth = 3.4;                       // canopy frame
  c.beginPath(); c.moveTo(-43, -6); c.quadraticCurveTo(-46, -58, 0, -60);
  c.quadraticCurveTo(46, -58, 43, -6); c.stroke();
  c.beginPath(); c.moveTo(0, -60); c.lineTo(0, -8);
  c.moveTo(-43, -6); c.lineTo(43, -6); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 6;              // glass glint
  c.beginPath(); c.moveTo(-33, -46); c.quadraticCurveTo(-20, -54, -8, -53); c.stroke();
  c.lineWidth = 3.4;
  c.beginPath(); c.moveTo(16, -50); c.quadraticCurveTo(26, -47, 32, -38); c.stroke();
  // ---------- mail sacks strapped to the flanks
  for (const side of [-1, 1]) {
    c.save(); c.translate(side * 70, 44); c.rotate(side * 0.06 + Math.sin(t * 7 + side) * 0.02);
    const sg = c.createLinearGradient(0, -22, 0, 22);
    sg.addColorStop(0, '#e0aa62'); sg.addColorStop(1, '#a8703a');
    c.fillStyle = sg; rr(c, -19, -22, 38, 44, 11); c.fill();
    c.strokeStyle = dark + '0.4)'; c.lineWidth = 2; rr(c, -19, -22, 38, 44, 11); c.stroke();
    c.fillStyle = PAL.red; c.fillRect(-19, -4, 38, 9);
    c.strokeStyle = 'rgba(255,243,214,0.75)'; c.lineWidth = 1.8; c.setLineDash([4, 3.4]);
    rr(c, -15, -18, 30, 36, 8); c.stroke(); c.setLineDash([]);
    c.fillStyle = PAL.cream; c.font = '900 19px system-ui'; c.textAlign = 'center';
    c.fillText('✉', 0, 16);
    c.restore();
    c.strokeStyle = dark + '0.55)'; c.lineWidth = 4;                      // straps
    c.beginPath(); c.moveTo(side * 56, 16); c.lineTo(side * 70, 24);
    c.moveTo(side * 56, 74); c.lineTo(side * 70, 64); c.stroke();
  }
  // ---------- pontoons: stepped floats, cross-braced struts
  for (const side of [-1, 1]) {
    c.strokeStyle = dark + '0.62)'; c.lineCap = 'round';
    c.lineWidth = 6.4;
    c.beginPath(); c.moveTo(side * 36, 78); c.lineTo(side * 66, 108);
    c.moveTo(side * 8, 88); c.lineTo(side * 66, 108); c.stroke();
    c.lineWidth = 3.2;
    c.beginPath(); c.moveTo(side * 24, 90); c.lineTo(side * 52, 84); c.stroke();
    const pg = c.createLinearGradient(0, 100, 0, 134);
    pg.addColorStop(0, paint.trim); pg.addColorStop(0.5, paint.body); pg.addColorStop(1, paint.body);
    c.fillStyle = pg;
    poly(c, [[side * 66 - 66, 116], [side * 66 - 58, 103], [side * 66 + 52, 103],
      [side * 66 + 68, 114], [side * 66 + 58, 130], [side * 66 - 50, 130]], pg);
    c.fillStyle = paint.accent;
    poly(c, [[side * 66 - 66, 116], [side * 66 - 58, 103], [side * 66 - 34, 103],
      [side * 66 - 34, 130], [side * 66 - 50, 130]], paint.accent);
    c.strokeStyle = dark + '0.35)'; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(side * 66 - 58, 116); c.lineTo(side * 66 + 60, 116);
    c.moveTo(side * 66 + 8, 103); c.lineTo(side * 66 + 8, 130); c.stroke(); // step + panel
    c.fillStyle = dark + '0.4)';
    for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(side * 66 - 44 + i * 16, 109, 1.5, 0, 6.29); c.fill(); }
  }
  // ---------- prop blur disc with rotating blade arcs + spinner
  c.save(); c.translate(0, 64);
  c.globalAlpha = 0.13 + throttle * 0.15; ell(c, 0, 0, 96, 33, '#ffffff');
  c.globalAlpha = 0.55; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 3.2;
  c.beginPath(); c.ellipse(0, 0, 96, 33, 0, 0, 6.29); c.stroke();
  c.globalAlpha = 0.3 + throttle * 0.35; c.strokeStyle = '#3a2a3e'; c.lineWidth = 9; c.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = t * (14 + throttle * 38) + i * 2.09;
    c.beginPath(); c.ellipse(0, 0, 88, 29, 0, a, a + 0.85); c.stroke();
  }
  c.restore();
  const spin = c.createRadialGradient(-5, 57, 2, 0, 64, 17);
  spin.addColorStop(0, '#ffe9a8'); spin.addColorStop(1, paint.accent);
  ell(c, 0, 64, 16, 14, spin); ell(c, 0, 64, 7.4, 6.4, '#2b1a2e');
  ell(c, -4, 59, 3.4, 2.6, 'rgba(255,255,255,0.85)');
  c.restore();
}
