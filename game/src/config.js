// Golden Hour Angler — configuration: species, spots, shop, tuning.
// Every number here is a gameplay decision, not a copy: the lake, the fish
// and the gear are original to this game.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;
// The waterline: sky above, lake below. The dock sits on the left bank.
export const WATER_Y = 300;
export const LAKE_BOTTOM = 700;

// One in-game day is six casts. Each cast moves the sun one step along the
// day, so dawn, morning, noon, afternoon, dusk and golden hour all matter:
// some fish only bite at some times.
export const CASTS_PER_DAY = 6;
export const DAY_STEPS = ['dawn', 'morning', 'noon', 'afternoon', 'dusk', 'golden hour'];

// A fish species: how it looks, where it lives, how hard it fights and
// what it is worth. Weight is drawn per catch inside [minKg, maxKg].
export const SPECIES = [
  {
    id: 'bluegill', name: 'Sunny Bluegill', rarity: 'common',
    color: '#e8a13c', belly: '#f7dc9a', fin: '#c47f1e',
    minKg: 0.2, maxKg: 0.6, valuePerKg: 6,
    depth: [0.15, 0.45], fight: 0.5, stamina: 30, biteDelay: [1.2, 3.0],
    times: ['morning', 'noon', 'afternoon'], length: 26,
    blurb: 'A cheerful panfish that nibbles fast and fights soft.',
  },
  {
    id: 'perch', name: 'Reed Perch', rarity: 'common',
    color: '#7fae4c', belly: '#d9e8b0', fin: '#5d8a34',
    minKg: 0.3, maxKg: 1.1, valuePerKg: 8,
    depth: [0.25, 0.6], fight: 0.7, stamina: 42, biteDelay: [1.5, 3.5],
    times: ['dawn', 'morning', 'afternoon', 'dusk'], length: 34,
    blurb: 'Striped and curious, it haunts the reeds at the edges of day.',
  },
  {
    id: 'catfish', name: 'Mud Catfish', rarity: 'uncommon',
    color: '#6b6f7a', belly: '#c9ccd4', fin: '#4a4e59',
    minKg: 1.2, maxKg: 4.5, valuePerKg: 7,
    depth: [0.6, 0.95], fight: 1.0, stamina: 70, biteDelay: [2.5, 5.5],
    times: ['dusk', 'golden hour', 'dawn'], length: 52,
    blurb: 'A bottom-dweller with whiskers and patience. Heavy, slow, strong.',
  },
  {
    id: 'bass', name: 'Largemouth Bass', rarity: 'uncommon',
    color: '#4f7d4a', belly: '#e3eec9', fin: '#33582f',
    minKg: 0.8, maxKg: 3.2, valuePerKg: 12,
    depth: [0.3, 0.7], fight: 1.4, stamina: 85, biteDelay: [1.8, 4.0],
    times: ['dawn', 'morning', 'dusk', 'golden hour'], length: 48,
    blurb: 'The lake’s ambush hunter. It hits the lure hard and runs twice.',
  },
  {
    id: 'koi', name: 'Golden Koi', rarity: 'rare',
    color: '#f2b705', belly: '#fff3c4', fin: '#e07b00',
    minKg: 0.9, maxKg: 2.4, valuePerKg: 30,
    depth: [0.2, 0.55], fight: 1.1, stamina: 65, biteDelay: [2.0, 4.5],
    times: ['noon', 'afternoon', 'golden hour'], length: 44,
    blurb: 'A flash of gold among the lilies. Worth a small fortune.',
  },
  {
    id: 'mossback', name: 'Old Mossback', rarity: 'legendary',
    color: '#3e5c43', belly: '#b9c9a4', fin: '#2a4230',
    minKg: 5.0, maxKg: 9.8, valuePerKg: 25,
    depth: [0.7, 0.98], fight: 2.0, stamina: 150, biteDelay: [3.5, 7.0],
    times: ['golden hour', 'dusk'], length: 78,
    blurb: 'The lake’s oldest resident. Only the golden hour tempts it up.',
  },
];

// Fishing spots: where the hook can land, and which species each one favours.
// Deep water holds the big fish; the lilies hide the koi.
export const SPOTS = [
  {
    id: 'reeds', name: 'Reed Bank', key: '1',
    x: [180, 420], depthBoost: 0,
    species: ['bluegill', 'perch', 'bass'],
    blurb: 'Shallow and weedy — easy bites, modest fish.',
  },
  {
    id: 'deep', name: 'Deep Hole', key: '2',
    x: [520, 820], depthBoost: 0.25,
    species: ['catfish', 'bass', 'mossback', 'perch'],
    blurb: 'Dark water over the old creek bed. The big ones live here.',
  },
  {
    id: 'lilies', name: 'Lily Pads', key: '3',
    x: [900, 1180], depthBoost: 0,
    species: ['koi', 'bluegill', 'bass', 'perch'],
    blurb: 'Still water under the pads, where gold flashes at noon.',
  },
];

// Gear sold in the shop between days. Each level is bought once, in order.
export const SHOP = [
  {
    id: 'rod', name: 'Cedar Rod', icon: '🎣',
    levels: [
      { name: 'Cedar Rod I', cost: 0, castBonus: 0, lineBonus: 0, blurb: 'Your grandfather’s rod. It still works.' },
      { name: 'Cedar Rod II', cost: 25, castBonus: 0.15, lineBonus: 0.1, blurb: 'A stiffer blank — casts further, holds more.' },
      { name: 'Cedar Rod III', cost: 60, castBonus: 0.3, lineBonus: 0.2, blurb: 'Hand-wrapped guides. The line sings through it.' },
    ],
  },
  {
    id: 'line', name: 'Braided Line', icon: '🧵',
    levels: [
      { name: 'Mono Line', cost: 0, snapBonus: 0, blurb: 'Plain monofilament. Treat it gently.' },
      { name: 'Braided Line', cost: 30, snapBonus: 0.25, blurb: 'Thin braid — far harder to snap under strain.' },
      { name: 'Spider Braid', cost: 70, snapBonus: 0.5, blurb: 'Nearly unbreakable. The mossback’s worst enemy.' },
    ],
  },
  {
    id: 'bait', name: 'Lure Box', icon: '🪱',
    levels: [
      { name: 'Bread & Worms', cost: 0, rarityBonus: 0, biteBonus: 0, blurb: 'What the pantry offers. The fish don’t mind.' },
      { name: 'Spinner Lures', cost: 20, rarityBonus: 0.15, biteBonus: 0.15, blurb: 'Flashing spinners — rare fish notice them.' },
      { name: 'Golden Flies', cost: 55, rarityBonus: 0.35, biteBonus: 0.3, blurb: 'Tied by hand, gilded. Even the koi can’t resist.' },
    ],
  },
];

// Fight tuning: the reel-in minigame. Tension is the heart of it — reel
// while the fish runs and the line strains; let it slack and the fish slips.
export const FIGHT = {
  reelGainPerSec: 26,        // line (px) reeled in while holding
  fishRunGainPerSec: 34,     // line the fish takes while running
  tensionRiseReeling: 26,    // tension/sec while reeling
  tensionRiseRunning: 34,    // tension/sec while the fish runs
  tensionFallPerSec: 38,     // tension/sec while slack and calm
  slackEscapeSeconds: 2.5,   // below 8 tension this long: the fish escapes
  catchDistance: 26,         // line (px) left when the fish is landed
  startDistance: 220,        // line (px) out when the fight begins
  maxDistance: 420,          // line out: beyond this the fish is gone
};

export const CAST = {
  minPower: 12,              // shortest cast, as % of max range
  maxRangePx: 620,           // how far a full-power cast flies from the dock
  hookSinkSeconds: 0.9,     // bobber settles before fish notice it
  biteWindowSeconds: 1.4,   // how long you have to strike after the bite
};

export const RARITY_COLORS = {
  common: '#cfe3b8',
  uncommon: '#9fd0e8',
  rare: '#ffd94d',
  legendary: '#ff9d5c',
};

export const STORAGE_KEY = 'golden-hour-angler-best';
