import parts from './parts.json';

/** Something a car can lose: its middle and size, in metres from the chassis middle. */
export interface PartSpec { name: string; x: number; y: number; w: number; h: number }

/** What each car can lose. The art writes parts.json, so the numbers always fit the pictures. */
export const PARTS: Readonly<Record<string, readonly PartSpec[]>> = Object.fromEntries(Object.entries(parts).map(([car, list]) => [car, Object.entries(list).map(([name, [x, y, w, h]]) => ({ name, x, y, w, h }))])) as Record<string, PartSpec[]>;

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
    coastTorque: 10,
    /** Seconds for the throttle to reach full power. */
    throttleRise: 0.14,
    /** Share of drive torque left while a wheel is off the ground. */
    airSpinShare: 0.12,
  },
  chassis: {
    /** Collision outline, metres from the chassis middle. Convex, 8 points at most. */
    outline: [[-1.4, -0.2], [-1.2, -0.34], [1.25, -0.34], [1.5, -0.15], [1.42, 0.12], [0.75, 0.24], [-1.35, 0.26]],
    /** The same without the roof, for cars that have one to lose. Empty = nothing to lose. */
    open: [] as number[][],
    /** What can fall off. */
    parts: PARTS.banger!,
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
    /** Bounces per second. Low = soft and wallowy. */
    frequency: 3.0,
    damping: 0.62,
    /** Compression where the bump stop is fully engaged. */
    travel: 0.34,
    bumpStop: 9,
  },
  air: {
    /** Gas = nose up, brake = nose down. */
    tiltTorque: 460,
    /** Share of tilt the pedals keep while wheels touch: gas lifts the nose. */
    groundTiltShare: 0.37,
    maxSpin: 4.4,
    /** Extra tilt strength while fighting a spin, so bad bounces can be saved. */
    counterSpinBoost: 2.1,
    /** Slows leftover spin when no pedal is pressed. Forgiving, not magic. */
    restDamping: 1.7,
    /** Delay after leaving the ground before full air control. */
    blendTime: 0.08,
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
    /** Seconds to enjoy the crash before the game over card. */
    showTime: 1.7,
  },
  /** A closed roof. It stays put until the car lands on it, which is a wreck like any other. */
  roof: {
    /** Touching the road higher up than this, from the chassis middle, is landing on the roof. */
    from: 0.4,
    mass: 9,
    /** How it leaves: speed up and backwards, and spin. */
    popUp: 4.6,
    popBack: 1.6,
    popSpin: 5,
  },
  /** Soft bodywork: dents that stay, and a wobble that does not. Lengths in metres. */
  body: {
    /** A hit harder than this, in m/s, leaves a dent this deep per extra m/s, up to a limit. */
    dentFrom: 0.35,
    dentPerSpeed: 0.06,
    dentMax: 0.17,
    /** How wide a dent spreads, and how many are kept apart. */
    dentSize: 0.42,
    dentCount: 8,
    /** Swings per second, how fast they die, how much a jolt sets off, and the most the body may lean or squash per metre of height. */
    wobbleRate: 3.4,
    wobbleDamping: 0.22,
    wobbleGain: 0.35,
    wobbleMax: 0.11,
    /** Height where the bodywork is bolted down. */
    sill: -0.3,
  },
  /** Knocks are measured in m/s: how much a hit changes the car's speed. */
  damage: {
    /** Softer than this is just driving. */
    minHit: 0.5,
    /** How far from the hit things still suffer, in metres. */
    reach: 1.5,
    /** Springs squeezed past this share of their travel pass on this share of the blow. */
    landingFrom: 0.6,
    landing: 0.8,
    /** Knocks before a part hangs by its last bolt, and before that goes too. */
    looseAfter: 0.9,
    dropAfter: 2.6,
    /** Seconds a part can hang before it falls off by itself. */
    hangTime: 3.5,
    hangAngle: 1.5,
    boltTorque: 1.5,
    /** Pull, in newtons, that snaps the last bolt. */
    boltHolds: 500,
    partMass: 2.5,
    partFriction: 0.3,
    popUp: 1.8,
    popOut: 0.8,
    popSpin: 4,
    /** Metres behind the car where lost parts stop being simulated. */
    forget: 40,
    engineX: 1,
    engineY: 0.1,
    /** Knocks the engine takes before it is as bad as it gets, and how much it minds hits elsewhere. */
    engineLasts: 4.5,
    engineAnywhere: 0.25,
    /** Engine damage where the smoke starts, where it turns black, and where it burns. */
    smokeFrom: 0.2,
    blackFrom: 0.55,
    fireFrom: 0.9,
    engineWrecked: 0.7,
  },
  stranded: {
    /** Lying on its back, side or tail and slower than this, a car is not getting up again. */
    speed: 0.4,
    /** Seconds of that before it counts as a wreck. */
    time: 2,
  },
  fuel: {
    capacity: 100,
    /** Tank used per second: always, and extra while on the gas. */
    idleDrain: 1,
    gasDrain: 2.1,
    /** Share of the tank one can puts back. */
    canRefill: 1,
    firstCan: 120,
    canGapStart: 135,
    canGapEnd: 340,
    canGapDistance: 1800,
    canJitter: 0.1,
    canHeight: 0.75,
    /** Size of a can. The car has to touch it, so jumping over one misses it. */
    radius: 0.42,
    /** A can may move this far either way to a spot where cars have their wheels down. */
    settle: 18,
    warnBelow: 0.25,
    /** The run ends after being empty and slower than this for a moment. */
    stopSpeed: 0.4,
    stopTime: 0.9,
    /** With an empty tank, brake after this long without getting any further. */
    giveUpTime: 1.2,
  },
  coins: {
    /** Size of a coin. The car has to touch it. */
    radius: 0.32,
    firstGroup: 24,
    groupGap: 36,
    groupJitter: 0.35,
    perGroup: 6,
    spacing: 1.3,
    height: 0.95,
    /** Groups over a crest arc this much higher, to reward a jump. */
    arcHeight: 1.5,
    /** How far the road has to fall away over a group for it to count as a crest. */
    arcCrest: 0.45,
    value: 5,
    /** Coins gain another step of value each time you get this much further. */
    valueStepDistance: 500,
  },
  stunts: {
    flipCoins: 50,
    /** Missing up to this much rotation still counts as a full flip. */
    flipTolerance: 0.9,
    airMin: 1,
    airCoinsPerSecond: 15,
    /** Time on the wheels before a landing counts as clean. */
    landTime: 0.15,
    /** Both wheels down within this many seconds of each other, after at least this long in the air. */
    perfectTime: 0.06,
    perfectAir: 0.6,
    perfectCoins: 15,
    /** Driving on the back wheel: how high the nose must be, how fast, and for how long. */
    wheelieLift: 0.22,
    wheelieSpeed: 2,
    wheelieMin: 0.8,
    wheelieCoinsPerSecond: 12,
    /** Upside down with less than this between the driver and the road, and still landing it. */
    closeGap: 0.55,
    closeCoins: 40,
    /** Each trick within this many seconds of the last pays one more time over, up to a limit. */
    /** All the way round a loop. */
    loopCoins: 60,
    comboTime: 6,
    comboMax: 5,
  },
  /** How much of the nitro tank tricks and coins fill: per flip, landing or shave, per second, and per coin. */
  charge: { loop: 0.3, cop: 0.3, escape: 0.2, flip: 0.35, perfect: 0.12, close: 0.2, air: 0.1, wheelie: 0.14, coin: 0.006 },
  /** Goals for each job, one after the other, and what finishing the first, second... of a kind pays. */
  jobs: {
    distance: [150, 300, 500, 800, 1200, 1800, 2500],
    perfect: [3, 8, 15, 25, 40],
    flips: [1, 4, 8, 15, 25],
    air: [1.5, 2, 2.5, 3],
    coins: [30, 80, 160, 300],
    wheelie: [1, 1.5, 2, 3],
    total: [800, 2000, 4000, 8000],
    combo: [2, 3, 4, 5, 6],
    cans: [2, 3, 4, 6, 8],
    close: [1, 2, 4, 8],
    cops: [1, 3, 6, 12],
    escapes: [1, 3, 6, 12],
    pay: [100, 200, 350, 550, 800, 1200],
  },
  /** A police chase. Distances in metres, times in seconds. */
  chase: {
    /** Until the first car turns up, and until the next once one has gone. A second joins from `secondFrom` metres. */
    firstAfter: 3,
    nextAfter: 6,
    secondFrom: 350,
    /** How far back they arrive, how far behind they give up, and how far back a wreck is cleared away. */
    behind: 19,
    leash: 42,
    /** The road starts at a wall. No police car is put further left than this. */
    firstRoad: -11,
    forgetWreck: 40,
    /** Road kept behind the player for them to drive on, in chunks. */
    chunksBehind: 2,
    /** Give up after being stuck this long; the next car then comes this soon. */
    stuckFor: 5,
    lostFor: 2.5,
    /** Nearer to the bumper than `reach` for `bustTime` seconds is busted. It wears off in `easeTime`. */
    reach: 2.6,
    bustTime: 3.6,
    easeTime: 2.4,
    /** Shaking them off after being this nearly caught is worth coins. */
    scare: 0.35,
    /** How boldly they take hazards: 1 is careful. Grows with every kilometre, and when far behind. */
    nerve: 0.95,
    nervePerKm: 0.35,
    nerveMost: 1.45,
    nerveBehind: 0.3,
    farBehind: 14,
    /** Cruising speed in m/s, and what every kilometre adds. */
    pace: 7.6,
    pacePerKm: 4,
    /** Their pull and top speed compared with the player's car, and the most extra pull they get to match it. */
    edge: 1.1,
    morePull: 1.5,
    braking: 5,
    spacing: 0.7,
    /** At first they only follow: this much further back, until `shyFor` metres. Unless the player dawdles below `slow` m/s. */
    shy: 5,
    shyFor: 260,
    slow: 2.5,
    /** Bumps from behind: how near, how often, and how hard in m/s. Only dents, never a shove. */
    ramGap: 1,
    ramEvery: 1.2,
    ramLeast: 0.7,
    ramMost: 1.9,
    /** What a coin is worth with the police watching, and the pay for losing them, in coins of the map. */
    coinPay: 2,
    wreckPay: 12,
    escapePay: 8,
    /** Seconds to enjoy being caught before the report. */
    showTime: 1.1,
  },
  /** Medals for distance, on every map, and what they pay. */
  medals: { at: [500, 1000, 2000], pay: [200, 500, 1200] },
  /** The daily dare: how far each prize is, third first, what it pays, and how it is set up. */
  dare: {
    at: [250, 600, 1200],
    pay: [500, 1500, 4000],
    /** More pay for every day in a row, up to this many. */
    streakPay: 0.1,
    streakMost: 10,
    /** Upgrades the borrowed car comes with. */
    level: 4,
    nitro: 3,
    /** What the twists do: worth of coins, share of gravity, and nitro. */
    richCoins: 3,
    floatyGravity: 0.78,
    rocketNitro: 8,
    /** How dark a night drive is, and how far around the car and ahead of it there is light, in metres. */
    darkness: 0.84,
    glow: 7,
    beam: 24,
  },
  /** The see-through car that drives a road the way it was driven before. */
  ghost: {
    /** Seconds between remembered places, and how many are kept. */
    every: 0.1,
    most: 3000,
    alpha: 0.58,
    /** Within this many metres of the player it fades, down to this share. */
    near: 5,
    faint: 0.45,
  },
  /** Numbers the gadgets share. What each one does, by level, is in GIZMOS. */
  gizmos: {
    slots: 3,
    /** Copies needed for each level. */
    copies: [1, 2, 4, 7, 11],
    /** The glider and the ironing board work fully at this speed, in m/s. */
    fullSpeed: 13,
    /** The mattress works this close to the road, in metres, and brakes this hard, in m/s per second. */
    mattressFrom: 2.2,
    mattressBrake: 70,
    /** The compass: how it turns towards the road, and how it stops turning. */
    compassPull: 9,
    compassCalm: 5,
    /** Seconds between two boings, and before a boing counts as one. */
    boingRest: 3.5,
    /** Undo: puts the car back where it was fine this many seconds ago, and cannot crash again for a moment. */
    undoBack: 1.2,
    undoSafe: 1,
    undoDrop: 0.35,
    magnetPull: 14,
  },
  /** Upgrades and the boost kit follow the price of the car they are for: times (price / ordinary) ^ rise, and never less than `least`. */
  workshop: {
    ordinary: 4000,
    rise: 0.45,
    least: 0.5,
  },
  upgrades: {
    maxLevel: 8,
    baseCost: 150,
    costGrowth: 1.6,
    /** Improvement per level, as a share of the stock value. */
    engineTorque: 0.08,
    engineTopSpeed: 0.045,
    suspensionStiffness: 0.03,
    suspensionDamping: 0.09,
    suspensionBalance: 0.05,
    tyreGrip: 0.06,
    tyreBraking: 0.02,
    tankCapacity: 0.15,
  },
  /** Hill-climb style extras: bought per car, unlike the four upgrades above. */
  boosts: {
    maxLevel: 10,
    baseCost: 300,
    costGrowth: 1.5,
    /** Magnet: how far it reaches, and how fast it pulls coins in, per level (metres, metres per second). */
    magnetRadius: 1.5,
    magnetPull: 11,
    /** Nitro is a rocket out of the back, not a stronger engine. A kick in m/s, then a push in m/s per second, wherever the nose points and with or without road. */
    nitroKick: 2.2,
    nitroKickPerLevel: 0.13,
    nitroPush: 8,
    nitroPushPerLevel: 0.6,
    /** The push fades to nothing between these shares of the car's top speed, and the extra speed wears off over this many seconds. */
    nitroFadeFrom: 1.15,
    nitroFadeTo: 1.9,
    nitroGlide: 1.6,
    /** Seconds per burst, charge burnt and refilled per second. */
    nitroBaseTime: 0.8,
    nitroTime: 0.12,
    nitroBurn: 0.4,
    nitroRefill: 0.03,
    /** Extra share of air-time coins, and of every coin picked up, per level. */
    airTime: 0.15,
    coinBonus: 0.08,
    /** Share of every knock the roll cage soaks up, per level. */
    armour: 0.06,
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
    maxSlopeEnd: 0.72,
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
  hazards: {
    route: 'country' as string,
    /** 1 = normal. 0 = none. Higher packs them closer together. */
    density: 1,
    first: 34,
    /** Plain road between hazards, at the start and far out. */
    gapStart: 15,
    gapEnd: 7,
    gapJitter: 0.35,
    /** Distance over which they get about 63% of the way to their worst. */
    growDistance: 480,
    /** Steepest any road hazard may make the road. Bridges have solid decks, so ravines may be steeper. */
    maxSlope: 0.62,
    /** Mini hills in a row. Slow down or get bucked off. */
    whoopLength: 3.2,
    whoopSlopeStart: 0.45,
    whoopSlopeEnd: 0.62,
    ditchLength: 5.2,
    ditchSlopeStart: 0.45,
    ditchSlopeEnd: 0.62,
    kickerLength: 9.6,
    kickerSlopeStart: 0.4,
    kickerSlopeEnd: 0.6,
    stepLength: 3.6,
    stepSlope: 0.6,
    plankLength: 0.8,
    plankThickness: 0.12,
    plankMass: 22,
    /** How far an empty bridge hangs, as a share of its length. */
    bridgeSag: 0.06,
    ravineDepth: 3.4,
    ravineSlope: 1.9,
    seesawLength: 7.2,
    seesawHeight: 0.8,
    seesawMass: 70,
    logRadius: 0.27,
    logMass: 26,
    crateSize: 0.7,
    crateMass: 9,
    /** Loose things smash when hit this hard, or after being shoved around for this long. */
    smashSpeed: 3,
    smashAfter: 0.4,
    rockGap: 3.4,
    rockHeightStart: 0.2,
    rockHeightEnd: 0.26,
    /** Missing road. How wide, near the start and far out, how much lower the far side is, and how the edge tips a car up. */
    gapWidthStart: 2.4,
    gapWidthEnd: 4.4,
    gapDrop: 1,
    gapLip: 0.2,
    gapDepth: 14,
    /** This far below the edge there is no way back. */
    gapFatal: 2.2,
    /** A loop, and the booster in front of it: how hard it pushes, and up to what speed. */
    loopRadius: 3.2,
    boostPush: 26,
    boostSpeed: 17.5,
    boostLength: 8,
    /** Upward speed a spring gives, and how much of a spin it takes away. */
    springUp: 7.4,
    springSteady: 0.7,
    /** Rising air or bubbles: how hard they lift, in shares of gravity, and up to what height. */
    ventLift: 1.75,
    ventHeight: 4.5,
    /** Push of a current, in m/s per second. */
    currentPush: 6,
    dominoHeight: 1.5,
    dominoWidth: 0.24,
    dominoGap: 0.95,
    dominoMass: 3.5,
  },
  /** Loudness, 0 to 1, and when things are heard. */
  sound: {
    master: 0.8,
    engine: 0.42,
    effects: 0.8,
    road: 0.5,
    /** Tyres sliding faster than this, in m/s, are heard. */
    slipFrom: 1.6,
    lowFuelEvery: 1.3,
  },
  /** What the car and the map sound like. */
  voice: {
    cylinders: 4,
    /** Exhaust strokes per second, idling and flat out. */
    idle: 27,
    top: 195,
    /** Pitch of the exhaust, in Hz at 60 strokes a second. */
    boom: 132,
    /** How uneven, sharp and breathy it is. */
    lumpy: 0.32,
    bark: 0.28,
    hiss: 0.16,
    /** How much opening the throttle brightens it, in Hz. */
    bright: 1900,
    /** How often the engine drops back and climbs again on the way to top speed. */
    gears: 4,
    /** 1 = built from layers for every engine speed, with and without gas. Richer, and slower to make. */
    layered: 1,
    /** Loudness of the turbo: its whistle, and the sneeze when the gas is let go. 0 = has none. */
    turbo: 0,
    /** Bangs per second from the exhaust off the gas, and seconds they go on for. */
    antiLag: 0,
    antiLagFor: 1.5,
    /** Loudness of the bangs. */
    antiLagBang: 0.3,
    jingle: 0,
    /** Tyres on this ground: 1 = squeal, 0 = crunch. */
    squeal: 1,
    /** Loudness of the wind. The moon has none. */
    air: 1,
    /** Where the exhaust ends and its flames start, from the chassis middle. */
    exhaustX: -1.75,
    exhaustY: -0.27,
  },
  camera: {
    /** Seconds into a crash when the photo for the report is taken. */
    photoAfter: 0.3,
    /** How much a hard knock shakes the picture, in metres per m/s, and how fast it settles. */
    shake: 0.022,
    maxShake: 0.12,
    /** While nitro burns the car runs ahead by this share of the screen, and the view widens by this many metres. */
    rushAhead: 0.09,
    rushZoom: 1.1,
    rushJolt: 9,
    shakeSettle: 7,
    /** World height visible on screen when parked. Smaller = closer. */
    viewHeight: 8.2,
    /** Narrow windows zoom out until at least this much road is visible. */
    minViewWidth: 15,
    zoomOutAtSpeed: 2.6,
    lookAhead: 0.12,
    maxLookAhead: 1.8,
    /** Road that must always be in view: a base distance plus some per m/s. */
    roadLook: 5,
    roadLookPerSpeed: 0.55,
    /** Space kept between the screen edge and the road, and around the car. */
    roadMargin: 0.9,
    /** More of the same at the bottom, as a share of the screen, where the dashboard is. */
    dashboard: 0.13,
    carMargin: 1.9,
    /** Where the car sits: 0 = left or top, 1 = right or bottom. */
    carScreenX: 0.36,
    carScreenY: 0.54,
    /** The same with the police near, and how fast it gets there. The road ahead stays in view. */
    chasedScreenX: 0.52,
    placeSpeed: 1.6,
    followSpeed: 6,
    zoomOutSpeed: 4,
    zoomInSpeed: 1,
    leadSpeed: 1.8,
  },
};

export type Tuning = typeof DEFAULT_TUNING;

export function cloneTuning(t: Tuning = DEFAULT_TUNING): Tuning {
  return structuredClone(t);
}

/** The live values used by the running game. */
export const TUNING: Tuning = cloneTuning();

type Numbers<T> = { [K in keyof T as T[K] extends number ? K : never]?: number };
type Patch = { [G in keyof Tuning]?: Numbers<Tuning[G]> };

/** How a car or map differs from the base values above. */
export interface Variant {
  /** Coins to unlock. 0 = owned from the start. */
  price: number;
  /** Replaces base values. */
  set?: Patch;
  /** Multiplies base values, so base edits in the debug panel still carry through. */
  scale?: Patch;
}

export const CARS = {
  /** The stock all-rounder: exactly the base values. */
  banger: { price: 0 },
  /** Light and twitchy with tiny wheels. Flips easily, on purpose or not. */
  trolley: {
    price: 1200,
    outline: [[-0.95, -0.1], [-0.8, -0.24], [0.8, -0.24], [1.12, 0.42], [-1.05, 0.5]],
    set: {
      chassis: { mass: 66, inertia: 46, comX: 0.02, comY: -0.2 },
      wheels: { radius: 0.3, mass: 5, rearX: -0.74, frontX: 0.76, y: -0.5 },
      suspension: { travel: 0.26, frequency: 4, damping: 0.7, bumpStop: 4 },
      damage: { engineX: -0.9, engineY: 0.0 },
      voice: { cylinders: 1, idle: 23, top: 125, boom: 175, lumpy: 0.48, bark: 0.75, hiss: 0.32, bright: 3600, layered: 1, gears: 3, exhaustX: -1.62, exhaustY: 0.02 },
      driver: { seatX: -0.2, seatY: 0.1 },
    },
    scale: { engine: { torque: 0.48, reverseTorque: 0.46, brakeTorque: 0.36, topSpeed: 1.06, coastTorque: 0.4 }, air: { tiltTorque: 0.6, maxSpin: 1.15 }, fuel: { gasDrain: 0.95 } },
  },
  /** Huge soft wheels that climb anything, slowly. */
  bathtub: {
    price: 4000,
    outline: [[-1.0, -0.36], [0.95, -0.36], [1.3, -0.1], [1.42, 0.28], [-1.5, 0.34], [-1.35, -0.1]],
    set: {
      chassis: { mass: 145, inertia: 125, comX: 0.02, comY: -0.32 },
      wheels: { radius: 0.66, mass: 17, rearX: -1.08, frontX: 1.1, y: -0.62, bounce: 0.2 },
      suspension: { travel: 0.46, frequency: 2.7 },
      damage: { landingFrom: 0.28, engineX: -0.95, engineY: 0.3 },
      voice: { cylinders: 2, idle: 18, top: 100, boom: 92, lumpy: 0.85, bark: 0.52, hiss: 0.18, bright: 1300, layered: 1, gears: 3, exhaustX: -1.45, exhaustY: -0.02 },
      driver: { seatX: -0.25, seatY: 0.04 },
    },
    scale: { engine: { torque: 2.45, reverseTorque: 2.2, brakeTorque: 2.1, topSpeed: 0.9, coastTorque: 2 }, tyres: { grip: 1.15 }, air: { tiltTorque: 1.9 }, fuel: { gasDrain: 1.06 } },
  },
  /** Quick and tidy, and the first car that punishes a heavy foot. */
  roadster: {
    price: 6500,
    outline: [[-1.5, -0.2], [-1.3, -0.27], [1.4, -0.27], [1.64, -0.13], [1.3, 0.12], [0.5, 0.24], [-1.3, 0.26], [-1.58, 0.08]],
    set: {
      chassis: { mass: 112, inertia: 92, comX: 0.06, comY: -0.24 },
      wheels: { radius: 0.42, mass: 10, rearX: -1, frontX: 1.04, y: -0.44 },
      damage: { engineX: 1.15, engineY: 0.12 },
      voice: { cylinders: 8, idle: 48, top: 420, boom: 76, lumpy: 0.55, bark: 0.65, hiss: 0.12, bright: 2400, layered: 1, gears: 4, exhaustX: -1.95, exhaustY: -0.38 },
      driver: { seatX: -0.3, seatY: 0.04 },
    },
    scale: { engine: { torque: 1.24, reverseTorque: 1.15, brakeTorque: 1.3, topSpeed: 1.2, coastTorque: 1.1 }, tyres: { grip: 1.12 }, air: { tiltTorque: 1.12 }, fuel: { capacity: 1.05, gasDrain: 1.1 } },
  },
  /** Heavy, tall and quick. A big tank, and a lot to go wrong. */
  icecream: {
    price: 9000,
    outline: [[-1.5, -0.3], [1.45, -0.3], [1.62, -0.05], [1.25, 0.34], [0.9, 0.94], [-1.5, 0.98]],
    set: {
      chassis: { mass: 165, inertia: 150, comX: 0.05, comY: -0.24 },
      wheels: { radius: 0.42, mass: 13, rearX: -1.02, frontX: 1.04, y: -0.5 },
      damage: { engineX: 1.25, engineY: 0.15 },
      voice: { cylinders: 4, idle: 25, top: 140, boom: 105, lumpy: 0.65, bark: 0.12, hiss: 0.36, bright: 900, layered: 1, jingle: 1, exhaustX: -1.72, exhaustY: -0.3 },
      driver: { seatX: -0.05, seatY: 0.7 },
    },
    scale: { engine: { torque: 1.72, reverseTorque: 1.5, brakeTorque: 1.5, topSpeed: 1.16, coastTorque: 1.5 }, air: { tiltTorque: 1.95 }, fuel: { capacity: 1.25, gasDrain: 1.05 } },
  },
  /** Low, sharp and very fast. Great brakes, and it needs them. */
  shark: {
    price: 14000,
    outline: [[-1.55, -0.18], [-1.35, -0.25], [1.32, -0.25], [1.66, -0.1], [1.56, -0.02], [0.55, 0.24], [-1.5, 0.34], [-1.62, 0.2]],
    set: {
      chassis: { mass: 124, inertia: 108, comX: 0.06, comY: -0.28 },
      wheels: { radius: 0.42, mass: 11, rearX: -1.02, frontX: 1.06, y: -0.44 },
      damage: { engineX: -1.25, engineY: 0.35 },
      voice: { cylinders: 12, idle: 90, top: 780, boom: 145, lumpy: 0.04, bark: 0.72, hiss: 0.08, bright: 4600, layered: 1, gears: 6, exhaustX: -1.95, exhaustY: -0.3 },
      driver: { seatX: -0.22, seatY: 0 },
    },
    scale: { engine: { torque: 1.5, reverseTorque: 1.3, brakeTorque: 1.6, topSpeed: 1.36, coastTorque: 1.2 }, tyres: { grip: 1.24 }, air: { tiltTorque: 1.35 }, fuel: { capacity: 1.12, gasDrain: 1.15 } },
  },
  /** A rally saloon. The only one with a roof. */
  evader: {
    price: 25000,
    outline: [[-1.71, 0.02], [-1.5, -0.08], [1.5, -0.08], [1.78, 0.05], [1.68, 0.145], [0.41, 0.67], [-0.51, 0.67], [-1.71, 0.26]],
    open: [[-1.71, 0.02], [-1.5, -0.08], [1.5, -0.08], [1.78, 0.05], [1.68, 0.145], [0.95, 0.24], [-1.28, 0.28], [-1.71, 0.22]],
    set: {
      chassis: { mass: 130, inertia: 130, comX: 0.06, comY: -0.24 },
      wheels: { radius: 0.36, mass: 11, rearX: -1.17, frontX: 1.197, y: -0.36 },
      damage: { engineX: 1.2, engineY: 0.15 },
      voice: { cylinders: 6, idle: 46, top: 385, boom: 105, lumpy: 0.1, bark: 0.5, hiss: 0.22, bright: 2600, layered: 1, gears: 6, turbo: 0.55, antiLag: 5, antiLagFor: 1, exhaustX: -1.97, exhaustY: -0.48 },
      driver: { seatX: 0.24, seatY: -0.36, neckLength: 0.24, headRadius: 0.21, neckLimit: 0.2, leanLimit: 0.15 },
    },
    scale: { engine: { torque: 1.8, reverseTorque: 1.35, brakeTorque: 1.5, topSpeed: 1.5, coastTorque: 1.2 }, tyres: { grip: 1.36 }, air: { tiltTorque: 1.75 }, fuel: { capacity: 1.25, gasDrain: 1.2 } },
  },
  /** A sturdy green truck: more pull, bigger wheels, no hurry. */
  truck: {
    price: 1800,
    outline: [[-1.45, -0.2], [-1.25, -0.36], [1.3, -0.36], [1.55, -0.16], [1.46, 0.14], [0.78, 0.26], [-1.47, 0.52]],
    set: {
      chassis: { mass: 128, inertia: 105, comX: 0.04, comY: -0.16 },
      wheels: { radius: 0.47, mass: 12, rearX: -1, frontX: 1.04, y: -0.56 },
      suspension: { travel: 0.34, frequency: 2.9, damping: 0.55, bumpStop: 8 },
      damage: { engineX: 1.05, engineY: 0.15 },
      voice: { cylinders: 6, idle: 30, top: 150, boom: 68, lumpy: 0.7, bark: 0.32, hiss: 0.4, bright: 1100, layered: 1, gears: 3 },
      driver: { seatX: -0.2, seatY: 0.12 },
    },
    scale: { engine: { torque: 1.46, reverseTorque: 1.3, brakeTorque: 1.15, topSpeed: 0.9, coastTorque: 1.3 }, tyres: { grip: 1.12 }, air: { tiltTorque: 1.25 }, fuel: { capacity: 1.18, gasDrain: 1.08 } },
  },
  /** A motorised drinks cooler: heavy, thirsty, surprisingly quick. */
  van: {
    price: 5600,
    outline: [[-1.55, -0.3], [1.48, -0.3], [1.66, -0.05], [1.28, 0.34], [0.92, 0.96], [-1.45, 0.88]],
    set: {
      chassis: { mass: 175, inertia: 160, comX: 0.05, comY: -0.26 },
      wheels: { radius: 0.44, mass: 14, rearX: -1.04, frontX: 1.06, y: -0.52 },
      suspension: { travel: 0.4, frequency: 2.85, damping: 0.65 },
      damage: { engineX: 1.2, engineY: 0.2 },
      voice: { cylinders: 4, idle: 28, top: 150, boom: 155, lumpy: 0.42, bark: 0.18, hiss: 0.45, bright: 1250, layered: 1, gears: 4 },
      driver: { seatX: 0, seatY: 0.72 },
    },
    scale: { engine: { torque: 1.85, reverseTorque: 1.6, brakeTorque: 1.45, topSpeed: 1.08, coastTorque: 1.4 }, air: { tiltTorque: 1.95 }, fuel: { capacity: 1.35, gasDrain: 1.02 } },
  },
  /** A light gumball dispenser with big wheels: bouncy, quick, faintly ridiculous. */
  bubble: {
    price: 11000,
    outline: [[-1.02, -0.36], [0.97, -0.36], [1.33, -0.1], [1.45, 0.3], [-1.34, 0.42], [-1.38, -0.1]],
    set: {
      chassis: { mass: 126, inertia: 108, comX: 0.02, comY: -0.3 },
      wheels: { radius: 0.6, mass: 14, rearX: -1.05, frontX: 1.08, y: -0.58, bounce: 0.16 },
      suspension: { travel: 0.42, frequency: 3.3, damping: 0.5 },
      damage: { landingFrom: 0.32, engineX: -0.9, engineY: 0.25 },
      voice: { cylinders: 3, idle: 24, top: 180, boom: 185, lumpy: 0.3, bark: 0.16, hiss: 0.12, bright: 2100, layered: 1, gears: 4 },
      driver: { seatX: -0.22, seatY: 0.06 },
    },
    scale: { engine: { torque: 1.9, reverseTorque: 1.7, brakeTorque: 1.6, topSpeed: 1.28, coastTorque: 1.3 }, tyres: { grip: 1.16 }, air: { tiltTorque: 1.75 }, fuel: { gasDrain: 1.08 } },
  },
  /** Long-wheelbase rocket hot dog. Built for the straights. */
  frank: {
    price: 50000,
    outline: [[-1.66, 0.06], [-1.37, -0.22], [1.34, -0.22], [1.74, 0.04], [1.49, 0.29], [-1.44, 0.32]],
    set: {
      chassis: { mass: 134, inertia: 142, comX: 0.06, comY: -0.31 },
      wheels: { radius: 0.4, mass: 11, rearX: -1.19, frontX: 1.2, y: -0.44 },
      suspension: { travel: 0.32, frequency: 3.6, damping: 0.72 },
      damage: { engineX: -1.35, engineY: 0.18 },
      voice: { cylinders: 10, idle: 75, top: 650, boom: 115, lumpy: 0.09, bark: 0.85, hiss: 0.15, bright: 4100, layered: 1, gears: 7 },
      driver: { seatX: -0.15, seatY: 0.08 },
    },
    scale: { engine: { torque: 2.23, reverseTorque: 1.6, brakeTorque: 1.95, topSpeed: 1.65, coastTorque: 1.4 }, tyres: { grip: 1.43 }, air: { tiltTorque: 1.85 }, fuel: { capacity: 1.42, gasDrain: 1.15 } },
  },
  /** A hydroplane with a land speed problem. More bite on steep grades. */
  skipper: {
    price: 50000,
    outline: [[-1.56, 0.32], [-1.36, -0.24], [1.09, -0.24], [1.8, 0.37], [1.58, 0.42], [-1.3, 0.42]],
    set: {
      chassis: { mass: 143, inertia: 148, comX: 0.08, comY: -0.34 },
      wheels: { radius: 0.47, mass: 12, rearX: -1.12, frontX: 1.16, y: -0.52 },
      suspension: { travel: 0.38, frequency: 3.25, damping: 0.67 },
      damage: { engineX: -1.36, engineY: 0.36 },
      voice: { cylinders: 8, idle: 42, top: 340, boom: 62, lumpy: 0.72, bark: 0.8, hiss: 0.2, bright: 2000, layered: 1, gears: 5 },
      driver: { seatX: -0.24, seatY: 0.15 },
    },
    scale: { engine: { torque: 2.82, reverseTorque: 2, brakeTorque: 2.25, topSpeed: 1.56, coastTorque: 1.6 }, tyres: { grip: 1.55 }, air: { tiltTorque: 2, groundTiltShare: 0.45 }, fuel: { capacity: 1.55, gasDrain: 1.12 } },
  },
  mortgage: {
    price: 100000,
    outline: [[-1.73, -0.14], [-1.37, -0.39], [1.34, -0.39], [1.78, -0.28], [1.33, -0.02], [-0.45, 0.09], [-1.62, 0.04]],
    set: {
      chassis: { mass: 164, inertia: 164, comX: 0.06, comY: -0.48 },
      wheels: { radius: 0.4, mass: 11, rearX: -1.19, frontX: 1.2, y: -0.44 },
      suspension: { travel: 0.32, frequency: 3.6, damping: 0.72 },
      damage: { engineX: -1.35, engineY: 0.18 },
      voice: { cylinders: 16, idle: 96, top: 6700 * 16 / 120, boom: 78, lumpy: 0.035, bark: 0.48, hiss: 0.12, bright: 2800, turbo: 0.53, layered: 1, gears: 7 },
      driver: { seatX: -0.12, seatY: -0.32, torsoLength: 0.31, neckLength: 0.15, headRadius: 0.135, neckLimit: 0.2, leanLimit: 0.16 },
    },
    scale: { engine: { torque: 3.32, reverseTorque: 1.6, brakeTorque: 2.55, topSpeed: 1.83, coastTorque: 1.65 }, tyres: { grip: 1.76 }, air: { tiltTorque: 2.9, groundTiltShare: 0.045 }, fuel: { capacity: 1.74, gasDrain: 1.15 } },
  },
  flightrisk: {
    price: 125000,
    outline: [[-1.73, -0.14], [-1.37, -0.39], [1.34, -0.39], [1.78, -0.28], [1.33, -0.02], [-0.45, 0.09], [-1.62, 0.04]],
    set: {
      chassis: { mass: 138, inertia: 140, comX: 0.06, comY: -0.43 },
      wheels: { radius: 0.4, mass: 11, rearX: -1.19, frontX: 1.2, y: -0.44 },
      suspension: { travel: 0.32, frequency: 3.6, damping: 0.72 },
      damage: { engineX: -1.35, engineY: 0.18 },
      voice: { cylinders: 8, idle: 60, top: 8500 * 8 / 120, boom: 125, lumpy: 0.065, bark: 1, hiss: 0.16, bright: 5100, turbo: 0.7, layered: 1, gears: 9 },
      driver: { seatX: -0.12, seatY: -0.32, torsoLength: 0.31, neckLength: 0.15, headRadius: 0.135, neckLimit: 0.2, leanLimit: 0.16 },
    },
    scale: { engine: { torque: 3.05, reverseTorque: 1.6, brakeTorque: 2.34, topSpeed: 2.02, coastTorque: 1.65 }, tyres: { grip: 1.65 }, air: { tiltTorque: 2.62, groundTiltShare: 0.045 }, fuel: { capacity: 1.69, gasDrain: 1.15 } },
  },
  /** All engine and no bonnet. */
  hotrod: {
    price: 175000,
    outline: [[-1.65, -0.1], [-1.5, -0.36], [1.45, -0.36], [1.5, 0.15], [1.1, 0.52], [-1.3, 0.42]],
    set: {
      chassis: { mass: 150, inertia: 155, comX: 0.06, comY: -0.46 },
      wheels: { radius: 0.48, mass: 13, rearX: -1.08, frontX: 1.16, y: -0.42 },
      suspension: { travel: 0.34, frequency: 3.4, damping: 0.72 },
      damage: { engineX: 0.86, engineY: 0.5 },
      voice: { cylinders: 8, idle: 34, top: 430, boom: 58, lumpy: 0.9, bark: 0.95, hiss: 0.2, bright: 2600, layered: 1, gears: 4, exhaustX: -1.95, exhaustY: -0.2 },
      driver: { seatX: -0.42, seatY: 0.02 },
    },
    scale: { engine: { torque: 4.14, reverseTorque: 1.9, brakeTorque: 3.2, topSpeed: 2.1, coastTorque: 1.7 }, tyres: { grip: 1.85 }, air: { tiltTorque: 2.9, groundTiltShare: 0.045 }, fuel: { capacity: 1.85, gasDrain: 1.15 } },
  },
  /** A fighter that never got off the ground, until the first hill. */
  jet: {
    price: 250000,
    outline: [[-1.95, -0.05], [-1.6, -0.34], [1.2, -0.34], [2.05, -0.12], [0.7, 0.28], [-1.1, 0.4], [-1.9, 0.3]],
    set: {
      chassis: { mass: 140, inertia: 155, comX: 0.06, comY: -0.46 },
      wheels: { radius: 0.44, mass: 11, rearX: -1.08, frontX: 1.14, y: -0.44 },
      suspension: { travel: 0.34, frequency: 3.4, damping: 0.72 },
      damage: { engineX: -1.5, engineY: 0.1 },
      voice: { cylinders: 16, idle: 120, top: 1100, boom: 190, lumpy: 0.02, bark: 0.3, hiss: 0.6, bright: 5200, turbo: 0.9, layered: 1, gears: 1, exhaustX: -2.05, exhaustY: 0.05 },
      driver: { seatX: -0.1, seatY: -0.02 },
    },
    scale: { engine: { torque: 3.68, reverseTorque: 1.6, brakeTorque: 2.9, topSpeed: 2.2, coastTorque: 1.6 }, tyres: { grip: 1.95 }, air: { tiltTorque: 3, groundTiltShare: 0.045 }, fuel: { capacity: 1.95, gasDrain: 1.15 } },
  },
  /** Wheels taller than most of what is in the way. */
  monster: {
    price: 375000,
    outline: [[-1.74, 0], [-1.6, -0.15], [1.6, -0.15], [1.86, -0.05], [1.72, 0.35], [0.85, 0.5], [-1.7, 0.56]],
    set: {
      chassis: { mass: 230, inertia: 330, comX: 0.2, comY: -1.36 },
      wheels: { radius: 0.82, mass: 34, rearX: -1.26, frontX: 1.28, y: -0.86 },
      suspension: { travel: 0.6, frequency: 2.6, damping: 0.66 },
      damage: { landingFrom: 0.4, engineX: 1.12, engineY: 0.6 },
      voice: { cylinders: 8, idle: 26, top: 300, boom: 48, lumpy: 0.95, bark: 0.9, hiss: 0.25, bright: 2100, layered: 1, gears: 3, exhaustX: -1.8, exhaustY: -0.15 },
      driver: { seatX: -0.18, seatY: 0.2 },
    },
    scale: { engine: { torque: 12.9, reverseTorque: 5.5, brakeTorque: 4.75, topSpeed: 2.28, coastTorque: 5 }, tyres: { grip: 2.1 }, air: { tiltTorque: 14.5, groundTiltShare: 0.045 }, fuel: { capacity: 2.05, gasDrain: 1.15 } },
  },
  /** Folded steel, a big tank, and somebody else's money. */
  armoured: {
    price: 550000,
    outline: [[-1.8, -0.2], [-1.6, -0.42], [1.6, -0.42], [2, -0.2], [1.75, 0.2], [0.6, 0.38], [-0.65, 0.74], [-1.7, 0.74]],
    set: {
      chassis: { mass: 210, inertia: 230, comX: 0.06, comY: -0.76 },
      wheels: { radius: 0.54, mass: 20, rearX: -1.16, frontX: 1.2, y: -0.5 },
      suspension: { travel: 0.34, frequency: 3.4, damping: 0.72 },
      damage: { engineX: 1.2, engineY: 0.2 },
      voice: { cylinders: 12, idle: 38, top: 460, boom: 52, lumpy: 0.3, bark: 0.6, hiss: 0.4, bright: 1900, turbo: 0.8, layered: 1, gears: 6, exhaustX: -1.98, exhaustY: -0.36 },
      driver: { seatX: 0, seatY: 0.1 },
    },
    scale: { engine: { torque: 7.47, reverseTorque: 3.2, brakeTorque: 4.2, topSpeed: 2.36, coastTorque: 3 }, tyres: { grip: 2.15 }, air: { tiltTorque: 6.2, groundTiltShare: 0.045 }, fuel: { capacity: 2.2, gasDrain: 1.15 } },
  },
  /** Countdown optional. */
  rocket: {
    price: 750000,
    outline: [[-2, -0.25], [-1.4, -0.38], [0.7, -0.38], [2.1, 0], [0.7, 0.4], [-1.4, 0.42], [-2, 0.33]],
    set: {
      chassis: { mass: 150, inertia: 165, comX: 0.06, comY: -0.72 },
      wheels: { radius: 0.5, mass: 14, rearX: -1.18, frontX: 1.18, y: -0.5 },
      suspension: { travel: 0.34, frequency: 3.4, damping: 0.72 },
      damage: { engineX: -1.5, engineY: 0.1 },
      voice: { cylinders: 16, idle: 70, top: 900, boom: 70, lumpy: 0.12, bark: 1, hiss: 0.7, bright: 4300, turbo: 0.5, layered: 1, gears: 2, exhaustX: -2.08, exhaustY: 0.02 },
      driver: { seatX: -0.3, seatY: 0.06 },
    },
    scale: { engine: { torque: 5.31, reverseTorque: 2, brakeTorque: 2.9, topSpeed: 2.5, coastTorque: 2 }, tyres: { grip: 2.25 }, air: { tiltTorque: 4.5, groundTiltShare: 0.045 }, fuel: { capacity: 2.3, gasDrain: 1.15 } },
  },
  /** The best car there is, in the worst taste there is. */
  golden: {
    price: 1000000,
    outline: [[-1.98, -0.1], [-1.75, -0.46], [1.85, -0.46], [2.06, -0.3], [1.4, 0.12], [-0.5, 0.42], [-1.95, 0.2]],
    set: {
      chassis: { mass: 150, inertia: 160, comX: 0.06, comY: -0.5 },
      wheels: { radius: 0.42, mass: 12, rearX: -1.22, frontX: 1.26, y: -0.42 },
      suspension: { travel: 0.34, frequency: 3.4, damping: 0.72 },
      damage: { engineX: -1.35, engineY: 0.2 },
      voice: { cylinders: 12, idle: 85, top: 980, boom: 135, lumpy: 0.03, bark: 1, hiss: 0.1, bright: 5600, turbo: 0.45, layered: 1, gears: 8, exhaustX: -2.08, exhaustY: -0.1 },
      driver: { seatX: 0.06, seatY: -0.12 },
    },
    scale: { engine: { torque: 4.72, reverseTorque: 1.7, brakeTorque: 3.5, topSpeed: 2.65, coastTorque: 1.7 }, tyres: { grip: 2.4 }, air: { tiltTorque: 3.2, groundTiltShare: 0.045 }, fuel: { capacity: 2.5, gasDrain: 1.15 } },
  },
} satisfies Record<string, Variant & { outline?: number[][]; open?: number[][] }>;

export const MAPS = {
  country: { price: 0 },
  /** Deep sand: less grip and long rolling dunes, with the petrol stations far apart. */
  desert: {
    price: 1000,
    scale: { voice: { squeal: 0.15 }, tyres: { grip: 0.84 }, engine: { topSpeed: 0.95 }, terrain: { hillLength: 1.25, maxSlopeStart: 1.05 }, fuel: { canGapStart: 1.15, canGapEnd: 1.15 }, coins: { value: 1.2 } },
  },
  /** Slippery: brake early. Hills are longer and gentler to match the grip. */
  snow: {
    price: 2000,
    scale: { voice: { squeal: 0, air: 1.4 }, tyres: { grip: 0.56 }, chassis: { friction: 0.3 }, terrain: { maxSlopeStart: 0.85, maxSlopeEnd: 0.78, hillLength: 1.15 }, coins: { value: 1.4 } },
  },
  /** Low gravity: enormous jumps, and a long wait to regret them. Cans are easily floated over, so there are more. */
  moon: {
    price: 7500,
    scale: { voice: { squeal: 0, air: 0 }, world: { gravity: 0.42 }, engine: { topSpeed: 0.8, torque: 0.52, brakeTorque: 0.35 }, air: { groundTiltShare: 0.25 }, hazards: { ditchSlopeStart: 0.68, ditchSlopeEnd: 0.68 }, terrain: { hillLength: 1.3, rollLength: 1.3, bumpWeightEnd: 0.6, maxSlopeEnd: 0.95 }, stunts: { airMin: 2, airCoinsPerSecond: 0.6 }, fuel: { gasDrain: 0.75, canGapStart: 0.65, canGapEnd: 0.65 }, coins: { value: 2 } },
  },
  /** Everything at once: steeper, bumpier, and hazards nearly touching. */
  volcano: {
    price: 15000,
    scale: { terrain: { maxSlopeStart: 1.12, maxSlopeEnd: 1.04, hillLength: 0.92 }, hazards: { gapStart: 0.8, gapEnd: 0.8 }, coins: { value: 3 } },
  },
  /** Red rock at sunset: long climbs, deeper ravines and more of them. */
  canyon: {
    price: 3500,
    scale: { voice: { squeal: 0.3, air: 1.05 }, tyres: { grip: 0.9 }, engine: { topSpeed: 0.97 }, terrain: { hillLength: 1.15, rollLength: 1.1, maxSlopeStart: 0.98, maxSlopeEnd: 1.02, bumpWeightEnd: 0.6 }, hazards: { gapStart: 0.9, gapEnd: 0.88, ravineDepth: 1.12, ditchSlopeEnd: 0.96, whoopSlopeEnd: 0.95 }, fuel: { canGapStart: 1.08, canGapEnd: 1.08 }, coins: { value: 1.5 } },
  },
  /** A murky bog: little grip, soft going and long boggy dips. */
  bog: {
    price: 6000,
    scale: { voice: { squeal: 0.25, air: 0.9 }, tyres: { grip: 0.74 }, chassis: { friction: 0.34 }, engine: { topSpeed: 0.94, torque: 1.06 }, terrain: { hillLength: 1.08, rollLength: 1.12, maxSlopeStart: 0.92, maxSlopeEnd: 0.96, bumpWeightEnd: 0.62 }, hazards: { gapStart: 0.92, gapEnd: 0.9, growDistance: 0.9, whoopSlopeEnd: 0.96, ditchSlopeEnd: 0.96 }, fuel: { gasDrain: 1.08, canGapStart: 1.08, canGapEnd: 1.08 }, coins: { value: 1.6 } },
  },
  /** A frozen night under the lights: long glassy hills, slippery, and bridges hang low. */
  aurora: {
    price: 9500,
    scale: { voice: { squeal: 0, air: 1.35 }, tyres: { grip: 0.64 }, chassis: { friction: 0.3 }, terrain: { hillLength: 1.32, rollLength: 1.2, maxSlopeStart: 0.86, maxSlopeEnd: 0.84, bumpWeightEnd: 0.45 }, hazards: { gapStart: 1.05, gapEnd: 1.02, bridgeSag: 1.2, ravineDepth: 1.08, kickerLength: 1.05 }, fuel: { canGapStart: 1.12, canGapEnd: 1.12 }, coins: { value: 2 } },
  },
  /** Flat roofs a long way up. There is no road between them. */
  rooftops: {
    price: 20000,
    set: { terrain: { hillWeight: 0, rollWeight: 0.12, bumpWeightStart: 0, bumpWeightEnd: 0.05 } },
    scale: { voice: { squeal: 0.8, air: 1.2 }, hazards: { gapStart: 0.75, gapEnd: 0.9 }, coins: { value: 5 } },
  },
  /** Everything floats, sinks slowly and stops sooner. Bubbles lift, currents carry, jellyfish throw. */
  seabed: {
    price: 35000,
    set: { chassis: { linearDamping: 0.3 }, world: { gravity: 5 } },
    scale: { chase: { pace: 0.75 }, voice: { squeal: 0, air: 0.35 }, tyres: { grip: 0.95 }, engine: { torque: 0.51, brakeTorque: 0.33 }, air: { groundTiltShare: 0.3, tiltTorque: 0.85 }, terrain: { hillLength: 1.5, rollLength: 1.5, maxSlopeStart: 1.2, maxSlopeEnd: 0.95 }, hazards: { springUp: 0.8 }, stunts: { airMin: 2, airCoinsPerSecond: 0.6 }, fuel: { gasDrain: 0.8, canGapStart: 0.75, canGapEnd: 0.75 }, coins: { value: 7 } },
  },
  /** A car the size of a mouse, on somebody's kitchen worktop. */
  kitchen: {
    price: 60000,
    set: { terrain: { hillWeight: 0, rollWeight: 0, bumpWeightStart: 0, bumpWeightEnd: 0 } },
    scale: { voice: { squeal: 1 }, tyres: { grip: 0.95 }, hazards: { gapStart: 0.7, gapEnd: 0.9 }, coins: { value: 10 } },
  },
  /** A wooden rollercoaster. Long drops, real loops, and track somebody forgot. */
  funfair: {
    price: 100000,
    set: { terrain: { rollWeight: 0.15, bumpWeightStart: 0, bumpWeightEnd: 0.06, hillWeight: 0.6 } },
    scale: { voice: { squeal: 0.4 }, terrain: { hillLength: 1.5 }, hazards: { gapStart: 1.1, gapEnd: 2 }, coins: { value: 15 } },
  },
} satisfies Record<string, Variant>;

/** The police car. Nobody gets to buy one. */
export const CRUISER = {
  outline: [[-1.8, 0.05], [-1.7, -0.3], [1.72, -0.3], [1.86, -0.1], [1.74, 0.2], [0.42, 0.68], [-0.78, 0.68], [-1.76, 0.24]],
  set: {
    chassis: { mass: 135, inertia: 135, comX: 0.05, comY: -0.24 },
    wheels: { radius: 0.42, mass: 11, rearX: -1.12, frontX: 1.14, y: -0.42 },
    damage: { engineX: 1.25, engineY: 0.12 },
    driver: { seatX: 0, seatY: -0.3, neckLength: 0.24, headRadius: 0.2, neckLimit: 0.2, leanLimit: 0.15 },
  },
  scale: { engine: { torque: 1.4, reverseTorque: 1.2, brakeTorque: 1.4 }, air: { tiltTorque: 1.7 } },
} satisfies Omit<Variant, 'price'> & { outline: number[][] };

export const RARITIES = ['common', 'rare', 'epic', 'legendary'] as const;
export type Rarity = (typeof RARITIES)[number];

/** Gadgets from crates. Each is worth `base`, plus `step` for every level after the first. */
export const GIZMOS = {
  /** Share added to the fuel tank. */
  barrel: { rarity: 'common', base: 0.15, step: 0.08 },
  /** Metres from which coins come along. */
  magnet: { rarity: 'common', base: 1.6, step: 0.5 },
  /** Metres the weight of the car moves down. */
  sink: { rarity: 'common', base: 0.05, step: 0.03 },
  /** Share added to every coin. */
  piggy: { rarity: 'common', base: 0.12, step: 0.09 },
  /** Share of its weight a falling car is carried by, at full speed. */
  glider: { rarity: 'rare', base: 0.42, step: 0.08 },
  /** The hardest landing, in m/s downwards. */
  mattress: { rarity: 'rare', base: 6.5, step: -0.8 },
  /** Share of its weight the car is pressed onto the road with, at full speed. */
  board: { rarity: 'rare', base: 0.25, step: 0.12 },
  /** How firmly the car levels itself in the air when no pedal is down. */
  compass: { rarity: 'rare', base: 0.4, step: 0.15 },
  /** Share of the weight lifted, always. */
  balloons: { rarity: 'rare', base: 0.07, step: 0.03 },
  /** Speed of a jump, in m/s. */
  boing: { rarity: 'epic', base: 5, step: 0.5 },
  /** Speed gained by a perfect landing, in m/s. */
  extinguisher: { rarity: 'epic', base: 2.5, step: 0.6 },
  /** Share of the tank filled by a trick. */
  shaker: { rarity: 'epic', base: 0.04, step: 0.015 },
  /** Crashes forgiven per run, rounded down. */
  undo: { rarity: 'legendary', base: 1, step: 0.5 },
  /** Metres between golden eggs. */
  goose: { rarity: 'legendary', base: 25, step: -4 },
} satisfies Record<string, { rarity: Rarity; base: number; step: number }>;
export type GizmoId = keyof typeof GIZMOS;
export const GIZMO_IDS = Object.keys(GIZMOS) as GizmoId[];

/**
 * What is in the crates. `odds` are the chances of each rarity, common first, `least` is what the best thing inside is at least,
 * `car` is the chance of a car the player does not own yet, up to a price. Cheap cars turn up more often.
 */
export const CRATES = {
  lost: { price: 750, items: 1, odds: [0.72, 0.22, 0.05, 0.01], least: 'common', car: 0.05, carUpTo: 12000 },
  locker: { price: 6000, items: 2, odds: [0.4, 0.42, 0.15, 0.03], least: 'rare', car: 0.1, carUpTo: 125000 },
  auction: { price: 60000, items: 3, odds: [0.1, 0.42, 0.36, 0.12], least: 'epic', car: 0.2, carUpTo: 1000000 },
} satisfies Record<string, { price: number; items: number; odds: readonly number[]; least: Rarity; car: number; carUpTo: number }>;
export type CrateId = keyof typeof CRATES;
export const CRATE_IDS = Object.keys(CRATES) as CrateId[];
/**
 * The show when something rare comes out of a crate. Seconds: `pull` drags the shop in, `hold` is the hole at full size,
 * `crush` shuts it, then comes one bang, and `hero` is how long the prize fills the screen. `size` is the hole as a share of the screen's height.
 */
export const SPECTACLE = {
  /** Most pixels drawn per frame. It halves itself on a slow phone. */
  pixels: 480000,
  /** How far down the screen the hole is. */
  middle: 0.46,
  rare: { pull: 0.35, hold: 0.7, crush: 0.15, hero: 0, size: 0, bolts: 0.8, jets: 0, shake: 0.008, tone: [0.1, 0.42, 1], hot: [0.72, 0.9, 1], arc: [0.4, 0.72, 1] },
  epic: { pull: 1, hold: 1.5, crush: 0.3, hero: 1.5, size: 0.12, bolts: 0.9, jets: 0, shake: 0.014, tone: [0.5, 0.14, 1], hot: [1, 0.72, 1], arc: [1, 0.35, 0.85] },
  legendary: { pull: 1.3, hold: 2.7, crush: 0.45, hero: 2.2, size: 0.165, bolts: 1.7, jets: 1, shake: 0.024, tone: [1, 0.36, 0.05], hot: [1, 0.9, 0.66], arc: [0.35, 0.62, 1] },
} as const;
/** Coins for a gadget that cannot get any better, common first. */
export const SPARE_PAY = [50, 200, 1000, 5000] as const;

export type CarId = keyof typeof CARS;
export type MapId = keyof typeof MAPS;
export const CAR_IDS = Object.keys(CARS) as CarId[];
export const MAP_IDS = Object.keys(MAPS) as MapId[];
