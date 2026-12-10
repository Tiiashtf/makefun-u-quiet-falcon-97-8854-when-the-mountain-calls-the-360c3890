// World generation: a seeded pass of nine connected regions (3x3), one
// quest, one true clue, gear placed before the danger it opens, and a
// return journey that visibly changes the pass.

import { makeRng, hashSeed } from "./random.js";
import { REGION_NAMES, GEAR, QUESTS, FOES } from "./content.js";

export const W = 57, H = 27;            // 3x3 regions of 19x9
export const RW = 19, RH = 9;

// Region number 1..9, counted from the valley floor up: 1-3 low, 7-9 high.
export function regionAt(x, y) {
  const col = Math.min(2, Math.floor(x / RW));
  const rowFromTop = Math.min(2, Math.floor(y / RH));
  return (2 - rowFromTop) * 3 + col + 1;
}
export function regionName(n) { return REGION_NAMES[n - 1]; }
function regionOrigin(n) {
  const col = (n - 1) % 3, rowFromBottom = Math.floor((n - 1) / 3);
  return { x: col * RW, y: (2 - rowFromBottom) * RH };
}
function center(n) {
  const o = regionOrigin(n);
  return { x: o.x + Math.floor(RW / 2), y: o.y + Math.floor(RH / 2) };
}

const SNAKE = [1, 2, 3, 6, 5, 4, 7, 8, 9]; // the one connected pass

export function generate(seedText) {
  const rng = makeRng(hashSeed(seedText));
  const quest = QUESTS[Math.abs(hashSeed(seedText)) % QUESTS.length];
  const grid = Array.from({ length: H }, () => Array(W).fill("#"));

  // Dress the rock: peaks high up, pines low down.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const r = regionAt(x, y);
    if (r >= 7 && rng.chance(0.30)) grid[y][x] = "^";
    else if (r <= 3 && rng.chance(0.22)) grid[y][x] = "T";
    else if (rng.chance(0.06)) grid[y][x] = "^";
  }

  // Carve each region a small clearing, then join the clearings in snake
  // order so all nine regions are one connected pass.
  const hubs = {};
  for (const n of SNAKE) {
    const c = center(n);
    c.x += rng.int(-3, 3); c.y += rng.int(-1, 1);
    hubs[n] = c;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -5; dx <= 5; dx++) {
      if (Math.abs(dx) + Math.abs(dy) * 2 <= 6 && rng.chance(0.9)) {
        const x = c.x + dx, y = c.y + dy;
        if (x > 0 && y > 0 && x < W - 1 && y < H - 1) grid[y][x] = ".";
      }
    }
  }
  const carve = (x, y, ch = ".") => {
    if (x > 0 && y > 0 && x < W - 1 && y < H - 1) grid[y][x] = ch;
  };
  for (let i = 0; i < SNAKE.length - 1; i++) {
    let { x, y } = hubs[SNAKE[i]];
    const t = hubs[SNAKE[i + 1]];
    let guard = 0;
    while ((x !== t.x || y !== t.y) && guard++ < 300) {
      if (x !== t.x && (y === t.y || rng.chance(0.62))) x += Math.sign(t.x - x);
      else y += Math.sign(t.y - y);
      carve(x, y);
      if (rng.chance(0.35)) carve(x + rng.int(-1, 1), y + rng.int(-1, 1));
    }
  }

  // Themed danger patches, one kind per high region.
  const patch = (region, ch, count) => {
    const o = regionOrigin(region);
    for (let i = 0; i < count; i++) {
      const x = o.x + rng.int(2, RW - 3), y = o.y + rng.int(1, RH - 2);
      if (grid[y][x] === ".") grid[y][x] = ch;
    }
  };
  patch(4, ",", 16); patch(5, "*", 16); patch(6, "~", 18);
  patch(7, ",", 10); patch(8, "%", 18); patch(2, ",", 6);

  // The quest gate: a band of the quest's danger across region 9's throat,
  // so the key gear genuinely gates the goal.
  const gateCh = { relic: "O", curse: "%", beast: "*" }[quest.id];
  const g9 = regionOrigin(9), goal = { x: g9.x + RW - 4, y: g9.y + 4 };
  for (let y = g9.y + 1; y < g9.y + RH - 1; y++) {
    for (let x = goal.x - 3; x <= goal.x - 2; x++) grid[y][x] = gateCh;
  }
  for (let y = goal.y - 2; y <= goal.y + 2; y++)
    for (let x = goal.x - 1; x <= goal.x + 2; x++) carve(x, y);
  grid[goal.y][goal.x] = quest.goalGlyph;
  // Make sure the road reaches the gate.
  let gx = hubs[8].x, gy = hubs[8].y, guard = 0;
  while (gx < goal.x - 4 && guard++ < 200) { gx++; carve(gx, gy); }
  while (gy !== goal.y && guard++ < 400) { gy += Math.sign(goal.y - gy); carve(gx, gy); }

  // Start, exit beacon and the true clue.
  const start = { ...hubs[1] };
  const exit = { x: start.x - 3, y: start.y };
  carve(exit.x, exit.y); grid[exit.y][exit.x] = "X";
  const clueAt = { ...hubs[3] };
  grid[clueAt.y][clueAt.x] = "?";

  // Gear: the quest's key piece waits in region 5 or 7, the rest scatter
  // through regions 1-8 on open floor.
  const items = [];
  const freeFloor = (region) => {
    const o = regionOrigin(region);
    for (let tries = 0; tries < 80; tries++) {
      const x = o.x + rng.int(1, RW - 2), y = o.y + rng.int(1, RH - 2);
      if (grid[y][x] === "." && !items.some((it) => it.x === x && it.y === y)
          && !(x === start.x && y === start.y)) return { x, y };
    }
    return { ...hubs[region] };
  };
  const keySpot = freeFloor(rng.pick([5, 7]));
  items.push({ ...keySpot, gear: quest.keyGear });
  const others = rng.shuffle(Object.keys(GEAR).filter((g) => g !== quest.keyGear));
  const homes = rng.shuffle([1, 2, 4, 5, 6, 7, 8, 3]);
  others.forEach((gear, i) => items.push({ ...freeFloor(homes[i]), gear }));
  for (const region of [2, 4, 6, 8]) items.push({ ...freeFloor(region), ration: true });

  // Ordinary inhabitants of the pass.
  const foes = [];
  for (const region of [2, 3, 4, 5, 6, 7, 8]) {
    const spot = freeFloor(region);
    const kind = FOES[rng.int(0, FOES.length - 1)];
    foes.push({ ...spot, ...kind, maxHp: kind.hp, home: region, awake: false });
  }

  return { seedText, quest, grid, start, exit, goal, clueAt, items, foes, hubs };
}

// The way back is not the way up: an avalanche seals the old road through
// the middle regions, storm and ice spread, and the pass wakes up angry.
// A scree side-path always remains, so the return is hard, never impossible.
export function changePassForReturn(world) {
  const rng = makeRng(hashSeed(world.seedText + ":return"));
  const { grid } = world;
  const notes = [];
  let sealed = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const r = regionAt(x, y);
    if (r >= 4 && r <= 6 && grid[y][x] === "." && rng.chance(0.30)) {
      grid[y][x] = "A"; sealed++;
    } else if (r === 6 && grid[y][x] === "." && rng.chance(0.35)) grid[y][x] = "~";
    else if (r === 5 && grid[y][x] === "." && rng.chance(0.35)) grid[y][x] = "*";
    else if (r === 8 && grid[y][x] === "." && rng.chance(0.3)) grid[y][x] = "%";
  }
  // The avalanche leaves one honest scree traverse: a changed, slower road
  // home along the old hubs, so the return is hard, never impossible.
  const route = [world.goal, ...[8, 7, 4, 5, 6, 3, 2, 1].map((n) => world.hubs[n]), world.exit];
  for (let i = 0; i < route.length - 1; i++) {
    let { x, y } = route[i];
    const t = route[i + 1];
    let guard = 0;
    while ((x !== t.x || y !== t.y) && guard++ < 300) {
      if (x !== t.x && (y === t.y || rng.chance(0.6))) x += Math.sign(t.x - x);
      else y += Math.sign(t.y - y);
      if ("#^TA".includes(grid[y][x])) grid[y][x] = ",";
    }
  }
  grid[world.exit.y][world.exit.x] = "X";
  if (sealed) notes.push(`An avalanche has sealed ${sealed} stretches of the old road (A).`);
  notes.push("Storm scour (*) and fresh ice (~) spread over the middle pass.");
  notes.push("What still lives here is awake now, and angrier (+1 bite).");
  for (const foe of world.foes) { foe.bite += 1; foe.awake = true; }
  return notes;
}
