// Turbo Tide Kart tuning: race format, kart handling, the eight racers.
// Every number the rest of the game balances against lives here.

export const RACE_FORMAT = {
  lapsToWin: 3,
  kartCount: 8,
  countdownSeconds: 3.6,
  itemBoxRespawnSeconds: 4,
};

export const KART_HANDLING = {
  radius: 24,
  topSpeed: 430,          // world units per second on asphalt
  reverseTopSpeed: 150,
  acceleration: 340,
  brakeDeceleration: 560,
  dragPerSecond: 0.55,
  steeringRate: 2.65,     // radians per second at full lock
  gripNormal: 9.5,        // sideways velocity killed per second
  gripDrifting: 2.1,      // low grip while drifting = the slide
  driftChargeSeconds: 0.85,
  driftBoostSeconds: 0.9,
  superDriftBoostSeconds: 1.5,
  itemBoostSeconds: 1.7,
  boostTopSpeedBonus: 210,
  offroadTopSpeedFactor: 0.42,
  dirtTopSpeedFactor: 0.78,
  spinSeconds: 1.1,       // a hit spins you exactly once, then you recover
  spinRecoveryGraceSeconds: 1.6,
};

// The player plus seven rivals, each a distinct colour at a glance.
export const RACERS = [
  { name: "YOU",  body: "#00c2a8", accent: "#ffd23f", helmet: "#ffffff", isPlayer: true },
  { name: "PIP",  body: "#ff5347", accent: "#ffffff", helmet: "#ffd23f", skill: 0.965 },
  { name: "MARA", body: "#ffb52e", accent: "#7a2ea0", helmet: "#ff5347", skill: 0.985 },
  { name: "ZED",  body: "#8b46e8", accent: "#2ee6c8", helmet: "#ffffff", skill: 0.945 },
  { name: "LULU", body: "#ff6fb5", accent: "#ffffff", helmet: "#8b46e8", skill: 0.975 },
  { name: "OTTO", body: "#2f7fe0", accent: "#ffd23f", helmet: "#ff6fb5", skill: 0.955 },
  { name: "IVY",  body: "#59c93c", accent: "#ffffff", helmet: "#ffb52e", skill: 0.99 },
  { name: "REX",  body: "#f4f1e6", accent: "#ff5347", helmet: "#2f7fe0", skill: 0.935 },
];

export const WORLD = { width: 2600, height: 1520 };
