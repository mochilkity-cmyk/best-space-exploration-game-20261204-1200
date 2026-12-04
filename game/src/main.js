// main.js — the game itself: loop, physics, economy, win and loss.
// One job: own the state machine (title / playing / paused / won / lost)
// and step it forward in fixed 1/60 s slices, so the game depends on the
// seed and the player's inputs, never on the wall clock.

import { CONFIG } from './config.js';
import { buildWorld, stepWorld, dist, nearestScannable, nearestStation, gasGiant } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { snapshotForShot } from './shots.js';
import {
  unlockAudio, toggleMute, playClick, playScanPing, playDiscovery,
  playHit, playCredit, playWarning, playWin, playLose, startThrust, stopThrust,
} from './audio.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const input = createInput(canvas);

/** A fresh run: ship at the edge of the system, full tanks, sol 1. */
function newGame() {
  const world = buildWorld();
  return {
    screen: 'title',
    world,
    ship: {
      x: -1150, y: 620, vx: 0, vy: 0, heading: -0.6,
      fuel: CONFIG.ship.fuelCapacity, fuelMax: CONFIG.ship.fuelCapacity,
      hull: CONFIG.ship.hull, hullMax: CONFIG.ship.hull,
    },
    camera: { x: -1150, y: 620 },
    elapsed: 0,
    sol: 1,
    solProgress: 0,
    credits: 20,
    helium: 0,
    alloy: 0,
    relicsFound: 0,
    scansDone: 0,
    log: [],
    scan: null,
    navMarker: null,
    docked: null,
    flare: { state: 'calm', timer: 0, nextAt: CONFIG.flare.firstAt, warned: false },
    toast: null,
    scooping: false,
    thrusting: false,
    boosting: false,
    upgrades: { tank: false, scanner: false, hull: false, engines: false },
    hitCooldown: 0,
    strandedTimer: 0,
    loseTitle: '',
    loseText: '',
  };
}

let game = newGame();

function addLog(text, kind) {
  game.log.push({ text, kind: kind || 'info' });
  if (game.log.length > 40) game.log.shift();
}

function showToast(text) {
  game.toast = { text, age: 0 };
}

function scanRange() {
  return game.upgrades.scanner ? CONFIG.scan.upgradedRange : CONFIG.scan.range;
}

function scanSeconds() {
  return game.upgrades.scanner ? CONFIG.scan.upgradedSeconds : CONFIG.scan.seconds;
}

function fuelBurn() {
  return game.upgrades.engines
    ? CONFIG.ship.fuelBurnPerSecond * 0.65
    : CONFIG.ship.fuelBurnPerSecond;
}

function fuelBurnBoost() {
  return game.upgrades.engines
    ? CONFIG.ship.fuelBurnBoostPerSecond * 0.65
    : CONFIG.ship.fuelBurnBoostPerSecond;
}

/** Start a scan of the nearest scannable body, if one is in range. */
function tryStartScan() {
  if (game.scan || game.screen !== 'playing') return;
  const found = nearestScannable(game.world, game.ship.x, game.ship.y, scanRange());
  if (!found) {
    addLog('No scannable body in range. Fly closer.', 'warn');
    return;
  }
  const t = found.target;
  game.scan = {
    x: t.x, y: t.y, radius: found.kind === 'planet' ? t.radius : 18,
    progress: 0, duration: scanSeconds(),
    label: found.kind === 'planet' ? t.name : t.name,
    kind: found.kind, target: t,
  };
  playScanPing();
}

/** Resolve a finished scan: resources, a relic, or a trickle re-survey. */
function finishScan() {
  const scan = game.scan;
  game.scan = null;
  if (!scan) return;
  game.scansDone++;
  const t = scan.target;
  if (scan.kind === 'relic') {
    t.found = true;
    game.relicsFound++;
    game.credits += CONFIG.station.relicBonus;
    addLog(`◆ RELIC recovered: ${t.name} (+${CONFIG.station.relicBonus} CR)`, 'relic');
    showToast(`◆ RELIC RECOVERED — ${t.name} (${game.relicsFound} / ${CONFIG.relicsToWin})`);
    playDiscovery();
    if (game.relicsFound >= CONFIG.relicsToWin) {
      winGame();
    }
    return;
  }
  // Planet survey: first scan pays the full yield, later scans a trickle.
  const span = t.yieldMax - t.yieldMin + 1;
  const amount = t.scans === 0
    ? t.yieldMin + ((t.scans * 7 + t.name.length * 3 + t.orbit) % span)
    : 2 + (t.scans % 3);
  t.scans++;
  t.scanned = true;
  if (t.resource === 'helium') {
    game.helium += amount;
    addLog(`${t.name} surveyed: +${amount} He-3`, 'good');
  } else {
    game.alloy += amount;
    addLog(`${t.name} surveyed: +${amount} alloy`, 'good');
  }
  playDiscovery();
}

function winGame() {
  game.screen = 'won';
  stopThrust();
  playWin();
  addLog('ALL SIX RELICS ABOARD. SYSTEM CHARTED.', 'relic');
}

function loseGame(title, text) {
  game.screen = 'lost';
  game.loseTitle = title;
  game.loseText = text;
  stopThrust();
  playLose();
  addLog(`${title} — ${text}`, 'warn');
}

/** Buy an upgrade at a docked station, if affordable and not yet owned. */
function buyUpgrade(key) {
  const defs = {
    Digit1: ['tank', CONFIG.upgrades.tank],
    Digit2: ['scanner', CONFIG.upgrades.scanner],
    Digit3: ['hull', CONFIG.upgrades.hull],
    Digit4: ['engines', CONFIG.upgrades.engines],
  };
  const entry = defs[key];
  if (!entry) return;
  const [name, def] = entry;
  if (game.upgrades[name]) {
    addLog(`${def.label} — already installed.`, 'warn');
    return;
  }
  if (game.credits < def.cost) {
    addLog(`${def.label} — need ${def.cost} CR, have ${game.credits}.`, 'warn');
    return;
  }
  game.credits -= def.cost;
  game.upgrades[name] = true;
  if (name === 'tank') {
    game.ship.fuelMax += def.fuelBonus;
    game.ship.fuel += def.fuelBonus;
  }
  if (name === 'hull') {
    game.ship.hullMax += def.hullBonus;
    game.ship.hull += def.hullBonus;
  }
  addLog(`${def.label} — installed.`, 'good');
  playCredit();
}

function dockActions() {
  if (input.wasPressed('KeyR')) {
    const missing = game.ship.fuelMax - game.ship.fuel;
    if (missing <= 0.5) {
      addLog('Tanks already full.', 'info');
    } else {
      const units = Math.ceil(missing / 25);
      const cost = Math.min(units * CONFIG.station.fuelPricePer25, game.credits);
      const bought = Math.floor(cost / CONFIG.station.fuelPricePer25) * 25;
      if (bought <= 0) {
        addLog(`Refuel needs ${CONFIG.station.fuelPricePer25} CR per 25 fuel.`, 'warn');
      } else {
        game.credits -= Math.ceil(bought / 25) * CONFIG.station.fuelPricePer25;
        game.ship.fuel = Math.min(game.ship.fuelMax, game.ship.fuel + bought);
        addLog(`Refuelled +${bought} fuel for ${Math.ceil(bought / 25) * CONFIG.station.fuelPricePer25} CR.`, 'good');
        playCredit();
      }
    }
  }
  if (input.wasPressed('KeyH')) {
    const missing = game.ship.hullMax - game.ship.hull;
    if (missing <= 0.5) {
      addLog('Hull already at full integrity.', 'info');
    } else {
      const units = Math.ceil(missing / 10);
      const cost = Math.min(units * CONFIG.station.repairPricePer10, game.credits);
      const bought = Math.floor(cost / CONFIG.station.repairPricePer10) * 10;
      if (bought <= 0) {
        addLog(`Repairs need ${CONFIG.station.repairPricePer10} CR per 10 hull.`, 'warn');
      } else {
        game.credits -= Math.ceil(bought / 10) * CONFIG.station.repairPricePer10;
        game.ship.hull = Math.min(game.ship.hullMax, game.ship.hull + bought);
        addLog(`Hull repaired +${bought} for ${Math.ceil(bought / 10) * CONFIG.station.repairPricePer10} CR.`, 'good');
        playCredit();
      }
    }
  }
  if (input.wasPressed('KeyS')) {
    const value = game.helium * CONFIG.station.heliumPrice + game.alloy * CONFIG.station.alloyPrice;
    if (value <= 0) {
      addLog('Cargo hold is empty — nothing to sell.', 'warn');
    } else {
      game.credits += value;
      addLog(`Sold cargo: ${game.helium} He-3 + ${game.alloy} alloy = +${value} CR.`, 'good');
      game.helium = 0;
      game.alloy = 0;
      playCredit();
    }
  }
  for (const key of ['Digit1', 'Digit2', 'Digit3', 'Digit4']) {
    if (input.wasPressed(key)) buyUpgrade(key);
  }
}

/** One fixed logic step. */
function step(dt) {
  const ship = game.ship;
  game.elapsed += dt;
  game.sol = Math.min(CONFIG.maxSols + 1, Math.floor(game.elapsed / CONFIG.solSeconds) + 1);
  game.solProgress = (game.elapsed % CONFIG.solSeconds) / CONFIG.solSeconds;

  if (game.sol > CONFIG.maxSols) {
    loseGame('MISSION WINDOW CLOSED', `12 sols passed with ${game.relicsFound} of ${CONFIG.relicsToWin} relics found.`);
    return;
  }

  // Solar flares run on play time.
  const flare = game.flare;
  if (flare.state === 'calm' && game.elapsed >= flare.nextAt - CONFIG.flare.warnSeconds) {
    flare.state = 'warn';
    flare.timer = CONFIG.flare.warnSeconds;
    addLog('⚠ Solar flare warning — keep clear of Aurora Prime.', 'warn');
    playWarning();
  } else if (flare.state === 'warn') {
    flare.timer -= dt;
    if (flare.timer <= 0) {
      flare.state = 'active';
      flare.timer = CONFIG.flare.flareSeconds;
    }
  } else if (flare.state === 'active') {
    flare.timer -= dt;
    if (dist(ship.x, ship.y, 0, 0) < CONFIG.flare.dangerRadius) {
      ship.hull -= CONFIG.flare.damagePerSecond * dt;
      if (ship.hull <= 0) {
        loseGame('HULL BREACHED', 'Caught in a solar flare too close to Aurora Prime.');
        return;
      }
    }
    if (flare.timer <= 0) {
      flare.state = 'calm';
      flare.nextAt = game.elapsed + CONFIG.flare.every;
      addLog('Solar flare passed.', 'info');
    }
  }

  // Thrust: keyboard, or the autopilot steering to a clicked waypoint.
  let tv = input.thrustVector();
  const boosting = input.isBoosting() && (tv.x !== 0 || tv.y !== 0);
  if ((tv.x === 0 && tv.y === 0) && game.navMarker) {
    const dx = game.navMarker.x - ship.x;
    const dy = game.navMarker.y - ship.y;
    const d = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    if (d < 34) {
      game.navMarker = null;
    } else if (d < 130 && speed > 60) {
      // Coast in: let drag do the braking.
    } else {
      tv = { x: dx / d, y: dy / d };
    }
  }
  const thrusting = (tv.x !== 0 || tv.y !== 0) && ship.fuel > 0;
  game.thrusting = thrusting;
  game.boosting = boosting;
  if (thrusting) {
    const accel = CONFIG.ship.accel * (boosting ? CONFIG.ship.boostMultiplier : 1);
    ship.vx += tv.x * accel * dt;
    ship.vy += tv.y * accel * dt;
    ship.fuel -= (boosting ? fuelBurnBoost() : fuelBurn()) * dt;
    if (ship.fuel <= 0) {
      ship.fuel = 0;
      addLog('Fuel empty. Find a station or skim Ostrum.', 'warn');
    }
    startThrust();
  } else {
    stopThrust();
  }
  if (input.isBraking()) {
    const damp = Math.pow(CONFIG.ship.brake, dt * 60);
    ship.vx /= damp;
    ship.vy /= damp;
  }

  // Drag and the speed cap.
  const drag = Math.pow(1 - CONFIG.ship.drag * dt, 1);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.ship.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.ship.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.ship.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (speed > 24) ship.heading = Math.atan2(ship.vy, ship.vx);

  // Keep the ship inside the charted system.
  const fromStar = Math.hypot(ship.x, ship.y);
  if (fromStar > CONFIG.systemRadius + 120) {
    ship.x = (ship.x / fromStar) * (CONFIG.systemRadius + 120);
    ship.y = (ship.y / fromStar) * (CONFIG.systemRadius + 120);
    ship.vx *= -0.4;
    ship.vy *= -0.4;
    addLog('Edge of the charted system — turning back.', 'warn');
  }

  // The star is hot and solid.
  if (fromStar < CONFIG.starRadius + ship.radius) {
    const push = (CONFIG.starRadius + ship.radius - fromStar) || 1;
    ship.x += (ship.x / (fromStar || 1)) * push;
    ship.y += (ship.y / (fromStar || 1)) * push;
    ship.vx *= -0.3;
    ship.vy *= -0.3;
  }

  // Planets: bump, and a hard hit hurts.
  for (const p of game.world.planets) {
    const d = dist(ship.x, ship.y, p.x, p.y);
    const min = p.radius + ship.radius;
    if (d < min) {
      const nx = (ship.x - p.x) / (d || 1);
      const ny = (ship.y - p.y) / (d || 1);
      ship.x = p.x + nx * min;
      ship.y = p.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        if (-into > 240 && game.hitCooldown <= 0) {
          ship.hull -= 6;
          game.hitCooldown = CONFIG.asteroid.hitCooldown;
          addLog(`Hard landing on ${p.name} — hull -6.`, 'warn');
          playHit();
        }
        ship.vx -= 1.6 * into * nx;
        ship.vy -= 1.6 * into * ny;
      }
    }
  }

  // Asteroid hits.
  if (game.hitCooldown > 0) game.hitCooldown -= dt;
  for (const field of game.world.asteroidFields) {
    for (const rock of field.rocks) {
      const d = dist(ship.x, ship.y, rock.x, rock.y);
      if (d < rock.radius + ship.radius) {
        const nx = (ship.x - rock.x) / (d || 1);
        const ny = (ship.y - rock.y) / (d || 1);
        ship.x = rock.x + nx * (rock.radius + ship.radius);
        ship.y = rock.y + ny * (rock.radius + ship.radius);
        ship.vx = nx * 120 + rock.vx;
        ship.vy = ny * 120 + rock.vy;
        if (game.hitCooldown <= 0) {
          ship.hull -= CONFIG.asteroid.damage;
          game.hitCooldown = CONFIG.asteroid.hitCooldown;
          addLog(`Asteroid strike — hull -${CONFIG.asteroid.damage}.`, 'warn');
          playHit();
        }
      }
    }
  }
  if (ship.hull <= 0) {
    ship.hull = 0;
    loseGame('HULL BREACHED', 'The Lantern came apart in the dark.');
    return;
  }

  // Fuel scooping at the gas giant.
  const giant = gasGiant(game.world);
  game.scooping = false;
  if (giant && ship.fuel < ship.fuelMax && dist(ship.x, ship.y, giant.x, giant.y) < giant.radius + CONFIG.ship.scoopRange) {
    ship.fuel = Math.min(ship.fuelMax, ship.fuel + CONFIG.ship.scoopPerSecond * dt);
    game.scooping = true;
  }

  // Stranded: no fuel and nowhere to refuel.
  game.docked = nearestStation(game.world, ship.x, ship.y);
  if (ship.fuel <= 0 && !game.docked) {
    game.strandedTimer += dt;
    if (game.strandedTimer > 3) {
      loseGame('STRANDED — OUT OF FUEL', 'The Lantern drifts, dark and silent, far from any station.');
      return;
    }
  } else {
    game.strandedTimer = 0;
  }

  // Scanning progresses only while the target stays in range.
  if (game.scan) {
    const t = game.scan.target;
    const d = game.scan.kind === 'planet'
      ? dist(ship.x, ship.y, t.x, t.y) - t.radius
      : dist(ship.x, ship.y, t.x, t.y);
    if (d > scanRange() + 50) {
      addLog('Scan lost — target out of range.', 'warn');
      game.scan = null;
    } else {
      game.scan.progress += dt;
      if (game.scan.progress >= game.scan.duration) finishScan();
    }
  }

  stepWorld(game.world, dt);
  if (game.toast) {
    game.toast.age += dt;
    if (game.toast.age > 4) game.toast = null;
  }

  // Camera follows the ship.
  const lerp = 1 - Math.pow(0.001, dt);
  game.camera.x += (ship.x - game.camera.x) * lerp;
  game.camera.y += (ship.y - game.camera.y) * lerp;
}

/** Handle one frame's discrete keys for the current screen. */
function handleKeys() {
  if (input.wasPressed('KeyM')) {
    const muted = toggleMute();
    addLog(muted ? 'Sound muted.' : 'Sound on.', 'info');
  }
  if (game.screen === 'title') {
    if (input.wasPressed('Enter') || input.wasPressed('NumpadEnter') || input.takeClick()) {
      game.screen = 'playing';
      unlockAudio();
      playClick();
      addLog('SOL 1 — The Lantern leaves the launch cradle.', 'info');
      addLog('Survey planets with E. Find the six relics.', 'info');
    }
    return;
  }
  if (game.screen === 'playing') {
    if (input.wasPressed('KeyP') || input.wasPressed('Escape')) {
      game.screen = 'paused';
      stopThrust();
      playClick();
      return;
    }
    if (input.wasPressed('KeyE')) tryStartScan();
    const click = input.takeClick();
    if (click) {
      game.navMarker = {
        x: game.camera.x + click.x - CONFIG.view.width / 2,
        y: game.camera.y + click.y - CONFIG.view.height / 2,
      };
      playClick();
    }
    if (game.docked) dockActions();
    return;
  }
  if (game.screen === 'paused') {
    if (input.wasPressed('KeyP') || input.wasPressed('Escape') || input.wasPressed('Enter')) {
      game.screen = 'playing';
      playClick();
    }
    return;
  }
  // won / lost
  if (input.wasPressed('KeyR') || input.wasPressed('Enter')) {
    game = newGame();
    game.screen = 'playing';
    playClick();
    addLog('SOL 1 — A new survey begins.', 'info');
  }
}

// ---------------------------------------------------------------- the loop

let last = 0;
let acc = 0;
let nowSeconds = 0;

function frame(timestamp) {
  const dtMs = last === 0 ? 16 : Math.min(100, timestamp - last);
  last = timestamp;
  nowSeconds = timestamp / 1000;
  // Discrete keys are read once per frame, before stepping: a press must
  // never be dropped because the accumulator had no whole step this frame.
  handleKeys();
  if (game.screen === 'playing') {
    acc += dtMs / 1000;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      step(STEP);
      acc -= STEP;
      guard++;
      if (game.screen !== 'playing') break;
    }
    if (guard >= 8) acc = 0;
  }
  renderer.draw(game, nowSeconds);
  input.endFrame();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- staged shots

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  const snapshot = snapshotForShot(shotName);
  if (snapshot) {
    // A frozen frame: draw it on a fixed clock and announce readiness.
    renderer.draw(snapshot, 2.0);
    window.__shotReady = true;
  }
} else {
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- test handle

/** A read-only view of the live game, for automated play-testing only. */
window.__starlight = {
  getState() {
    const s = game;
    const scannable = s.screen === 'playing'
      ? nearestScannable(s.world, s.ship.x, s.ship.y, scanRange() + 400)
      : null;
    return {
      screen: s.screen,
      ship: { x: s.ship.x, y: s.ship.y, vx: s.ship.vx, vy: s.ship.vy, fuel: s.ship.fuel, hull: s.ship.hull },
      sol: s.sol,
      credits: s.credits,
      helium: s.helium,
      alloy: s.alloy,
      relicsFound: s.relicsFound,
      scansDone: s.scansDone,
      docked: s.docked ? s.docked.name : null,
      scanning: s.scan ? { label: s.scan.label, progress: s.scan.progress, duration: s.scan.duration } : null,
      navMarker: s.navMarker,
      flare: s.flare.state,
      logCount: s.log.length,
      planets: s.world.planets.map((p) => ({ name: p.name, x: p.x, y: p.y, radius: p.radius, scanned: p.scanned })),
      relics: s.world.relics.map((r) => ({ name: r.name, x: r.x, y: r.y, found: r.found })),
      stations: s.world.stations.map((t) => ({ name: t.name, x: t.x, y: t.y })),
      nearestScannable: scannable
        ? { kind: scannable.kind, name: scannable.target.name, x: scannable.target.x, y: scannable.target.y, dist: scannable.dist }
        : null,
    };
  },
};
