// Turn logic: movement, hazard gear-checks, pickups, the quest, the
// changed return, death and victory. Rendering and keys live elsewhere.

import { generate, changePassForReturn, regionAt, regionName, W, H } from "./world.js";
import { GEAR, HAZARDS } from "./content.js";
import { makeRng, hashSeed } from "./random.js";

const SOLID = new Set(["#", "^", "T", "A"]);

export function newRun(seedText) {
  const world = generate(seedText);
  return {
    world, seedText,
    x: world.start.x, y: world.start.y,
    hp: 14, maxHp: 14, rations: 2, turns: 0,
    gear: new Set(), visited: new Set([1]),
    phase: "climb",            // climb -> return -> won | dead
    clueRead: false, kills: 0, fed: 0, hurtBy: null,
    encounter: null,           // foe index while a choice is open
    braced: false,
    log: [
      `Seed ${seedText}. One quest: ${world.quest.title.toLowerCase()}.`,
      world.quest.intro,
      "A true clue waits at the cairn (?) in region 3, Cairn Hollow.",
    ],
    rng: makeRng(hashSeed(seedText + ":turns")),
  };
}

export const regionOf = (s) => regionAt(s.x, s.y);
export const tileAt = (s, x, y) =>
  (x < 0 || y < 0 || x >= W || y >= H) ? "#" : s.world.grid[y][x];
const foeAt = (s, x, y) => s.world.foes.findIndex((f) => f.x === x && f.y === y);

function say(s, line) { s.log.unshift(line); s.log = s.log.slice(0, 6); }

function wound(s, amount, cause) {
  if (amount <= 0) return;
  s.hp -= amount; s.hurtBy = cause;
  if (s.hp <= 0) {
    s.hp = 0; s.phase = "dead";
    say(s, `You die on the pass — ${cause}. The mountain keeps the rest.`);
  }
}

export function clueText(s) {
  const q = s.world.quest, key = GEAR[q.keyGear];
  return `True clue: ${q.goalName} is in region 9, gated — carry the ` +
    `${key.name} (${key.glyph}): ${key.blurb}. Then return to beacon X; ` +
    `the pass will have changed.`;
}

// One keyboard turn. Returns true when a turn was spent.
export function step(s, dx, dy) {
  if (s.phase === "won" || s.phase === "dead" || s.encounter !== null) return false;
  const nx = s.x + dx, ny = s.y + dy;
  const foe = foeAt(s, nx, ny);
  if (foe >= 0) { openEncounter(s, foe); return false; }
  const tile = tileAt(s, nx, ny);
  if (SOLID.has(tile)) { say(s, "Rock. The pass goes another way."); return false; }
  const hazard = HAZARDS[tile];
  if (hazard) {
    const key = Object.keys(GEAR).find((g) => GEAR[g].opens === hazard.kind);
    if (key && s.gear.has(key)) {
      say(s, `Your ${GEAR[key].name} makes ${hazard.name} a road.`);
    } else if (hazard.kind === "chasm") {
      say(s, `A chasm (O) with no crossing. You need the ${GEAR[key].name} (${GEAR[key].glyph}).`);
      return false;
    } else {
      let hurt = hazard.hurt;
      if (s.gear.has("shield") && hazard.kind === "ice") hurt = Math.ceil(hurt / 2);
      say(s, `${hazard.name} bites for ${hurt} HP — the ${GEAR[key].name} (${GEAR[key].glyph}) would stop this.`);
      wound(s, hurt, hazard.name);
      if (s.phase === "dead") return true;
    }
  }
  s.x = nx; s.y = ny; s.turns++;
  arrive(s, tile);
  foeTurn(s);
  return true;
}

function arrive(s, tile) {
  const region = regionOf(s);
  if (!s.visited.has(region)) {
    s.visited.add(region);
    say(s, `Region ${region} of 9 — ${regionName(region)}.`);
  }
  const idx = s.world.items.findIndex((it) => it.x === s.x && it.y === s.y);
  if (idx >= 0) {
    const [item] = s.world.items.splice(idx, 1);
    if (item.ration) { s.rations++; say(s, `A cached ration (+). You carry ${s.rations}.`); }
    else {
      s.gear.add(item.gear);
      say(s, `Gear: ${GEAR[item.gear].name} (${GEAR[item.gear].glyph}) — ${GEAR[item.gear].blurb}.`);
    }
  }
  if (tile === "?" && !s.clueRead) { s.clueRead = true; say(s, clueText(s)); }
  if (tile === s.world.quest.goalGlyph && s.phase === "climb") finishQuest(s);
  if (tile === "X" && s.phase === "return") {
    s.phase = "won";
    say(s, "Beacon light, pine smoke, home. You came down alive.");
  } else if (tile === "X" && s.phase === "climb") {
    say(s, "The trailhead beacon (X). The quest is still up there.");
  }
}

function finishQuest(s) {
  const q = s.world.quest;
  if (q.id === "beast" && !s.gear.has("bell")) {
    say(s, "The pass-beast (B) will not yield to bare hands — the ward bell (b) drives it out.");
    return;
  }
  s.world.grid[s.y][s.x] = ".";
  s.phase = "return";
  say(s, `Quest done: you ${q.verb}. Now get back to the beacon X in region 1.`);
  for (const note of changePassForReturn(s.world)) say(s, note);
}

export function wait(s) {
  if (s.phase === "won" || s.phase === "dead" || s.encounter !== null) return;
  s.turns++; say(s, "You wait, listening to the wind."); foeTurn(s);
}

export function eat(s) {
  if (s.phase === "won" || s.phase === "dead" || s.encounter !== null) return;
  if (!s.rations) { say(s, "No rations left. Caches (+) hide in the pass."); return; }
  if (s.hp >= s.maxHp) { say(s, "You are unhurt; save the ration for a worse hour."); return; }
  s.rations--; s.turns++;
  s.hp = Math.min(s.maxHp, s.hp + 5);
  say(s, `You eat. HP ${s.hp}/${s.maxHp}, rations ${s.rations}.`);
  foeTurn(s);
}

// --- Ordinary encounters: the tactical heart -------------------------------
// Bumping a foe opens a real choice, priced in the open: strike hard and
// take the reply, brace to blunt it and earn an opening, spend a ration to
// end it without blood, or give ground and let it follow you onto worse
// (or better) terrain. Gear rewrites every line of that menu.

export function encounterOptions(s) {
  const foe = s.world.foes[s.encounter];
  const strike = 3 + (s.gear.has("spear") ? 2 : 0) + (s.gear.has("pick") ? 1 : 0)
    + (s.braced ? 2 : 0);
  const bite = Math.max(0, foe.bite - (s.gear.has("bell") ? 1 : 0));
  return [
    { key: "1", name: "Strike", foe,
      text: `deal ${strike} to the ${foe.name} (${foe.hp} HP)` +
        (strike >= foe.hp ? " — a killing blow, no reply" : `, take ${bite} back`) },
    { key: "2", name: "Brace", foe,
      text: s.gear.has("shield")
        ? "shield up: take 0, next strike +2" + (s.gear.has("spear") ? ", spear wounds it for 2" : "")
        : `take ${Math.max(0, bite - 2)}, next strike +2` +
          (s.gear.has("spear") ? ", spear wounds it for 2" : "") },
    { key: "3", name: "Throw a ration", foe,
      text: s.rations > 0
        ? `spend 1 of ${s.rations} rations; it eats instead of fighting — no blood either way`
        : "no rations left to throw" },
    { key: "4", name: "Give ground", foe,
      text: "step back a tile; it follows — lure it off ice, or onto it" },
  ];
}

function openEncounter(s, foeIndex) {
  s.encounter = foeIndex;
  const foe = s.world.foes[foeIndex];
  foe.awake = true;
  say(s, `A ${foe.name} (${foe.glyph}) blocks the way — ${foe.note}. Choose:`);
}

export function choose(s, n) {
  if (s.encounter === null) return;
  const foe = s.world.foes[s.encounter];
  const bite = Math.max(0, foe.bite - (s.gear.has("bell") ? 1 : 0));
  s.turns++;
  if (n === 1) {
    const dmg = 3 + (s.gear.has("spear") ? 2 : 0) + (s.gear.has("pick") ? 1 : 0)
      + (s.braced ? 2 : 0);
    s.braced = false;
    foe.hp -= dmg;
    if (foe.hp <= 0) return slay(s, foe, `Your strike deals ${dmg}. The ${foe.name} drops.`);
    say(s, `You deal ${dmg}; the ${foe.name} (${foe.hp} HP) answers for ${bite}.`);
    wound(s, bite, `a ${foe.name}`);
  } else if (n === 2) {
    const taken = s.gear.has("shield") ? 0 : Math.max(0, bite - 2);
    s.braced = true;
    if (s.gear.has("spear")) {
      foe.hp -= 2;
      if (foe.hp <= 0) return slay(s, foe, "It breaks itself on your braced spear.");
    }
    say(s, `Braced. You take ${taken}; your next strike carries +2.`);
    wound(s, taken, `a ${foe.name}`);
  } else if (n === 3) {
    if (!s.rations) { say(s, "No ration to throw. Choose again."); s.turns--; return; }
    s.rations--; s.fed++;
    s.world.foes.splice(s.encounter, 1);
    s.encounter = null; s.braced = false;
    say(s, `The ${foe.name} takes the ration and lets you pass. No blood.`);
    return;
  } else if (n === 4) {
    const dx = Math.sign(s.x - foe.x), dy = Math.sign(s.y - foe.y);
    const bx = s.x + dx, by = s.y + dy;
    if (!SOLID.has(tileAt(s, bx, by)) && foeAt(s, bx, by) < 0) { s.x = bx; s.y = by; }
    foe.x += dx; foe.y += dy;
    s.encounter = null;
    say(s, `You give ground; the ${foe.name} follows, still hungry.`);
    return;
  }
  if (s.phase !== "dead" && s.encounter !== null && foe.hp > 0) {
    // The choice stays open while it lives and you stand your ground.
  }
  if (s.phase === "dead") s.encounter = null;
}

function slay(s, foe, line) {
  s.world.foes.splice(s.encounter, 1);
  s.encounter = null; s.braced = false; s.kills++;
  say(s, line);
}

// Foes shuffle toward you when close and awake; adjacency starts a choice.
function foeTurn(s) {
  if (s.phase === "won" || s.phase === "dead") return;
  for (let i = 0; i < s.world.foes.length; i++) {
    const foe = s.world.foes[i];
    const dist = Math.abs(foe.x - s.x) + Math.abs(foe.y - s.y);
    if (dist <= 4) foe.awake = true;
    if (!foe.awake || dist === 0) continue;
    if (dist === 1) { openEncounter(s, i); return; }
    if (s.rng.chance(0.75)) {
      const dx = Math.sign(s.x - foe.x), dy = Math.sign(s.y - foe.y);
      const tries = Math.abs(s.x - foe.x) > Math.abs(s.y - foe.y)
        ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
      for (const [mx, my] of tries) {
        const nx = foe.x + mx, ny = foe.y + my;
        if (!SOLID.has(tileAt(s, nx, ny)) && foeAt(s, nx, ny) < 0
            && !(nx === s.x && ny === s.y)) { foe.x = nx; foe.y = ny; break; }
      }
    }
    if (Math.abs(foe.x - s.x) + Math.abs(foe.y - s.y) === 1) {
      openEncounter(s, i); return;
    }
  }
}

export function outcome(s) {
  const q = s.world.quest;
  if (s.phase === "won") return {
    verdict: "YOU CAME DOWN ALIVE",
    lines: [`Quest complete: ${q.title.toLowerCase()} — and the changed pass let you home.`],
  };
  if (s.phase === "dead") return {
    verdict: "THE MOUNTAIN KEEPS YOU",
    lines: [`Death ends the run: killed by ${s.hurtBy ?? "the pass"} in region ` +
      `${regionOf(s)}, ${regionName(regionOf(s))}. Quest: ${q.title.toLowerCase()}.`],
  };
  return null;
}
