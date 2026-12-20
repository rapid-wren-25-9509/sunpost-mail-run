// SUNPOST: Island Mail Run — game state, input, loop, staging for screenshots.
import { W, H, PAINTS, MEDALS, clamp } from './config.js';
import { SHIPS, STORMS } from './world.js';
import { SORTIES } from './missions.js';
import { createPlane, updateFlight, dropSack } from './plane.js';
import { drawScene, drawPlane } from './render.js';
import { drawHUD } from './hud.js';
import { drawTitle, drawResults, drawCrash } from './screens.js';
import { sfx, engineSound, toggleMute } from './audio.js';

const canvas = document.getElementById('game'), c = canvas.getContext('2d');
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
}
addEventListener('resize', resize); resize();

const save = JSON.parse(localStorage.getItem('sunpost') || '{}');
const G = {
  state: 'title', t: 0, time: 0, score: 0, combo: 0, comboTimer: 0, bestCombo: 0, tailwind: 0,
  plane: createPlane('Port Sunpost'), objectives: [], objIndex: 0, sacks: [], particles: [],
  events: [], flags: {}, callout: null, flash: 0, buttons: [], mouse: { x: -99, y: -99 },
  sortieName: 'Free Flight', sortieIndex: -1, crashReason: '', grade: 'B', stars: 3,
  stats: { rings: 0, perfect: 0, photos: 0, rescues: 0, storms: 0 },
  paint: save.paint || 0, upgrades: save.upgrades || { engine: false, pontoons: false, tank: false },
  cleared: new Set(save.cleared || []), medals: new Set(save.medals || []),
  best: save.best || 0, totalScore: save.totalScore || 0, newMedals: [],
  life: save.life || { rings: 0, perfect: 0, photos: 0, rescues: 0, storms: 0, landings: 0 },
};
G.nextSortie = Math.min(17, [...Array(18).keys()].find(i => !G.cleared.has(i)) ?? 17);
function persist() {
  localStorage.setItem('sunpost', JSON.stringify({
    paint: G.paint, upgrades: G.upgrades, cleared: [...G.cleared], medals: [...G.medals],
    best: G.best, totalScore: G.totalScore, life: G.life,
  }));
}
const input = { left: false, right: false, up: false, down: false, throttleUp: false, throttleDown: false, photo: false };
const keys = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyW: 'throttleUp', KeyS: 'throttleDown' };
addEventListener('keydown', e => {
  if (keys[e.code]) { input[keys[e.code]] = true; e.preventDefault(); }
  if (e.code === 'Space') { e.preventDefault(); if (G.state === 'fly') dropSack(G); }
  if (e.code === 'KeyF') input.photo = true;
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'Escape') toTitle();
  if (e.code === 'Enter' && G.state === 'title') startSortie(G.nextSortie);
});
addEventListener('keyup', e => { if (keys[e.code]) input[keys[e.code]] = false; });
function toLogical(e) {
  const r = canvas.getBoundingClientRect(), s = Math.min(r.width / W, r.height / H);
  return { x: (e.clientX - r.left - (r.width - W * s) / 2) / s, y: (e.clientY - r.top - (r.height - H * s) / 2) / s };
}
canvas.addEventListener('pointermove', e => { G.mouse = toLogical(e); });
canvas.addEventListener('pointerdown', e => {
  const m = toLogical(e); G.mouse = m;
  for (const b of G.buttons) if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) { doAction(b.action); return; }
  if (G.state === 'fly') dropSack(G);
});
function doAction(a) {
  sfx.click();
  if (a.startsWith('sortie')) startSortie(+a.slice(6));
  else if (a === 'free') startFree();
  else if (a === 'title') toTitle();
  else if (a === 'retry') G.sortieIndex >= 0 ? startSortie(G.sortieIndex) : startFree();
  else if (a.startsWith('paint')) { G.paint = +a.slice(5); persist(); }
  else if (a.startsWith('upg:')) { const k = a.slice(4); G.upgrades[k] = !G.upgrades[k]; persist(); }
}
function resetRun(name, index, from, objs) {
  G.sortieName = name; G.sortieIndex = index;
  G.plane = createPlane(from);
  if (G.upgrades.tank) G.plane.fuel = 130;
  if (G.upgrades.pontoons) G.plane.hull = 130;
  G.objectives = objs.map(o => ({ ...o, done: false }));
  G.objIndex = 0; G.sacks = []; G.particles = []; G.events = []; G.flags = {};
  G.score = 0; G.time = 0; G.combo = 0; G.bestCombo = 0; G.tailwind = 0; G.callout = null; G.newMedals = [];
  G.stats = { rings: 0, perfect: 0, photos: 0, rescues: 0, storms: 0 };
  G.state = 'fly';
  G.callout = { text: name.toUpperCase() + ' — GO!', t: 0 };
}
function startSortie(i) { const s = SORTIES[i]; resetRun(s.name, i, s.from, s.objs); }
function startFree() {
  resetRun('Free Flight', -1, 'Port Sunpost', [
    { type: 'ring', x: 1000, y: -600, alt: 240, label: 'Ring off Palm Cay' },
    { type: 'drop', x: 3200, y: 700, label: 'Mail drop — Turtle Bay buoy' },
    { type: 'photo', x: -1400, y: -1300, label: 'Photo pass — Lighthouse Rock' },
    { type: 'land', x: 0, y: 880, label: 'Water landing — Port Sunpost' },
  ]);
}
function toTitle() {
  G.state = 'title';
  G.nextSortie = Math.min(17, [...Array(18).keys()].find(i => !G.cleared.has(i)) ?? 17);
  G.plane = createPlane('Port Sunpost'); G.objectives = []; G.objIndex = 0;
}
function finishSortie() {
  const par = G.objectives.length * 55;
  const ratio = G.score / Math.max(1, G.objectives.length * 900) + clamp((par - G.time) / par, -0.3, 0.4);
  G.grade = ratio > 1.15 ? 'S' : ratio > 0.9 ? 'A' : ratio > 0.65 ? 'B' : 'C';
  G.stars = G.grade === 'S' ? 5 : G.grade === 'A' ? 4 : G.grade === 'B' ? 3 : 2;
  if (G.sortieIndex >= 0) G.cleared.add(G.sortieIndex);
  G.life.rings += G.stats.rings; G.life.perfect += G.stats.perfect; G.life.photos += G.stats.photos;
  G.life.rescues += G.stats.rescues; G.life.storms += G.stats.storms; G.life.landings++;
  G.best = Math.max(G.best, G.score); G.totalScore += G.score;
  awardMedals(); persist();
  G.state = 'results'; sfx.fanfare();
}
function awardMedals() {
  const checks = [G.cleared.size >= 1, G.life.rings >= 25, G.life.perfect >= 10, G.life.landings >= 5,
    G.life.storms >= 1, G.life.photos >= 8, G.life.rescues >= 4, G.bestCombo >= 8,
    G.cleared.size >= 6, G.cleared.size >= 12, G.totalScore >= 25000, G.cleared.size >= 18];
  checks.forEach((ok, i) => { if (ok && !G.medals.has(i)) { G.medals.add(i); G.newMedals.push(MEDALS[i][0]); } });
}
function burst(x, y, z, colors, n = 42) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, sp = 40 + Math.random() * 130;
    G.particles.push({ x, y, z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: Math.random() * 90 - 20,
      life: 0.9 + Math.random() * 0.7, color: colors[i % colors.length], size: 5 + Math.random() * 8,
      star: i % 3 === 0 });
  }
}
function handleEvents() {
  for (const ev of G.events) {
    if (ev[0] === 'callout') G.callout = { text: ev[1], t: 0 };
    else if (ev[0] === 'sfx') { if (ev[1] === 'ring') sfx.ring(G.combo); else if (sfx[ev[1]]) sfx[ev[1]](); }
    else if (ev[0] === 'flash') G.flash = 0.4;
    else if (ev[0] === 'burst') { const o = G.objectives[G.objIndex - 1]; if (o) burst(o.x, o.y, o.alt || 60, ['#ffb52e', '#ff5a4e', '#fff3d6', '#37d67a']); }
    else if (ev[0] === 'splashAt') burst(ev[1], ev[2], 6, ['#ffffff', '#bfeaff'], 30);
    else if (ev[0] === 'crash') { G.state = 'crash'; sfx.thud(); sfx.splash(true); sfx.dirge(); burst(G.plane.x, G.plane.y, 20, ['#ffffff', '#bfeaff', '#ffb52e'], 70); }
    else if (ev[0] === 'finish') finishSortie();
  }
  G.events = [];
}
// staged screenshot states (?shot=cover|title|drop|results) — real renders,
// flight frozen so the composition (and island labels) stay exactly as staged
const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'cover' || shot === 'drop') {
  startSortie(shot === 'cover' ? 15 : 8);
  const p = G.plane;
  G.frozen = true;
  if (shot === 'cover') {
    // south-west of the Palm Cay ring, heading NNE and banking hard into it:
    // ring ahead with Palm Cay framed inside, storm cell + rainbow +
    // Frigate Peak off the left wing, Kite Harbour to the right
    p.x = 1050; p.y = 420; p.heading = 0.5; p.alt = 252; p.speed = 118;
    p.throttle = 0.92; p.bank = 0.62; p.pitch = 0.16; p.fuel = 74; p.hull = 96; p.cargo = 4;
    p.vspeed = 24; p.windX = 14; p.windY = 4; p.spray = 0.85;
  } else {
    // south-west of the Kite Harbour drop buoy, island ahead-left, sack falling
    p.x = 3250; p.y = -650; p.heading = 0.55; p.alt = 208; p.speed = 84;
    p.throttle = 0.68; p.bank = -0.3; p.pitch = 0.05; p.fuel = 58; p.hull = 88; p.cargo = 3;
    p.vspeed = -6; p.windX = 13; p.windY = 2;
    G.objIndex = 1; G.objectives[0].done = true; G.stats.storms = 1;
  }
  G.score = 4860; G.combo = 4; G.comboTimer = 11; G.bestCombo = 4; G.time = 96;
  G.tailwind = shot === 'cover' ? 86 : 64;
  G.stats.rings = 6; G.stats.perfect = 2; G.stats.photos = 1;
  G.medals = new Set([0, 1, 3, 4, 8]); G.best = 9240; G.totalScore = 38120;
  G.callout = { text: shot === 'cover' ? 'RING 7/12! COMBO x4' : 'MAIL AWAY!', t: 0.7 };
  if (shot === 'drop') { G.sacks.push({ x: p.x + 400, y: p.y - 400, alt: 228, vx: 0, vy: 0, va: -12, done: false }); }
  if (shot === 'cover') {
    G.sacks.push({ x: p.x + 380, y: p.y - 420, alt: 225, vx: 0, vy: 0, va: -12, done: false });
    STORMS[0].x = 2380; STORMS[0].y = -1720; // storm cell off the left wing: bolt + rainbow in frame
  }
  burst(p.x + Math.sin(p.heading) * 720, p.y - Math.cos(p.heading) * 720, 240, ['#ffb52e', '#ff5a4e', '#fff3d6', '#37d67a'], 80);
  burst(p.x, p.y, 30, ['#ffffff', '#bfefff', '#fff3d6'], 40); // pontoon spray fan
} else if (shot === 'results') {
  startSortie(15); G.score = 9240; G.time = 214; G.stats = { rings: 9, perfect: 3, photos: 1, rescues: 0, storms: 1 };
  G.bestCombo = 6; G.plane.fuel = 41; G.plane.hull = 88; G.cleared = new Set([0, 1, 2, 3, 4, 5, 15]);
  G.medals = new Set([0, 1, 3, 4, 8]); finishSortie();
} else if (shot === 'title') { G.cleared = new Set([0, 1, 2, 3, 4, 5]); G.medals = new Set([0, 1, 3, 4, 8]); G.best = 9240; G.totalScore = 38120; toTitle(); }

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, 0, 0.5); // generous clamp: slow devices stay real-time last = now;
  G.t += dt;
  for (const s of SHIPS) { s.x += Math.sin(s.h) * s.sp * dt; s.y -= Math.cos(s.h) * s.sp * dt; }
  if (G.state === 'fly' && !G.frozen) {
    updateFlight(G, input, dt);
    input.photo = false; // latched press, consumed by one frame
    // exhaust puffs
    if (Math.random() < 0.6) {
      const p = G.plane;
      G.particles.push({ x: p.x - Math.sin(p.heading) * 60, y: p.y + Math.cos(p.heading) * 60, z: p.alt - 6,
        vx: 0, vy: 0, vz: 14, life: 0.7, color: 'rgba(255,243,214,0.8)', size: 7 });
    }
  }
  handleEvents();
  if (!G.frozen) {
    for (const pt of G.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.z += pt.vz * dt; pt.vz -= 60 * dt; pt.life -= dt; }
    G.particles = G.particles.filter(pt => pt.life > 0);
    if (G.callout) { G.callout.t += dt; if (G.callout.t > 2.2) G.callout = null; }
  }
  G.flash = Math.max(0, G.flash - dt);
  engineSound(G.plane.throttle, G.state === 'fly');
  // draw letterboxed
  const r = canvas.getBoundingClientRect(), s = Math.min(r.width / W, r.height / H);
  const dpr = canvas.width / r.width;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#2b1430'; c.fillRect(0, 0, canvas.width, canvas.height);
  c.setTransform(s * dpr, 0, 0, s * dpr, (r.width - W * s) / 2 * dpr, (r.height - H * s) / 2 * dpr);
  G.buttons = [];
  drawScene(c, G);
  if (G.state === 'fly') {
    drawPlane(c, W / 2, 452, 1.16, G.plane.bank, G.plane.pitch, PAINTS[G.paint], G.t, G.plane.spray, G.plane.throttle);
    drawHUD(c, G);
  } else if (G.state === 'title') drawTitle(c, G);
  else if (G.state === 'results') drawResults(c, G);
  else if (G.state === 'crash') drawCrash(c, G);
}
requestAnimationFrame(frame);
window.__sunpost = { G, startSortie, startFree, dropSack: () => dropSack(G), input };
