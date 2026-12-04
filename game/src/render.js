// render.js — everything the player sees.
// One job: draw the star system, the ship, the HUD and the screens on
// one canvas. It never changes game state; it only reads a snapshot.

import { CONFIG } from './config.js';
import { dist } from './world.js';

const W = CONFIG.view.width;
const H = CONFIG.view.height;
const MONO = '"Courier New", ui-monospace, Menlo, Consolas, monospace';
const SANS = 'Verdana, "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(6, 18, 38, ${alpha ?? 0.82})`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(53, 224, 255, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function bar(ctx, x, y, w, h, frac, fill, label, valueText) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
  ctx.fillStyle = '#dff6ff';
  ctx.font = `bold 11px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  if (valueText) {
    ctx.textAlign = 'right';
    ctx.fillText(valueText, x + w - 6, y + h / 2 + 0.5);
  }
}

function text(ctx, str, x, y, font, color, align, baseline) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = baseline || 'alphabetic';
  ctx.fillText(str, x, y);
}

function worldToScreen(cam, x, y) {
  return { x: x - cam.x + W / 2, y: y - cam.y + H / 2 };
}

/** Draw one planet as a place: gradient sphere, craters or bands, glow. */
function drawPlanet(ctx, cam, planet, now) {
  const s = worldToScreen(cam, planet.x, planet.y);
  if (s.x < -160 || s.x > W + 160 || s.y < -160 || s.y > H + 160) return;
  const r = planet.radius;

  if (planet.kind === 'ringed') {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(220, 190, 120, 0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.9, r * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 190, 120, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.25, r * 0.68, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const g = ctx.createRadialGradient(s.x - r * 0.35, s.y - r * 0.35, r * 0.1, s.x, s.y, r);
  g.addColorStop(0, lighten(planet.tint, 0.55));
  g.addColorStop(0.55, planet.tint);
  g.addColorStop(1, shade(planet.tint, 0.35));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();

  if (planet.kind === 'gas') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 220, 170, 0.25)' : 'rgba(120, 60, 20, 0.25)';
      const by = s.y - r + ((i + 0.5) / 5) * 2 * r + Math.sin(planet.bandSeed + i) * 4;
      ctx.fillRect(s.x - r, by - 4, r * 2, 8);
    }
    ctx.restore();
  } else if (planet.kind === 'ocean' || planet.kind === 'ice') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.ellipse(s.x - r * 0.2, s.y - r * 0.3, r * 0.55, r * 0.3, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = planet.kind === 'ocean' ? 'rgba(120, 200, 255, 0.5)' : 'rgba(200, 240, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 2, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.save();
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    for (const c of planet.craters) {
      ctx.beginPath();
      ctx.arc(s.x + c.dx * r, s.y + c.dy * r, Math.max(2, c.r * r), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Label: name always, status when the ship is close enough to read it.
  const d = dist(cam.x, cam.y, planet.x, planet.y);
  text(ctx, planet.name, s.x, s.y - r - 10, `bold 12px ${MONO}`, '#cfeeff', 'center', 'alphabetic');
  if (d < 520) {
    const status = planet.scanned
      ? `${planet.resource === 'helium' ? 'He-3' : 'ALLOY'} SURVEYED`
      : 'UNSCANNED — PRESS E IN RANGE';
    text(ctx, status, s.x, s.y + r + 18, `11px ${MONO}`, planet.scanned ? '#8fe388' : '#ffd27a', 'center', 'alphabetic');
  }
  void now;
}

function lighten(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 255 * f);
  const g = Math.min(255, ((n >> 8) & 255) + 255 * f);
  const b = Math.min(255, (n & 255) + 255 * f);
  return `rgb(${r | 0}, ${g | 0}, ${b | 0})`;
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) * f;
  const g = ((n >> 8) & 255) * f;
  const b = (n & 255) * f;
  return `rgb(${r | 0}, ${g | 0}, ${b | 0})`;
}

function drawStar(ctx, cam, star, now) {
  const s = worldToScreen(cam, star.x, star.y);
  const glow = ctx.createRadialGradient(s.x, s.y, 10, s.x, s.y, star.radius * 3.2);
  const pulse = 0.55 + Math.sin(now * 0.8) * 0.08;
  glow.addColorStop(0, `rgba(255, 236, 180, ${pulse})`);
  glow.addColorStop(0.35, 'rgba(255, 170, 60, 0.28)');
  glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, star.radius * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(s.x - 20, s.y - 20, 8, s.x, s.y, star.radius);
  body.addColorStop(0, '#fff8d8');
  body.addColorStop(0.6, '#ffd76a');
  body.addColorStop(1, '#ff8c2e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(s.x, s.y, star.radius, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, star.name, s.x, s.y - star.radius - 12, `bold 12px ${MONO}`, '#ffe9a8', 'center', 'alphabetic');
}

function drawRelic(ctx, cam, relic, now, scan) {
  if (relic.found) return;
  const s = worldToScreen(cam, relic.x, relic.y);
  if (s.x < -60 || s.x > W + 60 || s.y < -60 || s.y > H + 60) return;
  const pulse = 0.6 + Math.sin(relic.pulse + now) * 0.4;
  const glow = ctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, 46);
  glow.addColorStop(0, `rgba(190, 140, 255, ${0.5 * pulse})`);
  glow.addColorStop(1, 'rgba(150, 80, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.PI / 4 + Math.sin(now * 0.5) * 0.12);
  ctx.fillStyle = '#c9a2ff';
  ctx.strokeStyle = '#f0e4ff';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-9, -9, 18, 18);
  ctx.strokeRect(-9, -9, 18, 18);
  ctx.restore();
  const d = dist(cam.x, cam.y, relic.x, relic.y);
  // While a scan ring is on this relic, the scan's own label speaks for it.
  const beingScanned = scan && dist(scan.x, scan.y, relic.x, relic.y) < 30;
  if (d < 560 && !beingScanned) {
    text(ctx, '◆ ' + relic.name, s.x, s.y - 34, `bold 12px ${MONO}`, '#d9bfff', 'center', 'alphabetic');
    text(ctx, relic.hint, s.x, s.y + 40, `11px ${MONO}`, '#b9a8d8', 'center', 'alphabetic');
  }
}

function drawStation(ctx, cam, station) {
  const s = worldToScreen(cam, station.x, station.y);
  if (s.x < -90 || s.x > W + 90 || s.y < -90 || s.y > H + 90) return;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.strokeStyle = '#7fe3ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127, 227, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#0e2a44';
  ctx.fillRect(-5, -5, 10, 10);
  ctx.fillStyle = '#ffd27a';
  ctx.fillRect(-2, -2, 4, 4);
  ctx.strokeStyle = '#7fe3ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(0, -38);
  ctx.moveTo(-22, 12);
  ctx.lineTo(-32, 20);
  ctx.moveTo(22, 12);
  ctx.lineTo(32, 20);
  ctx.stroke();
  ctx.restore();
  text(ctx, station.name, s.x, s.y - 48, `bold 12px ${MONO}`, '#8fe3ff', 'center', 'alphabetic');
  const d = dist(cam.x, cam.y, station.x, station.y);
  if (d < 420) {
    text(ctx, 'STATION — FLY CLOSE TO DOCK', s.x, s.y + 52, `11px ${MONO}`, '#8fe3ff', 'center', 'alphabetic');
  }
}

function drawAsteroids(ctx, cam, fields) {
  ctx.fillStyle = '#9aa3ad';
  for (const field of fields) {
    for (const rock of field.rocks) {
      const s = worldToScreen(cam, rock.x, rock.y);
      if (s.x < -40 || s.x > W + 40 || s.y < -40 || s.y > H + 40) continue;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(rock.rot);
      ctx.fillStyle = '#8b939e';
      ctx.beginPath();
      const verts = 7;
      for (let i = 0; i < verts; i++) {
        const a = (i / verts) * Math.PI * 2;
        const rr = rock.radius * (0.75 + ((i * 37) % 10) / 32);
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.arc(-rock.radius * 0.25, rock.radius * 0.2, rock.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawShip(ctx, cam, ship, thrusting, boosting, now) {
  const s = worldToScreen(cam, ship.x, ship.y);
  const heading = ship.heading;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(heading);
  if (thrusting) {
    const flick = 14 + Math.sin(now * 42) * 5 + (boosting ? 10 : 0);
    const flame = ctx.createLinearGradient(-10, 0, -10 - flick - 16, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 140, 50, 0.8)');
    flame.addColorStop(1, 'rgba(255, 80, 30, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - flick - 16, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a survey dart with swept wings.
  ctx.fillStyle = '#dfe9f2';
  ctx.strokeStyle = '#35e0ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-4, -4);
  ctx.lineTo(-12, -4);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-12, 4);
  ctx.lineTo(-4, 4);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#123a5c';
  ctx.beginPath();
  ctx.arc(5, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#35e0ff';
  ctx.beginPath();
  ctx.arc(5, 0, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Soft engine glow on the hull while burning.
  if (thrusting) {
    ctx.fillStyle = 'rgba(255, 180, 80, 0.12)';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScanRing(ctx, cam, scan) {
  if (!scan) return;
  const s = worldToScreen(cam, scan.x, scan.y);
  const frac = scan.progress / scan.duration;
  ctx.strokeStyle = 'rgba(53, 224, 255, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(s.x, s.y, scan.radius + 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(s.x, s.y, scan.radius + 14, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  text(ctx, `SCANNING ${scan.label} — ${Math.round(frac * 100)}%`, s.x, s.y - scan.radius - 26, `bold 12px ${MONO}`, '#ffd27a', 'center', 'alphabetic');
}

function drawNavMarker(ctx, cam, marker) {
  if (!marker) return;
  const s = worldToScreen(cam, marker.x, marker.y);
  ctx.strokeStyle = 'rgba(143, 227, 136, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s.x - 16, s.y);
  ctx.lineTo(s.x - 6, s.y);
  ctx.moveTo(s.x + 6, s.y);
  ctx.lineTo(s.x + 16, s.y);
  ctx.moveTo(s.x, s.y - 16);
  ctx.lineTo(s.x, s.y - 6);
  ctx.moveTo(s.x, s.y + 6);
  ctx.lineTo(s.x, s.y + 16);
  ctx.stroke();
  text(ctx, 'NAV', s.x, s.y - 18, `bold 10px ${MONO}`, '#8fe388', 'center', 'alphabetic');
}

function drawMinimap(ctx, s) {
  const x = W - 216;
  const y = 64;
  const w = 200;
  const h = 200;
  const scale = w / (CONFIG.systemRadius * 2 + 240);
  panel(ctx, x, y, w, h, 0.95);
  text(ctx, 'SYSTEM CHART', x + 10, y + 16, `bold 11px ${MONO}`, '#8fe3ff', 'left', 'alphabetic');
  const cx = x + w / 2;
  const cy = y + h / 2 + 6;
  const px = (wx) => cx + wx * scale;
  const py = (wy) => cy + wy * scale;
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(px(0), py(0), 4, 0, Math.PI * 2);
  ctx.fill();
  for (const p of s.world.planets) {
    ctx.fillStyle = p.tint;
    ctx.beginPath();
    ctx.arc(px(p.x), py(p.y), p.scanned ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const st of s.world.stations) {
    ctx.strokeStyle = '#7fe3ff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px(st.x) - 3, py(st.y) - 3, 6, 6);
  }
  for (const r of s.world.relics) {
    if (r.found) continue;
    ctx.fillStyle = '#c9a2ff';
    ctx.fillRect(px(r.x) - 2, py(r.y) - 2, 4, 4);
  }
  // Viewport box.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.strokeRect(px(s.camera.x - W / 2), py(s.camera.y - H / 2), W * scale, H * scale);
  // The ship.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(s.ship.x), py(s.ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(s.ship.x), py(s.ship.y), 6, 0, Math.PI * 2);
  ctx.stroke();
}

function drawHud(ctx, s) {
  // Top bar.
  panel(ctx, 0, 0, W, 54, 1);
  text(ctx, 'STARLIGHT CARTOGRAPHER', 16, 20, `bold 14px ${MONO}`, '#dff6ff', 'left', 'alphabetic');
  text(ctx, `SOL ${s.sol} / ${CONFIG.maxSols}`, 16, 40, `11px ${MONO}`, '#9fd8ef', 'left', 'alphabetic');
  const solFrac = s.solProgress;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(120, 33, 90, 7);
  ctx.fillStyle = '#ffd27a';
  ctx.fillRect(120, 33, 90 * solFrac, 7);

  bar(ctx, 240, 12, 210, 15, s.ship.fuel / s.ship.fuelMax, '#35b6e0', 'FUEL', `${Math.ceil(s.ship.fuel)}`);
  bar(ctx, 240, 31, 210, 15, s.ship.hull / s.ship.hullMax, s.ship.hull < 30 ? '#e05a3a' : '#5ad08a', 'HULL', `${Math.ceil(s.ship.hull)}`);

  const rx = 480;
  text(ctx, `◈ ${s.credits} CR`, rx, 22, `bold 13px ${MONO}`, '#ffd27a', 'left', 'alphabetic');
  text(ctx, `He-3 ${s.helium}`, rx, 42, `12px ${MONO}`, '#9fd8ef', 'left', 'alphabetic');
  text(ctx, `ALLOY ${s.alloy}`, rx + 110, 42, `12px ${MONO}`, '#9fd8ef', 'left', 'alphabetic');
  text(ctx, `◆ RELICS ${s.relicsFound} / ${CONFIG.relicsToWin}`, rx + 230, 22, `bold 13px ${MONO}`, '#c9a2ff', 'left', 'alphabetic');
  text(ctx, `SCANS ${s.scansDone}`, rx + 230, 42, `12px ${MONO}`, '#9fd8ef', 'left', 'alphabetic');

  // Flare warning.
  if (s.flare.state === 'warn') {
    text(ctx, `⚠ SOLAR FLARE IN ${Math.ceil(s.flare.timer)}s — KEEP CLEAR OF THE STAR`, W / 2, 78, `bold 14px ${MONO}`, '#ffb347', 'center', 'alphabetic');
  } else if (s.flare.state === 'active') {
    text(ctx, '⚠ SOLAR FLARE — RADIATION NEAR THE STAR', W / 2, 78, `bold 14px ${MONO}`, '#ff7a5a', 'center', 'alphabetic');
  }

  // Discovery toast.
  if (s.toast) {
    const a = Math.min(1, s.toast.age < 0.4 ? s.toast.age / 0.4 : s.toast.age > 3.2 ? Math.max(0, (4 - s.toast.age) / 0.8) : 1);
    ctx.globalAlpha = a;
    panel(ctx, W / 2 - 300, 96, 600, 40, 1);
    text(ctx, s.toast.text, W / 2, 121, `bold 15px ${MONO}`, '#ffd27a', 'center', 'alphabetic');
    ctx.globalAlpha = 1;
  }

  // Scoop hint near the gas giant.
  if (s.scooping) {
    text(ctx, 'SKIMMING OSTRUM — He-3 SCOOP ACTIVE (+FUEL)', W / 2, H - 96, `bold 13px ${MONO}`, '#8fe3ff', 'center', 'alphabetic');
  }

  // Log, bottom-left. Opaque enough that world labels never ghost through it.
  panel(ctx, 16, H - 168, 430, 152, 1);
  text(ctx, '— SURVEY LOG —', 30, H - 148, `bold 11px ${MONO}`, '#8fe3ff', 'left', 'alphabetic');
  const lines = s.log.slice(-5);
  lines.forEach((entry, i) => {
    const color = entry.kind === 'relic' ? '#c9a2ff' : entry.kind === 'warn' ? '#ffb347' : entry.kind === 'good' ? '#8fe388' : '#cfeeff';
    text(ctx, entry.text, 30, H - 126 + i * 20, `12px ${MONO}`, color, 'left', 'alphabetic');
  });

  // Controls hint, bottom-right.
  text(ctx, 'WASD / ARROWS thrust · SHIFT boost · SPACE brake', W - 16, H - 52, `11px ${MONO}`, '#7fa8c0', 'right', 'alphabetic');
  text(ctx, 'E scan · CLICK set course · P pause · M mute', W - 16, H - 34, `11px ${MONO}`, '#7fa8c0', 'right', 'alphabetic');
  text(ctx, 'Dock at a station: R refuel · H repair · S sell · 1-4 upgrades', W - 16, H - 16, `11px ${MONO}`, '#7fa8c0', 'right', 'alphabetic');

  drawMinimap(ctx, s);

  // Docked panel.
  if (s.docked) {
    const px = W / 2 - 330;
    const py = H - 252;
    panel(ctx, px, py, 660, 76, 1);
    text(ctx, `DOCKED — ${s.docked.name.toUpperCase()}`, W / 2, py + 22, `bold 14px ${MONO}`, '#8fe3ff', 'center', 'alphabetic');
    text(ctx, 'R refuel (10 CR / 25 fuel) · H repair (5 CR / 10 hull) · S sell cargo', W / 2, py + 44, `12px ${MONO}`, '#dff6ff', 'center', 'alphabetic');
    text(ctx, '1 tanks 60 CR · 2 scanner 50 CR · 3 hull 55 CR · 4 engines 70 CR', W / 2, py + 63, `12px ${MONO}`, '#dff6ff', 'center', 'alphabetic');
  }
}

function drawBackground(ctx, cam, world, now) {
  const g = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 900);
  g.addColorStop(0, '#0a1430');
  g.addColorStop(0.6, '#060b1e');
  g.addColorStop(1, '#03040a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const layer of world.starLayers) {
    const ox = cam.x * layer.parallax;
    const oy = cam.y * layer.parallax;
    for (const star of layer.stars) {
      const sx = star.x - ox + W / 2 + 1800;
      const sy = star.y - oy + H / 2 + 1800;
      const wx = ((sx % 3600) + 3600) % 3600 - 1800;
      const wy = ((sy % 3600) + 3600) % 3600 - 1800;
      const x = wx + W / 2;
      const y = wy + H / 2;
      if (x < -4 || x > W + 4 || y < -4 || y > H + 4) continue;
      const tw = 0.55 + Math.sin(now * 1.4 + star.twinkle) * 0.35;
      ctx.globalAlpha = tw;
      ctx.fillStyle = star.warm ? '#ffe6b8' : '#cfe4ff';
      ctx.fillRect(x, y, star.r, star.r);
    }
  }
  ctx.globalAlpha = 1;
}

function overlay(ctx, title, titleColor, lines, footer) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.72)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, title, W / 2, 210, `bold 52px ${SANS}`, titleColor, 'center', 'alphabetic');
  lines.forEach((line, i) => {
    text(ctx, line.text, W / 2, 268 + i * 30, line.font || `15px ${MONO}`, line.color || '#cfeeff', 'center', 'alphabetic');
  });
  if (footer) text(ctx, footer, W / 2, 268 + lines.length * 30 + 26, `bold 15px ${MONO}`, '#ffd27a', 'center', 'alphabetic');
}

/** Draw the title screen over a live starfield. */
function drawTitle(ctx, s, now) {
  drawBackground(ctx, s.camera, s.world, now);
  // Two hero planets as a backdrop, each placed by its own camera so
  // they sit in opposite corners of the frame.
  const hero = s.world.planets[2];
  const hero2 = s.world.planets[4];
  drawPlanet(ctx, { x: hero.x - 150 + 640, y: hero.y - 560 + 360 }, hero, now);
  drawPlanet(ctx, { x: hero2.x - 1130 + 640, y: hero2.y - 150 + 360 }, hero2, now);
  ctx.fillStyle = 'rgba(3, 6, 16, 0.45)';
  ctx.fillRect(0, 0, W, H);

  text(ctx, 'STARLIGHT', W / 2, 190, `bold 76px ${SANS}`, '#eaf7ff', 'center', 'alphabetic');
  text(ctx, 'CARTOGRAPHER', W / 2, 262, `bold 76px ${SANS}`, '#35e0ff', 'center', 'alphabetic');
  text(ctx, 'CHART THE AURORA SYSTEM · FIND ALL SIX RELICS BEFORE THE WINDOW CLOSES', W / 2, 306, `bold 15px ${MONO}`, '#ffd27a', 'center', 'alphabetic');

  panel(ctx, W / 2 - 330, 340, 660, 150, 0.85);
  text(ctx, 'MISSION BRIEF', W / 2, 368, `bold 13px ${MONO}`, '#8fe3ff', 'center', 'alphabetic');
  text(ctx, 'Pilot the survey ship SV Lantern across a seeded star system.', W / 2, 396, `14px ${MONO}`, '#dff6ff', 'center', 'alphabetic');
  text(ctx, 'Scan planets and anomalies, gather He-3 and alloys, trade at stations,', W / 2, 420, `14px ${MONO}`, '#dff6ff', 'center', 'alphabetic');
  text(ctx, 'upgrade the ship — and mind your fuel. 12 sols. 6 relics. No rescue.', W / 2, 444, `14px ${MONO}`, '#dff6ff', 'center', 'alphabetic');
  text(ctx, 'WASD thrust · E scan · CLICK set course · P pause', W / 2, 472, `12px ${MONO}`, '#9fd8ef', 'center', 'alphabetic');

  const blink = 0.6 + Math.sin(now * 3) * 0.4;
  ctx.globalAlpha = blink;
  text(ctx, '— PRESS ENTER TO LAUNCH —', W / 2, 548, `bold 18px ${MONO}`, '#ffffff', 'center', 'alphabetic');
  ctx.globalAlpha = 1;
  text(ctx, 'An original game · offline · no network · seeded system #20261204', W / 2, 690, `12px ${MONO}`, '#7fa8c0', 'center', 'alphabetic');
}

/** Create a renderer for one canvas. `draw(snapshot, nowSeconds)` paints a frame. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(s, now) {
      ctx.clearRect(0, 0, W, H);
      if (s.screen === 'title') {
        drawTitle(ctx, s, now);
        return;
      }
      drawBackground(ctx, s.camera, s.world, now);
      drawStar(ctx, s.camera, s.world.star, now);
      drawAsteroids(ctx, s.camera, s.world.asteroidFields);
      for (const planet of s.world.planets) drawPlanet(ctx, s.camera, planet, now);
      for (const relic of s.world.relics) drawRelic(ctx, s.camera, relic, now, s.scan);
      for (const station of s.world.stations) drawStation(ctx, s.camera, station);
      drawNavMarker(ctx, s.camera, s.navMarker);
      drawScanRing(ctx, s.camera, s.scan);
      const thrusting = s.thrusting && s.screen === 'playing';
      drawShip(ctx, s.camera, s.ship, thrusting, s.boosting, now);
      drawHud(ctx, s);

      if (s.screen === 'paused') {
        overlay(ctx, 'PAUSED', '#dff6ff', [
          { text: 'The Lantern holds station. The system waits.' },
          { text: 'WASD thrust · E scan · CLICK set course · R refuel at stations' },
          { text: 'M mute · fuel burns only while you thrust' },
        ], 'PRESS P TO RESUME');
      } else if (s.screen === 'won') {
        overlay(ctx, 'SYSTEM FULLY CHARTED', '#8fe388', [
          { text: `All six relics recovered in ${s.sol} sols — the Aurora system is mapped.` },
          { text: `Scans ${s.scansDone} · Credits ${s.credits} · Fuel ${Math.ceil(s.ship.fuel)} · Hull ${Math.ceil(s.ship.hull)}` },
          { text: 'The Lantern turns for home with a hold full of history.' },
        ], 'PRESS R TO FLY AGAIN');
      } else if (s.screen === 'lost') {
        overlay(ctx, s.loseTitle || 'MISSION LOST', '#ff7a5a', [
          { text: s.loseText || 'The Lantern is gone.' },
          { text: `Relics ${s.relicsFound} / ${CONFIG.relicsToWin} · Scans ${s.scansDone} · Sol ${s.sol} / ${CONFIG.maxSols}` },
          { text: 'The chart stays unfinished — for now.' },
        ], 'PRESS R TO TRY AGAIN');
      }
    },
  };
}
