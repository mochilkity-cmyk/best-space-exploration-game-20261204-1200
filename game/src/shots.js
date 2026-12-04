// shots.js — staged, deterministic screenshot scenes.
// One job: build a fixed game snapshot for each ?shot= scene (title,
// play, scan, win) so the screenshots are real renders of the game's
// own code with a frozen, repeatable state. No clock reads: every number
// here is written down, not measured.

import { CONFIG } from './config.js';
import { buildWorld } from './world.js';

/** A fresh base snapshot: a started game with a settled ship. */
function baseSnapshot() {
  const world = buildWorld();
  return {
    screen: 'playing',
    world,
    ship: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      heading: 0,
      fuel: 100,
      fuelMax: 100,
      hull: 100,
      hullMax: 100,
    },
    camera: { x: 0, y: 0 },
    sol: 1,
    solProgress: 0,
    credits: 0,
    helium: 0,
    alloy: 0,
    relicsFound: 0,
    scansDone: 0,
    log: [],
    scan: null,
    navMarker: null,
    docked: null,
    flare: { state: 'calm', timer: 0 },
    toast: null,
    scooping: false,
    thrusting: false,
    boosting: false,
    loseTitle: '',
    loseText: '',
  };
}

function logLine(text, kind) {
  return { text, kind: kind || 'info' };
}

/** The busy mid-flight frame: the cover. Ship burning between planets,
 *  HUD full, log telling a story. */
function playScene() {
  const s = baseSnapshot();
  const ostrum = s.world.planets[2];
  const nerys = s.world.planets[4];
  const haven = s.world.stations[0];
  // Park the ship between the gas giant and the ocean world, mid-burn.
  s.ship.x = (ostrum.x + nerys.x) / 2 + 60;
  s.ship.y = (ostrum.y + nerys.y) / 2 - 40;
  s.ship.heading = -0.5;
  s.ship.vx = 180;
  s.ship.vy = -70;
  s.ship.fuel = 71;
  s.ship.hull = 88;
  s.camera.x = s.ship.x;
  s.camera.y = s.ship.y;
  s.sol = 4;
  s.solProgress = 0.55;
  s.credits = 84;
  s.helium = 26;
  s.alloy = 14;
  s.relicsFound = 2;
  s.scansDone = 5;
  s.thrusting = true;
  s.navMarker = { x: nerys.x, y: nerys.y };
  // A surveyed past, so the log and the map read as a journey in progress.
  s.world.planets[0].scanned = true;
  s.world.planets[0].scans = 1;
  s.world.planets[1].scanned = true;
  s.world.planets[1].scans = 1;
  s.world.planets[2].scanned = true;
  s.world.planets[2].scans = 2;
  s.world.relics[0].found = true;
  s.world.relics[1].found = true;
  s.log = [
    logLine('SOL 2 — VELLIN surveyed: +11 alloy', 'good'),
    logLine('SOL 3 — ◆ RELIC recovered: DERELICT ARK', 'relic'),
    logLine('SOL 3 — OSTRUM skimmed: +18 He-3', 'good'),
    logLine('SOL 4 — ◆ RELIC recovered: MONOLITH FIELD', 'relic'),
    logLine('SOL 4 — Course set for NERYS. Fuel 71.', 'info'),
  ];
  void haven;
  return s;
}

/** The scan moment: ring closing on a relic, discovery about to land. */
function scanScene() {
  const s = baseSnapshot();
  const relic = s.world.relics[2];
  s.ship.x = relic.x - 190;
  s.ship.y = relic.y + 120;
  s.ship.heading = 0.42;
  s.ship.fuel = 58;
  s.ship.hull = 100;
  s.camera.x = (s.ship.x + relic.x) / 2;
  s.camera.y = (s.ship.y + relic.y) / 2;
  s.sol = 6;
  s.solProgress = 0.3;
  s.credits = 112;
  s.helium = 31;
  s.alloy = 22;
  s.relicsFound = 3;
  s.scansDone = 8;
  s.scan = { x: relic.x, y: relic.y, radius: 18, progress: 1.7, duration: 2.5, label: 'SIGNAL SPIRE' };
  s.world.planets[0].scanned = true;
  s.world.planets[2].scanned = true;
  s.world.planets[3].scanned = true;
  s.world.relics[0].found = true;
  s.world.relics[1].found = true;
  s.world.relics[3].found = true;
  s.toast = { text: '◆ SIGNAL DETECTED — ANCIENT STRUCTURE', age: 1.2 };
  s.log = [
    logLine('SOL 5 — PELL surveyed: +9 He-3', 'good'),
    logLine('SOL 5 — ◆ RELIC recovered: FROZEN VAULT', 'relic'),
    logLine('SOL 6 — Signal spire on scope. Scanning…', 'info'),
    logLine('SOL 6 — Range 270. Hold position.', 'info'),
  ];
  return s;
}

/** The win screen: all six relics, stats on the table. The camera sits
 *  over an empty patch of space (no star or planet behind the overlay
 *  text) and the ship rides low in the frame, clear of the words. */
function winScene() {
  const s = baseSnapshot();
  s.screen = 'won';
  // Find an empty patch: far from the star and every planet.
  let px = 0;
  let py = -1450;
  outer: for (let a = 0; a < 12; a++) {
    const ang = (a / 12) * Math.PI * 2;
    const cx = Math.cos(ang) * 1450;
    const cy = Math.sin(ang) * 1450;
    // Judge distance from the CAMERA (ship + 180 down), not the ship:
    // that is the frame's centre.
    if (Math.hypot(cx, cy - 180) < 500) continue;
    for (const p of s.world.planets) {
      if (Math.hypot(p.x - cx, p.y - (cy - 180)) < 460) continue outer;
    }
    px = cx;
    py = cy;
    break;
  }
  s.ship.x = px;
  s.ship.y = py;
  s.ship.heading = 0.3;
  s.ship.fuel = 34;
  s.ship.hull = 76;
  // Camera above the ship, so the ship renders low in the frame.
  s.camera.x = px;
  s.camera.y = py - 180;
  s.sol = 9;
  s.solProgress = 0.2;
  s.credits = 210;
  s.helium = 40;
  s.alloy = 33;
  s.relicsFound = 6;
  s.scansDone = 14;
  for (const relic of s.world.relics) relic.found = true;
  for (const planet of s.world.planets) planet.scanned = true;
  s.log = [
    logLine('SOL 8 — ◆ RELIC recovered: EMBER SHRINE', 'relic'),
    logLine('SOL 9 — ◆ RELIC recovered: HOLLOW BEACON', 'relic'),
    logLine('SOL 9 — ALL SIX RELICS ABOARD. SYSTEM CHARTED.', 'relic'),
  ];
  s.toast = { text: '◆ ALL SIX RELICS RECOVERED — SYSTEM FULLY CHARTED', age: 1.0 };
  return s;
}

/** The title screen, over the live starfield. */
function titleScene() {
  const s = baseSnapshot();
  s.screen = 'title';
  s.camera.x = 0;
  s.camera.y = 0;
  return s;
}

export const SHOT_SCENES = ['title', 'play', 'scan', 'win'];

/** Build the snapshot for a ?shot= scene name, or null when unknown. */
export function snapshotForShot(name) {
  if (name === 'title') return titleScene();
  if (name === 'play') return playScene();
  if (name === 'scan') return scanScene();
  if (name === 'win') return winScene();
  return null;
}
