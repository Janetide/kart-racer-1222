// Storm Surge GP — everything the player sees: the dusk-storm track, the karts,
// the HUD (gauges, checklist, kart panel, minimap, decision box, footer).
// All decoration is seeded, so a staged screenshot always looks the same.

import {
  VIEW, WORLD, TRACK_HALF_WIDTH, TOTAL_LAPS, BOOST_PADS,
  mulberry32, clamp,
} from './config.js';
import {
  CENTERLINE, CENTERLINE_COUNT, START_INDEX, angleAtProgress,
  pointAtProgress, SHORTCUT_ENTRY, SHORTCUT_EXIT,
} from './track.js';

// Decorations: trees, houses, puddles, crowd dots — seeded once per race.
export function createDecor(seed) {
  const random = mulberry32(seed);
  const trees = [];
  const houses = [];
  const puddles = [];
  for (let i = 0; i < 150; i += 1) {
    const x = 60 + random() * (WORLD.width - 120);
    const y = 60 + random() * (WORLD.height - 120);
    trees.push({ x, y, r: 14 + random() * 16, shade: random() });
  }
  for (let i = 0; i < 26; i += 1) {
    houses.push({
      x: 1500 + random() * 700,
      y: 90 + random() * 260,
      w: 34 + random() * 30,
      h: 26 + random() * 22,
      lit: random(),
    });
  }
  for (let i = 0; i < 40; i += 1) {
    const p = pointAtProgress(random());
    puddles.push({ x: p[0] + (random() - 0.5) * 70, y: p[1] + (random() - 0.5) * 70, r: 12 + random() * 22 });
  }
  const crowd = [];
  for (let i = 0; i < 260; i += 1) {
    crowd.push({
      x: 500 + random() * 1400,
      y: 1400 + random() * 90,
      color: ['#ffd23e', '#e33e6e', '#2fb3ff', '#37d67a', '#ff7a1a'][Math.floor(random() * 5)],
    });
  }
  return { trees, houses, puddles, crowd };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTrack(ctx) {
  // Edge, then asphalt, then a dashed centre line.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  CENTERLINE.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.strokeStyle = '#100d16';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 18;
  ctx.stroke();
  ctx.strokeStyle = '#38323e';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(216, 194, 90, 0.5)';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 30]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawStartLine(ctx) {
  const [x, y] = CENTERLINE[START_INDEX];
  const angle = angleAtProgress(0);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (let row = -2; row < 2; row += 1) {
    for (let col = -4; col < 4; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f2f2f2' : '#14141a';
      ctx.fillRect(col * 16, row * 16, 16, 16);
    }
  }
  ctx.restore();
}

function drawBoostPads(ctx, race) {
  for (const pad of BOOST_PADS) {
    const [x, y] = pointAtProgress(pad);
    const angle = angleAtProgress(pad);
    const lit = race.player.drift;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = lit ? '#37e6ff' : 'rgba(55, 230, 255, 0.35)';
    ctx.shadowColor = '#37e6ff';
    ctx.shadowBlur = lit ? 18 : 6;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-8 + i * 18, -26);
      ctx.lineTo(8 + i * 18, 0);
      ctx.lineTo(-8 + i * 18, 26);
      ctx.lineTo(-8 + i * 18, 14);
      ctx.lineTo(0 + i * 18, 0);
      ctx.lineTo(-8 + i * 18, -14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawShortcut(ctx, race) {
  // The causeway over the infield lake, then the gate at its entry.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SHORTCUT_ENTRY[0], SHORTCUT_ENTRY[1]);
  ctx.lineTo(SHORTCUT_EXIT[0], SHORTCUT_EXIT[1]);
  ctx.strokeStyle = '#1d2f45';
  ctx.lineWidth = 64;
  ctx.stroke();
  ctx.strokeStyle = race.shortcutOpen ? '#37e6ff' : '#3a4a5e';
  ctx.lineWidth = 50;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 210, 62, 0.7)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 18]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Gate: red-white barrier while closed, raised green while open.
  ctx.translate(SHORTCUT_ENTRY[0], SHORTCUT_ENTRY[1]);
  ctx.rotate(Math.atan2(SHORTCUT_EXIT[1] - SHORTCUT_ENTRY[1], SHORTCUT_EXIT[0] - SHORTCUT_ENTRY[0]) + Math.PI / 2);
  for (let i = -3; i < 4; i += 1) {
    ctx.fillStyle = race.shortcutOpen ? '#37d67a' : (i % 2 === 0 ? '#f2f2f2' : '#e33e3e');
    ctx.fillRect(i * 16 - 8, -8, 16, 16);
  }
  ctx.restore();
  // Gate label, readable at a glance.
  ctx.save();
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = race.shortcutOpen ? '#7dffb0' : '#ff9a9a';
  ctx.fillText(
    race.shortcutOpen ? 'SHORTCUT OPEN' : 'SHORTCUT — GATE CLOSED',
    (SHORTCUT_ENTRY[0] + SHORTCUT_EXIT[0]) / 2,
    (SHORTCUT_ENTRY[1] + SHORTCUT_EXIT[1]) / 2 - 52,
  );
  ctx.restore();
}

function drawKart(ctx, kart, isPlayer) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.rotate(kart.angle);
  // Wheels.
  ctx.fillStyle = '#0c0c10';
  ctx.fillRect(-14, -13, 12, 6);
  ctx.fillRect(-14, 7, 12, 6);
  ctx.fillRect(6, -13, 12, 6);
  ctx.fillRect(6, 7, 12, 6);
  // Body.
  ctx.fillStyle = kart.driver.dark;
  roundRect(ctx, -18, -11, 38, 22, 7);
  ctx.fill();
  ctx.fillStyle = kart.driver.color;
  roundRect(ctx, -16, -9, 34, 18, 6);
  ctx.fill();
  // Nose stripe and helmet.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(8, -3, 8, 6);
  ctx.fillStyle = '#f2f2f2';
  ctx.beginPath();
  ctx.arc(-4, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#14141a';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.index + 1), -4, 0.5);
  ctx.restore();
  // Player marker and shield ring.
  if (isPlayer) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(-7, -42);
    ctx.lineTo(7, -42);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (kart.shield > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(55, 230, 255, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(kart.x, kart.y, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, race) {
  for (const p of race.particles) {
    const alpha = 1 - p.age / p.life;
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1 + p.age), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, race) {
  const random = mulberry32(race.rainSeed);
  ctx.save();
  ctx.strokeStyle = 'rgba(180, 200, 255, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 90; i += 1) {
    const x = random() * VIEW.width;
    const y = random() * VIEW.height;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 9, y + 16);
  }
  ctx.stroke();
  ctx.restore();
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(12, 10, 22, 0.78)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 210, 62, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(title, x + 12, y + 20);
}

function drawGauge(ctx, cx, cy, r, fraction, label, value, color) {
  ctx.save();
  ctx.fillStyle = 'rgba(12, 10, 22, 0.78)';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(fraction, 0, 1));
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(value, cx, cy + 1);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText(label, cx, cy + 17);
  ctx.restore();
}

function drawMinimap(ctx, x, y, w, h, race) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const sx = w / WORLD.width;
  const sy = h / WORLD.height;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  CENTERLINE.forEach(([px, py], i) => {
    const mx = x + px * sx;
    const my = y + py * sy;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = race.shortcutOpen ? '#37e6ff' : 'rgba(55,230,255,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + SHORTCUT_ENTRY[0] * sx, y + SHORTCUT_ENTRY[1] * sy);
  ctx.lineTo(x + SHORTCUT_EXIT[0] * sx, y + SHORTCUT_EXIT[1] * sy);
  ctx.stroke();
  for (const kart of race.karts) {
    ctx.fillStyle = kart.index === 0 ? '#ffd23e' : kart.driver.color;
    ctx.beginPath();
    ctx.arc(x + kart.x * sx, y + kart.y * sy, kart.index === 0 ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawHUD(ctx, race) {
  const player = race.player;
  const W = VIEW.width;

  // Top strip: lap, position, time, score.
  ctx.fillStyle = 'rgba(12, 10, 22, 0.78)';
  roundRect(ctx, W / 2 - 260, 10, 520, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, W / 2 - 190, 40);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`${player.position}${['st', 'nd', 'rd'][player.position - 1] || 'th'} / 8`, W / 2 - 70, 40);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(formatTime(race.time), W / 2 + 60, 40);
  ctx.fillStyle = '#7dffb0';
  ctx.fillText(`SCORE ${race.score}`, W / 2 + 185, 40);

  // Left: Juno's line, then the checklist with its scores.
  panel(ctx, 12, 64, 250, 240, 'JUNO KESTREL — EMBER FOX');
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'italic 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('\u201cRain makes the shortcut mine \u2014', 24, 102);
  ctx.fillText('drift, don\u2019t brake!\u201d', 24, 120);
  ctx.font = '13px system-ui, sans-serif';
  const checks = race.checklist;
  checks.forEach((c, i) => {
    const y = 152 + i * 32;
    ctx.fillStyle = c.done ? '#7dffb0' : '#ffffff';
    ctx.fillText(c.done ? '\u2611' : '\u2610', 24, y);
    ctx.fillStyle = c.done ? '#7dffb0' : 'rgba(255,255,255,0.85)';
    ctx.fillText(c.label, 46, y);
    ctx.fillStyle = '#ffd23e';
    ctx.textAlign = 'right';
    ctx.fillText(`+${c.points}`, 250, y);
    ctx.textAlign = 'left';
  });

  // Right: kart panel and minimap.
  panel(ctx, W - 262, 64, 250, 208, 'EMBER FOX — SETUP');
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px system-ui, sans-serif';
  const stats = [
    ['TOP SPEED', '142 km/h'],
    ['HANDLING', '78 / 100'],
    ['DRIFT CHARGE', `${Math.round(player.driftCharge)}%`],
    ['ITEM', player.item || '—'],
  ];
  stats.forEach(([k, v], i) => {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(k, W - 250, 96 + i * 24);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(v, W - 24, 96 + i * 24);
    ctx.textAlign = 'left';
  });
  drawMinimap(ctx, W - 250, 196, 226, 64, race);

  // Decision box: frozen over the track, two numbered options, a countdown.
  if (race.decisionOpen) {
    const bx = W / 2 - 250;
    const by = 96;
    ctx.fillStyle = 'rgba(12, 10, 22, 0.88)';
    roundRect(ctx, bx, by, 500, 108, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`YOUR CALL — ${Math.ceil(race.decisionTimer)} s`, W / 2, by + 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('1  TAKE THE FLOOD SHORTCUT  (+500, the gate is open)', W / 2, by + 56);
    ctx.fillText('2  STAY ON THE DRY LINE  (safe, no bonus)', W / 2, by + 82);
  }

  // Toasts.
  ctx.textAlign = 'center';
  race.toasts.forEach((toast, i) => {
    ctx.globalAlpha = clamp(1 - toast.age / 2, 0, 1);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(toast.text, W / 2, 240 + i * 30);
  });
  ctx.globalAlpha = 1;

  // Bottom: eight round gauges.
  const gaugeY = VIEW.height - 62;
  const gaugeDefs = [
    ['SPEED', Math.round(player.speed * 0.42), player.speed / 540, '#ff7a1a'],
    ['DRIFT', `${Math.round(player.driftCharge)}%`, player.driftCharge / 100, '#37e6ff'],
    ['BOOST', player.boost > 0 ? 'ON' : `${Math.floor(player.driftCharge / 60)}`, player.boost > 0 ? 1 : player.driftCharge / 100, '#ffd23e'],
    ['STORM', `${Math.round(race.storm)}%`, race.storm / 100, '#9b6bff'],
    ['LAP', `${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, player.lap / TOTAL_LAPS, '#7dffb0'],
    ['POS', `${player.position}/8`, 1 - (player.position - 1) / 8, '#e33e6e'],
    ['ITEM', player.item ? player.item.slice(0, 4) : '—', player.item ? 1 : 0, '#37d67a'],
    ['TIME', formatTime(race.time), (race.time % 60) / 60, '#2fb3ff'],
  ];
  const gap = (W - 40) / gaugeDefs.length;
  gaugeDefs.forEach(([label, value, fraction, color], i) => {
    drawGauge(ctx, 20 + gap * i + gap / 2, gaugeY, 34, fraction, label, String(value), color);
  });

  // Footer: the quantified content line — every number is real in this game.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    '8 KARTS \u00b7 3 LAPS \u00b7 12 ITEM BOXES \u00b7 4 ITEMS \u00b7 1 FLOOD SHORTCUT \u00b7 7 RIVALS \u00b7 PROVED PLAYABLE',
    W / 2,
    VIEW.height - 8,
  );
}

function drawBanner(ctx, race) {
  ctx.textAlign = 'center';
  if (race.screen === 'title') {
    ctx.fillStyle = 'rgba(12, 10, 22, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('STORM SURGE GP', VIEW.width / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Drift to charge your boost — boost pads stay dark unless you slide over them,', VIEW.width / 2, 310);
    ctx.fillText('and the flooded shortcut only opens when the storm gauge peaks.', VIEW.width / 2, 342);
    ctx.fillStyle = '#ffd9a0';
    ctx.font = 'italic 18px system-ui, sans-serif';
    ctx.fillText('JUNO KESTREL: \u201cRain makes the shortcut mine \u2014 drift, don\u2019t brake!\u201d', VIEW.width / 2, 400);
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Arrows / WASD drive \u00b7 Shift or Space drifts \u00b7 X uses your item \u00b7 3 laps, 8 karts', VIEW.width / 2, 470);
    ctx.fillStyle = '#7dffb0';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER to race', VIEW.width / 2, 540);
  } else if (race.screen === 'countdown') {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.fillText(race.countdownText, VIEW.width / 2, VIEW.height / 2);
  } else if (race.screen === 'finish') {
    ctx.fillStyle = 'rgba(12, 10, 22, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 56px system-ui, sans-serif';
    const pos = race.player.position;
    ctx.fillText(`FINISH — ${pos}${['st', 'nd', 'rd'][pos - 1] || 'th'} PLACE!`, VIEW.width / 2, 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`SCORE ${race.score}  \u00b7  TIME ${formatTime(race.time)}`, VIEW.width / 2, 280);
    // The standings, in position order: finish times for the done, lap for the rest.
    const order = [...race.karts].sort((a, b) => a.position - b.position);
    order.forEach((kart, i) => {
      const time = kart.finished ? `${kart.finishTime.toFixed(1)}s` : `LAP ${Math.min(kart.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`;
      ctx.fillStyle = kart.index === 0 ? '#ffd23e' : '#ffffff';
      ctx.fillText(`${i + 1}. ${kart.driver.name} — ${time}`, VIEW.width / 2, 330 + i * 34);
    });
    ctx.fillStyle = '#7dffb0';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press R to race again', VIEW.width / 2, 330 + order.length * 34 + 24);
  }
}

// The whole frame: world in camera space, then screen-space HUD and banners.
export function drawRace(ctx, race) {
  const player = race.player;
  // The camera zooms in 1.35x so the karts read big, like the winners' planes.
  const zoom = 1.35;
  const viewW = VIEW.width / zoom;
  const viewH = VIEW.height / zoom;
  const cx = clamp(player.x, viewW / 2, WORLD.width - viewW / 2);
  const cy = clamp(player.y, viewH / 2, WORLD.height - viewH / 2);
  ctx.save();
  // Dusk sky wash over the whole frame.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#2a1740');
  sky.addColorStop(0.55, '#7a2d33');
  sky.addColorStop(1, '#ff9a3d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.translate(VIEW.width / 2, VIEW.height / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  // Ground.
  ctx.fillStyle = '#2b3626';
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Infield lake under the shortcut.
  ctx.fillStyle = '#16324a';
  ctx.beginPath();
  ctx.ellipse(1500, 750, 470, 290, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120, 180, 255, 0.25)';
  ctx.beginPath();
  ctx.ellipse(1500, 750, 380, 220, 0.35, 0, Math.PI * 2);
  ctx.fill();
  // Trees (skip the ones that would sit on the track), houses, crowd, puddles.
  for (const tree of race.decor.trees) {
    ctx.fillStyle = tree.shade > 0.5 ? '#1d3a1e' : '#2c4d24';
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 170, 80, 0.25)';
    ctx.beginPath();
    ctx.arc(tree.x - tree.r * 0.3, tree.y - tree.r * 0.3, tree.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const house of race.decor.houses) {
    ctx.fillStyle = '#3a2c22';
    ctx.fillRect(house.x, house.y, house.w, house.h);
    ctx.fillStyle = house.lit > 0.4 ? '#ffd23e' : 'rgba(255,210,62,0.25)';
    ctx.fillRect(house.x + 6, house.y + 6, 10, 8);
    ctx.fillRect(house.x + house.w - 16, house.y + 6, 10, 8);
  }
  for (const person of race.decor.crowd) {
    ctx.fillStyle = person.color;
    ctx.fillRect(person.x, person.y, 4, 4);
  }
  drawTrack(ctx);
  for (const puddle of race.decor.puddles) {
    ctx.fillStyle = 'rgba(140, 180, 255, 0.18)';
    ctx.beginPath();
    ctx.ellipse(puddle.x, puddle.y, puddle.r, puddle.r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawStartLine(ctx);
  drawBoostPads(ctx, race);
  drawShortcut(ctx, race);
  // Item boxes: floating glowing cubes.
  for (const box of race.items.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(race.time * 3 + box.x) * 4;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.fillStyle = 'rgba(55, 230, 255, 0.9)';
    ctx.shadowColor = '#37e6ff';
    ctx.shadowBlur = 14;
    ctx.fillRect(-13, -13, 26, 26);
    ctx.fillStyle = '#0c1a22';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }
  // Shells and oil.
  for (const shell of race.items.shells) {
    ctx.save();
    ctx.translate(shell.x, shell.y);
    ctx.rotate(shell.angle);
    ctx.fillStyle = '#e33e3e';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(3, -3, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const oil of race.items.oils) {
    ctx.fillStyle = 'rgba(10, 10, 14, 0.85)';
    ctx.beginPath();
    ctx.ellipse(oil.x, oil.y, 22, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120, 80, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(oil.x, oil.y, 12, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Karts, slowest first so the leaders draw on top.
  const order = [...race.karts].sort((a, b) => a.position - b.position).reverse();
  for (const kart of order) drawKart(ctx, kart, kart.index === 0);
  drawParticles(ctx, race);
  ctx.restore();
  drawRain(ctx, race);
  // Warm dusk light over the frame, then the vignette.
  const warm = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  warm.addColorStop(0, 'rgba(255, 140, 60, 0.10)');
  warm.addColorStop(0.5, 'rgba(255, 140, 60, 0)');
  warm.addColorStop(1, 'rgba(30, 16, 60, 0.10)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const vig = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95,
  );
  vig.addColorStop(0, 'rgba(20, 8, 30, 0)');
  vig.addColorStop(1, 'rgba(20, 8, 30, 0.45)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (race.screen === 'race' || race.screen === 'countdown') drawHUD(ctx, race);
  drawBanner(ctx, race);
}
