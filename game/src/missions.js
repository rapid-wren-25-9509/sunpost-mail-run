// Sortie definitions: 18 campaign missions across 6 types + free flight.
import { island } from './world.js';

const ring = (near, dx, dy, alt) => { const i = island(near); return { type: 'ring', x: i.x + dx, y: i.y + dy, alt, label: `Ring off ${near}` }; };
const drop = near => { const i = island(near); return { type: 'drop', x: i.x + i.r * 1.5, y: i.y + 200, label: `Mail drop — ${near} buoy` }; };
const land = near => { const i = island(near); return { type: 'land', x: i.x, y: i.y + i.r * 1.7, label: `Water landing — ${near}` }; };
const rescue = (x, y, where) => ({ type: 'rescue', x, y, label: `Rescue raft — ${where}` });
const photo = near => { const i = island(near); return { type: 'photo', x: i.x, y: i.y, label: `Photo pass — ${near}` }; };
const storm = (x, y) => ({ type: 'storm', x, y, label: 'Storm dash — punch through!' });

export const SORTIES = [
  { name: 'First Post', from: 'Port Sunpost', objs: [ring('Palm Cay', -500, 300, 220), drop('Palm Cay'), land('Port Sunpost')] },
  { name: 'Lighthouse Letters', from: 'Port Sunpost', objs: [photo('Lighthouse Rock'), ring('Lighthouse Rock', 500, 400, 260), drop('Banana Bluff')] },
  { name: 'Turtle Bay Run', from: 'Port Sunpost', objs: [ring('Palm Cay', 300, 500, 240), ring('Turtle Bay', -600, 0, 240), drop('Turtle Bay'), land('Turtle Bay')] },
  { name: 'Atoll Express', from: 'Turtle Bay', objs: [drop('Coral Atoll'), ring('Coral Atoll', -700, -300, 200), land('Coral Atoll')] },
  { name: 'Banana Post', from: 'Port Sunpost', objs: [ring('Banana Bluff', 600, -200, 230), drop('Banana Bluff'), photo('Banana Bluff')] },
  { name: 'Raft Rescue', from: 'Palm Cay', objs: [rescue(2100, -300, 'Turtle channel'), land('Turtle Bay')] },
  { name: 'Volcano Postcards', from: 'Lighthouse Rock', objs: [photo('Volcano Isle'), ring('Volcano Isle', 900, 300, 340), drop('Frigate Peak')] },
  { name: 'Kite Harbour Dash', from: 'Turtle Bay', objs: [ring('Kite Harbour', -700, 500, 250), drop('Kite Harbour'), land('Kite Harbour')] },
  { name: 'Storm Mail', from: 'Palm Cay', objs: [storm(1900, -2400), drop('Kite Harbour'), land('Port Sunpost')] },
  { name: 'Mermaid Run', from: 'Banana Bluff', objs: [ring('Mermaid Shoals', 600, 300, 210), drop('Mermaid Shoals'), photo('Mermaid Shoals')] },
  { name: 'Sugarcane Special', from: 'Coral Atoll', objs: [drop('Sugarcane Isle'), ring('Sugarcane Isle', 700, -400, 230), land('Sugarcane Isle')] },
  { name: 'Frigate Peak Climb', from: 'Volcano Isle', objs: [ring('Frigate Peak', -600, 600, 420), photo('Frigate Peak'), drop('Kite Harbour')] },
  { name: 'Double Rescue', from: 'Port Sunpost', objs: [rescue(-900, 1500, 'south shoals'), rescue(1700, 900, 'atoll channel'), land('Port Sunpost')] },
  { name: 'Last Light Run', from: 'Coral Atoll', objs: [ring('Last Light Cay', -800, -500, 240), photo('Last Light Cay'), land('Last Light Cay')] },
  { name: 'Storm Season', from: 'Sugarcane Isle', objs: [storm(-2600, 1500), drop('Banana Bluff'), storm(600, 3300), land('Sugarcane Isle')] },
  { name: 'Grand Tour I', from: 'Port Sunpost', objs: [ring('Palm Cay', 0, 600, 240), drop('Turtle Bay'), photo('Coral Atoll'), land('Last Light Cay')] },
  { name: 'Grand Tour II', from: 'Last Light Cay', objs: [ring('Sugarcane Isle', 800, 0, 250), rescue(-2000, -1600, 'west drift'), photo('Volcano Isle'), land('Port Sunpost')] },
  { name: 'The Golden Run', from: 'Port Sunpost', objs: [storm(1900, -2400), ring('Frigate Peak', 0, 800, 450), drop('Kite Harbour'), photo('Lighthouse Rock'), land('Port Sunpost')] },
];
export const MISSION_TYPES = ['Ring run', 'Mail drop', 'Water landing', 'Rescue pickup', 'Storm dash', 'Photo pass'];
