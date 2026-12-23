// Arcade kart physics: velocity with grip, drifting that charges a boost,
// surface speed caps, spin-outs and kart-to-kart bumps.

import { KART_HANDLING as H } from "./config.js";
import { surfaceAt, BOOST_PADS } from "./track.js";

export function createKartState(racer, slot, grid) {
  return {
    racer, slot,
    x: grid.x, y: grid.y, angle: grid.angle,
    vx: 0, vy: 0, speed: 0,
    sampleIndex: grid.sampleIndex,
    progress: grid.sampleIndex, // unwrapped: laps * samples + index
    lap: 1, position: slot + 1, finished: false, finishTime: 0,
    item: null, itemRouletteTimer: 0,
    boostTimer: 0, shieldTimer: 0, starTimer: 0, slowTimer: 0,
    spinTimer: 0, spinGraceTimer: 0, spinDirection: 1,
    drifting: false, driftDirection: 0, driftCharge: 0, driftTier: 0,
    surface: "asphalt", offroadRumble: 0, boostPadCooldown: 0,
    steerVisual: 0, wheelSpin: 0,
    aiLane: [-0.45, 0.45, -0.2, 0.2, -0.45, 0.45, -0.2, 0.2][slot] ?? 0,
    aiItemTimer: 0,
  };
}

export function forwardSpeed(kart) {
  return kart.vx * Math.cos(kart.angle) + kart.vy * Math.sin(kart.angle);
}

function surfaceTopSpeed(kart) {
  let top = H.topSpeed;
  if (kart.surface === "offroad") top *= H.offroadTopSpeedFactor;
  if (kart.surface === "dirt") top *= H.dirtTopSpeedFactor;
  if (kart.boostTimer > 0 || kart.starTimer > 0) top += H.boostTopSpeedBonus;
  if (kart.slowTimer > 0) top *= 0.45;
  return top;
}

// controls: { throttle, brake, steer (-1..1), drift }
export function stepKartPhysics(kart, controls, dt, events) {
  const timers = ["boostTimer", "shieldTimer", "starTimer", "slowTimer",
    "spinGraceTimer", "boostPadCooldown"];
  for (const key of timers) kart[key] = Math.max(0, kart[key] - dt);
  kart.surface = surfaceAt(kart.x, kart.y, kart.sampleIndex);

  if (kart.spinTimer > 0) {
    // One clean spin, bleeding speed, then control returns.
    kart.spinTimer -= dt;
    kart.angle += kart.spinDirection * 11 * dt;
    kart.vx *= Math.max(0, 1 - 2.6 * dt);
    kart.vy *= Math.max(0, 1 - 2.6 * dt);
    if (kart.spinTimer <= 0) kart.spinGraceTimer = H.spinRecoveryGraceSeconds;
    integrate(kart, dt);
    return;
  }

  const speed = forwardSpeed(kart);
  const steeringAuthority = Math.min(1, Math.abs(speed) / 130) *
    (speed < -4 ? -1 : 1);
  const wantDrift = controls.drift && Math.abs(controls.steer) > 0.25 && speed > 190;

  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDirection = Math.sign(controls.steer);
    kart.driftCharge = 0;
  }
  if (kart.drifting) {
    if (!controls.drift || speed < 120) {
      releaseDriftBoost(kart, events);
    } else {
      kart.driftCharge += dt;
      kart.driftTier = kart.driftCharge > H.driftChargeSeconds * 1.9 ? 2
        : kart.driftCharge > H.driftChargeSeconds ? 1 : 0;
      kart.angle += kart.driftDirection * H.steeringRate * 0.82 * dt;
      kart.angle += controls.steer * H.steeringRate * 0.34 * dt;
    }
  }
  if (!kart.drifting) {
    kart.angle += controls.steer * H.steeringRate * steeringAuthority * dt;
  }
  kart.steerVisual += (controls.steer - kart.steerVisual) * Math.min(1, 10 * dt);

  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  const top = surfaceTopSpeed(kart);
  if (controls.throttle && speed < top) {
    const push = H.acceleration * (kart.boostTimer > 0 ? 1.7 : 1);
    kart.vx += fx * push * dt;
    kart.vy += fy * push * dt;
  }
  if (controls.brake) {
    if (speed > 24) {
      kart.vx -= fx * H.brakeDeceleration * dt;
      kart.vy -= fy * H.brakeDeceleration * dt;
    } else if (speed > -H.reverseTopSpeed) {
      kart.vx -= fx * H.acceleration * 0.55 * dt;
      kart.vy -= fy * H.acceleration * 0.55 * dt;
    }
  }

  // Grip: kill sideways velocity fast normally, slowly while drifting.
  const sideX = -fy, sideY = fx;
  const sideSpeed = kart.vx * sideX + kart.vy * sideY;
  const grip = kart.drifting ? H.gripDrifting : H.gripNormal;
  const killed = sideSpeed * Math.min(1, grip * dt);
  kart.vx -= sideX * killed;
  kart.vy -= sideY * killed;

  // Drag toward the surface cap so boosts decay and grass bites.
  const drag = kart.surface === "asphalt" ? H.dragPerSecond : H.dragPerSecond * 2.4;
  const damp = Math.max(0, 1 - drag * dt * (Math.abs(speed) > top ? 2.2 : 0.35));
  kart.vx *= damp;
  kart.vy *= damp;

  integrate(kart, dt);
  kart.speed = forwardSpeed(kart);
  kart.wheelSpin += kart.speed * dt * 0.06;
  kart.offroadRumble = kart.surface === "offroad" && Math.abs(kart.speed) > 60
    ? Math.min(1, kart.offroadRumble + 6 * dt)
    : Math.max(0, kart.offroadRumble - 6 * dt);

  checkBoostPads(kart, events);
}

function integrate(kart, dt) {
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
}

function releaseDriftBoost(kart, events) {
  if (kart.driftTier >= 2) {
    kart.boostTimer = Math.max(kart.boostTimer, H.superDriftBoostSeconds);
    events.push({ type: "drift-boost", kart, tier: 2 });
  } else if (kart.driftTier >= 1) {
    kart.boostTimer = Math.max(kart.boostTimer, H.driftBoostSeconds);
    events.push({ type: "drift-boost", kart, tier: 1 });
  }
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.driftTier = 0;
}

function checkBoostPads(kart, events) {
  if (kart.boostPadCooldown > 0 || kart.spinTimer > 0) return;
  for (const pad of BOOST_PADS) {
    if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < pad.radius) {
      kart.boostTimer = Math.max(kart.boostTimer, 1.25);
      kart.boostPadCooldown = 1.2;
      events.push({ type: "boost-pad", kart, pad });
      return;
    }
  }
}

export function spinKartOut(kart, events, cause) {
  if (kart.spinTimer > 0 || kart.spinGraceTimer > 0) return false;
  if (kart.starTimer > 0) return false;
  if (kart.shieldTimer > 0) {
    kart.shieldTimer = 0;
    events.push({ type: "shield-block", kart, cause });
    return false;
  }
  kart.spinTimer = H.spinSeconds;
  kart.spinDirection = Math.random() < 0.5 ? -1 : 1;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.driftTier = 0;
  events.push({ type: "spin-out", kart, cause });
  return true;
}

export function resolveKartBumps(karts, events) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = H.radius * 2;
      if (dist === 0 || dist >= minDist) continue;
      const push = (minDist - dist) / 2;
      const nx = dx / dist, ny = dy / dist;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (relative < 0) {
        const impulse = -relative * 0.55;
        a.vx -= nx * impulse; a.vy -= ny * impulse;
        b.vx += nx * impulse; b.vy += ny * impulse;
        events.push({ type: "kart-bump", kart: a, other: b, strength: -relative });
      }
      // A star-powered kart spins whoever it touches.
      if (a.starTimer > 0) spinKartOut(b, events, "starfish");
      if (b.starTimer > 0) spinKartOut(a, events, "starfish");
    }
  }
}
