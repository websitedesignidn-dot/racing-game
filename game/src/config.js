// Sunset Ridge Grand Prix — tuning constants and car definitions.
// One clear job: every number the game balances lives here, so a tweak
// never means hunting through the physics or the renderer.

export const TRACK_NAME = 'Sunset Ridge Circuit';
export const TOTAL_LAPS = 3;
export const TRACK_WIDTH = 132;
export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1800;

// Car physics, in pixels and seconds. Top speeds are in px/s; the HUD
// converts them to km/h so the numbers read like a real speedometer.
export const PHYSICS = {
  brakeForce: 900,
  reverseTop: 170,
  dragPerSecond: 0.10,
  offTrackDragPerSecond: 0.85,
  offTrackTopSpeed: 230,
  baseTurnRate: 3.0,
  turnSpeedFalloff: 700,
  driftSpeedThreshold: 330,
  driftSlip: 95,
  // The corner-speed limit the AI trusts. Kept conservative on purpose:
  // a car's turn rate washes out as speed climbs, so the speed it can
  // really hold through a bend is lower than v = sqrt(a / curvature)
  // with a generous a. 550 keeps the field on the road through the
  // hairpin instead of scrubbing along its outside edge.
  lateralAccelLimit: 550,
};

// The three cars the player can pick on the title screen. They really do
// drive differently: Falcon is fastest on the straights, Badger launches
// hardest out of the hairpin, Comet sits in the middle.
export const PLAYER_CARS = [
  {
    id: 'comet',
    name: 'Comet GT',
    color: '#ffd23f',
    trim: '#1c1c22',
    topSpeed: 565,
    accel: 330,
    grip: 1.0,
    shape: 'coupe',
    blurb: 'Balanced — quick everywhere, master of nothing',
  },
  {
    id: 'falcon',
    name: 'Falcon S',
    color: '#3fa9ff',
    trim: '#10233a',
    topSpeed: 615,
    accel: 265,
    grip: 0.92,
    shape: 'speedster',
    blurb: 'Top speed — fastest on the straights, lazy in corners',
  },
  {
    id: 'badger',
    name: 'Badger R',
    color: '#ff5a3c',
    trim: '#2a1210',
    topSpeed: 515,
    accel: 410,
    grip: 1.08,
    shape: 'hatch',
    blurb: 'Launch — rockets out of corners, tops out early',
  },
];

// The AI field. Each entry has its own colour, silhouette, skill (a
// fraction of its top speed) and a lane offset, so the field does not
// drive in a single-file train.
export const AI_DRIVERS = [
  { name: 'Vortex', color: '#a06bff', trim: '#241a3d', topSpeed: 560, accel: 320, grip: 0.98, shape: 'coupe', skill: 0.985, lane: -26 },
  { name: 'Mantis', color: '#39d97e', trim: '#0f2a1a', topSpeed: 545, accel: 345, grip: 1.02, shape: 'hatch', skill: 0.96, lane: 24 },
  { name: 'Orca', color: '#e8e8f0', trim: '#33333d', topSpeed: 570, accel: 300, grip: 0.95, shape: 'speedster', skill: 0.94, lane: -8 },
  { name: 'Ember', color: '#ff8a3c', trim: '#33180a', topSpeed: 535, accel: 360, grip: 1.0, shape: 'coupe', skill: 0.925, lane: 12 },
];

// Control points of the Sunset Ridge loop, in world coordinates. The loop
// runs clockwise: a long start straight, a fast right sweeper, a tight
// hairpin that rewards braking early, an S-section, then a downhill
// left-hander back onto the straight.
export const TRACK_CONTROL_POINTS = [
  { x: 420, y: 330 },
  { x: 950, y: 250 },
  { x: 1450, y: 290 },
  { x: 1920, y: 230 },
  { x: 2240, y: 470 },
  { x: 2150, y: 820 },
  { x: 2330, y: 1120 },
  { x: 2020, y: 1380 },
  { x: 1520, y: 1270 },
  { x: 1230, y: 1520 },
  { x: 820, y: 1470 },
  { x: 590, y: 1120 },
  { x: 300, y: 1010 },
  { x: 260, y: 620 },
];
