// Turbo Tide Kart entry point: canvas, camera, game loop, menus, and the
// ?shot= staging that poses real race states for the entry screenshots.

import { WORLD, RACE_FORMAT } from "./config.js";
import { sampleAt, TRACK_HALF_WIDTH, START_SAMPLE_INDEX } from "./track.js";
import {
  createRace, stepRace, formatRaceTime, ordinal, SAMPLES_PER_LAP,
} from "./race.js";
import { useHeldItem } from "./items.js";
import { driveAiKart } from "./ai.js";
import {
  buildIslandCanvas, drawBoostPads, drawItemBoxes, drawCoconutHazard,
  drawHomingBuoy, drawKart, drawKartNameTag, spawnParticles,
  updateAndDrawParticles,
} from "./render.js";
import { drawHud } from "./hud.js";
import { unlockAudio, updateEngineSound, sfx, startRaceMusic, stopRaceMusic } from "./audio.js";
import {
  attachInput, readPlayerControls, consumeItemUse, consumePauseToggle, consumeRestart,
} from "./input.js";

const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const titleScreen = document.getElementById("title-screen");
const finishScreen = document.getElementById("finish-screen");
const pauseScreen = document.getElementById("pause-screen");

let race = createRace();
let screen = "title"; // title -> countdown/racing (race.phase) -> finished
let paused = false;
let elapsed = 0;
let camera = { x: race.player.x, y: race.player.y, zoom: 0.9 };
let shotMode = new URLSearchParams(location.search).get("shot");

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();
attachInput(canvas);

function beginRace() {
  unlockAudio();
  race = createRace();
  screen = "race";
  paused = false;
  titleScreen.classList.add("hidden");
  finishScreen.classList.add("hidden");
  pauseScreen.classList.add("hidden");
  camera = { x: race.player.x, y: race.player.y, zoom: 0.9 };
}

document.getElementById("start-race-button").addEventListener("click", beginRace);
document.getElementById("race-again-button").addEventListener("click", beginRace);
document.getElementById("restart-button").addEventListener("click", beginRace);
document.getElementById("resume-button").addEventListener("click", () => setPaused(false));

function setPaused(value) {
  if (screen !== "race" || race.phase === "finished") return;
  paused = value;
  pauseScreen.classList.toggle("hidden", !paused);
  if (paused) stopRaceMusic(); else startRaceMusic();
}

function showFinishScreen() {
  const player = race.player;
  const heading = document.getElementById("finish-heading");
  heading.textContent = player.position === 1 ? "🏆 YOU WIN!" : `${ordinal(player.position).toUpperCase()} PLACE`;
  document.getElementById("finish-summary").textContent =
    `${ordinal(player.position)} of ${RACE_FORMAT.kartCount} · ${formatRaceTime(player.finishTime)} · 3 laps`;
  const sorted = [...race.karts].sort((a, b) => a.position - b.position);
  document.getElementById("finish-results").innerHTML = sorted.map((kart) =>
    `<li class="${kart.racer.isPlayer ? "player-row" : ""}">` +
    `<span>${kart.position}. ${kart.racer.name}</span>` +
    `<span>${kart.finished ? formatRaceTime(kart.finishTime) : "racing…"}</span></li>`,
  ).join("");
  finishScreen.classList.remove("hidden");
}

function handleRaceEvents(events) {
  for (const event of events) {
    const kart = event.kart;
    const isPlayer = kart?.racer.isPlayer;
    switch (event.type) {
      case "countdown-beep": sfx.countdownBeep(); break;
      case "race-go": sfx.raceGo(); startRaceMusic(); break;
      case "item-box":
        spawnParticles(event.box.x, event.box.y, { count: 14, color: ["#ffd23f", "#37c8ff", "#ffffff"], speed: 190 });
        if (isPlayer) sfx.itemBox();
        break;
      case "item-rolled": if (isPlayer) sfx.itemRolled(); break;
      case "item-used":
        if (isPlayer) {
          if (event.item === "turbo-tide" || event.item === "golden-star") sfx.boost();
          else if (event.item === "bubble-shield") sfx.shield();
          else if (event.item === "coconut-drop") sfx.coconut();
          else if (event.item === "homing-buoy") sfx.buoyLaunch();
          else if (event.item === "storm-surge") sfx.storm();
          if (event.item === "golden-star") sfx.star();
        }
        break;
      case "drift-boost":
        spawnParticles(kart.x, kart.y, { count: 16, color: event.tier >= 2 ? "#ff9a2a" : "#37c8ff", speed: 220 });
        if (isPlayer) sfx.boost();
        break;
      case "boost-pad":
        spawnParticles(kart.x, kart.y, { count: 18, color: ["#ffe45e", "#ff8a2a"], speed: 260 });
        if (isPlayer) sfx.boost();
        break;
      case "spin-out":
        spawnParticles(kart.x, kart.y, { count: 20, color: ["#ffffff", "#ffd23f"], speed: 240 });
        if (isPlayer) { sfx.spinOut(); race.cameraShake = 0.7; }
        break;
      case "shield-block":
        spawnParticles(kart.x, kart.y, { count: 16, color: "#a0ebff", speed: 210 });
        if (isPlayer) sfx.shieldBlock();
        break;
      case "kart-bump":
        if (event.strength > 130) {
          spawnParticles((kart.x + event.other.x) / 2, (kart.y + event.other.y) / 2,
            { count: 8, color: "#ffffff", speed: 150 });
          if (isPlayer || event.other.racer.isPlayer) { sfx.bump(); race.cameraShake = Math.max(race.cameraShake, 0.35); }
        }
        break;
      case "player-lap": sfx.lap(); break;
      case "player-finished":
        sfx.finishFanfare();
        stopRaceMusic();
        spawnParticles(kart.x, kart.y, {
          count: 90, color: ["#ffd23f", "#2ee6c8", "#ff6fb5", "#37c8ff", "#ffffff"],
          speed: 380, life: 1.3, size: 6,
        });
        setTimeout(showFinishScreen, shotMode ? 0 : 1100);
        break;
    }
  }
}

function updateCamera(dt) {
  if (shotMode) return; // staged screenshots keep their posed camera
  const player = race.player;
  const lookX = player.x + Math.cos(player.angle) * 90;
  const lookY = player.y + Math.sin(player.angle) * 90;
  const follow = shotMode ? 1 : Math.min(1, 5.5 * dt);
  camera.x += (lookX - camera.x) * follow;
  camera.y += (lookY - camera.y) * follow;
  const targetZoom = shotModeZoom ?? (player.boostTimer > 0 ? 0.82 : 0.92);
  camera.zoom += (targetZoom - camera.zoom) * Math.min(1, 3 * dt);
}
let shotModeZoom = null;

function drawScene(dt) {
  const { width, height } = canvas;
  ctx.fillStyle = "#084f78";
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  const shakeX = race.cameraShake > 0 ? (Math.random() - 0.5) * 16 * race.cameraShake : 0;
  const shakeY = race.cameraShake > 0 ? (Math.random() - 0.5) * 16 * race.cameraShake : 0;
  ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  ctx.drawImage(buildIslandCanvas(), 0, 0);
  drawBoostPads(ctx, elapsed);
  drawItemBoxes(ctx, elapsed);
  for (const coconut of race.world.hazards) drawCoconutHazard(ctx, coconut);
  for (const buoy of race.world.projectiles) drawHomingBuoy(ctx, buoy);
  const byDepth = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of byDepth) drawKart(ctx, kart, elapsed);
  for (const kart of race.karts) drawKartNameTag(ctx, kart);
  drawStormFlashes();
  updateAndDrawParticles(ctx, dt);
  ctx.restore();

  if (screen === "race") drawHud(ctx, race, width, height, elapsed);
}

function drawStormFlashes() {
  for (const flash of race.world.stormFlashes) {
    const { x, y } = flash.kart;
    ctx.save();
    ctx.translate(x, y - 70);
    ctx.fillStyle = "#ffe45e";
    ctx.strokeStyle = "#8b46e8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(8, -46); ctx.lineTo(-14, 6); ctx.lineTo(-2, 6);
    ctx.lineTo(-8, 44); ctx.lineTo(16, -8); ctx.lineTo(3, -8);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
}

let lastTimestamp = performance.now();
function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  elapsed += dt;

  if (consumePauseToggle()) setPaused(!paused);
  if (consumeRestart() && screen === "race") beginRace();

  if (shotMode) {
    // Frozen posed state: only particles and idle animation advance.
    drawScene(dt);
    requestAnimationFrame(gameLoop);
    return;
  }

  if (screen === "race" && !paused) {
    if (consumeItemUse() && race.phase === "racing") {
      const events = [];
      useHeldItem(race.player, race.karts, race.world, events);
      handleRaceEvents(events);
    }
    // Fixed-step the simulation so handling feels the same at any refresh.
    let remaining = dt;
    while (remaining > 0) {
      const step = Math.min(remaining, 1 / 120);
      handleRaceEvents(stepRace(race, readPlayerControls(), step));
      remaining -= step;
    }
    // Drift smoke and boost trail for the player and nearby rivals.
    for (const kart of race.karts) {
      if (kart.drifting && Math.abs(kart.speed) > 150) {
        spawnParticles(kart.x - Math.cos(kart.angle) * 26, kart.y - Math.sin(kart.angle) * 26,
          { count: 2, color: kart.driftTier >= 2 ? "#ffb52e" : kart.driftTier >= 1 ? "#7fdcff" : "#e8e8e8", speed: 60, life: 0.5, size: 7 });
      }
      if (kart.surface === "offroad" && Math.abs(kart.speed) > 90) {
        spawnParticles(kart.x, kart.y + 14, { count: 2, color: "#7fae4c", speed: 90, life: 0.45, size: 5 });
      }
    }
    updateEngineSound(race.player.speed / 640, race.player.boostTimer > 0, race.phase === "racing");
  } else {
    consumeItemUse();
    // Title backdrop: slow orbit over the grid so the island sells itself.
    if (screen === "title") {
      const s = sampleAt(START_SAMPLE_INDEX + 26 + Math.sin(elapsed * 0.07) * 30);
      camera.x = s.x; camera.y = s.y - 60; camera.zoom = 0.72;
    }
  }

  updateCamera(dt);
  drawScene(paused ? 0 : dt);
  requestAnimationFrame(gameLoop);
}

// ---- Screenshot staging: pose real race states via the game's own code ----
function placeKartOnTrack(kart, sampleIndex, lane, speed, lap) {
  const s = sampleAt(sampleIndex);
  kart.x = s.x - s.dirY * lane * TRACK_HALF_WIDTH;
  kart.y = s.y + s.dirX * lane * TRACK_HALF_WIDTH;
  kart.angle = s.angle;
  kart.vx = s.dirX * speed;
  kart.vy = s.dirY * speed;
  kart.speed = speed;
  kart.sampleIndex = ((Math.round(sampleIndex) % SAMPLES_PER_LAP) + SAMPLES_PER_LAP) % SAMPLES_PER_LAP;
  kart.progress = kart.sampleIndex + (lap - 1) * SAMPLES_PER_LAP;
  kart.lap = lap;
}

function simulateSeconds(seconds, playerControls = null) {
  // Without explicit controls the player is driven by the same rival AI,
  // so staged moments stay on the racing line like a real lap would.
  race.player.aiItemTimer = 999;
  const step = 1 / 120;
  for (let t = 0; t < seconds; t += step) {
    const controls = playerControls ??
      driveAiKart(race.player, race.karts, race.world, step, [], race.raceTime);
    handleRaceEvents(stepRace(race, controls, step));
  }
}

function stageCoverShot() {
  // The launch: full grid surging off the line, flames lit, GO! banner,
  // item boxes waiting up the straight.
  race.phase = "racing";
  race.banner = "GO!";
  race.bannerTimer = 0.9;
  race.raceTime = 1.15;
  race.player.item = "turbo-tide";
  race.player.boostTimer = 1.4;
  simulateSeconds(1.7);
  // Everyone launches on boost flames, like a real grid start.
  for (const kart of race.karts) kart.boostTimer = Math.max(kart.boostTimer, 0.9);
  race.banner = "GO!";
  race.bannerTimer = 0.9;
  shotModeZoom = 0.76;
  camera.zoom = shotModeZoom;
  camera.x = race.player.x + 175;
  camera.y = race.player.y - 30;
}

function stageRaceShot() {
  // Lap 2, leading, shield up and boosting off a pad with a buoy in hand.
  race.phase = "racing";
  race.raceTime = 52.4;
  placeKartOnTrack(race.player, 348, -0.15, 560, 2);
  race.player.boostTimer = 1.5;
  race.player.shieldTimer = 12;
  race.player.item = "homing-buoy";
  const lanes = [0.45, -0.5, 0.1, 0.6, -0.25, 0.35, -0.6];
  race.karts.slice(1).forEach((kart, i) => {
    placeKartOnTrack(kart, 333 - i * 6, lanes[i], 430 - i * 12, 2);
  });
  race.karts[1].boostTimer = 1.1;
  simulateSeconds(0.3);
  race.player.boostTimer = 1.4;
  race.player.shieldTimer = 12;
  race.player.item = "homing-buoy";
  shotModeZoom = 0.88;
  camera.zoom = shotModeZoom;
  camera.x = race.player.x + 30;
  camera.y = race.player.y - 10;
}

function stageShortcutShot() {
  // The dirt cut across the hairpin: player mid-shortcut with a star,
  // a rival spinning on a coconut at the exit, pack on the long way round.
  race.phase = "racing";
  race.raceTime = 78.9;
  placeKartOnTrack(race.player, 470, 0, 400, 2);
  // Move the player onto the shortcut chord itself.
  const from = sampleAt(430), to = sampleAt(548);
  race.player.x = from.x + (to.x - from.x) * 0.52;
  race.player.y = from.y + (to.y - from.y) * 0.52;
  race.player.angle = Math.atan2(to.y - from.y, to.x - from.x);
  race.player.vx = Math.cos(race.player.angle) * 470;
  race.player.vy = Math.sin(race.player.angle) * 470;
  race.player.starTimer = 5;
  race.player.boostTimer = 5;
  race.player.item = "coconut-drop";
  race.player.progress = 495 + SAMPLES_PER_LAP;
  race.player.sampleIndex = 495;
  const rivals = race.karts.slice(1);
  placeKartOnTrack(rivals[0], 520, 0.2, 300, 2);
  rivals[0].spinTimer = 0.8;
  rivals[0].angle += 2.2;
  race.world.hazards.push({ x: rivals[0].x + 30, y: rivals[0].y + 44, owner: race.player, armTimer: 0, wobble: 0 });
  const spots = [452, 466, 486, 505, 438, 424];
  rivals.slice(1).forEach((kart, i) => {
    placeKartOnTrack(kart, spots[i], (i % 3 - 1) * 0.45, 400 - i * 15, 2);
  });
  simulateSeconds(0.3, { throttle: true, brake: false, steer: 0, drift: false });
  race.player.starTimer = 5;
  race.player.boostTimer = 5;
  race.player.item = "coconut-drop";
  race.banner = "SHORTCUT!";
  race.bannerTimer = 1.2;
  shotModeZoom = 0.74;
  camera.zoom = shotModeZoom;
  camera.x = race.player.x + 30;
  camera.y = race.player.y - 60;
}

function stageFinishShot() {
  // Crossing the checkered line first on lap 3, confetti, results panel.
  race.phase = "racing";
  race.raceTime = 96.42;
  placeKartOnTrack(race.player, START_SAMPLE_INDEX + 6, -0.1, 520, 3);
  race.player.progress = START_SAMPLE_INDEX + 3 * SAMPLES_PER_LAP + 6;
  race.player.boostTimer = 1.2;
  const lanes = [0.5, -0.55, 0.15, 0.62, -0.3, 0.4, -0.62];
  race.karts.slice(1).forEach((kart, i) => {
    placeKartOnTrack(kart, START_SAMPLE_INDEX - 26 - i * 11, lanes[i], 440 - i * 14, 3);
    kart.progress = START_SAMPLE_INDEX + 3 * SAMPLES_PER_LAP - 26 - i * 11;
  });
  simulateSeconds(0.2);
  race.player.position = 1;
  race.player.finished = true;
  race.player.finishTime = 96.42;
  race.phase = "finished";
  spawnParticles(race.player.x, race.player.y, {
    count: 110, color: ["#ffd23f", "#2ee6c8", "#ff6fb5", "#37c8ff", "#ffffff"],
    speed: 400, life: 1.4, size: 6,
  });
  showFinishScreen();
  shotModeZoom = 0.85;
  camera.zoom = shotModeZoom;
  // Pose the crossing left of the results panel so both read at once.
  camera.x = race.player.x + 385;
  camera.y = race.player.y - 40;
}

const SHOT_STAGERS = {
  cover: stageCoverShot,
  race: stageRaceShot,
  shortcut: stageShortcutShot,
  finish: stageFinishShot,
};

if (shotMode && SHOT_STAGERS[shotMode]) {
  screen = "race";
  titleScreen.classList.add("hidden");
  SHOT_STAGERS[shotMode]();
  // Settle one frame so particles and HUD pose exactly as staged.
  drawScene(0.016);
}

requestAnimationFrame(gameLoop);
