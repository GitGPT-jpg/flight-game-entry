// Skylark Courier — configuration.
// One place for every tunable number: the world, the aircraft, the rings,
// the camera and the scoring. Nothing here touches the network or the DOM.
export const WORLD = {
  /** Half-size of the island in metres; the terrain spans -SIZE..SIZE. */
  size: 2200,
  /** Cell size of the heightfield grid in metres. */
  cell: 50,
  /** How far the camera can see, in metres. */
  viewDistance: 1100,
  /** Highest ground the noise may build, in metres. */
  maxHeight: 260,
  /** Height above which rock replaces grass. */
  rockHeight: 150,
  /** Height above which snow caps the peaks. */
  snowHeight: 205,
  /** Sea level: the river and the lake sit at this height. */
  waterLevel: 6,
};

export const RUNWAY = {
  /** Centre of the runway strip. */
  x: -900,
  z: 300,
  /** Runway heading in radians (east). */
  heading: 0,
  /** Length and width in metres. */
  length: 420,
  width: 36,
  /** Height of the flat pad. */
  height: 8,
};

export const PLANE = {
  /** Top speed at full throttle, m/s. */
  maxSpeed: 95,
  /** Cruise speed the autopilot aims for. */
  cruiseSpeed: 62,
  /** Speed below which the wing stops flying, m/s. */
  stallSpeed: 26,
  /** How fast throttle moves, per second. */
  throttleRate: 0.55,
  /** Roll authority, radians per second at full deflection. */
  rollRate: 1.9,
  /** Pitch authority, radians per second at full deflection. */
  pitchRate: 1.1,
  /** Turn rate per radian of bank, per second. */
  turnRate: 0.55,
  /** Sink when stalled, m/s. */
  stallSink: 14,
  /** Fuel burn at full throttle, percent per second. */
  fuelBurn: 0.55,
  /** Fuel the boost costs, percent per second. */
  boostBurn: 1.6,
  /** Extra speed the boost adds, m/s. */
  boostSpeed: 26,
  /** Highest the plane may climb, metres. */
  ceiling: 620,
};

export const RINGS = {
  /** How many rings make one course. */
  count: 10,
  /** Ring radius in metres. */
  radius: 26,
  /** Points for flying through a ring. */
  points: 100,
  /** Seconds added to the clock per ring. */
  timeBonus: 12,
  /** Fuel restored per ring, percent. */
  fuelBonus: 14,
};

export const GAME = {
  /** Seconds on the clock when a sortie starts. */
  startTime: 150,
  /** Points for a clean landing on the runway. */
  landingPoints: 150,
  /** Fuel restored by a landing, percent. */
  landingFuel: 60,
  /** Camera focal length in pixels at a 1280-wide canvas. */
  focal: 900,
  /** Camera distance behind the plane, metres. */
  chaseDistance: 15,
  /** Camera height above the plane, metres. */
  chaseHeight: 4.5,
};

export const COLORS = {
  skyTop: '#2f6fd0',
  skyMid: '#7fb2e8',
  horizon: '#cfe6f7',
  sun: '#fff3c4',
  grassLow: '#5d9b4a',
  grassHigh: '#7fb35a',
  rock: '#8a7f72',
  snow: '#f2f6fa',
  sand: '#d9c48f',
  water: '#3f7fc4',
  runway: '#4a4d52',
  runwayMark: '#f5f2e8',
  cloud: '#ffffff',
  ringNext: '#ffd23f',
  ringDone: '#7be495',
  ringFar: '#9fd0ff',
  hud: '#eaf6ff',
  hudDim: '#9fc4dd',
  hudWarn: '#ffb03a',
  hudBad: '#ff5a4e',
};
