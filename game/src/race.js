// Race state: grid, countdown, laps, live positions, finish order.
// Progress is unwrapped centerline samples, so positions and laps come
// from one honest number per kart.

import { RACE_FORMAT, RACERS } from "./config.js";
import { CENTERLINE, START_SAMPLE_INDEX, gridSlotPosition, nearestSampleIndex } from "./track.js";
import { createKartState, stepKartPhysics, resolveKartBumps } from "./physics.js";
import { createItemWorld, updateItemBoxes, settleItemRoulette, updateProjectilesAndHazards } from "./items.js";
import { driveAiKart } from "./ai.js";

export const SAMPLES_PER_LAP = CENTERLINE.length;

export function createRace() {
  // The player starts 5th: close enough to see the leaders, far enough
  // that the first item row matters. Rivals fill the slots around them.
  const gridSlots = [4, 0, 1, 2, 3, 5, 6, 7];
  const karts = RACERS.map((racer, i) =>
    createKartState(racer, gridSlots[i], gridSlotPosition(gridSlots[i])));
  return {
    phase: "countdown", // countdown -> racing -> finished
    countdownTimer: RACE_FORMAT.countdownSeconds,
    raceTime: 0,
    karts,
    player: karts[0],
    world: createItemWorld(),
    finishOrder: [],
    banner: "",
    bannerTimer: 0,
    cameraShake: 0,
  };
}

export function startLineProgress() {
  return START_SAMPLE_INDEX;
}

function updateKartProgress(kart) {
  const previous = kart.sampleIndex;
  const nearest = nearestSampleIndex(kart.x, kart.y, previous);
  let delta = nearest - previous;
  if (delta > SAMPLES_PER_LAP / 2) delta -= SAMPLES_PER_LAP;
  if (delta < -SAMPLES_PER_LAP / 2) delta += SAMPLES_PER_LAP;
  // Clamp wild jumps (deep infield cuts) so progress stays earned.
  delta = Math.max(-26, Math.min(26, delta));
  kart.sampleIndex = nearest;
  kart.progress += delta;
}

export function lapOf(kart) {
  const lapsDone = Math.floor((kart.progress - START_SAMPLE_INDEX) / SAMPLES_PER_LAP);
  return Math.max(1, Math.min(RACE_FORMAT.lapsToWin, lapsDone + 1));
}

export function hasFinished(kart) {
  return kart.progress - START_SAMPLE_INDEX >= RACE_FORMAT.lapsToWin * SAMPLES_PER_LAP;
}

function rankKarts(race) {
  const sorted = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((kart, i) => { kart.position = i + 1; });
  return sorted;
}

export function stepRace(race, playerControls, dt) {
  const events = [];
  if (race.bannerTimer > 0) race.bannerTimer -= dt;
  race.cameraShake = Math.max(0, race.cameraShake - dt * 2.2);

  if (race.phase === "countdown") {
    const before = Math.ceil(race.countdownTimer - 0.6);
    race.countdownTimer -= dt;
    const after = Math.ceil(race.countdownTimer - 0.6);
    if (after !== before && after >= 1) events.push({ type: "countdown-beep", n: after });
    if (race.countdownTimer <= 0.6) {
      race.phase = "racing";
      race.banner = "GO!";
      race.bannerTimer = 0.9;
      events.push({ type: "race-go" });
    }
    return events;
  }

  race.raceTime += dt;
  for (const kart of race.karts) {
    if (kart.finished) {
      // Finished karts cruise on so the track stays alive behind the panel.
      stepKartPhysics(kart, driveAiKart(kart, race.karts, race.world, dt, events, race.raceTime), dt, events);
    } else if (kart.racer.isPlayer) {
      stepKartPhysics(kart, playerControls, dt, events);
    } else {
      const controls = driveAiKart(kart, race.karts, race.world, dt, events, race.raceTime);
      stepKartPhysics(kart, controls, dt, events);
    }
    updateKartProgress(kart);
    settleItemRoulette(kart, dt, events);
  }
  resolveKartBumps(race.karts, events);
  updateItemBoxes(race.karts, dt, events);
  updateProjectilesAndHazards(race.world, race.karts, dt, events);

  for (const kart of race.karts) {
    const lap = lapOf(kart);
    if (lap > kart.lap && !kart.finished) {
      kart.lap = lap;
      if (kart.racer.isPlayer) {
        race.banner = lap === RACE_FORMAT.lapsToWin ? "FINAL LAP!" : `LAP ${lap}!`;
        race.bannerTimer = 1.4;
        events.push({ type: "player-lap", lap });
      }
    }
    if (!kart.finished && hasFinished(kart)) {
      kart.finished = true;
      kart.finishTime = race.raceTime;
      race.finishOrder.push(kart);
      events.push({ type: "kart-finished", kart });
      if (kart.racer.isPlayer) {
        race.phase = "finished";
        events.push({ type: "player-finished", kart });
      }
    }
  }
  rankKarts(race);
  return events;
}

export function formatRaceTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(2).padStart(5, "0")}`;
}

export function ordinal(n) {
  return ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"][n - 1] ?? `${n}th`;
}
