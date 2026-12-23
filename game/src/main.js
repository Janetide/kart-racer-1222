// Storm Surge GP — the race itself: screens, scoring, the storm gate, the
// decision box, toasts and particles. Owns the race object the renderer draws.

import {
  TOTAL_LAPS, SCORE, mulberry32, clamp, distance,
} from './config.js';
import { BOOST_PADS } from './config.js';
import { pointAtProgress, SHORTCUT_ENTRY } from './track.js';
import { createKarts, stepKart, driveLine, rankKarts, raceProgress } from './karts.js';
import {
  createItemWorld, pickupBoxes, useItem, stepShells, stepOils, stepStorm,
} from './items.js';
import { createDecor, drawRace } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const COUNTDOWN_SECONDS = 3;

export function createRace(seed) {
  const race = {
    seed,
    random: mulberry32(seed),
    screen: 'title',
    countdownTimer: 0,
    countdownText: '3',
    time: 0,
    score: 0,
    storm: 70,
    shortcutOpen: false,
    shortcutTimer: 0,
    decisionOpen: false,
    decisionTimer: 0,
    shortcutAssist: 0,
    toasts: [],
    particles: [],
    rainSeed: seed,
    decor: createDecor(seed),
    karts: [],
    player: null,
    items: null,
    results: [],
    passes: 0,
    pickups: 0,
    checklist: [],
    finishedCount: 0,
  };
  race.karts = createKarts();
  race.player = race.karts[0];
  race.items = createItemWorld(race.random);
  // Methods bound to this race, so the screenshot stager and the loop share them.
  race.step = (dt, playerInput) => stepRace(race, dt, playerInput);
  race.startRace = (instant) => startRace(race, instant);
  race.kartAheadWithin = (kart, dist) => kartAheadWithin(race, kart, dist);
  race.checklist = [
    { label: 'Pass 3 rivals', points: SCORE.passRival * 3, done: false },
    { label: 'Collect 5 items', points: SCORE.itemPickup * 5, done: false },
    { label: 'Take the flood shortcut', points: SCORE.shortcut, done: false },
    { label: 'Win the race', points: SCORE.win, done: false },
  ];
  return race;
}

function toast(race, text) {
  race.toasts.push({ text, age: 0 });
  if (race.toasts.length > 3) race.toasts.shift();
}

function addScore(race, points) {
  race.score += points;
}

// Is another kart ahead of `kart` within `dist` metres, roughly in front?
function kartAheadWithin(race, kart, dist) {
  for (const other of race.karts) {
    if (other === kart || other.finished) continue;
    const dx = other.x - kart.x;
    const dy = other.y - kart.y;
    if (Math.hypot(dx, dy) > dist) continue;
    const forward = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    if (forward > 0) return true;
  }
  return false;
}

// Boost pads fire only while the kart drifts over them.
function checkBoostPads(race, kart, dt) {
  kart.padCooldown = Math.max(0, (kart.padCooldown || 0) - dt);
  if (!kart.drift || kart.padCooldown > 0) return;
  for (const pad of BOOST_PADS) {
    const [x, y] = pointAtProgress(pad);
    if (distance(kart.x, kart.y, x, y) < 46) {
      kart.boost = Math.max(kart.boost, 1.2);
      kart.padCooldown = 2;
      if (kart.index === 0) toast(race, 'BOOST PAD!');
      break;
    }
  }
}

function onKartEvent(race, kind, kart) {
  const isPlayer = kart.index === 0;
  if (kind === 'lap' && isPlayer) {
    addScore(race, SCORE.lapComplete);
    toast(race, `LAP ${kart.lap}/${TOTAL_LAPS}  +${SCORE.lapComplete}`);
  }
  if (kind === 'shortcut' && isPlayer) {
    addScore(race, SCORE.shortcut);
    race.checklist[2].done = true;
    toast(race, `FLOOD SHORTCUT  +${SCORE.shortcut}`);
  }
  if (kind === 'finish') {
    race.finishedCount += 1;
    kart.finishTime = race.time;
    race.results.push({ driver: kart.driver, time: race.time, position: race.finishedCount });
    if (isPlayer) {
      rankKarts(race.karts);
      const pos = kart.position;
      const bonus = pos === 1 ? SCORE.win : pos === 2 ? SCORE.second : pos === 3 ? SCORE.third : 0;
      addScore(race, bonus);
      if (pos === 1) race.checklist[3].done = true;
      race.screen = 'finish';
      for (let i = 0; i < 120; i += 1) {
        race.particles.push({
          x: kart.x + (race.random() - 0.5) * 400,
          y: kart.y + (race.random() - 0.5) * 300,
          age: 0,
          life: 2 + race.random(),
          color: ['#ffd23e', '#e33e6e', '#2fb3ff', '#37d67a'][Math.floor(race.random() * 4)],
          size: 3 + race.random() * 4,
        });
      }
    }
  }
}

// One fixed step of the race. `playerInput` drives kart 0; rivals drive themselves.
export function stepRace(race, dt, playerInput) {
  if (race.screen === 'countdown') {
    race.countdownTimer -= dt;
    const left = Math.ceil(race.countdownTimer);
    race.countdownText = race.countdownTimer > 0 ? String(Math.max(1, left)) : 'GO!';
    if (race.countdownTimer <= -0.6) race.screen = 'race';
    return;
  }
  if (race.screen !== 'race') return;
  race.time += dt;

  // The storm: when the gauge peaks, the flood gate opens and the call appears.
  const wasOpen = race.shortcutOpen;
  stepStorm(race, dt);
  if (race.shortcutOpen && !wasOpen) {
    race.decisionOpen = true;
    race.decisionTimer = 8;
    toast(race, 'THE STORM PEAKS — GATE OPEN!');
  }
  if (race.decisionOpen) {
    race.decisionTimer -= dt;
    if (race.decisionTimer <= 0) race.decisionOpen = false;
  }
  if (race.shortcutAssist > 0) race.shortcutAssist -= dt;

  // Player input, with the shortcut assist steering to the gate when chosen.
  const input = { ...playerInput };
  if (race.decisionOpen && playerInput.decision === 1) {
    race.shortcutAssist = 5;
    race.decisionOpen = false;
  }
  if (race.decisionOpen && playerInput.decision === 2) race.decisionOpen = false;
  if (race.shortcutAssist > 0 && !race.player.onShortcut) {
    const dx = SHORTCUT_ENTRY[0] - race.player.x;
    const dy = SHORTCUT_ENTRY[1] - race.player.y;
    const want = Math.atan2(dy, dx);
    const diff = want - race.player.angle;
    const norm = ((diff + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    if (Math.hypot(dx, dy) < 500) {
      if (norm > 0.1) { input.right = 1; input.left = 0; }
      else if (norm < -0.1) { input.left = 1; input.right = 0; }
    }
  }

  // The player kart.
  const player = race.player;
  const prevPosition = player.position;
  if (input.useItem) {
    const label = useItem(race.items, player);
    if (label) toast(race, label);
  }
  stepKart(player, input, race, dt, (kind, kart) => onKartEvent(race, kind, kart));
  const picked = pickupBoxes(race.items, player, dt);
  if (picked) {
    race.pickups += 1;
    addScore(race, SCORE.itemPickup);
    if (race.pickups >= 5) race.checklist[1].done = true;
  }
  if (player.drift) {
    race.particles.push({
      x: player.x - Math.cos(player.angle) * 18 + (race.random() - 0.5) * 14,
      y: player.y - Math.sin(player.angle) * 18 + (race.random() - 0.5) * 14,
      age: 0, life: 0.7, color: 'rgba(200,200,210,0.7)', size: 4 + race.random() * 4,
    });
  }
  checkBoostPads(race, player, dt);
  if (player.boost > 0) {
    race.particles.push({
      x: player.x - Math.cos(player.angle) * 22,
      y: player.y - Math.sin(player.angle) * 22,
      age: 0, life: 0.4, color: '#37e6ff', size: 3 + race.random() * 3,
    });
  }

  // The seven rivals.
  for (let i = 1; i < race.karts.length; i += 1) {
    const kart = race.karts[i];
    const ai = driveLine(kart, race, race.random);
    if (ai.useItem) useItem(race.items, kart);
    stepKart(kart, ai, race, dt, (kind, k) => onKartEvent(race, kind, k));
    pickupBoxes(race.items, kart, dt);
    checkBoostPads(race, kart, dt);
  }
  stepShells(race.items, race.karts, dt, () => {});
  stepOils(race.items, race.karts, dt, () => {});

  // Positions and the "pass 3 rivals" checklist.
  rankKarts(race.karts);
  if (player.position < prevPosition) {
    const gained = prevPosition - player.position;
    race.passes += gained;
    addScore(race, SCORE.passRival * gained);
    if (race.passes >= 3) race.checklist[0].done = true;
  }

  // Storm fills faster while the player drifts — but never while the gate is
  // open, or the gauge would sit at 100% after the gate has closed.
  if (player.drift && !race.shortcutOpen) race.storm = clamp(race.storm + 2.5 * dt, 0, 100);

  // Age toasts and particles.
  for (const t of race.toasts) t.age += dt;
  race.toasts = race.toasts.filter((t) => t.age < 2);
  for (const p of race.particles) p.age += dt;
  race.particles = race.particles.filter((p) => p.age < p.life);
}

// (Re)start a race from the grid. `instant` skips the countdown (screenshots).
export function startRace(race, instant) {
  const seed = race.seed;
  const fresh = createRace(seed);
  Object.assign(race, fresh);
  race.seed = seed;
  // Object.assign copied fresh's methods, which close over fresh: rebind to this race.
  race.step = (dt, playerInput) => stepRace(race, dt, playerInput);
  race.startRace = (inst) => startRace(race, inst);
  race.kartAheadWithin = (kart, dist) => kartAheadWithin(race, kart, dist);
  race.screen = instant ? 'race' : 'countdown';
  race.countdownTimer = COUNTDOWN_SECONDS;
}

// The loop: fixed-step simulation, one draw per animation frame.
export function runGame(canvas) {
  const ctx = canvas.getContext('2d');
  const input = createInput();
  input.attach();
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 20261223);
  const race = createRace(seed);

  if (shot) {
    // A staged screenshot: simulate forward, draw once, stop.
    startRace(race, true);
    stageShot(shot, race);
    drawRace(ctx, race);
    document.title = `shot-${shot} lap${race.player.lap} pos${race.player.position} score${race.score}`;
    return { race, input };
  }

  let last = performance.now();
  let acc = 0;
  const step = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= step) {
      acc -= step;
      if (race.screen === 'title' && input.confirmPressed) {
        startRace(race, false);
      } else if (race.screen === 'finish' && input.keys.has('r')) {
        startRace(race, false);
      }
      const drive = input.drive();
      const decision = input.keys.has('1') ? 1 : input.keys.has('2') ? 2 : 0;
      stepRace(race, step, { ...drive, decision });
      input.endFrame();
    }
    drawRace(ctx, race);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { race, input };
}
