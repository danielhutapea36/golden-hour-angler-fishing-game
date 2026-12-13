// Golden Hour Angler — bootstrap: build the world, attach input, run the
// loop, and honour ?shot=<name>&seed=<n> for staged screenshots.

import { AnglerAudio } from './audio.js';
import { attachInput } from './input.js';
import { Renderer } from './render.js';
import { stageShot } from './shots.js';
import { World } from './world.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const audio = new AnglerAudio();

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? '20261213') || 20261213;
const staged = shot !== null;

const world = new World(audio, seed);
const renderer = new Renderer(canvas);
// Exposed for local play-testing and debugging only.
window.__world = world;

if (staged) {
  const ok = stageShot(world, shot, seed);
  if (!ok) {
    statusEl.textContent = `Unknown shot: ${shot}`;
  }
  // A staged frame is frozen: draw it twice so the canvas settles, then
  // stop. No update calls — the pose is exact as staged, so the tension,
  // the log and the catch card read exactly as the shot intends.
  renderer.draw(world, 0.016);
  renderer.draw(world, 0.016);
  statusEl.textContent = `Golden Hour Angler — ${shot} (seed ${seed})`;
  document.body.dataset.shotReady = 'true';
} else {
  attachInput(canvas, world, () => {
    audio.ensure();
    audio.startAmbient();
  });
  let last = performance.now();
  let lastAnnounce = '';
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!world.paused) world.update(dt);
    renderer.draw(world, dt);
    if (world.announce !== lastAnnounce) {
      lastAnnounce = world.announce;
      statusEl.textContent = world.announce;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
