// The archipelago: 12 named islands, sea props, storm cells.
import { rng } from './config.js';

export const ISLANDS = [
  { name: 'Port Sunpost', x: 0, y: 0, r: 520, kind: 'port', hue: 0 },
  { name: 'Palm Cay', x: 1500, y: -900, r: 380, kind: 'palms', hue: 1 },
  { name: 'Lighthouse Rock', x: -1400, y: -1300, r: 300, kind: 'lighthouse', hue: 2 },
  { name: 'Turtle Bay', x: 2600, y: 500, r: 460, kind: 'village', hue: 3 },
  { name: 'Volcano Isle', x: -600, y: -2900, r: 620, kind: 'volcano', hue: 4 },
  { name: 'Coral Atoll', x: 1200, y: 1900, r: 500, kind: 'atoll', hue: 5 },
  { name: 'Banana Bluff', x: -2400, y: 700, r: 430, kind: 'palms', hue: 6 },
  { name: 'Kite Harbour', x: 3300, y: -1700, r: 420, kind: 'port', hue: 7 },
  { name: 'Mermaid Shoals', x: -3200, y: -700, r: 360, kind: 'atoll', hue: 8 },
  { name: 'Frigate Peak', x: 700, y: -4200, r: 480, kind: 'peak', hue: 9 },
  { name: 'Sugarcane Isle', x: -1700, y: 2700, r: 540, kind: 'village', hue: 10 },
  { name: 'Last Light Cay', x: 2900, y: 2900, r: 400, kind: 'lighthouse', hue: 11 },
];
export const island = name => ISLANDS.find(i => i.name === name);

const R = rng(20261219);
export const SHIPS = Array.from({ length: 7 }, (_, i) => ({
  x: (R() - 0.5) * 7600, y: (R() - 0.5) * 7600, h: R() * 6.28, hue: i % 3, sp: 6 + R() * 8,
}));
export const BALLOONS = Array.from({ length: 6 }, (_, i) => ({
  x: (R() - 0.5) * 7000, y: (R() - 0.5) * 7000, z: 260 + R() * 220, hue: i % 4, ph: R() * 6.28,
}));
export const STORMS = [
  { x: 1900, y: -2400, r: 700 }, { x: -2600, y: 1500, r: 640 }, { x: 600, y: 3300, r: 720 },
];
export const REFUEL = [
  { x: 900, y: -500 }, { x: -1100, y: 1100 }, { x: 2100, y: 1500 }, { x: -500, y: -1900 }, { x: 2400, y: -900 },
];
export function islandProps(isl) {
  if (isl._props) return isl._props;
  const r = rng(1000 + isl.hue * 77), out = [];
  const n = isl.kind === 'volcano' || isl.kind === 'peak' ? 10 : 22;
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = 0.25 + r() * 0.62;
    out.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.55, s: 0.7 + r() * 0.7, t: r() });
  }
  isl._props = out; return out;
}
