// Golden Hour Angler — deterministic screenshot staging. The page reads
// ?shot=<name>&seed=<n> and poses the game in that exact state, with the
// same seeded lake every time, so the screenshots are real renders of the
// game and reproducible.

import { SCREENS } from './world.js';
import { Fish, speciesById } from './fish.js';
import { spawnSchool } from './fish.js';
import { SPOTS } from './config.js';

function fakeCatch(speciesId, kg, value, day, time, spot) {
  return {
    species: speciesById(speciesId),
    kg,
    value,
    day,
    time,
    spot,
  };
}

// Pose the world for one screenshot. `shot` is one of title | fight |
// catch | dayend. The world is a fresh World built with the given seed.
export function stageShot(world, shot, seed) {
  if (shot === 'title') {
    world.screen = SCREENS.TITLE;
    world.school = spawnSchool(world.rng, SPOTS[1], 'golden hour', 0.3, 8);
    world.best = { coins: 74, day: 2, catches: 4, date: '2026-12-13' };
    return true;
  }

  if (shot === 'fight') {
    world.startGame();
    world.day = 2;
    world.castInDay = 2; // afternoon
    world.spotIndex = 1; // Deep Hole
    world.coins = 47;
    world.dayCoins = 47;
    world.catchesToday = 2;
    world.totalCatches = 5;
    const log = [
      fakeCatch('perch', 0.84, 7, 2, 'morning', 'Deep Hole'),
      fakeCatch('bass', 2.31, 28, 2, 'morning', 'Deep Hole'),
    ];
    world.dayLog = log;
    world.log = [...log];
    world.school = spawnSchool(world.rng, SPOTS[1], 'afternoon', 0.15, 7);
    // The hook is in the water, settled, and a bass is on it mid-fight.
    // Build the bass outright so the gauge, the log and the fish on the
    // line all agree: Largemouth Bass, 2.31 kg.
    world.hook = { x: 720, y: 470, settled: true, settledAt: 0 };
    const bass = new Fish(world.rng, speciesById('bass'), SPOTS[1]);
    bass.weightKg = 2.31;
    bass.value = 28;
    bass.hookIt();
    world.school.push(bass);
    world.hookedFish = bass;
    world.screen = SCREENS.FIGHT;
    world.fight = {
      distance: 118,
      tension: 62,
      slackSeconds: 0,
      running: false,
      runEndsAt: 9999,
      nextRunAt: 9999,
      nextJumpAt: 9999,
      reelHeld: true,
      reelSoundAt: 0,
    };
    world.say('', 0);
    return true;
  }

  if (shot === 'catch') {
    world.startGame();
    world.day = 1;
    world.castInDay = 2; // noon — matches the koi catch below
    world.spotIndex = 2; // Lily Pads
    world.coins = 86;
    world.dayCoins = 86;
    world.catchesToday = 3;
    world.totalCatches = 3;
    const koi = fakeCatch('koi', 1.87, 56, 1, 'noon', 'Lily Pads');
    const log = [
      fakeCatch('bluegill', 0.41, 2, 1, 'morning', 'Lily Pads'),
      fakeCatch('perch', 0.92, 7, 1, 'morning', 'Lily Pads'),
      koi,
    ];
    world.dayLog = log;
    world.log = [...log];
    world.school = spawnSchool(world.rng, SPOTS[2], 'noon', 0.3, 7);
    world.hook = { x: 980, y: 430, settled: true, settledAt: 0 };
    world.caughtFish = koi;
    world.screen = SCREENS.CAUGHT;
    world.caughtAt = world.now;
    world.catchMessage = 'Golden Koi — 1.87 kg, worth 56c';
    world.say('', 0);
    return true;
  }

  if (shot === 'dayend') {
    world.startGame();
    world.day = 1;
    world.castInDay = 6;
    world.spotIndex = 1;
    world.coins = 74;
    world.dayCoins = 74;
    world.catchesToday = 4;
    world.totalCatches = 4;
    const log = [
      fakeCatch('bluegill', 0.52, 3, 1, 'dawn', 'Deep Hole'),
      fakeCatch('perch', 1.04, 8, 1, 'morning', 'Deep Hole'),
      fakeCatch('bass', 1.96, 24, 1, 'afternoon', 'Deep Hole'),
      fakeCatch('catfish', 3.42, 24, 1, 'dusk', 'Deep Hole'),
    ];
    world.dayLog = log;
    world.log = [...log];
    world.school = spawnSchool(world.rng, SPOTS[1], 'golden hour', 0.15, 6);
    world.screen = SCREENS.DAY_END;
    world.newBest = true;
    world.best = { coins: 74, day: 1, catches: 4, date: '2026-12-13' };
    world.say('', 0);
    return true;
  }

  return false;
}
