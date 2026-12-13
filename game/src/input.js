// Golden Hour Angler — input: mouse, touch and keyboard, translated into
// world actions. Pointer coordinates are scaled from the displayed canvas
// size back to the game's 1280×720 logical size.

import { CANVAS_H, CANVAS_W } from './config.js';

export function attachInput(canvas, world, onFirstGesture) {
  let gestured = false;
  const gesture = () => {
    if (!gestured) {
      gestured = true;
      onFirstGesture?.();
    }
  };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    gesture();
    const { x, y } = toLogical(event);
    // Spot tabs are clickable during aim: they sit in the HUD row.
    if (world.screen === 'aim' && y >= 12 && y <= 56 && x >= 590 && x <= 980) {
      const index = Math.floor((x - 590) / 130);
      if (index >= 0 && index < 3) {
        world.spotIndex = index;
        world.say(`${world.spot.name} — ${world.spot.blurb}`, 2.5);
        return;
      }
    }
    world.press(x, y);
  });

  canvas.addEventListener('pointerup', () => {
    world.release();
  });
  canvas.addEventListener('pointerleave', () => {
    world.release();
  });

  canvas.addEventListener('pointermove', (event) => {
    if (world.screen !== 'aim') return;
    const { x, y } = toLogical(event);
    world.aimX = x;
    world.aimY = y;
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      // Holding Space to reel repeats keydown; the world already holds.
      if (event.code === 'Space') event.preventDefault();
      return;
    }
    gesture();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
    world.key(event.code);
  });

  window.addEventListener('keyup', (event) => {
    world.keyUp(event.code);
  });

  // Touch: a swipe across the water moves the aim; a tap casts.
  let touchStart = null;
  canvas.addEventListener('touchstart', (event) => {
    gesture();
    const touch = event.touches[0];
    touchStart = { x: touch.clientX, y: touch.clientY };
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (event) => {
    if (!touchStart || world.screen !== 'aim') return;
    const touch = event.touches[0];
    const { x, y } = toLogical(touch);
    world.aimX = x;
    world.aimY = y;
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', (event) => {
    if (!touchStart) return;
    touchStart = null;
    event.preventDefault();
  }, { passive: false });
}
