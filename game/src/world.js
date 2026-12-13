// Golden Hour Angler — the world: one lake, one day at a time. This file
// owns the state machine (title → aim → cast → wait → bite → fight → catch
// → day end / shop), the catch log, the coins, the shop and the best day.

import {
  CANVAS_H, CANVAS_W, CAST, CASTS_PER_DAY, DAY_STEPS, FIGHT, LAKE_BOTTOM,
  SHOP, SPOTS, STORAGE_KEY, WATER_Y,
} from './config.js';
import { Fish, chooseSpecies, spawnSchool } from './fish.js';
import { clamp, mulberry32, range } from './random.js';

export const SCREENS = {
  TITLE: 'title',
  AIM: 'aim',
  CASTING: 'casting',
  WAITING: 'waiting',
  BITE: 'bite',
  FIGHT: 'fight',
  CAUGHT: 'caught',
  DAY_END: 'dayend',
  SHOP: 'shop',
  GAME_OVER: 'gameover',
};

export function loadBest() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.coins !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveBest(best) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(best));
  } catch {
    /* private mode: the day still counts, it just is not kept */
  }
}

export class World {
  constructor(audio, seed = 20261213) {
    this.audio = audio;
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.screen = SCREENS.TITLE;
    this.now = 0;
    this.day = 1;
    this.castInDay = 0;
    this.coins = 0;
    this.dayCoins = 0;
    this.catchesToday = 0;
    this.totalCatches = 0;
    this.best = loadBest();
    this.newBest = false;
    this.log = []; // every catch this session, newest last
    this.dayLog = []; // catches this day, for the day-end screen
    this.spotIndex = 1; // Deep Hole by default
    this.gear = { rod: 0, line: 0, bait: 0 };
    this.school = [];
    this.hook = null; // {x, y, settled, settledAt}
    this.bitingFish = null;
    this.biteDeadline = 0;
    this.hookedFish = null;
    this.fight = null; // {distance, tension, slackSeconds, running, runEndsAt, nextJumpAt, reelHeld}
    this.caughtFish = null;
    this.catchMessage = '';
    this.castPower = 0;
    this.castPowerDir = 1;
    this.aimX = 640;
    this.aimY = 420;
    this.castTarget = null;
    this.message = '';
    this.messageAt = 0;
    this.messageSeconds = 0;
    this.dayTime = 0; // seconds the current day has run
    this.elapsed = 0; // seconds of play this session
    this.lastCatch = null;
    this.announce = ''; // screen-reader status line
    this.shopMessage = '';
  }

  get spot() { return SPOTS[this.spotIndex]; }
  get timeOfDay() { return DAY_STEPS[Math.min(this.castInDay, DAY_STEPS.length - 1)]; }
  get castsLeft() { return CASTS_PER_DAY - this.castInDay; }

  gearBonus(id) {
    const item = SHOP.find((s) => s.id === id);
    if (!item) return 0;
    const level = item.levels[this.gear[id]] ?? item.levels[0];
    return level;
  }

  rodCastBonus() { return this.gearBonus('rod').castBonus ?? 0; }
  lineSnapBonus() { return this.gearBonus('line').snapBonus ?? 0; }
  baitRarityBonus() { return this.gearBonus('bait').rarityBonus ?? 0; }
  baitBiteBonus() { return this.gearBonus('bait').biteBonus ?? 0; }

  say(text, seconds = 2.5) {
    this.message = text;
    this.messageAt = this.now;
    this.messageSeconds = seconds;
    this.announce = text;
  }

  get messageVisible() {
    return this.message !== '' && this.now - this.messageAt < this.messageSeconds;
  }

  startDay() {
    this.castInDay = 0;
    this.dayCoins = 0;
    this.catchesToday = 0;
    this.dayLog = [];
    this.dayTime = 0;
    this.newBest = false;
    this.screen = SCREENS.AIM;
    this.say(`Day ${this.day} — ${this.spot.name}. ${this.timeOfDay}, good light.`, 3);
  }

  startGame() {
    this.day = 1;
    this.coins = 0;
    this.totalCatches = 0;
    this.log = [];
    this.gear = { rod: 0, line: 0, bait: 0 };
    this.startDay();
    this.audio.ensure();
    this.audio.startAmbient();
  }

  nextDay() {
    this.day += 1;
    this.startDay();
  }

  // --- Casting -----------------------------------------------------------
  beginAim() {
    this.screen = SCREENS.AIM;
    this.castPower = 0;
    this.castPowerDir = 1;
    this.aimX = clamp(this.aimX, 200, CANVAS_W - 60);
    this.aimY = clamp(this.aimY, WATER_Y + 40, LAKE_BOTTOM - 20);
  }

  // The power meter swings while the player aims; locking it casts.
  updateAim(dt) {
    this.castPower += this.castPowerDir * dt * 110;
    if (this.castPower >= 100) { this.castPower = 100; this.castPowerDir = -1; }
    if (this.castPower <= 0) { this.castPower = 0; this.castPowerDir = 1; }
  }

  cast() {
    const power = CAST.minPower + (this.castPower / 100) * (100 - CAST.minPower);
    const rangePx = (power / 100) * CAST.maxRangePx * (1 + this.rodCastBonus());
    // The cast flies from the rod tip toward the aim point, clamped to the
    // lake and to the rod's reach.
    const rodTip = { x: 150, y: 250 };
    const dx = this.aimX - rodTip.x;
    const dy = this.aimY - rodTip.y;
    const dist = Math.hypot(dx, dy) || 1;
    const reach = Math.min(dist, rangePx);
    const x = rodTip.x + (dx / dist) * reach;
    const y = Math.max(WATER_Y + 24, rodTip.y + (dy / dist) * reach);
    this.castTarget = { x, y };
    this.screen = SCREENS.CASTING;
    this.castFlight = 0;
    this.audio.cast();
    this.announce = 'Cast away.';
  }

  // --- Waiting and the bite ----------------------------------------------
  settleHook() {
    this.hook = { x: this.castTarget.x, y: this.castTarget.y, settled: false, settledAt: this.now };
    this.screen = SCREENS.WAITING;
    this.audio.splash(false);
    this.school = spawnSchool(this.rng, this.spot, this.timeOfDay, this.baitRarityBonus());
    this.announce = 'Line in the water. Waiting for a bite.';
  }

  updateWaiting(dt) {
    if (this.hook && !this.hook.settled && this.now - this.hook.settledAt >= CAST.hookSinkSeconds) {
      this.hook.settled = true;
    }
    for (const fish of this.school) {
      fish.update(dt, this.hook, this.now);
      if (fish.state === 'curious' && fish.biteAt !== null && this.now >= fish.biteAt) {
        this.startBite(fish);
        return;
      }
    }
  }

  startBite(fish) {
    fish.startBite(this.now);
    this.bitingFish = fish;
    this.screen = SCREENS.BITE;
    this.biteDeadline = this.now + CAST.biteWindowSeconds;
    this.audio.bite();
    this.say('STRIKE! Click or press Space — now!', 1.4);
    this.announce = 'A fish is biting. Strike now.';
  }

  strike() {
    if (this.screen !== SCREENS.BITE || !this.bitingFish) return false;
    const fish = this.bitingFish;
    fish.hookIt();
    this.hookedFish = fish;
    this.bitingFish = null;
    this.screen = SCREENS.FIGHT;
    this.fight = {
      distance: FIGHT.startDistance,
      tension: 34,
      slackSeconds: 0,
      running: false,
      runEndsAt: this.now + range(this.rng, 1.2, 2.6),
      nextRunAt: this.now + range(this.rng, 2.0, 4.0),
      nextJumpAt: this.now + range(this.rng, 3.0, 6.0),
      reelHeld: false,
      reelSoundAt: 0,
    };
    this.say(`${fish.species.name} on the line!`, 2);
    this.announce = `${fish.species.name} hooked. Reel in, watch the tension.`;
    return true;
  }

  missBite() {
    if (this.bitingFish) {
      this.bitingFish.leave();
      this.bitingFish = null;
    }
    this.say('Too slow — it took the bait and left.', 2.5);
    this.endCast(false);
  }

  // --- The fight -----------------------------------------------------------
  // Holding reel gains line but strains it; a running fish strains it too.
  // Slack too long and the hook slips out. The skill is reading the fish:
  // reel when it rests, ease off when it runs.
  updateFight(dt) {
    const f = this.fight;
    const fish = this.hookedFish;
    if (!f || !fish) return;
    const species = fish.species;

    if (this.now >= f.nextRunAt && !f.running) {
      f.running = true;
      f.runEndsAt = this.now + range(this.rng, 0.8, 1.8) * species.fight;
      if (this.rng() < 0.45) fish.jump(this.now);
    }
    if (f.running && this.now >= f.runEndsAt) {
      f.running = false;
      f.nextRunAt = this.now + range(this.rng, 1.6, 3.4);
    }
    if (this.now >= f.nextJumpAt) {
      fish.jump(this.now);
      f.nextJumpAt = this.now + range(this.rng, 4.0, 8.0);
    }

    const reeling = f.reelHeld;
    if (reeling) {
      f.distance -= FIGHT.reelGainPerSec * dt * (0.8 + species.fight * 0.2);
      f.tension += FIGHT.tensionRiseReeling * dt;
      if (this.now - f.reelSoundAt > 0.12) {
        f.reelSoundAt = this.now;
        this.audio.reelTick();
      }
    }
    if (f.running) {
      f.distance += FIGHT.fishRunGainPerSec * dt * species.fight * 0.55;
      f.tension += FIGHT.tensionRiseRunning * dt * species.fight * 0.7;
    }
    if (!reeling && !f.running) {
      f.tension -= FIGHT.tensionFallPerSec * dt;
      f.distance += 6 * dt; // the fish drifts out while you rest
    }
    if (reeling && f.running) f.tension += 10 * dt; // worst of both
    f.tension = clamp(f.tension, 0, 100 + this.lineSnapBonus() * 100);

    // The fish tires as the fight goes on: runs get shorter.
    fish.speciesStamina = (fish.speciesStamina ?? fish.species.stamina) - dt * (reeling ? 9 : 4);

    if (f.tension < 8) {
      f.slackSeconds += dt;
      if (f.slackSeconds >= FIGHT.slackEscapeSeconds) {
        this.escapeFish('The line went slack and the hook slipped out.');
        return;
      }
    } else {
      f.slackSeconds = 0;
    }

    const snapAt = 100 * (1 + this.lineSnapBonus());
    if (f.tension >= snapAt) {
      this.audio.lineSnap();
      this.say('SNAP! The line broke.', 2.5);
      this.hookedFish.leave();
      this.hookedFish = null;
      this.fight = null;
      this.endCast(false);
      return;
    }
    if (f.distance >= FIGHT.maxDistance) {
      this.escapeFish('It ran too far and the line went with it.');
      return;
    }
    if (f.distance <= FIGHT.catchDistance) {
      this.landFish();
    }
  }

  escapeFish(text) {
    this.audio.escape();
    this.say(text, 2.5);
    if (this.hookedFish) this.hookedFish.leave();
    this.hookedFish = null;
    this.fight = null;
    this.endCast(false);
  }

  landFish() {
    const fish = this.hookedFish;
    const caught = {
      species: fish.species,
      kg: fish.weightKg,
      value: fish.value,
      day: this.day,
      time: this.timeOfDay,
      spot: this.spot.name,
    };
    this.caughtFish = caught;
    this.lastCatch = caught;
    this.log.push(caught);
    this.dayLog.push(caught);
    this.coins += caught.value;
    this.dayCoins += caught.value;
    this.catchesToday += 1;
    this.totalCatches += 1;
    this.hookedFish = null;
    this.fight = null;
    this.screen = SCREENS.CAUGHT;
    this.caughtAt = this.now;
    this.audio.catchFanfare(fish.species.rarity === 'rare' || fish.species.rarity === 'legendary');
    this.catchMessage = `${fish.species.name} — ${fish.weightKg.toFixed(2)} kg, worth ${caught.value}c`;
    this.announce = `Caught a ${fish.species.name}, ${fish.weightKg.toFixed(2)} kilograms, worth ${caught.value} coins.`;
  }

  // --- Cast and day flow ---------------------------------------------------
  endCast(caught) {
    this.castInDay += 1;
    this.hook = null;
    this.bitingFish = null;
    this.hookedFish = null;
    this.fight = null;
    if (this.castInDay >= CASTS_PER_DAY) {
      this.endDay();
    } else {
      this.beginAim();
    }
  }

  endDay() {
    this.screen = SCREENS.DAY_END;
    this.audio.dayEnd();
    const bestCoins = this.best?.coins ?? 0;
    if (this.dayCoins > bestCoins || (this.dayCoins === bestCoins && this.dayCoins > 0 && !this.best)) {
      this.best = { coins: this.dayCoins, day: this.day, catches: this.catchesToday, date: new Date().toISOString().slice(0, 10) };
      this.newBest = true;
      saveBest(this.best);
    }
    this.announce = `Day ${this.day} over. You earned ${this.dayCoins} coins from ${this.catchesToday} fish.`;
  }

  openShop() {
    this.screen = SCREENS.SHOP;
    this.shopMessage = '';
  }

  buyGear(id) {
    const item = SHOP.find((s) => s.id === id);
    if (!item) return false;
    const nextLevel = this.gear[id] + 1;
    if (nextLevel >= item.levels.length) {
      this.shopMessage = `${item.name} is already at its best.`;
      this.audio.denied();
      return false;
    }
    const level = item.levels[nextLevel];
    if (this.coins < level.cost) {
      this.shopMessage = `Not enough coins for ${level.name} (${level.cost}c).`;
      this.audio.denied();
      return false;
    }
    this.coins -= level.cost;
    this.gear[id] = nextLevel;
    this.shopMessage = `Bought ${level.name} for ${level.cost}c.`;
    this.audio.buy();
    this.announce = this.shopMessage;
    return true;
  }

  finishGame() {
    this.screen = SCREENS.GAME_OVER;
  }

  // --- Main update ---------------------------------------------------------
  update(dt) {
    this.now += dt;
    this.elapsed += dt;
    if (this.screen === SCREENS.AIM) this.updateAim(dt);
    else if (this.screen === SCREENS.CASTING) {
      this.castFlight += dt * 1.6;
      if (this.castFlight >= 1) this.settleHook();
    } else if (this.screen === SCREENS.WAITING) {
      this.dayTime += dt;
      this.updateWaiting(dt);
    } else if (this.screen === SCREENS.BITE) {
      if (this.now >= this.biteDeadline) this.missBite();
    } else if (this.screen === SCREENS.FIGHT) {
      this.dayTime += dt;
      this.updateFight(dt);
    } else if (this.screen === SCREENS.CAUGHT) {
      if (this.now - this.caughtAt > 2.6) this.endCast(true);
    }
    // Fish keep swimming behind every screen except the fight, where the
    // hooked one is drawn at the hook. WAITING and TITLE run their own
    // fish updates above, so this loop covers the rest.
    if (this.screen !== SCREENS.FIGHT && this.screen !== SCREENS.WAITING && this.screen !== SCREENS.TITLE) {
      for (const fish of this.school) {
        if (fish.state === 'hooked') continue;
        fish.update(dt, null, this.now);
      }
    }
    if (this.screen === SCREENS.TITLE && this.school.length === 0) {
      this.school = spawnSchool(this.rng, this.spot, 'golden hour', 0.3, 8);
    }
    if (this.screen === SCREENS.TITLE) {
      for (const fish of this.school) fish.update(dt, null, this.now);
    }
  }

  // --- Input ---------------------------------------------------------------
  // Click / tap: context by screen. Returns true when the click did work.
  press(x, y) {
    this.audio.ensure();
    if (this.screen === SCREENS.TITLE) {
      this.startGame();
      return true;
    }
    if (this.screen === SCREENS.AIM) {
      this.aimX = clamp(x, 200, CANVAS_W - 60);
      this.aimY = clamp(y, WATER_Y + 40, LAKE_BOTTOM - 20);
      this.cast();
      return true;
    }
    if (this.screen === SCREENS.BITE) return this.strike();
    if (this.screen === SCREENS.FIGHT) {
      this.fight.reelHeld = true;
      return true;
    }
    if (this.screen === SCREENS.CAUGHT) {
      this.endCast(true);
      return true;
    }
    if (this.screen === SCREENS.DAY_END) {
      // Buttons are hit-tested by render's layout; the day-end screen
      // reports its buttons through dayEndButtons().
      const hit = this.dayEndButtons().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (hit) {
        if (hit.id === 'shop') this.openShop();
        else if (hit.id === 'next') this.nextDay();
        else if (hit.id === 'end') this.finishGame();
        return true;
      }
      return false;
    }
    if (this.screen === SCREENS.SHOP) {
      const hit = this.shopButtons().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
      if (hit) {
        if (hit.id === 'done') this.nextDay();
        else this.buyGear(hit.id);
        return true;
      }
      return false;
    }
    if (this.screen === SCREENS.GAME_OVER) {
      this.startGame();
      return true;
    }
    return false;
  }

  release() {
    if (this.screen === SCREENS.FIGHT && this.fight) this.fight.reelHeld = false;
  }

  // Keyboard: Space is cast / strike / reel; arrows move the aim.
  key(code) {
    this.audio.ensure();
    if (code === 'KeyM') {
      const muted = this.audio.toggleMute();
      this.say(muted ? 'Sound off.' : 'Sound on.', 1.5);
      return true;
    }
    if (code === 'KeyP' && (this.screen === SCREENS.WAITING || this.screen === SCREENS.FIGHT)) {
      this.paused = !this.paused;
      this.say(this.paused ? 'Paused. Press P to carry on.' : 'Back to it.', 1.5);
      return true;
    }
    if (this.screen === SCREENS.TITLE && (code === 'Space' || code === 'Enter')) {
      this.startGame();
      return true;
    }
    if (this.screen === SCREENS.AIM) {
      if (code === 'ArrowLeft') { this.aimX = clamp(this.aimX - 36, 200, CANVAS_W - 60); return true; }
      if (code === 'ArrowRight') { this.aimX = clamp(this.aimX + 36, 200, CANVAS_W - 60); return true; }
      if (code === 'ArrowUp') { this.aimY = clamp(this.aimY - 24, WATER_Y + 40, LAKE_BOTTOM - 20); return true; }
      if (code === 'ArrowDown') { this.aimY = clamp(this.aimY + 24, WATER_Y + 40, LAKE_BOTTOM - 20); return true; }
      if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
        this.spotIndex = Number(code.slice(-1)) - 1;
        this.say(`${this.spot.name} — ${this.spot.blurb}`, 2.5);
        return true;
      }
      if (code === 'Space' || code === 'Enter') { this.cast(); return true; }
      return false;
    }
    if (this.screen === SCREENS.BITE && (code === 'Space' || code === 'Enter')) return this.strike();
    if (this.screen === SCREENS.FIGHT && code === 'Space') {
      this.fight.reelHeld = true;
      return true;
    }
    if (this.screen === SCREENS.CAUGHT && (code === 'Space' || code === 'Enter')) {
      this.endCast(true);
      return true;
    }
    if (this.screen === SCREENS.DAY_END && code === 'KeyB') { this.openShop(); return true; }
    if (this.screen === SCREENS.DAY_END && code === 'Enter') { this.nextDay(); return true; }
    if (this.screen === SCREENS.SHOP && code === 'Enter') { this.nextDay(); return true; }
    if (this.screen === SCREENS.GAME_OVER && (code === 'Space' || code === 'Enter')) {
      this.startGame();
      return true;
    }
    return false;
  }

  keyUp(code) {
    if (this.screen === SCREENS.FIGHT && code === 'Space') this.release();
  }

  // --- Button layouts (shared with render.js) ------------------------------
  dayEndButtons() {
    const y = 560;
    return [
      { id: 'shop', label: 'Visit the tackle shop (B)', x: 340, y, w: 280, h: 52 },
      { id: 'next', label: `Start day ${this.day + 1} (Enter)`, x: 640, y, w: 280, h: 52 },
      { id: 'end', label: 'Finish here', x: 940, y, w: 160, h: 52 },
    ];
  }

  shopButtons() {
    const buttons = [];
    SHOP.forEach((item, i) => {
      const y = 300 + i * 110;
      const nextLevel = this.gear[item.id] + 1;
      const affordable = nextLevel < item.levels.length && this.coins >= item.levels[nextLevel].cost;
      buttons.push({
        id: item.id,
        label: nextLevel < item.levels.length ? `Buy ${item.levels[nextLevel].name} — ${item.levels[nextLevel].cost}c` : 'Fully upgraded',
        x: 880, y: y + 8, w: 260, h: 44,
        disabled: nextLevel >= item.levels.length || !affordable,
      });
    });
    buttons.push({ id: 'done', label: `Start day ${this.day + 1} (Enter)`, x: 440, y: 640, w: 400, h: 52 });
    return buttons;
  }
}

// A fish that exists only to be drawn on the title screen.
export function makeTitleSchool(seed) {
  const rng = mulberry32(seed);
  const spot = SPOTS[1];
  return spawnSchool(rng, spot, 'golden hour', 0.3, 8);
}
