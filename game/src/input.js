// Keyboard and mouse input: WASD/arrows drive, Shift/Space drifts,
// E/Enter (or a click on the track) uses the held item, P pauses, R restarts.

const heldKeys = new Set();
let itemUseQueued = false;
let pauseQueued = false;
let restartQueued = false;

const GAME_KEYS = new Set([
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space",
  "KeyW", "KeyA", "KeyS", "KeyD", "KeyE", "Enter", "ShiftLeft", "ShiftRight",
]);

export function attachInput(canvas) {
  window.addEventListener("keydown", (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (event.repeat) return;
    heldKeys.add(event.code);
    if (event.code === "KeyE" || event.code === "Enter") itemUseQueued = true;
    if (event.code === "KeyP" || event.code === "Escape") pauseQueued = true;
    if (event.code === "KeyR") restartQueued = true;
  });
  window.addEventListener("keyup", (event) => heldKeys.delete(event.code));
  window.addEventListener("blur", () => heldKeys.clear());
  canvas.addEventListener("pointerdown", () => { itemUseQueued = true; });
}

export function readPlayerControls() {
  const left = heldKeys.has("ArrowLeft") || heldKeys.has("KeyA");
  const right = heldKeys.has("ArrowRight") || heldKeys.has("KeyD");
  return {
    throttle: heldKeys.has("ArrowUp") || heldKeys.has("KeyW"),
    brake: heldKeys.has("ArrowDown") || heldKeys.has("KeyS"),
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: heldKeys.has("ShiftLeft") || heldKeys.has("ShiftRight") || heldKeys.has("Space"),
  };
}

export function consumeItemUse() {
  const queued = itemUseQueued;
  itemUseQueued = false;
  return queued;
}

export function consumePauseToggle() {
  const queued = pauseQueued;
  pauseQueued = false;
  return queued;
}

export function consumeRestart() {
  const queued = restartQueued;
  restartQueued = false;
  return queued;
}
