// Storm Surge GP — items: the 12 pickup boxes, the 4 items, shells and oil.
// A box gives a random item; BOOST fires at once, SHELL spins the rival ahead,
// OIL drops a slick behind, SHIELD blocks one spin.

import { ITEM_BOX_SPOTS, ITEM_KINDS, SHORTCUT, clamp, distance } from './config.js';
import { pointAtProgress } from './track.js';
import { SPIN_SECONDS } from './karts.js';

const BOX_RESPAWN_SECONDS = 6;
const SHELL_SPEED = 720;
const SHELL_RANGE = 900;

export function createItemWorld(random) {
  const boxes = ITEM_BOX_SPOTS.map((spot) => {
    const p = pointAtProgress(spot);
    return { x: p[0], y: p[1], progress: spot, active: true, respawn: 0 };
  });
  return {
    boxes,
    shells: [],   // { x, y, angle, owner, travelled }
    oils: [],     // { x, y, age }
    random,
  };
}

// A kart touching an active box picks an item. Returns the kart's new item or null.
export function pickupBoxes(world, kart, dt) {
  for (const box of world.boxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    if (kart.item === null && distance(kart.x, kart.y, box.x, box.y) < 40) {
      box.active = false;
      box.respawn = BOX_RESPAWN_SECONDS;
      kart.item = ITEM_KINDS[Math.floor(world.random() * ITEM_KINDS.length)];
      return kart.item;
    }
  }
  return null;
}

// Use the kart's held item. Returns a short label for the HUD toast.
export function useItem(world, kart) {
  const kind = kart.item;
  if (kind === null) return null;
  kart.item = null;
  if (kind === 'BOOST') {
    kart.boost = Math.max(kart.boost, 1.6);
    return 'BOOST!';
  }
  if (kind === 'SHELL') {
    world.shells.push({
      x: kart.x + Math.cos(kart.angle) * 34,
      y: kart.y + Math.sin(kart.angle) * 34,
      angle: kart.angle,
      owner: kart.index,
      travelled: 0,
    });
    return 'SHELL AWAY!';
  }
  if (kind === 'OIL') {
    world.oils.push({
      x: kart.x - Math.cos(kart.angle) * 34,
      y: kart.y - Math.sin(kart.angle) * 34,
      age: 0,
      owner: kart.index,
    });
    return 'OIL DROPPED!';
  }
  if (kind === 'SHIELD') {
    kart.shield = 12;
    return 'SHIELD UP!';
  }
  return null;
}

// Move shells; a shell spins the first rival it touches, exactly once.
export function stepShells(world, karts, dt, onSpin) {
  for (let i = world.shells.length - 1; i >= 0; i -= 1) {
    const shell = world.shells[i];
    shell.x += Math.cos(shell.angle) * SHELL_SPEED * dt;
    shell.y += Math.sin(shell.angle) * SHELL_SPEED * dt;
    shell.travelled += SHELL_SPEED * dt;
    let hit = shell.travelled > SHELL_RANGE;
    for (const kart of karts) {
      if (kart.index === shell.owner || kart.finished || kart.spin > 0) continue;
      if (distance(shell.x, shell.y, kart.x, kart.y) < 38) {
        hit = true;
        if (kart.shield > 0) {
          kart.shield = 0;
        } else {
          kart.spin = SPIN_SECONDS;
          if (onSpin) onSpin(kart);
        }
        break;
      }
    }
    if (hit) world.shells.splice(i, 1);
  }
}

// A kart driving over oil spins once; the dropper is safe from its own slick
// for the first second.
export function stepOils(world, karts, dt, onSpin) {
  for (let i = world.oils.length - 1; i >= 0; i -= 1) {
    const oil = world.oils[i];
    oil.age += dt;
    if (oil.age > 20) {
      world.oils.splice(i, 1);
      continue;
    }
    for (const kart of karts) {
      if (kart.finished || kart.spin > 0) continue;
      // The dropper is safe from its own slick for the first second.
      if (kart.index === oil.owner && oil.age < 1) continue;
      if (distance(oil.x, oil.y, kart.x, kart.y) < 30) {
        if (kart.shield > 0) {
          kart.shield = 0;
        } else {
          kart.spin = SPIN_SECONDS;
          if (onSpin) onSpin(kart);
        }
        world.oils.splice(i, 1);
        break;
      }
    }
  }
}

// The storm gauge: fills while drifting and on pickups; full storm opens the
// flood gate for a while, then drains.
export function stepStorm(race, dt) {
  if (race.shortcutOpen) {
    race.shortcutTimer -= dt;
    race.storm = clamp(race.storm - (100 / SHORTCUT.openSeconds) * dt, 0, 100);
    if (race.shortcutTimer <= 0) race.shortcutOpen = false;
  } else {
    race.storm = clamp(race.storm + 1.1 * dt, 0, 100);
    if (race.storm >= 100) {
      race.shortcutOpen = true;
      race.shortcutTimer = SHORTCUT.openSeconds;
    }
  }
}
