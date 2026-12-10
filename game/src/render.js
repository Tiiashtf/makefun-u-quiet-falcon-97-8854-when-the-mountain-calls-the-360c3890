// Rendering: the whole pass at a glance (it is a map-reading game), with a
// side panel that always names the seed, region, quest, clue and gear, so
// the state of the run is legible in one look — or one screenshot.

import { W, H, regionName } from "./world.js";
import { GEAR } from "./content.js";
import { regionOf, encounterOptions, clueText, outcome } from "./game.js";

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const TILE_CLASS = {
  "#": "rock", "^": "peak", "T": "pine", ".": "path", ",": "scree",
  "~": "ice", "O": "chasm", "%": "dark", "*": "wind", "A": "rock",
  "?": "clue", "X": "exit",
};

function mapHtml(s) {
  const itemAt = new Map(s.world.items.map((it) => [
    `${it.x},${it.y}`, it.ration ? "+" : GEAR[it.gear].glyph,
  ]));
  const foeAt = new Map(s.world.foes.map((f) => [`${f.x},${f.y}`, f.glyph]));
  const rows = [];
  for (let y = 0; y < H; y++) {
    let row = "";
    for (let x = 0; x < W; x++) {
      if (x === s.x && y === s.y) { row += `<span class="you">@</span>`; continue; }
      const foe = foeAt.get(`${x},${y}`);
      if (foe) { row += `<span class="foe">${foe}</span>`; continue; }
      const item = itemAt.get(`${x},${y}`);
      if (item) { row += `<span class="gear">${item}</span>`; continue; }
      const tile = s.world.grid[y][x];
      const cls = tile === s.world.quest.goalGlyph ? "goal" : (TILE_CLASS[tile] ?? "path");
      row += `<span class="${cls}">${esc(tile)}</span>`;
    }
    rows.push(row);
  }
  return rows.join("\n");
}

function gearLine(s) {
  const held = [...s.gear].map((g) => `${GEAR[g].name} (${GEAR[g].glyph})`);
  const missing = Object.keys(GEAR).filter((g) => !s.gear.has(g))
    .map((g) => GEAR[g].glyph).join(" ");
  return held.length
    ? `${held.join(", ")}<br><span class="sub">still out there: ${missing}</span>`
    : `none yet — gear gates danger, find it before the high pass`;
}

function sideHtml(s) {
  const q = s.world.quest, region = regionOf(s);
  const phase = { climb: "the climb", return: "THE WAY BACK — pass changed",
    won: "run over", dead: "run over" }[s.phase];
  let html = `<div class="card">
    <h2>THE RUN</h2>
    <p class="big">Seed <b>${esc(s.seedText)}</b> · Region <b>${region} of 9</b> — ${regionName(region)}</p>
    <p>Phase: <b>${phase}</b> · Turn ${s.turns} · Regions seen ${s.visited.size}/9</p>
    <p><span class="hp">HP ${s.hp}/${s.maxHp}</span> · Rations ${s.rations} · Kills ${s.kills} · Fed ${s.fed}</p>
  </div>
  <div class="card">
    <h2>QUEST — ONE PER SEED</h2>
    <p class="big"><b>${q.title}</b>: ${q.verb}, then return to beacon X (region 1).</p>
    <p>${s.clueRead ? esc(clueText(s))
      : `True clue: unread — the cairn (?) in region 3, Cairn Hollow, tells the truth.`}</p>
  </div>
  <div class="card">
    <h2>GEAR — KEYS TO DANGER</h2>
    <p>${gearLine(s)}</p>
  </div>`;

  if (s.encounter !== null) {
    const foe = s.world.foes[s.encounter];
    html += `<div class="card"><h2>ENCOUNTER — CHOOSE</h2>
      <p class="big">A <b>${foe.name}</b> (${foe.glyph}, ${foe.hp} HP, bite ${foe.bite}) — ${foe.note}.</p>` +
      encounterOptions(s).map((o) =>
        `<div class="choice"><b>[${o.key}] ${o.name}</b> — ${esc(o.text)}</div>`).join("") +
      `</div>`;
  }

  const end = outcome(s);
  if (end) {
    html += `<div class="card endbox"><h2>RUN OUTCOME</h2>
      <p class="verdict">${end.verdict}</p>
      ${end.lines.map((l) => `<p>${esc(l)}</p>`).join("")}
      <table class="stats">
        <tr><td>Seed</td><td>${esc(s.seedText)}</td><td>Quest</td><td>${q.title}</td></tr>
        <tr><td>Turns</td><td>${s.turns}</td><td>Regions</td><td>${s.visited.size}/9</td></tr>
        <tr><td>HP left</td><td>${s.hp}/${s.maxHp}</td><td>Gear held</td><td>${s.gear.size}/8</td></tr>
        <tr><td>Kills</td><td>${s.kills}</td><td>Fed instead</td><td>${s.fed}</td></tr>
      </table>
      <p><b>[R]</b> new run, same seed · <b>[N]</b> new seed</p></div>`;
  }

  if (s.encounter === null) {
    html += `<div class="card" id="log"><h2>LOG</h2>` +
      s.log.slice(0, end ? 2 : 3)
        .map((l) => `<p>${esc(l)}</p>`).join("") + `</div>`;
  }
  return html;
}

export function render(app, s) {
  app.innerHTML = `
  <header>
    <h1><span class="peak">/\\</span> WHEN THE MOUNTAIN CALLS</h1>
    <div class="sub">an original ASCII roguelike · nine regions · one quest per seed</div>
  </header>
  <div id="layout">
    <div id="mapbox">
      <pre id="map">${mapHtml(s)}</pre>
      <div id="legend"><b>@</b> you · <b>X</b> beacon home · <b>?</b> true clue ·
      <b>${esc(s.world.quest.goalGlyph)}</b> ${s.world.quest.goalName} ·
      <b>~</b> ice <b>O</b> chasm <b>%</b> dark <b>*</b> wind <b>,</b> scree <b>A</b> avalanche ·
      letters are gear, red glyphs bite</div>
    </div>
    <aside>${sideHtml(s)}</aside>
  </div>
  <div id="foot">
    <div><b>Arrows / WASD / HJKL</b> move · <b>.</b> wait · <b>E</b> eat ration ·
    <b>1–4</b> encounter choice · <b>R</b> restart seed · <b>N</b> new seed</div>
    <div>Art: original ASCII glyphs, drawn in code — no external assets.</div>
  </div>`;
}
