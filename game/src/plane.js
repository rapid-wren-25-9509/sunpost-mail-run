// Floatplane flight model + objective logic. Pure state updates; main renders.
import { clamp, angNorm } from './config.js';
import { ISLANDS, STORMS, REFUEL, island } from './world.js';

export function createPlane(fromName) {
  const i = island(fromName) || ISLANDS[0];
  return {
    x: i.x, y: i.y + i.r + 500, alt: 240, heading: 0, speed: 78, throttle: 0.62,
    bank: 0, pitch: 0, vspeed: 0, fuel: 100, hull: 100, cargo: 6, prop: 0,
    windX: 0, windY: 0, gust: 0, inStorm: false, spray: 0,
  };
}
export const headingDeg = p => ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
export const altFt = p => Math.max(0, p.alt * 4);
export const speedKt = p => p.speed * 1.15;

export function updateFlight(G, input, dt) {
  const p = G.plane, ev = G.events;
  if (input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - dt * 0.55, 0, 1);
  const cargoDrag = 1 - p.cargo * 0.012;
  const targetSpeed = (28 + p.throttle * 105) * cargoDrag * (G.upgrades.engine ? 1.12 : 1);
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 0.7);
  const turnIn = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  p.bank += ((turnIn * 0.85) - p.bank) * Math.min(1, dt * 5);
  p.heading += p.bank * dt * 0.62 * clamp(70 / Math.max(30, p.speed), 0.6, 1.3);
  const climbIn = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  p.pitch += ((climbIn * 0.5) - p.pitch) * Math.min(1, dt * 4);
  let lift = climbIn * 46 * clamp(p.speed / 80, 0.4, 1.2);
  if (p.speed < 42) lift -= (42 - p.speed) * 1.6;               // stall sink
  // volcano updraft
  const volc = island('Volcano Isle');
  const dv = Math.hypot(p.x - volc.x, p.y - volc.y);
  if (dv < 800 && p.alt < 520) { lift += 55 * (1 - dv / 800); if (!G.flags.updraft) { G.flags.updraft = true; ev.push(['callout', 'UPDRAFT!']); } }
  // storm turbulence + damage
  p.inStorm = STORMS.some(s => Math.hypot(p.x - s.x, p.y - s.y) < s.r);
  if (p.inStorm) {
    lift += Math.sin(G.t * 7.3) * 38; p.bank += Math.sin(G.t * 5.1) * dt * 1.4;
    p.hull = clamp(p.hull - dt * 2.2, 0, 100);
    if (!G.flags.stormWarn) { G.flags.stormWarn = true; ev.push(['callout', 'STORM CELL!']); ev.push(['sfx', 'alarm']); }
  } else G.flags.stormWarn = false;
  p.vspeed = lift;
  p.alt = clamp(p.alt + lift * dt, 0, 640);
  // wind gusts drift the plane
  p.gust = Math.sin(G.t * 0.23) * 0.5 + Math.sin(G.t * 0.71) * 0.5;
  p.windX = 9 + p.gust * 7; p.windY = Math.cos(G.t * 0.31) * 6;
  // tailwind streak: ride the wind fast to charge a bonus meter
  const tail = p.windX * Math.sin(p.heading) - p.windY * Math.cos(p.heading);
  if (tail > 2.5 && p.speed > 72 && p.alt > 30) G.tailwind = clamp((G.tailwind || 0) + dt * (6 + tail), 0, 100);
  else G.tailwind = clamp((G.tailwind || 0) - dt * 7, 0, 100);
  if (G.tailwind >= 100) {
    G.tailwind = 35; G.score += 500;
    ev.push(['callout', 'TAILWIND BONUS +500!']); ev.push(['sfx', 'chime']); ev.push(['flash']);
  }
  const vx = Math.sin(p.heading) * p.speed + p.windX, vy = -Math.cos(p.heading) * p.speed + p.windY;
  p.x += vx * dt * 2.1; p.y += vy * dt * 2.1;
  p.x = clamp(p.x, -5200, 5200); p.y = clamp(p.y, -5600, 5200);
  p.prop += dt * (6 + p.throttle * 46);
  p.fuel = clamp(p.fuel - dt * (0.32 + p.throttle * 0.75), 0, 100);
  if (p.fuel <= 0) { p.throttle = 0; if (!G.flags.noFuel) { G.flags.noFuel = true; ev.push(['callout', 'OUT OF FUEL!']); ev.push(['sfx', 'alarm']); } }
  if (p.fuel < 22 && p.fuel > 0 && !G.flags.lowFuel) { G.flags.lowFuel = true; ev.push(['callout', 'LOW FUEL']); ev.push(['sfx', 'alarm']); }
  // refuel buoys: skim low past one
  for (const b of REFUEL) {
    if (Math.hypot(p.x - b.x, p.y - b.y) < 190 && p.alt < 90 && p.fuel < 96) {
      p.fuel = clamp(p.fuel + dt * 26, 0, 100);
      if (!G.flags.refuel) { G.flags.refuel = true; ev.push(['callout', 'REFUELLING +']); ev.push(['sfx', 'chime']); }
    }
  }
  if (p.fuel > 60) { G.flags.lowFuel = false; G.flags.refuel = false; }
  // water contact
  p.spray = p.alt < 26 ? clamp(1 - p.alt / 26, 0, 1) : 0;
  if (p.alt <= 2) {
    const gentle = p.speed < 62 && p.vspeed > -34;
    if (gentle) { p.alt = 2; p.speed *= (1 - dt * 0.8); checkLanding(G); }
    else if (G.state === 'fly') { crash(G, p.speed >= 62 ? 'Came in too hot — the pontoons dug in.' : 'Dropped like a stone into the lagoon.'); }
  }
  if (p.hull <= 0 && G.state === 'fly') crash(G, 'The storm tore the old girl apart.');
  updateSacks(G, dt);
  checkObjective(G, input);
  G.comboTimer -= dt; if (G.comboTimer <= 0) G.combo = 0;
  G.time += dt;
}
function crash(G, reason) { G.crashReason = reason; G.events.push(['crash']); }
function checkLanding(G) {
  const o = G.objectives[G.objIndex];
  if (o && o.type === 'land' && Math.hypot(G.plane.x - o.x, G.plane.y - o.y) < 420) complete(G, 'SMOOTH SPLASHDOWN!', 900);
  else if (!G.flags.touched) { G.flags.touched = true; G.events.push(['callout', 'ON THE WATER']); G.events.push(['sfx', 'splash']); }
  if (G.plane.speed > 30) G.flags.touched = false;
}
export function dropSack(G) {
  const p = G.plane;
  if (p.cargo <= 0) { G.events.push(['callout', 'NO MAIL LEFT']); return; }
  p.cargo--;
  G.sacks.push({ x: p.x, y: p.y, alt: p.alt, vx: Math.sin(p.heading) * p.speed * 2.1, vy: -Math.cos(p.heading) * p.speed * 2.1, va: 0, done: false });
  G.events.push(['callout', 'MAIL AWAY!']); G.events.push(['sfx', 'drop']);
}
function updateSacks(G, dt) {
  for (const s of G.sacks) {
    if (s.done) continue;
    s.va -= 130 * dt; s.alt += s.va * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    s.vx *= (1 - dt * 0.9); s.vy *= (1 - dt * 0.9);
    if (s.alt <= 0) {
      s.alt = 0; s.done = true; G.events.push(['splashAt', s.x, s.y]);
      const o = G.objectives[G.objIndex];
      if (o && o.type === 'drop') {
        const d = Math.hypot(s.x - o.x, s.y - o.y);
        if (d < 150) { G.stats.perfect++; complete(G, 'PERFECT DROP!', 1200); }
        else if (d < 380) complete(G, 'MAIL DELIVERED!', 700);
        else G.events.push(['callout', 'MISSED THE BUOY']);
      }
    }
  }
}
function complete(G, text, points) {
  const o = G.objectives[G.objIndex]; if (o) o.done = true;
  G.objIndex++; G.score += points + G.combo * 60;
  G.events.push(['callout', text]); G.events.push(['sfx', 'chime']);
  G.events.push(['burst']);
  if (G.objIndex >= G.objectives.length && G.state === 'fly') G.events.push(['finish']);
}
function checkObjective(G, input) {
  const p = G.plane, o = G.objectives[G.objIndex];
  if (!o || G.state !== 'fly') return;
  const d = Math.hypot(p.x - o.x, p.y - o.y);
  if (o.type === 'ring' && d < 210 && Math.abs(p.alt - o.alt) < 95) {
    G.combo++; G.comboTimer = 14; G.stats.rings++;
    G.bestCombo = Math.max(G.bestCombo, G.combo);
    const total = G.objectives.filter(q => q.type === 'ring').length;
    const done = G.objectives.filter(q => q.type === 'ring' && q.done).length + 1;
    complete(G, `RING ${done}/${total}!${G.combo > 1 ? ' COMBO x' + G.combo : ''}`, 600);
    G.events.push(['sfx', 'ring']);
  } else if (o.type === 'rescue' && d < 260 && p.alt < 110) {
    G.stats.rescues++; complete(G, 'RESCUED!', 1000);
  } else if (o.type === 'storm' && d < 320) {
    G.stats.storms++; complete(G, 'THROUGH THE STORM!', 1100);
  } else if (o.type === 'photo' && input.photo && d < 950 && p.alt > 120 && p.alt < 520) {
    G.stats.photos++; G.events.push(['sfx', 'photo']); G.events.push(['flash']);
    complete(G, 'PERFECT POSTCARD!', 800);
  } else if (o.type === 'photo' && input.photo) {
    G.events.push(['sfx', 'photo']); G.events.push(['callout', d >= 950 ? 'TOO FAR FOR A PHOTO' : 'WRONG ALTITUDE']);
  }
}
export function bearingTo(p, x, y) { return angNorm(Math.atan2(x - p.x, -(y - p.y)) - p.heading); }
