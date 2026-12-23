// Six original items, rolled by race position so the back of the pack can
// fight back: boost, shield, dropped coconut, homing buoy, storm, starfish.

import { KART_HANDLING as H, RACE_FORMAT } from "./config.js";
import { ITEM_BOXES, CENTERLINE, sampleAt } from "./track.js";
import { spinKartOut } from "./physics.js";

export const ITEM_DEFS = {
  "turbo-tide":    { name: "TURBO TIDE",    icon: "boost",    color: "#ff8a2a" },
  "bubble-shield": { name: "BUBBLE SHIELD", icon: "shield",   color: "#37c8ff" },
  "coconut-drop":  { name: "COCONUT DROP",  icon: "coconut",  color: "#8a5a2b" },
  "homing-buoy":   { name: "HOMING BUOY",   icon: "buoy",     color: "#ff5347" },
  "storm-surge":   { name: "STORM SURGE",   icon: "storm",    color: "#8b46e8" },
  "golden-star":   { name: "GOLDEN STARFISH", icon: "star",   color: "#ffd23f" },
};

// Weight tables by position band: leaders defend, trailers get comebacks.
const WEIGHTS_BY_BAND = [
  // 1st-2nd
  { "coconut-drop": 4, "bubble-shield": 3, "turbo-tide": 2, "homing-buoy": 1 },
  // 3rd-5th
  { "turbo-tide": 4, "homing-buoy": 3, "bubble-shield": 2, "coconut-drop": 2, "storm-surge": 1 },
  // 6th-8th
  { "turbo-tide": 3, "golden-star": 3, "storm-surge": 3, "homing-buoy": 2, "bubble-shield": 1 },
];

export function rollItemForPosition(position, random = Math.random) {
  const band = position <= 2 ? 0 : position <= 5 ? 1 : 2;
  const table = WEIGHTS_BY_BAND[band];
  const total = Object.values(table).reduce((sum, w) => sum + w, 0);
  let pick = random() * total;
  for (const [item, weight] of Object.entries(table)) {
    pick -= weight;
    if (pick <= 0) return item;
  }
  return "turbo-tide";
}

export function createItemWorld() {
  return { projectiles: [], hazards: [], stormFlashes: [] };
}

export function updateItemBoxes(karts, dt, events) {
  for (const box of ITEM_BOXES) {
    if (box.respawnTimer > 0) box.respawnTimer -= dt;
    box.spinPhase += dt * 2.4;
  }
  for (const kart of karts) {
    if (kart.item || kart.itemRouletteTimer > 0 || kart.spinTimer > 0) continue;
    for (const box of ITEM_BOXES) {
      if (box.respawnTimer > 0) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 46) {
        box.respawnTimer = RACE_FORMAT.itemBoxRespawnSeconds;
        kart.itemRouletteTimer = 0.85; // the slot-machine moment
        events.push({ type: "item-box", kart, box });
        break;
      }
    }
  }
}

export function settleItemRoulette(kart, dt, events) {
  if (kart.itemRouletteTimer <= 0) return;
  kart.itemRouletteTimer -= dt;
  if (kart.itemRouletteTimer <= 0 && !kart.item) {
    kart.item = rollItemForPosition(kart.position);
    events.push({ type: "item-rolled", kart, item: kart.item });
  }
}

export function useHeldItem(kart, karts, world, events) {
  const item = kart.item;
  if (!item || kart.spinTimer > 0) return false;
  kart.item = null;
  events.push({ type: "item-used", kart, item });
  switch (item) {
    case "turbo-tide":
      kart.boostTimer = Math.max(kart.boostTimer, H.itemBoostSeconds);
      break;
    case "bubble-shield":
      kart.shieldTimer = 14;
      break;
    case "golden-star":
      kart.starTimer = 6;
      kart.boostTimer = Math.max(kart.boostTimer, 6);
      break;
    case "coconut-drop": {
      const backX = kart.x - Math.cos(kart.angle) * 52;
      const backY = kart.y - Math.sin(kart.angle) * 52;
      world.hazards.push({ x: backX, y: backY, owner: kart, armTimer: 0.7, wobble: 0 });
      break;
    }
    case "homing-buoy": {
      const target = nearestKartAhead(kart, karts);
      world.projectiles.push({
        x: kart.x + Math.cos(kart.angle) * 44,
        y: kart.y + Math.sin(kart.angle) * 44,
        angle: kart.angle, speed: 620, owner: kart, target,
        sampleIndex: kart.sampleIndex, lifeTimer: 7, bobPhase: 0,
      });
      break;
    }
    case "storm-surge": {
      for (const other of karts) {
        if (other === kart || other.progress <= kart.progress) continue;
        other.slowTimer = Math.max(other.slowTimer, 2.4);
        world.stormFlashes.push({ kart: other, timer: 0.55 });
      }
      events.push({ type: "storm-surge", kart });
      break;
    }
  }
  return true;
}

function nearestKartAhead(kart, karts) {
  let best = null, bestGap = Infinity;
  for (const other of karts) {
    const gap = other.progress - kart.progress;
    if (gap > 4 && gap < bestGap) { bestGap = gap; best = other; }
  }
  return best;
}

export function updateProjectilesAndHazards(world, karts, dt, events) {
  for (const flash of world.stormFlashes) flash.timer -= dt;
  world.stormFlashes = world.stormFlashes.filter((f) => f.timer > 0);

  for (const buoy of world.projectiles) {
    buoy.lifeTimer -= dt;
    buoy.bobPhase += dt * 9;
    // The buoy rides the racing line toward its target, so it reads early.
    const ahead = sampleAt(buoy.sampleIndex + 26);
    const aim = buoy.target && buoy.target.progress - buoy.owner.progress < 260
      ? { x: buoy.target.x, y: buoy.target.y }
      : ahead;
    const want = Math.atan2(aim.y - buoy.y, aim.x - buoy.x);
    let turn = want - buoy.angle;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    buoy.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, turn));
    buoy.x += Math.cos(buoy.angle) * buoy.speed * dt;
    buoy.y += Math.sin(buoy.angle) * buoy.speed * dt;
    buoy.sampleIndex += dt * 42;
    for (const kart of karts) {
      if (kart === buoy.owner || buoy.lifeTimer <= 0) continue;
      if (Math.hypot(kart.x - buoy.x, kart.y - buoy.y) < 40) {
        spinKartOut(kart, events, "homing-buoy");
        buoy.lifeTimer = 0;
        events.push({ type: "buoy-hit", kart, buoy });
        break;
      }
    }
  }
  world.projectiles = world.projectiles.filter((b) => b.lifeTimer > 0);

  for (const coconut of world.hazards) {
    coconut.armTimer = Math.max(0, coconut.armTimer - dt);
    coconut.wobble += dt * 3;
    if (coconut.armTimer > 0) continue;
    for (const kart of karts) {
      if (Math.hypot(kart.x - coconut.x, kart.y - coconut.y) < 38) {
        if (spinKartOut(kart, events, "coconut")) coconut.spent = true;
        else if (kart.starTimer > 0) coconut.spent = true;
        if (coconut.spent) events.push({ type: "coconut-hit", kart, coconut });
        break;
      }
    }
  }
  world.hazards = world.hazards.filter((c) => !c.spent);
}

export { CENTERLINE };
