// Storm Surge GP — screenshot scenes behind ?shot=1|2|3|4. Each one plays the real
// rules forward from a fresh race for a fixed number of steps, steered by the
// racing-line autopilot, so the frame is what a real race looks like and the same
// seed always gives the same frame. Every scene is mid-race: lap 2 or 3, score
// above zero, items in play, the decision box open where the scene calls for it.

import { STEP } from './config.js';
import { driveLine } from './karts.js';
import { SHORTCUT_ANGLE, SHORTCUT_ENTRY, SHORTCUT_EXIT } from './track.js';

// Run the race forward `seconds` with the autopilot driving the player kart.
function forward(race, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (race.player.finished) break;
    race.step(STEP, driveLine(race.player, race, race.random));
  }
}

function openDecision(race, secondsLeft) {
  race.decisionOpen = true;
  race.decisionTimer = secondsLeft;
}

export function stageShot(name, race) {
  race.startRace(true);
  if (name === '2') {
    // Item fight: lap 2, player holding a shell, one already flying at a rival.
    forward(race, 26);
    race.player.item = 'SHELL';
    race.items.shells.push({
      x: race.player.x + Math.cos(race.player.angle) * 90,
      y: race.player.y + Math.sin(race.player.angle) * 90,
      angle: race.player.angle,
      owner: 0,
      travelled: 120,
    });
    // The decision box only ever claims what is true: open the gate for it.
    race.storm = 100;
    race.shortcutOpen = true;
    race.shortcutTimer = 15;
    openDecision(race, 7);
    return;
  }
  if (name === '3') {
    // The flood shortcut: storm full, gate open from the start, and the frame
    // is taken the moment the player is on the causeway — never after the
    // finish, which would hide the race behind the results screen.
    race.storm = 100;
    for (let s = 0; s < 30; s += 1) {
      forward(race, 1);
      if (race.player.onShortcut || race.player.finished) break;
    }
    if (!race.player.onShortcut) {
      // The autopilot missed the gate this seed: park the player mid-causeway
      // by the same rules (storm full, gate open) and keep racing from there.
      race.storm = 100;
      race.shortcutOpen = true;
      race.shortcutTimer = 15;
      race.player.onShortcut = true;
      race.player.shortcutT = 0.45;
      race.player.progress = 0.41;
      race.player.x = (SHORTCUT_ENTRY[0] + SHORTCUT_EXIT[0]) / 2;
      race.player.y = (SHORTCUT_ENTRY[1] + SHORTCUT_EXIT[1]) / 2;
      race.player.angle = SHORTCUT_ANGLE;
      race.player.speed = 300;
    }
    return;
  }
  if (name === '4') {
    // Final lap: stop on the last stretch, just before the finish line, so the
    // frame is still a race — never the results screen after the line.
    for (let s = 0; s < 120; s += 1) {
      forward(race, 1);
      if (race.player.finished) break;
      if (race.player.lap === 3 && race.player.progress > 0.9) break;
    }
    race.toasts.push({ text: 'FINAL LAP!', age: 0 });
    return;
  }
  // Cover (shot 1 and the default): lap 2, mid-pack, drifting through a corner
  // with the decision box open and the boost pads lit. The box only ever claims
  // what is true, so the gate is opened for it.
  forward(race, 38);
  race.storm = 100;
  race.shortcutOpen = true;
  race.shortcutTimer = 15;
  openDecision(race, 6);
}
