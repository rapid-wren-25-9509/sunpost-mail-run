// SUNPOST: Island Mail Run — shared constants, palette and helpers.
export const W = 1280, H = 720;
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const angNorm = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
export const fmt = n => Math.round(n).toLocaleString('en-US');
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export const PAL = {
  ink: '#2b1a2e', cream: '#fff3d6', paper: '#ffe9bd', gold: '#ffb52e', amber: '#ff8a3d',
  coral: '#ff5a4e', red: '#d93a2b', teal: '#0e7c86', sea: '#12a5b4', seaDeep: '#0b6e8c',
  sand: '#ffd98a', leaf: '#2fae5f', leafDark: '#1c7a44', sky1: '#3b2a6b', sky2: '#b83a6e',
  sky3: '#ff8a4e', sky4: '#ffd166', panel: 'rgba(43,20,44,0.84)', panelEdge: '#ffb52e',
};
export const PAINTS = [
  { name: 'Postbox Red', body: '#d93a2b', trim: '#fff3d6', accent: '#ffb52e' },
  { name: 'Lagoon Teal', body: '#0e8c96', trim: '#fff3d6', accent: '#ff5a4e' },
  { name: 'Sunset Gold', body: '#f59a1d', trim: '#7a2a4e', accent: '#12a5b4' },
];
export const MEDALS = [
  ['First Delivery', 'Finish a sortie'], ['Ring Ace', 'Thread 25 rings'], ['Deadeye', '10 perfect drops'],
  ['Smooth Splash', 'Land 5 times gently'], ['Storm Rider', 'Clear a storm dash'], ['Shutterbug', 'Take 8 photos'],
  ['Rescue Hero', 'Rescue 4 rafts'], ['Combo King', 'Reach combo x8'], ['Full Manifest', 'Clear 6 sorties'],
  ['Archipelago Pro', 'Clear 12 sorties'], ['Golden Hour', 'Score 25,000 total'], ['Mail Legend', 'Clear all 18 sorties'],
];
export const CONTROLS = [
  ['W / S', 'Throttle'], ['A D ← →', 'Bank & turn'], ['↑ ↓', 'Climb / sink'],
  ['SPACE', 'Drop mail'], ['F', 'Photo pass'], ['M', 'Mute'], ['ESC', 'Title'],
];
