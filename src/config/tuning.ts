/**
 * Every physics and tuning value in the game lives here.
 * Units: metres, seconds, kilograms, radians. World Y points up.
 * The debug panel edits the live TUNING object; DEFAULT_TUNING never changes.
 */
export const DEFAULT_TUNING = {
  world: {
    /** Physics steps per second. Fixed, whatever the frame rate. */
    stepsPerSecond: 120,
    maxStepsPerFrame: 12,
    velocityIterations: 8,
    positionIterations: 4,
    gravity: 12,
  },
  engine: {
    /** Total drive torque, split between the wheels by rearShare. */
    torque: 440,
    rearShare: 0.6,
    topSpeed: 17,
    reverseTorque: 380,
    reverseSpeed: 7,
    brakeTorque: 900,
    /** Below this forward speed the brake pedal becomes reverse. */
    reverseBelowSpeed: 0.8,
    coastTorque: 14,
    /** Seconds for the throttle to reach full power. */
    throttleRise: 0.2,
    /** Share of drive torque left while a wheel is off the ground. */
    airSpinShare: 0.12,
  },
  chassis: {
    mass: 105,
    /** Centre of mass, relative to the chassis middle. Lower = more stable. */
    comX: 0.04,
    comY: -0.15,
    inertia: 82,
    friction: 0.35,
    bounce: 0.12,
    angularDamping: 0.25,
    linearDamping: 0.02,
  },
  wheels: {
    radius: 0.43,
    mass: 9,
    rearX: -0.98,
    frontX: 1.02,
    y: -0.52,
    bounce: 0.08,
  },
  tyres: {
    grip: 1.35,
  },
  suspension: {
    frequency: 4,
    damping: 0.7,
    /** Compression where the bump stop is fully engaged. */
    travel: 0.36,
    bumpStop: 4,
  },
  air: {
    /** Gas = nose up, brake = nose down. */
    tiltTorque: 340,
    /** Share of tilt the pedals keep while wheels touch: gas lifts the nose. */
    groundTiltShare: 0.5,
    maxSpin: 3.8,
    /** Extra tilt strength while fighting a spin, so bad bounces can be saved. */
    counterSpinBoost: 1.9,
    /** Slows leftover spin when no pedal is pressed. Forgiving, not magic. */
    restDamping: 1.1,
    /** Delay after leaving the ground before full air control. */
    blendTime: 0.25,
  },
  driver: {
    torsoMass: 5,
    headMass: 2.4,
    headRadius: 0.24,
    seatX: -0.2,
    seatY: 0.12,
    torsoLength: 0.52,
    neckLength: 0.3,
    leanStiffness: 720,
    leanDamping: 42,
    neckStiffness: 95,
    neckDamping: 5,
    leanLimit: 0.3,
    neckLimit: 0.45,
  },
  ragdoll: {
    limbMass: 0.8,
    armLength: 0.27,
    legLength: 0.33,
    limbWidth: 0.13,
    /** Kick given to the driver when the seat gives up on them. */
    launchUp: 6,
    launchForward: 2.5,
    spin: 7,
    bounce: 0.45,
    friction: 0.45,
    helmetPop: 4,
    /** Slow motion right after the crash. */
    slowMotion: 0.4,
    slowTime: 0.6,
  },
  fuel: {
    capacity: 100,
    /** Tank used per second: always, and extra while on the gas. */
    idleDrain: 1.4,
    gasDrain: 3,
    /** Share of the tank one can puts back. */
    canRefill: 1,
    firstCan: 120,
    canGapStart: 135,
    canGapEnd: 330,
    canGapDistance: 1800,
    canJitter: 0.1,
    canHeight: 0.75,
    /** Sideways reach. Height is ignored: jumping over a can still collects it. */
    reach: 2,
    warnBelow: 0.25,
    /** The run ends after being empty and slower than this for a moment. */
    stopSpeed: 0.4,
    stopTime: 0.9,
    /** With an empty tank, brake after this long without getting any further. */
    giveUpTime: 1.2,
  },
  coins: {
    reach: 1.7,
  },
  pickups: {
    spawnAhead: 60,
    keepBehind: 40,
  },
  terrain: {
    sampleStep: 0.4,
    chunkLength: 24,
    chunksAhead: 3,
    chunksBehind: 1,
    flatStart: 14,
    fadeIn: 18,
    /** Steepest slope (rise/run) at the start and far out. A hard guarantee. */
    maxSlopeStart: 0.46,
    maxSlopeEnd: 0.85,
    /** Distance over which difficulty rises by about 63%. */
    difficultyDistance: 900,
    hillLength: 27,
    hillWeight: 0.95,
    rollLength: 11,
    rollWeight: 0.95,
    bumpLength: 5,
    bumpWeightStart: 0.12,
    bumpWeightEnd: 0.55,
    backWallAt: -14,
  },
  camera: {
    /** World height visible on screen. */
    viewHeight: 10.5,
    /** Narrow windows zoom out until at least this much road is visible. */
    minViewWidth: 17,
    zoomOutAtSpeed: 3.6,
    lookAhead: 0.14,
    maxLookAhead: 2,
    /** Tilts the view towards the road ahead, so landings are always visible. */
    groundLookDistance: 13,
    groundLookShare: 0.62,
    maxGroundLook: 4.8,
    /** Where the car sits: 0 = left edge, 1 = right edge. */
    carScreenX: 0.36,
    carScreenY: 0.52,
    followSpeed: 6,
    zoomSpeed: 1.6,
    leadSpeed: 1.8,
    tiltSpeed: 3.8,
  },
};

export type Tuning = typeof DEFAULT_TUNING;

export function cloneTuning(t: Tuning = DEFAULT_TUNING): Tuning {
  return structuredClone(t);
}

/** The live values used by the running game. */
export const TUNING: Tuning = cloneTuning();
