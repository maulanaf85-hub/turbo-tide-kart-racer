// Rival drivers: each follows the racing line with its own lane offset,
// brakes for hairpins, drifts the long corners, dodges coconuts and
// spends items — a little rubber-banding keeps the pack honest.

import { sampleAt, TRACK_HALF_WIDTH } from "./track.js";
import { useHeldItem } from "./items.js";

function angleDifference(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function curvatureAhead(sampleIndex) {
  const here = sampleAt(sampleIndex).angle;
  const ahead = sampleAt(sampleIndex + 34).angle;
  return Math.abs(angleDifference(ahead, here));
}

// Returns the same controls shape the player's keyboard produces.
export function driveAiKart(kart, karts, world, dt, events, raceTime) {
  const skill = kart.racer.skill ?? 0.96;
  // Each rival weaves gently inside its own preferred lane.
  kart.aiLane += Math.sin(raceTime * 0.35 + kart.slot * 1.7) * dt * 0.05;
  kart.aiLane = Math.max(-0.7, Math.min(0.7, kart.aiLane));

  const lookAhead = 30 + Math.abs(kart.speed) * 0.055;
  const target = sampleAt(kart.sampleIndex + lookAhead);
  let targetX = target.x - target.dirY * kart.aiLane * TRACK_HALF_WIDTH;
  let targetY = target.y + target.dirX * kart.aiLane * TRACK_HALF_WIDTH;

  // Steer around dropped coconuts sitting on the line.
  for (const coconut of world.hazards) {
    const dx = coconut.x - kart.x, dy = coconut.y - kart.y;
    const dist = Math.hypot(dx, dy);
    const aheadness = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    if (dist < 150 && aheadness > 0) {
      const side = Math.sign(dx * -Math.sin(kart.angle) + dy * Math.cos(kart.angle)) || 1;
      targetX += -Math.sin(kart.angle) * -side * 90;
      targetY += Math.cos(kart.angle) * -side * 90;
    }
  }

  const wantAngle = Math.atan2(targetY - kart.y, targetX - kart.x);
  const steerError = angleDifference(wantAngle, kart.angle);
  const steer = Math.max(-1, Math.min(1, steerError * 2.1));

  const bend = curvatureAhead(kart.sampleIndex);
  let targetSpeed = 430 * skill * (bend > 1.15 ? 0.52 : bend > 0.7 ? 0.72 : 1);
  // Gentle rubber-banding: far behind the player speeds up a touch,
  // far ahead eases off, so items and lines still decide the race.
  const player = karts[0];
  const gap = kart.progress - player.progress;
  if (gap < -260) targetSpeed *= 1.07;
  if (gap > 320) targetSpeed *= 0.94;

  const controls = {
    throttle: kart.speed < targetSpeed,
    brake: kart.speed > targetSpeed + 95,
    steer,
    drift: bend > 0.55 && bend < 1.5 && kart.speed > 270 && Math.abs(steer) > 0.45,
  };

  // Spend items with a human-ish delay; hold the shield until threatened.
  if (kart.item) {
    kart.aiItemTimer -= dt;
    const threatened = world.projectiles.some((b) => b.target === kart);
    if (kart.aiItemTimer <= 0 || (kart.item === "bubble-shield" && threatened)) {
      useHeldItem(kart, karts, world, events);
      kart.aiItemTimer = 1.5 + Math.random() * 2.5;
    }
  } else {
    kart.aiItemTimer = Math.max(kart.aiItemTimer, 0.8 + Math.random() * 1.6);
  }
  return controls;
}
