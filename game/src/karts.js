// Storm Surge GP — kart physics and drivers: the player kart, the seven rivals,
// and the racing-line autopilot that drives the player in screenshots and proves
// the race can be finished.

import {
  DRIVERS, TOTAL_LAPS, TRACK_HALF_WIDTH, SHORTCUT, clamp, wrapAngle,
} from './config.js';
import {
  CENTERLINE_COUNT, START_INDEX, angleAtProgress, curvatureAhead,
  indexAtProgress, nearestOnTrack, pointAtProgress, shortcutProgress,
  SHORTCUT_ANGLE, SHORTCUT_ENTRY, SHORTCUT_EXIT, SHORTCUT_LENGTH,
} from './track.js';

export const KART_MAX_SPEED = 340;
export const KART_BOOST_SPEED = 540;
export const KART_ACCEL = 430;
export const SPIN_SECONDS = 1.2;

function makeKart(index) {
  return {
    index,
    driver: DRIVERS[index],
    x: 0, y: 0, angle: 0,
    speed: 0,
    lap: 1,
    started: false,       // true once the kart first crosses the start line
    progress: 0,          // lap fraction on the main line (or shortcut lerp)
    trackIndex: START_INDEX,
    onShortcut: false,
    shortcutT: 0,
    finished: false,
    finishTime: 0,
    position: index + 1,
    drift: false,
    driftCharge: 0,       // 0..100, fills while drifting
    boost: 0,             // seconds of boost left
    spin: 0,              // seconds of spin left (no control)
    shield: 0,            // seconds of shield left
    item: null,
    offTrack: false,
    driftSeconds: 0,
    lastScoreLap: 0,
  };
}

// Grid slots: two columns behind the start line, player at the back of the grid.
// Karts start just behind the line (progress ~0.98), so the first wrap over the
// start line begins lap 1 instead of counting a lap: `started` guards that.
export function placeOnGrid(karts) {
  const startAngle = angleAtProgress(0);
  const back = { x: Math.cos(startAngle), y: Math.sin(startAngle) };
  const side = { x: -back.y, y: back.x };
  for (let i = 0; i < karts.length; i += 1) {
    // The player (kart 0) starts at the back of the grid: the comeback story.
    const slot = karts.length - 1 - i;
    const row = Math.floor(slot / 2);
    const col = slot % 2 === 0 ? -1 : 1;
    const base = pointAtProgress(-(row * 0.012 + 0.012));
    karts[i].x = base[0] + side.x * col * 34;
    karts[i].y = base[1] + side.y * col * 34;
    karts[i].angle = startAngle;
    karts[i].trackIndex = indexAtProgress(-(row * 0.012 + 0.012));
    karts[i].progress = nearestOnTrack(karts[i].x, karts[i].y, karts[i].trackIndex).progress;
    karts[i].lap = 1;
    karts[i].started = false;
  }
}

export function createKarts() {
  const karts = [];
  for (let i = 0; i < DRIVERS.length; i += 1) karts.push(makeKart(i));
  placeOnGrid(karts);
  return karts;
}

// Steering input from a target point: -1 (left) .. 1 (right), with a dead zone.
function steerToward(kart, tx, ty) {
  const want = Math.atan2(ty - kart.y, tx - kart.x);
  const diff = wrapAngle(want - kart.angle);
  if (diff > 0.12) return 1;
  if (diff < -0.12) return -1;
  return diff / 0.12;
}

// The racing-line driver: used by the seven rivals and by the player autopilot.
// Returns { up, down, left, right, drift, useItem } for this kart.
export function driveLine(kart, race, random) {
  const input = { up: true, down: false, left: 0, right: 0, drift: false, useItem: false };
  if (kart.spin > 0 || kart.finished) {
    input.up = false;
    return input;
  }
  let tx;
  let ty;
  if (kart.onShortcut) {
    tx = SHORTCUT_EXIT[0];
    ty = SHORTCUT_EXIT[1];
  } else {
    const ahead = pointAtProgress(kart.progress + 0.035);
    // Rivals wobble off the perfect line a little; the player autopilot does not.
    const wobble = kart.index === 0 ? 0 : (random() - 0.5) * 44;
    const ang = angleAtProgress(kart.progress + 0.035);
    tx = ahead[0] + Math.cos(ang + Math.PI / 2) * wobble;
    ty = ahead[1] + Math.sin(ang + Math.PI / 2) * wobble;
  }
  const steer = steerToward(kart, tx, ty);
  if (steer > 0) input.right = steer;
  else input.left = -steer;
  // Drift the sharp corners: charge builds, and pads only fire while drifting.
  const curve = curvatureAhead(kart.progress, 130);
  if (curve > 0.45 && kart.speed > 170) input.drift = true;
  // Take the flood shortcut whenever the gate is open and we are near the entry.
  if (!kart.onShortcut && race.shortcutOpen && kart.progress > SHORTCUT.entryProgress - 0.03 && kart.progress < SHORTCUT.entryProgress + 0.01) {
    input.drift = true;
  }
  // Spend a boost item on a straight, a shell when a rival is just ahead,
  // oil when one is close behind, a shield at once (holding it blocks pickups).
  if (kart.item === 'BOOST' && curve < 0.2) input.useItem = true;
  if (kart.item === 'SHELL' && race.kartAheadWithin(kart, 320)) input.useItem = true;
  if (kart.item === 'SHIELD') input.useItem = true;
  if (kart.item === 'OIL') {
    for (const other of race.karts) {
      if (other === kart || other.finished) continue;
      const dx = other.x - kart.x;
      const dy = other.y - kart.y;
      const behind = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle) < 0;
      if (behind && Math.hypot(dx, dy) < 220) {
        input.useItem = true;
        break;
      }
    }
  }
  return input;
}

// One physics step for one kart. `race` carries the item world and the shortcut
// gate; `onEvent` is called with ('pad' | 'shortcut' | 'lap' | 'finish', kart).
export function stepKart(kart, input, race, dt, onEvent) {
  if (kart.finished) return;
  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.speed = Math.max(0, kart.speed - 500 * dt);
    kart.angle += 9 * dt;
    kart.x += Math.cos(kart.angle) * kart.speed * dt;
    kart.y += Math.sin(kart.angle) * kart.speed * dt;
    return;
  }

  const skill = kart.driver.skill;
  let maxSpeed = KART_MAX_SPEED * (0.92 + 0.08 * skill);
  if (kart.boost > 0) {
    kart.boost -= dt;
    maxSpeed = KART_BOOST_SPEED;
  }
  if (input.up) kart.speed += KART_ACCEL * dt;
  if (input.down) kart.speed -= KART_ACCEL * 1.4 * dt;
  if (!input.up && !input.down) kart.speed -= 60 * dt;

  // Steering: faster turn while drifting, but the kart slides wide.
  const speedFactor = clamp(Math.abs(kart.speed) / 200, 0, 1);
  const turnRate = (input.drift ? 4.4 : 2.7) * speedFactor * (kart.speed < 0 ? -1 : 1);
  kart.angle += (input.right - input.left) * turnRate * dt;

  kart.drift = input.drift && Math.abs(kart.speed) > 150;
  if (kart.drift) {
    kart.driftCharge = clamp(kart.driftCharge + 55 * dt, 0, 100);
    kart.driftSeconds += dt;
  } else if (kart.driftCharge >= 60) {
    // Releasing a charged drift gives a mini-boost.
    kart.boost = Math.max(kart.boost, 0.7);
    kart.driftCharge = 0;
  } else {
    kart.driftCharge = Math.max(0, kart.driftCharge - 25 * dt);
  }

  // Off-track (grass, lake edge) drags the kart down.
  const near = nearestOnTrack(kart.x, kart.y, kart.trackIndex);
  kart.trackIndex = near.index;
  kart.offTrack = near.dist > TRACK_HALF_WIDTH + 18 && !kart.onShortcut;
  if (kart.offTrack) maxSpeed *= 0.45;
  kart.speed = clamp(kart.speed, -140, maxSpeed);

  kart.x += Math.cos(kart.angle) * kart.speed * dt;
  kart.y += Math.sin(kart.angle) * kart.speed * dt;
  if (kart.shield > 0) kart.shield -= dt;

  // Progress along the lap.
  if (kart.onShortcut) {
    kart.shortcutT += (kart.speed * dt) / SHORTCUT_LENGTH;
    kart.progress = shortcutProgress(kart.shortcutT);
    if (kart.shortcutT >= 1) {
      kart.onShortcut = false;
      kart.x = SHORTCUT_EXIT[0];
      kart.y = SHORTCUT_EXIT[1];
      kart.angle = angleAtProgress(SHORTCUT.exitProgress);
      kart.trackIndex = indexAtProgress(SHORTCUT.exitProgress);
      if (onEvent) onEvent('shortcut', kart);
    }
  } else {
    // Entering the shortcut: near the entry point while the gate is open.
    const entryDist = Math.hypot(kart.x - SHORTCUT_ENTRY[0], kart.y - SHORTCUT_ENTRY[1]);
    if (race.shortcutOpen && entryDist < 70 && kart.progress > SHORTCUT.entryProgress - 0.05 && kart.progress < SHORTCUT.entryProgress + 0.05) {
      kart.onShortcut = true;
      kart.shortcutT = 0;
      kart.angle = SHORTCUT_ANGLE;
    } else {
      // Normal progress, with wrap-around detection for the lap line.
      // The first wrap just starts lap 1 (the grid sits behind the line).
      const prev = kart.progress;
      kart.progress = near.progress;
      if (prev > 0.9 && kart.progress < 0.1) {
        if (!kart.started) {
          kart.started = true;
        } else {
          kart.lap += 1;
          if (kart.lap > TOTAL_LAPS) {
            kart.finished = true;
            kart.lap = TOTAL_LAPS;
            if (onEvent) onEvent('finish', kart);
          } else if (onEvent) {
            onEvent('lap', kart);
          }
        }
      }
    }
  }
}

// Total race progress for ranking: laps completed plus lap fraction.
export function raceProgress(kart) {
  return (Math.min(kart.lap, TOTAL_LAPS) - 1) + kart.progress;
}

// Sort karts into positions 1..8. Finished karts rank by finish time first:
// a kart that crossed the line earlier stays ahead of one still racing,
// whatever their progress says.
export function rankKarts(karts) {
  const order = [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return raceProgress(b) - raceProgress(a);
  });
  for (let i = 0; i < order.length; i += 1) order[i].position = i + 1;
  return order;
}
