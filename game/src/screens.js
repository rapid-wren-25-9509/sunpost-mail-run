// Title, results and crash screens. Buttons registered for main's click handler.
import { W, H, PAL, PAINTS, MEDALS, CONTROLS, fmt, clamp } from './config.js';
import { ISLANDS } from './world.js';
import { SORTIES, MISSION_TYPES } from './missions.js';
import { drawPlane } from './render.js';

function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function panel(c, x, y, w, h, alpha = 0.86) {
  c.fillStyle = `rgba(43,20,44,${alpha})`; rr(c, x, y, w, h, 16); c.fill();
  c.strokeStyle = PAL.panelEdge; c.lineWidth = 2.5; rr(c, x, y, w, h, 16); c.stroke();
}
function text(c, s, x, y, size, col = PAL.cream, align = 'left', weight = 800) {
  c.font = `${weight} ${size}px system-ui`; c.textAlign = align; c.fillStyle = col; c.fillText(s, x, y);
}
function button(c, G, x, y, w, h, label, action, opts = {}) {
  const hot = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  c.fillStyle = opts.primary ? (hot ? '#ffc44d' : PAL.gold) : hot ? 'rgba(255,181,46,0.35)' : 'rgba(255,243,214,0.12)';
  rr(c, x, y, w, h, 12); c.fill();
  c.strokeStyle = opts.primary ? PAL.ink : PAL.panelEdge; c.lineWidth = 2.4; rr(c, x, y, w, h, 12); c.stroke();
  text(c, label, x + w / 2, y + h / 2 + (opts.size || 19) * 0.36, opts.size || 19,
    opts.primary ? PAL.ink : PAL.cream, 'center', 900);
  G.buttons.push({ x, y, w, h, action });
}

export function drawTitle(c, G) {
  c.fillStyle = 'rgba(43,16,50,0.34)'; c.fillRect(0, 0, W, H);
  // logo
  c.save(); c.translate(38, 96); c.rotate(-0.03);
  c.font = '900 92px system-ui'; c.textAlign = 'left';
  c.lineWidth = 14; c.strokeStyle = 'rgba(43,20,44,0.92)'; c.strokeText('SUNPOST', 0, 0);
  const lg = c.createLinearGradient(0, -80, 0, 6);
  lg.addColorStop(0, '#ffe27a'); lg.addColorStop(1, PAL.amber);
  c.fillStyle = lg; c.fillText('SUNPOST', 0, 0); c.restore();
  text(c, '✉  ISLAND MAIL RUN  ✉', 44, 132, 27, PAL.cream, 'left', 900);
  text(c, 'Thread rings · drop mail · splash down at golden hour', 44, 160, 16.5, 'rgba(255,243,214,0.9)', 'left', 600);
  // hero plane
  drawPlane(c, 318, 368 + Math.sin(G.t * 1.4) * 8, 1.26, Math.sin(G.t * 0.9) * 0.18, 0.08, PAINTS[G.paint], G.t, 0.35, 0.85);
  // hangar + controls bottom-left
  panel(c, 24, 486, 612, 214);
  text(c, '🛩 HANGAR', 44, 518, 19, PAL.gold);
  PAINTS.forEach((pt, i) => {
    const x = 44 + i * 132;
    c.fillStyle = pt.body; rr(c, x, 530, 120, 44, 10); c.fill();
    c.fillStyle = pt.trim; c.fillRect(x, 548, 120, 9);
    c.strokeStyle = G.paint === i ? '#fff' : 'rgba(255,243,214,0.4)'; c.lineWidth = G.paint === i ? 4 : 2;
    rr(c, x, 530, 120, 44, 10); c.stroke();
    text(c, pt.name, x + 60, 592, 13.5, PAL.cream, 'center', 700);
    G.buttons.push({ x, y: 530, w: 120, h: 44, action: 'paint' + i });
  });
  const upg = [['engine', '⚙ Engine +12%'], ['pontoons', '🛟 Pontoons'], ['tank', '⛽ Big tank']];
  upg.forEach(([key, label], i) => {
    const x = 44 + i * 132, on = G.upgrades[key];
    c.fillStyle = on ? 'rgba(55,214,122,0.3)' : 'rgba(255,243,214,0.1)';
    rr(c, x, 606, 120, 38, 10); c.fill();
    c.strokeStyle = on ? '#37d67a' : 'rgba(255,243,214,0.4)'; c.lineWidth = 2; rr(c, x, 606, 120, 38, 10); c.stroke();
    text(c, label + (on ? ' ✓' : ''), x + 60, 630, 13.5, PAL.cream, 'center', 800);
    G.buttons.push({ x, y: 606, w: 120, h: 38, action: 'upg:' + key });
  });
  CONTROLS.forEach(([k, v], i) => {
    const x = 452, y = 516 + i * 26;
    text(c, k, x, y, 13.5, PAL.gold, 'left', 900);
    text(c, v, x + 74, y, 12.5, PAL.cream, 'left', 600);
  });
  // sortie board right
  panel(c, 660, 24, 596, 676);
  text(c, '📬 SORTIE BOARD', 688, 62, 25, PAL.gold);
  text(c, `${G.cleared.size}/18 cleared · ${MISSION_TYPES.length} mission types · 12 islands`, 688, 88, 15, PAL.cream, 'left', 600);
  SORTIES.forEach((s, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 688 + col * 188, y = 104 + row * 72, w = 176, h = 62;
    const done = G.cleared.has(i), hot = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
    c.fillStyle = done ? 'rgba(55,214,122,0.28)' : hot ? 'rgba(255,181,46,0.4)' : 'rgba(255,243,214,0.12)';
    rr(c, x, y, w, h, 11); c.fill();
    c.strokeStyle = done ? '#37d67a' : PAL.panelEdge; c.lineWidth = 2; rr(c, x, y, w, h, 11); c.stroke();
    text(c, `${i + 1}. ${s.name}`, x + 10, y + 24, 14.5, PAL.cream, 'left', 800);
    text(c, `${s.objs.length} legs ${done ? '· ✓ done' : ''}`, x + 10, y + 46, 12.5, 'rgba(255,243,214,0.8)', 'left', 600);
    G.buttons.push({ x, y, w, h, action: 'sortie' + i });
  });
  button(c, G, 688, 544, 352, 58, '▶  FLY SORTIE ' + (G.nextSortie + 1), 'sortie' + G.nextSortie, { primary: true, size: 21 });
  button(c, G, 1056, 544, 172, 58, 'FREE FLIGHT', 'free', { size: 18 });
  // medals strip
  text(c, `🏅 MEDALS ${G.medals.size}/12`, 688, 640, 16, PAL.gold);
  MEDALS.forEach((m, i) => {
    const x = 848 + i * 34;
    c.save(); c.globalAlpha = G.medals.has(i) ? 1 : 0.28;
    c.fillStyle = PAL.gold; c.beginPath(); c.arc(x, 632, 14, 0, 6.29); c.fill();
    c.fillStyle = PAL.ink; c.font = '900 14px system-ui'; c.textAlign = 'center'; c.fillText('★', x, 637);
    c.restore();
  });
  text(c, `Best score ${fmt(G.best)} · total ${fmt(G.totalScore)} · M mute`, 688, 676, 14.5, 'rgba(255,243,214,0.85)', 'left', 600);
}
export function drawResults(c, G) {
  c.fillStyle = 'rgba(43,16,50,0.55)'; c.fillRect(0, 0, W, H);
  // confetti rain
  const cols = ['#ffb52e', '#ff5a4e', '#37d67a', '#37c8d6', '#fff3d6'];
  for (let i = 0; i < 90; i++) {
    const x = (i * 149 + Math.sin(G.t * 1.7 + i) * 22) % W;
    const y = ((i * 83 + G.t * (46 + (i % 5) * 13)) % (H + 30)) - 15;
    c.save(); c.translate(x, y); c.rotate(G.t * 2.4 + i);
    c.fillStyle = cols[i % 5]; c.fillRect(-5, -3, 10, 6); c.restore();
  }
  drawPlane(c, 248, 424, 0.94, 0.1, 0.05, PAINTS[G.paint], G.t, 0.5, 0.3);
  panel(c, 470, 66, 720, 588);
  text(c, '📬 MAIL DELIVERED!', 830, 140, 44, PAL.gold, 'center', 900);
  text(c, G.sortieName + ' complete', 830, 174, 20, PAL.cream, 'center', 700);
  // grade medal
  const grade = G.grade;
  c.fillStyle = grade === 'S' ? PAL.gold : grade === 'A' ? '#cfd8dc' : grade === 'B' ? '#e0a370' : '#9db2c8';
  c.beginPath(); c.arc(620, 300, 84, 0, 6.29); c.fill();
  c.strokeStyle = PAL.ink; c.lineWidth = 5; c.beginPath(); c.arc(620, 300, 84, 0, 6.29); c.stroke();
  c.strokeStyle = 'rgba(43,26,46,0.35)'; c.lineWidth = 3; c.beginPath(); c.arc(620, 300, 68, 0, 6.29); c.stroke();
  text(c, grade, 620, 336, 104, PAL.ink, 'center', 900);
  for (let i = 0; i < 5; i++) text(c, '★', 548 + i * 37, 424, 30, i < G.stars ? PAL.gold : 'rgba(255,243,214,0.3)', 'center');
  const rows = [
    ['Score', fmt(G.score)], ['Time', fmt(G.time) + 's'], ['Rings threaded', G.stats.rings],
    ['Perfect drops', G.stats.perfect], ['Best combo', 'x' + Math.max(1, G.bestCombo)],
    ['Fuel left', Math.round(G.plane.fuel) + '%'], ['Hull', Math.round(G.plane.hull) + '%'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 232 + i * 42;
    text(c, k, 770, y, 19, 'rgba(255,243,214,0.85)', 'left', 600);
    text(c, String(v), 1140, y, 21, PAL.cream, 'right', 900);
  });
  text(c, `🏅 Medals ${G.medals.size}/12` + (G.newMedals.length ? '  ·  NEW: ' + G.newMedals.join(', ') : ''), 830, 548, 17, PAL.gold, 'center');
  if (G.sortieIndex >= 0 && G.sortieIndex < 17)
    button(c, G, 540, 572, 330, 56, 'NEXT SORTIE ▶', 'sortie' + (G.sortieIndex + 1), { primary: true });
  else button(c, G, 540, 572, 330, 56, 'FLY AGAIN ▶', 'free', { primary: true });
  button(c, G, 890, 572, 250, 56, 'TITLE', 'title');
}
export function drawCrash(c, G) {
  c.fillStyle = 'rgba(30,20,60,0.6)'; c.fillRect(0, 0, W, H);
  // splash rings + tilted plane
  for (let i = 0; i < 4; i++) {
    c.strokeStyle = `rgba(255,255,255,${0.55 - i * 0.12})`; c.lineWidth = 4;
    c.beginPath(); c.ellipse(360, 560, 90 + i * 62 + Math.sin(G.t * 2) * 6, 22 + i * 15, 0, 0, 6.29); c.stroke();
  }
  drawPlane(c, 360, 470, 0.9, 0.5, -0.25, PAINTS[G.paint], G.t, 1, 0);
  panel(c, 640, 150, 560, 420);
  text(c, '💦 SPLASHDOWN!', 920, 228, 46, PAL.coral, 'center', 900);
  text(c, G.crashReason || 'The lagoon wins this round.', 920, 272, 18, PAL.cream, 'center', 600);
  const rows = [['Score', fmt(G.score)], ['Legs done', `${G.objIndex}/${G.objectives.length}`],
    ['Rings', G.stats.rings], ['Time', fmt(G.time) + 's']];
  rows.forEach(([k, v], i) => {
    const y = 330 + i * 40;
    text(c, k, 720, y, 18, 'rgba(255,243,214,0.85)', 'left', 600);
    text(c, String(v), 1120, y, 20, PAL.cream, 'right', 900);
  });
  text(c, 'The mail is soggy, but the pilot is fine. 🛟', 920, 508, 16, PAL.gold, 'center', 700);
  button(c, G, 690, 536, 240, 56, 'RETRY ↻', 'retry', { primary: true });
  button(c, G, 950, 536, 200, 56, 'TITLE', 'title');
}
