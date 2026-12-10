// The mountain's vocabulary: nine named regions, the gear that gates its
// dangers, the three quests a seed can set, and the things that live here.

export const REGION_NAMES = [
  "Trailhead Pines", "Goat Steps", "Cairn Hollow",
  "Scree Shelf", "Wind Gap", "Icefall",
  "Rookery Crags", "The Dark Notch", "Summit Shrine",
];

// Gear is the game's real key ring: each piece turns one kind of danger
// from a wound (or a wall) into a road, and some pieces change a fight.
export const GEAR = {
  crampons: { glyph: "c", name: "crampons", opens: "ice",
    blurb: "ice (~) becomes a road instead of a fall" },
  rope: { glyph: "r", name: "climbing rope", opens: "chasm",
    blurb: "cross a chasm (O) instead of turning back" },
  lantern: { glyph: "l", name: "storm lantern", opens: "dark",
    blurb: "the dark notch (%) cannot sap you" },
  cloak: { glyph: "k", name: "wind cloak", opens: "wind",
    blurb: "wind scour (*) cannot strip your warmth" },
  pick: { glyph: "p", name: "ice pick", opens: "scree",
    blurb: "scree (,) stops sliding under you; +1 strike" },
  spear: { glyph: "s", name: "short spear", opens: null,
    blurb: "+2 strike, and bracing wounds the attacker" },
  shield: { glyph: "d", name: "hide shield", opens: null,
    blurb: "brace blocks all damage; falls hurt half" },
  bell: { glyph: "b", name: "ward bell", opens: null,
    blurb: "beasts and wraiths strike one weaker" },
};

// Exactly one quest per seed. Each names its goal glyph, the verb that
// finishes it, and the gear the true clue will point at.
export const QUESTS = [
  { id: "relic", title: "Recover the relic",
    goalGlyph: "&", goalName: "the Sun Relic",
    verb: "lift the Sun Relic from its plinth",
    keyGear: "rope",
    intro: "A relic of the first climbers waits beyond the chasm. Bring it down." },
  { id: "curse", title: "Break the curse",
    goalGlyph: "§", goalName: "the curse-stone",
    verb: "shatter the curse-stone by lantern light",
    keyGear: "lantern",
    intro: "A curse-stone hums in the dark notch. Break it, then come home." },
  { id: "beast", title: "Drive out the beast",
    goalGlyph: "B", goalName: "the pass-beast",
    verb: "drive the pass-beast from its lair",
    keyGear: "bell",
    intro: "Something with too many teeth holds the high pass. Drive it out." },
];

export const FOES = [
  { glyph: "w", name: "ridge wolf", hp: 5, bite: 2, nerve: 2,
    note: "fast; a thrown ration turns its head" },
  { glyph: "g", name: "mad goat", hp: 4, bite: 2, nerve: 1,
    note: "charges downhill; brace and it breaks itself" },
  { glyph: "x", name: "scree wraith", hp: 6, bite: 3, nerve: 3,
    note: "cold hands; the ward bell weakens it" },
  { glyph: "t", name: "toll-troll", hp: 8, bite: 3, nerve: 2,
    note: "slow and thick; rations interest it more than you" },
];

export const HAZARDS = {
  "~": { kind: "ice", name: "glare ice", hurt: 2 },
  "O": { kind: "chasm", name: "a chasm", hurt: 0 },
  "%": { kind: "dark", name: "curse-dark", hurt: 1 },
  "*": { kind: "wind", name: "wind scour", hurt: 1 },
  ",": { kind: "scree", name: "loose scree", hurt: 1 },
};
