// Entry point: read the seed, wire the keyboard, draw. The ?shot= states
// stage real runs through the game's own rules so screenshots show the
// cover, an ordinary encounter, the changed return and the run's end.

import { newRun, step, wait, eat, choose } from "./game.js";
import { render } from "./render.js";

const params = new URLSearchParams(location.search);
const seed = params.get("seed") || "MOUNTAIN-7";
const app = document.getElementById("app");
let state = newRun(seed);

function give(s, ...gear) { for (const g of gear) s.gear.add(g); }
function placeBeside(s, target) {
  // Stand on open floor next to a target tile, facing it.
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const x = target.x + dx, y = target.y + dy;
    if (!"#^TA".includes(s.world.grid[y][x])) {
      s.x = x; s.y = y; return { dx: -dx, dy: -dy };
    }
  }
  return { dx: 0, dy: 0 };
}

function stage(shot) {
  const s = state;
  if (shot === "cover") {
    s.clueRead = true;
    give(s, "crampons");
    s.log.unshift("Gear: crampons (c) — ice (~) becomes a road instead of a fall.");
    s.log.unshift("Region 1 of 9 — Trailhead Pines. The pass climbs to region 9.");
  } else if (shot === "encounter") {
    s.clueRead = true; s.hp = 11; s.turns = 84;
    give(s, "crampons", "spear", "rope");
    s.visited = new Set([1, 2, 3, 6, 5]);
    const foe = s.world.foes.find((f) => f.home === 5) ?? s.world.foes[3];
    const dir = placeBeside(s, foe);
    step(s, dir.dx, dir.dy);           // bump: opens the choice menu
  } else if (shot === "return" || shot === "end") {
    s.clueRead = true; s.hp = 9; s.turns = 231; s.kills = 2; s.fed = 1;
    give(s, "crampons", "spear", "rope", "cloak", "lantern", "bell");
    s.visited = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const dir = placeBeside(s, s.world.goal);
    step(s, dir.dx, dir.dy);           // finish the quest; the pass changes
    if (shot === "return") {
      const foe = s.world.foes.find((f) => f.home === 5);
      if (foe) { s.x = foe.x - 3; s.y = foe.y; }
      s.turns = 258;
    } else {
      s.hp = 7; s.turns = 342;
      const home = placeBeside(s, s.world.exit);
      step(s, home.dx, home.dy);       // step onto the beacon: run won
    }
  }
}

stage(params.get("shot") || "");
render(app, state);

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};
addEventListener("keydown", (event) => {
  const key = event.key;
  if (MOVES[key]) { step(state, ...MOVES[key]); event.preventDefault(); }
  else if (key === "." || key === " ") wait(state);
  else if (key === "e" || key === "E") eat(state);
  else if (["1", "2", "3", "4"].includes(key)) choose(state, Number(key));
  else if (key === "r" || key === "R") state = newRun(seed);
  else if (key === "n" || key === "N") {
    const next = "PASS-" + Math.floor(performance.now() % 100000);
    location.search = `?seed=${next}`;
    return;
  } else return;
  render(app, state);
});
