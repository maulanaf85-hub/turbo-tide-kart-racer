// Drawing the island: a pre-rendered circuit (water, sand, grass, asphalt
// with red-white kerbs, checkered start, dirt shortcut) plus live karts,
// item boxes, boost pads, projectiles and particles on top.

import { WORLD } from "./config.js";
import {
  CENTERLINE, TRACK_HALF_WIDTH, SHORTCUT, START_SAMPLE_INDEX,
  ITEM_BOXES, BOOST_PADS, sampleAt,
} from "./track.js";
import { ITEM_DEFS } from "./items.js";

let islandCanvas = null;
const particles = [];

export function spawnParticles(x, y, options) {
  const { count = 10, color = "#ffffff", speed = 160, life = 0.55, size = 5, spread = Math.PI * 2, angle = 0 } = options;
  for (let i = 0; i < count; i++) {
    const a = angle + (Math.random() - 0.5) * spread;
    const v = speed * (0.35 + Math.random() * 0.85);
    particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.6 + Math.random() * 0.7), maxLife: life,
      color: Array.isArray(color) ? color[i % color.length] : color,
      size: size * (0.6 + Math.random() * 0.9),
    });
  }
}

export function updateAndDrawParticles(ctx, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.92; p.vy *= 0.92;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function traceCenterlinePath(ctx) {
  ctx.beginPath();
  ctx.moveTo(CENTERLINE[0].x, CENTERLINE[0].y);
  for (const s of CENTERLINE) ctx.lineTo(s.x, s.y);
  ctx.closePath();
}

function strokeTrackLayer(ctx, width, style, dash) {
  ctx.save();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  if (dash) ctx.setLineDash(dash);
  traceCenterlinePath(ctx);
  ctx.stroke();
  ctx.restore();
}

function drawPalmTree(ctx, x, y, scale, lean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = "rgba(0,0,0,0.18)";
  ctx.lineWidth = 9 * scale;
  ctx.beginPath(); ctx.moveTo(4, 6); ctx.lineTo(26 * scale, 16 * scale); ctx.stroke();
  ctx.strokeStyle = "#8a5a2b";
  ctx.lineWidth = 7 * scale;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(lean * 14 * scale, -16 * scale, lean * 26 * scale, -30 * scale);
  ctx.stroke();
  const topX = lean * 26 * scale, topY = -30 * scale;
  ctx.strokeStyle = "#1e9e4a";
  ctx.lineWidth = 6 * scale;
  ctx.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + lean;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(a) * 26 * scale, topY + Math.sin(a) * 20 * scale - 8 * scale,
      topX + Math.cos(a) * 44 * scale, topY + Math.sin(a) * 34 * scale + 6 * scale);
    ctx.stroke();
  }
  ctx.fillStyle = "#6e451d";
  ctx.beginPath(); ctx.arc(topX, topY + 3, 6 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function distanceToCenterline(x, y) {
  let best = Infinity;
  for (let i = 0; i < CENTERLINE.length; i += 6) {
    const s = CENTERLINE[i];
    const d = Math.hypot(x - s.x, y - s.y);
    if (d < best) best = d;
  }
  return best;
}

export function buildIslandCanvas() {
  if (islandCanvas) return islandCanvas;
  const canvas = document.createElement("canvas");
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;
  const ctx = canvas.getContext("2d");
  const rand = seededRandom(20261223);

  // Sea with soft wave bands.
  const sea = ctx.createLinearGradient(0, 0, 0, WORLD.height);
  sea.addColorStop(0, "#0b7ea4");
  sea.addColorStop(0.55, "#0a6a94");
  sea.addColorStop(1, "#084f78");
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.strokeStyle = "rgba(255,255,255,0.16)";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  for (let i = 0; i < 130; i++) {
    const x = rand() * WORLD.width, y = rand() * WORLD.height;
    const w = 40 + rand() * 90;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w / 2, y - 9, x + w, y);
    ctx.stroke();
  }

  // Sandy island under the whole circuit, then grass inside it.
  strokeTrackLayer(ctx, TRACK_HALF_WIDTH * 2 + 300, "#f2d492");
  strokeTrackLayer(ctx, TRACK_HALF_WIDTH * 2 + 196, "#57b84a");
  strokeTrackLayer(ctx, TRACK_HALF_WIDTH * 2 + 150, "#63c453");
  // Mown grass stripes following the circuit.
  ctx.save();
  ctx.globalAlpha = 0.16;
  strokeTrackLayer(ctx, TRACK_HALF_WIDTH * 2 + 190, "#2e7d32", [130, 130]);
  ctx.restore();

  // Dirt shortcut first (under the asphalt joins), with a worn center.
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#b9854d";
  ctx.lineWidth = SHORTCUT.halfWidth * 2 + 26;
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.from.x, SHORTCUT.from.y);
  ctx.lineTo(SHORTCUT.to.x, SHORTCUT.to.y);
  ctx.stroke();
  ctx.strokeStyle = "#cf9c5f";
  ctx.lineWidth = SHORTCUT.halfWidth * 2;
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.from.x, SHORTCUT.from.y);
  ctx.lineTo(SHORTCUT.to.x, SHORTCUT.to.y);
  ctx.stroke();
  ctx.strokeStyle = "rgba(120,78,38,0.55)";
  ctx.lineWidth = 10;
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  ctx.moveTo(SHORTCUT.from.x, SHORTCUT.from.y);
  ctx.lineTo(SHORTCUT.to.x, SHORTCUT.to.y);
  ctx.stroke();
  ctx.restore();

  // Kerbs: alternating red and white bands hugging both edges.
  strokeTrackLayer(ctx, TRACK_HALF_WIDTH * 2 + 34, "#f4f1e6");
  strokeTrackLayer(ctx, TRACK_HALF_WIDTH * 2 + 34, "#e23b2e", [54, 54]);
  // Asphalt with a lighter racing surface and dashed center line.
  strokeTrackLayer(ctx, TRACK_HALF_WIDTH * 2, "#3d4450");
  strokeTrackLayer(ctx, TRACK_HALF_WIDTH * 2 - 26, "#474f5c");
  strokeTrackLayer(ctx, 7, "rgba(255,255,255,0.75)", [42, 46]);

  drawStartFinishLine(ctx);
  drawGridSlots(ctx);
  drawShortcutSign(ctx);
  drawIslandDecorations(ctx, rand);

  islandCanvas = canvas;
  return canvas;
}

function drawStartFinishLine(ctx) {
  const s = sampleAt(START_SAMPLE_INDEX);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const rows = 3, cols = 8;
  const cellW = 17, cellH = (TRACK_HALF_WIDTH * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? "#14181f" : "#ffffff";
      ctx.fillRect(-cellW * rows / 2 + r * cellW, -TRACK_HALF_WIDTH + c * cellH, cellW, cellH);
    }
  }
  ctx.restore();
}

function drawGridSlots(ctx) {
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 5;
  for (let slot = 0; slot < 8; slot++) {
    const row = Math.floor(slot / 2), col = slot % 2;
    const s = sampleAt(START_SAMPLE_INDEX - 14 - row * 13);
    const lane = col === 0 ? -0.42 : 0.42;
    const x = s.x - s.dirY * lane * TRACK_HALF_WIDTH;
    const y = s.y + s.dirX * lane * TRACK_HALF_WIDTH;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(s.angle);
    ctx.strokeRect(-34, -27, 68, 54);
    ctx.restore();
  }
  ctx.restore();
}

function drawShortcutSign(ctx) {
  const midX = (SHORTCUT.from.x + SHORTCUT.to.x) / 2;
  const midY = (SHORTCUT.from.y + SHORTCUT.to.y) / 2;
  const angle = Math.atan2(SHORTCUT.to.y - SHORTCUT.from.y, SHORTCUT.to.x - SHORTCUT.from.x);
  ctx.save();
  ctx.translate(midX - Math.sin(angle) * 104, midY + Math.cos(angle) * 104);
  // Keep the sign readable: never let its text run upside down.
  ctx.rotate(Math.cos(angle) < 0 ? angle + Math.PI : angle);
  ctx.fillStyle = "#6e451d";
  ctx.fillRect(-5, 0, 10, 34);
  ctx.fillStyle = "#ffd23f";
  ctx.strokeStyle = "#40260a";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-118, -34, 236, 46, 10);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#40260a";
  ctx.font = "900 30px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("SHORTCUT >", 0, -10);
  ctx.restore();
}

function drawIslandDecorations(ctx, rand) {
  // Palms, rocks and beach umbrellas scattered off the racing surface.
  let placed = 0, guard = 0;
  while (placed < 46 && guard++ < 900) {
    const x = 120 + rand() * (WORLD.width - 240);
    const y = 110 + rand() * (WORLD.height - 220);
    const shoreDistance = distanceToCenterline(x, y);
    // On the island ring only: clear of the asphalt, never out at sea.
    if (shoreDistance < TRACK_HALF_WIDTH + 62) continue;
    if (shoreDistance > TRACK_HALF_WIDTH + 158) continue;
    const kind = rand();
    if (kind < 0.62) {
      drawPalmTree(ctx, x, y, 0.85 + rand() * 0.7, rand() < 0.5 ? -1 : 1);
    } else if (kind < 0.82) {
      ctx.fillStyle = "#9aa3ad";
      ctx.beginPath();
      ctx.ellipse(x, y, 26 + rand() * 22, 17 + rand() * 12, rand() * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.ellipse(x - 8, y - 6, 14, 8, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const colors = ["#ff5347", "#ffd23f", "#37c8ff", "#ff6fb5"];
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
      ctx.beginPath();
      ctx.moveTo(x, y - 30);
      ctx.arc(x, y, 34, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.beginPath();
      ctx.moveTo(x, y - 30);
      ctx.arc(x, y, 34, Math.PI * 1.32, Math.PI * 1.68);
      ctx.closePath();
      ctx.fill();
    }
    placed++;
  }
}

export function drawBoostPads(ctx, time) {
  for (const pad of BOOST_PADS) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(time * 6) * 0.25;
    ctx.globalAlpha = pulse;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i === 1 ? "#ffe45e" : "#ff8a2a";
      const x = -44 + i * 34;
      ctx.beginPath();
      ctx.moveTo(x, -52);
      ctx.lineTo(x + 30, 0);
      ctx.lineTo(x, 52);
      ctx.lineTo(x + 16, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawItemBoxes(ctx, time) {
  for (const box of ITEM_BOXES) {
    if (box.respawnTimer > 0) continue;
    const bob = Math.sin(time * 3.2 + box.spinPhase) * 5;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    // Glow halo so boxes read at speed and at thumbnail size.
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
    glow.addColorStop(0, "rgba(255,230,120,0.85)");
    glow.addColorStop(1, "rgba(255,210,63,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(box.spinPhase) * 0.16);
    ctx.fillStyle = "#37c8ff";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(-27, -27, 54, 54, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffd23f";
    ctx.beginPath(); ctx.roundRect(-27, -27, 54, 17, 9); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 40px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", 0, 6);
    ctx.restore();
  }
}

export function drawCoconutHazard(ctx, coconut) {
  ctx.save();
  ctx.translate(coconut.x, coconut.y);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(3, 6, 19, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7a4a21";
  ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#96602c";
  ctx.beginPath(); ctx.arc(-5, -6, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#4c2c10";
  for (const [dx, dy] of [[-5, -3], [5, -3], [0, 5]]) {
    ctx.beginPath(); ctx.arc(dx, dy, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawHomingBuoy(ctx, buoy) {
  ctx.save();
  ctx.translate(buoy.x, buoy.y + Math.sin(buoy.bobPhase) * 3);
  ctx.rotate(buoy.angle);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath(); ctx.ellipse(2, 7, 24, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ff5347";
  ctx.beginPath(); ctx.ellipse(0, 0, 27, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-7, -19, 14, 38);
  ctx.fillStyle = "#ffd23f";
  ctx.beginPath(); ctx.arc(24, 0, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawKart(ctx, kart, time) {
  const { racer } = kart;
  ctx.save();
  ctx.translate(kart.x, kart.y);

  // Boost flames first, behind the kart.
  if (kart.boostTimer > 0 && kart.spinTimer <= 0) {
    const flame = 46 + Math.sin(time * 42 + kart.slot * 2) * 14;
    ctx.save();
    ctx.rotate(kart.angle);
    for (const side of [-13, 13]) {
      const grad = ctx.createLinearGradient(-30, side, -30 - flame, side);
      grad.addColorStop(0, "#fff3a6");
      grad.addColorStop(0.45, "#ff9a2a");
      grad.addColorStop(1, "rgba(255,70,40,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-28, side - 8);
      ctx.lineTo(-30 - flame, side);
      ctx.lineTo(-28, side + 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.fillStyle = "rgba(0,0,0,0.30)";
  ctx.beginPath(); ctx.ellipse(4, 8, 40, 27, kart.angle, 0, Math.PI * 2); ctx.fill();

  ctx.rotate(kart.angle);
  // Wheels.
  ctx.fillStyle = "#171b21";
  const wheelTurn = kart.steerVisual * 0.42;
  for (const [wx, wy, front] of [[24, -27, 1], [24, 27, 1], [-24, -28, 0], [-24, 28, 0]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(wheelTurn);
    ctx.beginPath(); ctx.roundRect(-11, -7, 22, 14, 5); ctx.fill();
    ctx.fillStyle = "#39414d";
    ctx.beginPath(); ctx.roundRect(-5, -3.5, 10, 7, 3); ctx.fill();
    ctx.fillStyle = "#171b21";
    ctx.restore();
  }
  // Body: tapered nose, wide rear, accent stripe.
  ctx.fillStyle = racer.body;
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.quadraticCurveTo(40, -17, 18, -21);
  ctx.lineTo(-16, -25);
  ctx.quadraticCurveTo(-36, -24, -36, -12);
  ctx.lineTo(-36, 12);
  ctx.quadraticCurveTo(-36, 24, -16, 25);
  ctx.lineTo(18, 21);
  ctx.quadraticCurveTo(40, 17, 42, 0);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = racer.accent;
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.quadraticCurveTo(30, -9, 8, -10);
  ctx.lineTo(8, 10);
  ctx.quadraticCurveTo(30, 9, 42, 0);
  ctx.closePath();
  ctx.fill();
  // Seat and driver.
  ctx.fillStyle = "#232932";
  ctx.beginPath(); ctx.roundRect(-24, -16, 30, 32, 9); ctx.fill();
  ctx.fillStyle = racer.body;
  ctx.beginPath(); ctx.arc(-8, 0, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = racer.helmet;
  ctx.strokeStyle = "rgba(0,0,0,0.3)";
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(-4, 0, 12.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = racer.accent;
  ctx.fillRect(-16, -3.5, 24, 7);
  ctx.fillStyle = "#1c2733";
  ctx.beginPath(); ctx.roundRect(2, -8, 8, 16, 3); ctx.fill(); // visor
  // Rear spoiler.
  ctx.fillStyle = racer.accent;
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath(); ctx.roundRect(-44, -29, 11, 58, 4); ctx.fill(); ctx.stroke();
  // Exhausts.
  ctx.fillStyle = "#9aa3ad";
  ctx.beginPath(); ctx.arc(-34, -13, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-34, 13, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Shield bubble and star aura ride above the body.
  if (kart.shieldTimer > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.fillStyle = "rgba(90,210,255,0.20)";
    ctx.strokeStyle = "rgba(160,235,255,0.9)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath(); ctx.ellipse(-18, -22, 15, 8, -0.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (kart.starTimer > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.rotate(time * 3 + kart.slot);
    ctx.strokeStyle = "rgba(255,210,63,0.95)";
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 12]);
    ctx.beginPath(); ctx.arc(0, 0, 54, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  if (kart.drifting && kart.driftTier > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.fillStyle = kart.driftTier >= 2 ? "#ff9a2a" : "#37c8ff";
    ctx.font = "900 17px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(kart.driftTier >= 2 ? "SUPER DRIFT!" : "DRIFT!", 0, -56);
    ctx.restore();
  }
}

export function drawKartNameTag(ctx, kart) {
  ctx.save();
  ctx.translate(kart.x, kart.y - 58);
  ctx.font = "900 16px 'Trebuchet MS', sans-serif";
  const label = kart.racer.isPlayer ? "▼ YOU" : kart.racer.name;
  const w = ctx.measureText(label).width + 18;
  ctx.fillStyle = kart.racer.isPlayer ? "#ffd23f" : "rgba(6,40,60,0.72)";
  ctx.beginPath(); ctx.roundRect(-w / 2, -13, w, 25, 8); ctx.fill();
  ctx.fillStyle = kart.racer.isPlayer ? "#40260a" : "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

export function itemIconColor(item) {
  return ITEM_DEFS[item]?.color ?? "#ffffff";
}
