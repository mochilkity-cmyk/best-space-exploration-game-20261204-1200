// world.js — the star system itself.
// One job: build the whole system from the seed (star, planets, relic
// sites, stations, asteroid fields, background stars) and answer the
// questions the game loop asks about it: what is near, what can be
// scanned, what can be docked with, what is dangerous.

import { CONFIG, PLANET_SLOTS, RELIC_SITES, STATION_SLOTS } from './config.js';
import { makeRng } from './rng.js';

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Build the Aurora system from the fixed seed. Deterministic: the same
 *  seed always yields the same planets, sites and rocks. */
export function buildWorld() {
  const rng = makeRng(CONFIG.seed);
  const star = { x: 0, y: 0, radius: CONFIG.starRadius, name: 'AURORA PRIME' };

  const planets = PLANET_SLOTS.map((slot, i) => {
    const angle = rng.angle();
    const orbitSpeed = (0.02 + rng.float() * 0.03) * (i % 2 === 0 ? 1 : -1);
    return {
      ...slot,
      angle,
      orbitSpeed,
      x: Math.cos(angle) * slot.orbit,
      y: Math.sin(angle) * slot.orbit,
      scanned: false,
      scans: 0,
      // Craters and bands, seeded per planet so each surface reads differently.
      craters: Array.from({ length: 7 }, () => ({
        dx: rng.range(-0.55, 0.55),
        dy: rng.range(-0.55, 0.55),
        r: rng.range(0.06, 0.2),
      })),
      bandSeed: rng.float() * 10,
    };
  });

  // The six relic sites: two tucked beside planets, four out in deep space.
  const relics = RELIC_SITES.map((site, i) => {
    let x;
    let y;
    if (i < 2) {
      const p = planets[(i * 3 + 1) % planets.length];
      const a = rng.angle();
      x = p.x + Math.cos(a) * (p.radius + 190);
      y = p.y + Math.sin(a) * (p.radius + 190);
    } else {
      const a = rng.angle();
      const r = rng.range(420, CONFIG.systemRadius - 60);
      x = Math.cos(a) * r;
      y = Math.sin(a) * r;
    }
    return { ...site, x, y, found: false, pulse: rng.float() * Math.PI * 2 };
  });

  const stations = STATION_SLOTS.map((slot) => ({
    ...slot,
    x: Math.cos(slot.angle) * slot.orbit,
    y: Math.sin(slot.angle) * slot.orbit,
    radius: 34,
  }));

  // Asteroid fields: three loose clusters between the orbits.
  const asteroidFields = [];
  for (let f = 0; f < CONFIG.asteroid.fields; f++) {
    const cx = Math.cos(rng.angle()) * rng.range(500, 1400);
    const cy = Math.sin(rng.angle()) * rng.range(500, 1400);
    const rocks = [];
    for (let i = 0; i < CONFIG.asteroid.rocksPerField; i++) {
      const a = rng.angle();
      const r = rng.range(0, 260);
      rocks.push({
        x: cx + Math.cos(a) * r,
        y: cy + Math.sin(a) * r,
        radius: rng.range(7, 20),
        vx: rng.range(-9, 9),
        vy: rng.range(-9, 9),
        spin: rng.range(-0.6, 0.6),
        rot: rng.angle(),
        cx,
        cy,
      });
    }
    asteroidFields.push({ cx, cy, radius: 280, rocks });
  }

  // Background stars: three parallax layers, fixed by the seed.
  const starLayers = [0.15, 0.35, 0.6].map((parallax) => ({
    parallax,
    stars: Array.from({ length: 130 }, () => ({
      x: rng.range(-1800, 1800),
      y: rng.range(-1800, 1800),
      r: rng.range(0.5, 1.9),
      twinkle: rng.float() * Math.PI * 2,
      warm: rng.float() < 0.25,
    })),
  }));

  return { star, planets, relics, stations, asteroidFields, starLayers };
}

/** Move the planets along their orbits and drift the rocks. `dt` is
 *  fixed-step seconds, so the motion depends on play time only. */
export function stepWorld(world, dt) {
  for (const p of world.planets) {
    p.angle += p.orbitSpeed * dt;
    p.x = Math.cos(p.angle) * p.orbit;
    p.y = Math.sin(p.angle) * p.orbit;
  }
  for (const field of world.asteroidFields) {
    for (const rock of field.rocks) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      // Rocks wander but stay inside their field.
      const d = dist(rock.x, rock.y, field.cx, field.cy);
      if (d > field.radius) {
        rock.vx = (field.cx - rock.x) / d * 12;
        rock.vy = (field.cy - rock.y) / d * 12;
      }
    }
  }
  for (const relic of world.relics) relic.pulse += dt * 1.6;
}

/** The nearest thing the ship can scan, or null. Relic sites first,
 *  then planets; stations are docked with, not scanned. */
export function nearestScannable(world, x, y, range) {
  let best = null;
  let bestD = range;
  for (const relic of world.relics) {
    if (relic.found) continue;
    const d = dist(x, y, relic.x, relic.y);
    if (d < bestD) {
      bestD = d;
      best = { kind: 'relic', target: relic, dist: d };
    }
  }
  for (const planet of world.planets) {
    const d = dist(x, y, planet.x, planet.y) - planet.radius;
    if (d < bestD) {
      bestD = d;
      best = { kind: 'planet', target: planet, dist: d };
    }
  }
  return best;
}

/** The nearest station inside docking range, or null. */
export function nearestStation(world, x, y) {
  for (const station of world.stations) {
    if (dist(x, y, station.x, station.y) < CONFIG.dockRange) return station;
  }
  return null;
}

/** The gas giant, for fuel scooping. */
export function gasGiant(world) {
  return world.planets.find((p) => p.kind === 'gas');
}
