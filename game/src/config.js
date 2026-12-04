// config.js — tuning and constants for Starlight Cartographer.
// One job: every number the game balances on lives here, so a tweak
// never means hunting through the physics, the economy or the renderer.

export const CONFIG = {
  // The seeded star system. One fixed seed: the same system every run.
  seed: 20261204,
  systemRadius: 1650,
  starRadius: 120,

  // Mission clock: 12 sols, each sol a fixed slice of play time.
  solSeconds: 40,
  maxSols: 12,
  relicsToWin: 6,

  // The survey ship.
  ship: {
    radius: 13,
    accel: 320,
    boostMultiplier: 1.8,
    maxSpeed: 470,
    // Velocity kept per second while coasting (1.0 = no drag at all).
    drag: 0.42,
    // Strong brake while Space is held.
    brake: 3.2,
    fuelCapacity: 100,
    fuelBurnPerSecond: 2.1,
    fuelBurnBoostPerSecond: 4.4,
    hull: 100,
    // Fuel scooped per second while skimming the gas giant.
    scoopPerSecond: 4,
    scoopRange: 240,
  },

  // Scanning: the game's core verb.
  scan: {
    range: 270,
    seconds: 2.5,
    // How far a scan reaches after the scanner upgrade.
    upgradedRange: 390,
    upgradedSeconds: 1.4,
  },

  // Docking at a station.
  dockRange: 110,
  station: {
    fuelPricePer25: 10,
    repairPricePer10: 5,
    heliumPrice: 6,
    alloyPrice: 8,
    relicBonus: 25,
  },

  // Ship upgrades sold at stations (credits).
  upgrades: {
    tank: { cost: 60, fuelBonus: 60, label: 'EXTENDED TANKS (+60 fuel)' },
    scanner: { cost: 50, label: 'DEEP SCANNER (range + time)' },
    hull: { cost: 55, hullBonus: 50, label: 'REINFORCED HULL (+50 hull)' },
    engines: { cost: 70, label: 'EFFICIENT ENGINES (-35% burn)' },
  },

  // Hazards.
  asteroid: {
    fields: 3,
    rocksPerField: 26,
    damage: 9,
    // Seconds of invulnerability after a rock hit, so one rock cannot shred the hull.
    hitCooldown: 0.9,
  },
  flare: {
    // A flare cycle is driven by accumulated play time, never the wall clock.
    firstAt: 75,
    every: 95,
    warnSeconds: 5,
    flareSeconds: 8,
    dangerRadius: 430,
    damagePerSecond: 7,
  },

  // Rendering.
  view: { width: 1280, height: 720 },
  camera: { followLerp: 6 },
};

export const PLANET_SLOTS = [
  { name: 'VELLIN', kind: 'rocky', orbit: 380, radius: 34, tint: '#c98a5a', resource: 'alloy', yieldMin: 8, yieldMax: 15 },
  { name: 'KETHRA', kind: 'desert', orbit: 560, radius: 42, tint: '#e0b25e', resource: 'alloy', yieldMin: 6, yieldMax: 12 },
  { name: 'OSTRUM', kind: 'gas', orbit: 760, radius: 66, tint: '#d98a4a', resource: 'helium', yieldMin: 12, yieldMax: 22 },
  { name: 'PELL', kind: 'ice', orbit: 940, radius: 38, tint: '#a8d8e8', resource: 'helium', yieldMin: 6, yieldMax: 12 },
  { name: 'NERYS', kind: 'ocean', orbit: 1120, radius: 48, tint: '#4a90d9', resource: 'alloy', yieldMin: 8, yieldMax: 14 },
  { name: 'ILYA', kind: 'volcanic', orbit: 1300, radius: 36, tint: '#e05a3a', resource: 'alloy', yieldMin: 10, yieldMax: 18 },
  { name: 'SOVA', kind: 'ringed', orbit: 1470, radius: 52, tint: '#c9a86a', resource: 'helium', yieldMin: 8, yieldMax: 14 },
  { name: 'DREN', kind: 'barren', orbit: 1620, radius: 30, tint: '#8a8f98', resource: 'alloy', yieldMin: 6, yieldMax: 10 },
];

export const RELIC_SITES = [
  { name: 'DERELICT ARK', hint: 'a dead ship, cold for a century' },
  { name: 'MONOLITH FIELD', hint: 'black slabs in perfect rows' },
  { name: 'SIGNAL SPIRE', hint: 'it is still broadcasting' },
  { name: 'FROZEN VAULT', hint: 'something sealed under the ice' },
  { name: 'EMBER SHRINE', hint: 'warm stone in the dark' },
  { name: 'HOLLOW BEACON', hint: 'a lighthouse with no keeper' },
];

export const STATION_SLOTS = [
  { name: 'HAVEN STATION', orbit: 660, angle: 2.4 },
  { name: 'RELAY OUTPOST', orbit: 1240, angle: 5.1 },
];
