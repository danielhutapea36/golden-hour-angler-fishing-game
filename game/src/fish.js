// Golden Hour Angler — the fish. A fish is a species plus a body in the
// water: it patrols its depth, gets curious about a hook, bites, then
// fights with runs and jumps until it is landed, escapes or snaps the line.

import { CANVAS_W, LAKE_BOTTOM, SPECIES, WATER_Y } from './config.js';
import { clamp, range, weightedPick } from './random.js';

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id);
}

// Rarity weights for a spot at a time of day, nudged by the player's bait.
// Common fish are the backbone; the legendary one barely shows up.
const RARITY_WEIGHT = { common: 46, uncommon: 26, rare: 9, legendary: 2 };

export function chooseSpecies(rng, spot, timeOfDay, rarityBonus) {
  const pool = [];
  for (const id of spot.species) {
    const spec = speciesById(id);
    if (!spec.times.includes(timeOfDay)) continue;
    let weight = RARITY_WEIGHT[spec.rarity] ?? 10;
    if (spec.rarity === 'rare' || spec.rarity === 'legendary') weight *= 1 + rarityBonus;
    pool.push([spec, weight]);
  }
  if (pool.length === 0) return speciesById('bluegill');
  return weightedPick(rng, pool);
}

export class Fish {
  constructor(rng, species, spot) {
    this.species = species;
    this.rng = rng;
    // Depth as a fraction of the lake, plus the spot's depth boost.
    const [dMin, dMax] = species.depth;
    this.depth = clamp(range(rng, dMin, dMax) + (spot?.depthBoost ?? 0), 0.08, 0.97);
    this.x = range(rng, 200, CANVAS_W - 60);
    this.y = WATER_Y + this.depth * (LAKE_BOTTOM - WATER_Y);
    this.homeY = this.y;
    this.dir = rng() < 0.5 ? -1 : 1;
    this.speed = range(rng, 12, 30) * (0.6 + species.fight * 0.4);
    this.length = species.length * range(rng, 0.9, 1.15);
    // Patrol behaviour: a slow sine wobble so the fish reads as alive.
    this.wobblePhase = rng() * Math.PI * 2;
    this.wobbleSpeed = range(rng, 1.2, 2.2);
    this.state = 'patrol'; // patrol | curious | biting | hooked | gone
    this.curiosity = 0; // 0..1, grows while the hook is near and still
    this.biteAt = null; // time (s) when this fish commits to bite
    this.jumpAt = null;
    this.jumpHeight = 0;
    this.weightKg = range(rng, species.minKg, species.maxKg);
    this.value = Math.max(1, Math.round(this.weightKg * species.valuePerKg));
  }

  get centerX() { return this.x; }
  get centerY() { return this.y - this.jumpHeight; }

  update(dt, hook, now) {
    this.wobblePhase += dt * this.wobbleSpeed;
    const wobble = Math.sin(this.wobblePhase) * 3;
    if (this.state === 'patrol') {
      this.x += this.dir * this.speed * dt;
      this.y = this.homeY + wobble;
      if (this.x < 170) { this.x = 170; this.dir = 1; }
      if (this.x > CANVAS_W - 40) { this.x = CANVAS_W - 40; this.dir = -1; }
      if (this.rng() < dt * 0.25) this.dir *= -1;
      // A settled hook draws nearby fish in.
      if (hook && hook.settled) {
        const dx = hook.x - this.x;
        const dy = hook.y - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 260) {
          this.state = 'curious';
          this.curiosity = 0.15;
        }
      }
    } else if (this.state === 'curious') {
      if (!hook || !hook.settled) { this.state = 'patrol'; return; }
      const dx = hook.x - this.x;
      const dy = hook.y - this.y;
      const dist = Math.hypot(dx, dy);
      // Swim toward the hook, cautiously: faster when close, pausing often.
      const approach = clamp(dist / 200, 0.25, 1) * this.speed * 2.4;
      this.x += (dx / (dist || 1)) * approach * dt;
      this.y += (dy / (dist || 1)) * approach * dt * 0.6;
      this.dir = dx >= 0 ? 1 : -1;
      this.curiosity = clamp(this.curiosity + dt * 0.35, 0, 1);
      if (dist < 34 && this.biteAt === null) {
        // Commit: the bite lands after the species' delay, so a patient
        // angler sees the fish nose the bait before it strikes.
        const [lo, hi] = this.species.biteDelay;
        this.biteAt = now + range(this.rng, lo, hi);
      }
      if (dist > 340) { this.state = 'patrol'; this.biteAt = null; }
    } else if (this.state === 'biting') {
      // Held by the world: the bobber is down and the strike window runs.
    } else if (this.state === 'hooked') {
      // The fight is driven by world.js (runs, jumps, tension); the fish
      // itself just thrashes near the hook.
      this.y = this.homeY + Math.sin(this.wobblePhase * 3) * 6;
      if (this.jumpAt !== null && now >= this.jumpAt) {
        this.jumpHeight = 0;
        this.jumpAt = null;
      }
    }
  }

  // Called by the world when the bite moment arrives.
  startBite(now) {
    this.state = 'biting';
    this.biteStartedAt = now;
  }

  hookIt() {
    this.state = 'hooked';
    this.jumpAt = null;
    this.jumpHeight = 0;
  }

  // A jump out of the water: pure theatre, and a warning the fish is
  // about to run hard.
  jump(now) {
    if (this.state !== 'hooked') return;
    this.jumpAt = now + 0.45;
    this.jumpHeight = 46;
  }

  leave() {
    this.state = 'gone';
  }
}

// Spawn the lake's population for a cast: a handful of fish weighted to
// the spot, so the water always feels alive whether or not one bites.
export function spawnSchool(rng, spot, timeOfDay, rarityBonus, count = 7) {
  const school = [];
  for (let i = 0; i < count; i++) {
    const species = chooseSpecies(rng, spot, timeOfDay, rarityBonus);
    school.push(new Fish(rng, species, spot));
  }
  return school;
}
