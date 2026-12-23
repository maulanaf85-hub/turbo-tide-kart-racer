// Heads-up display, drawn big enough to read at thumbnail size:
// position, lap counter, held-item slot, speedometer, minimap, standings.

import { RACE_FORMAT, WORLD } from "./config.js";
import { CENTERLINE, SHORTCUT } from "./track.js";
import { ITEM_DEFS } from "./items.js";
import { formatRaceTime, ordinal } from "./race.js";

const FONT = "'Trebuchet MS', 'Segoe UI', sans-serif";

function panel(ctx, x, y, w, h, radius = 16) {
  ctx.fillStyle = "rgba(4,38,58,0.78)";
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

export function drawItemIcon(ctx, icon, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 40;
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 2.5;
  switch (icon) {
    case "boost": // twin flame chevrons
      for (const dx of [-11, 8]) {
        ctx.beginPath();
        ctx.moveTo(dx - 8, 16); ctx.lineTo(dx + 4, 0); ctx.lineTo(dx - 8, -16);
        ctx.lineTo(dx + 2, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      break;
    case "shield":
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath(); ctx.ellipse(-6, -7, 7, 4, -0.7, 0, Math.PI * 2); ctx.fill();
      break;
    case "coconut":
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#4c2c10";
      for (const [dx, dy] of [[-5, -3], [5, -3], [0, 5]]) {
        ctx.beginPath(); ctx.arc(dx, dy, 3, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case "buoy":
      ctx.beginPath(); ctx.ellipse(0, 0, 19, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-5, -14, 10, 28);
      break;
    case "storm":
      ctx.beginPath();
      ctx.moveTo(4, -19); ctx.lineTo(-11, 3); ctx.lineTo(-1, 3);
      ctx.lineTo(-5, 19); ctx.lineTo(12, -4); ctx.lineTo(1, -4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case "star":
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 19 : 8.5;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    default:
      ctx.font = `900 34px ${FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("?", 0, 1);
  }
  ctx.restore();
}

function drawPositionAndLap(ctx, race, width) {
  const player = race.player;
  panel(ctx, 22, 20, 196, 104);
  ctx.fillStyle = "#ffd23f";
  ctx.font = `900 58px ${FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const positionLabel = ordinal(player.position);
  ctx.fillText(positionLabel, 40, 86);
  const positionWidth = ctx.measureText(positionLabel).width;
  ctx.fillStyle = "#c9f4ff";
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText(`/ ${RACE_FORMAT.kartCount}`, 48 + positionWidth, 86);
  ctx.font = `800 19px ${FONT}`;
  ctx.fillText("POSITION", 44, 114);

  panel(ctx, width - 218, 20, 196, 104);
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 62px ${FONT}`;
  ctx.textAlign = "right";
  ctx.fillText(`${player.lap}/${RACE_FORMAT.lapsToWin}`, width - 44, 86);
  ctx.fillStyle = "#c9f4ff";
  ctx.font = `800 19px ${FONT}`;
  ctx.fillText("LAP", width - 46, 114);
  ctx.textAlign = "left";

  // Race clock, top center.
  panel(ctx, width / 2 - 92, 20, 184, 56);
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 34px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(formatRaceTime(race.raceTime), width / 2, 62);
  ctx.textAlign = "left";
}

function drawItemSlot(ctx, race, height, time) {
  const player = race.player;
  const x = 22, y = height - 152, w = 196, h = 130;
  panel(ctx, x, y, w, h, 20);
  ctx.fillStyle = "#c9f4ff";
  ctx.font = `800 18px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("ITEM  [E]", x + w / 2, y + 28);
  if (player.itemRouletteTimer > 0) {
    const icons = Object.values(ITEM_DEFS);
    const pick = icons[Math.floor(time * 14) % icons.length];
    drawItemIcon(ctx, pick.icon, x + w / 2, y + 72, 62, pick.color);
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 19px ${FONT}`;
    ctx.fillText("ROLLING...", x + w / 2, y + 116);
  } else if (player.item) {
    const def = ITEM_DEFS[player.item];
    const pulse = 1 + Math.sin(time * 5) * 0.06;
    drawItemIcon(ctx, def.icon, x + w / 2, y + 70, 66 * pulse, def.color);
    ctx.fillStyle = "#ffd23f";
    ctx.font = `900 ${def.name.length > 12 ? 17 : 20}px ${FONT}`;
    ctx.fillText(def.name, x + w / 2, y + 118);
  } else {
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.font = `900 44px ${FONT}`;
    ctx.fillText("—", x + w / 2, y + 88);
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText("grab a ? box", x + w / 2, y + 116);
  }
  ctx.textAlign = "left";
}

function drawSpeedometer(ctx, race, width, height) {
  const kmh = Math.round(Math.abs(race.player.speed) * 0.36);
  const x = width - 218, y = height - 152;
  panel(ctx, x, y, 196, 130, 20);
  ctx.fillStyle = race.player.boostTimer > 0 ? "#ff9a2a" : "#ffffff";
  ctx.font = `900 66px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(String(kmh), x + 98, y + 78);
  ctx.fillStyle = "#c9f4ff";
  ctx.font = `800 19px ${FONT}`;
  ctx.fillText(race.player.boostTimer > 0 ? "km/h  BOOST!" : "km/h", x + 98, y + 112);
  ctx.textAlign = "left";
}

function drawMinimap(ctx, race, width, height) {
  const mapW = 300, mapH = 178;
  const x = width / 2 - mapW / 2, y = height - mapH - 18;
  panel(ctx, x, y, mapW, mapH, 18);
  const sx = (wx) => x + 16 + (wx / WORLD.width) * (mapW - 32);
  const sy = (wy) => y + 14 + (wy / WORLD.height) * (mapH - 28);
  ctx.strokeStyle = "rgba(207,156,95,0.95)";
  ctx.lineWidth = 5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(sx(SHORTCUT.from.x), sy(SHORTCUT.from.y));
  ctx.lineTo(sx(SHORTCUT.to.x), sy(SHORTCUT.to.y));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "#e8fbff";
  ctx.lineWidth = 7;
  ctx.lineJoin = "round";
  ctx.beginPath();
  CENTERLINE.forEach((s, i) => {
    if (i === 0) ctx.moveTo(sx(s.x), sy(s.y)); else ctx.lineTo(sx(s.x), sy(s.y));
  });
  ctx.closePath();
  ctx.stroke();
  for (const kart of race.karts) {
    ctx.fillStyle = kart.racer.body;
    ctx.strokeStyle = kart.racer.isPlayer ? "#ffd23f" : "rgba(0,0,0,0.5)";
    ctx.lineWidth = kart.racer.isPlayer ? 3.5 : 1.5;
    ctx.beginPath();
    ctx.arc(sx(kart.x), sy(kart.y), kart.racer.isPlayer ? 8 : 6, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

function drawStandings(ctx, race) {
  const sorted = [...race.karts].sort((a, b) => a.position - b.position);
  panel(ctx, 22, 142, 196, 8 * 27 + 16);
  ctx.font = `800 19px ${FONT}`;
  sorted.forEach((kart, i) => {
    const y = 172 + i * 27;
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath(); ctx.arc(46, y - 6, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kart.racer.isPlayer ? "#ffd23f" : "#ffffff";
    ctx.fillText(`${kart.position}. ${kart.racer.name}`, 62, y);
    if (kart.finished) {
      ctx.fillStyle = "#2ee6c8";
      ctx.fillText("FIN", 168, y);
    }
  });
}

export function drawHud(ctx, race, width, height, time) {
  drawPositionAndLap(ctx, race, width);
  drawStandings(ctx, race);
  drawItemSlot(ctx, race, height, time);
  drawSpeedometer(ctx, race, width, height);
  drawMinimap(ctx, race, width, height);

  if (race.phase === "countdown") {
    const n = Math.ceil(race.countdownTimer - 0.6);
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(4,38,58,0.55)";
    ctx.fillRect(0, height / 2 - 130, width, 230);
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 44px ${FONT}`;
    ctx.fillText("TURBO TIDE KART — 3 LAPS", width / 2, height / 2 - 62);
    ctx.fillStyle = "#ffd23f";
    ctx.font = `italic 900 128px ${FONT}`;
    ctx.fillText(n >= 1 ? String(n) : "GO!", width / 2, height / 2 + 72);
    ctx.restore();
  } else if (race.bannerTimer > 0 && race.banner) {
    ctx.save();
    ctx.textAlign = "center";
    const scale = 1 + Math.max(0, race.bannerTimer - 0.55) * 0.5;
    ctx.translate(width / 2, 196);
    ctx.scale(scale, scale);
    ctx.font = `italic 900 84px ${FONT}`;
    ctx.lineWidth = 12;
    ctx.strokeStyle = "rgba(4,38,58,0.85)";
    ctx.strokeText(race.banner, 0, 0);
    ctx.fillStyle = race.banner === "GO!" ? "#2ee6c8" : "#ffd23f";
    ctx.fillText(race.banner, 0, 0);
    ctx.restore();
  }

  if (race.player.surface === "offroad" && race.phase === "racing") {
    ctx.save();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffb52e";
    ctx.font = `900 26px ${FONT}`;
    ctx.fillText("OFF ROAD — SLOW!", width / 2, height - 206);
    ctx.restore();
  }
}
