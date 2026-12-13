// Golden Hour Angler — everything the player sees, drawn on one canvas:
// the sky and its sun for the time of day, the lake, the dock and angler,
// the rod and line, the fish, and the panels (HUD, log, shop, results).

import {
  CANVAS_H, CANVAS_W, CASTS_PER_DAY, DAY_STEPS, FIGHT, LAKE_BOTTOM,
  RARITY_COLORS, SHOP, SPOTS, WATER_Y,
} from './config.js';
import { SCREENS } from './world.js';
import { clamp, formatKg, lerp } from './random.js';

// Sky palettes per time of day: top colour, horizon colour, sun colour,
// and how bright the water reads.
const SKIES = {
  dawn: { top: '#3d4a7a', horizon: '#f2a56b', sun: '#ffb37a', water: 0.55, sunX: 0.82, sunY: 0.42 },
  morning: { top: '#7ec3e8', horizon: '#dcefb2', sun: '#fff3b0', water: 0.75, sunX: 0.72, sunY: 0.24 },
  noon: { top: '#4ea3dd', horizon: '#bfe8f2', sun: '#fffbe0', water: 0.9, sunX: 0.5, sunY: 0.16 },
  afternoon: { top: '#5aa8dd', horizon: '#ffe9a8', sun: '#fff0a0', water: 0.85, sunX: 0.3, sunY: 0.22 },
  dusk: { top: '#5a4a86', horizon: '#ff9d6b', sun: '#ff8a4d', water: 0.6, sunX: 0.2, sunY: 0.4 },
  'golden hour': { top: '#7a4a68', horizon: '#ffc46b', sun: '#ffd166', water: 0.7, sunX: 0.12, sunY: 0.5 },
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.wavePhase = 0;
  }

  draw(world, dt) {
    const ctx = this.ctx;
    this.wavePhase += dt;
    const sky = SKIES[world.timeOfDay] ?? SKIES['golden hour'];
    this.drawSky(ctx, sky, world);
    this.drawDistantShore(ctx, sky);
    this.drawWater(ctx, sky, world);
    this.drawLilyPads(ctx, world);
    this.drawDockAndAngler(ctx, world);
    this.drawSchool(ctx, world);
    this.drawLineAndHook(ctx, world);
    if (world.screen === SCREENS.TITLE) this.drawTitle(ctx, world);
    else {
      this.drawHud(ctx, world);
      this.drawLogPanel(ctx, world);
      if (world.screen === SCREENS.AIM) this.drawAim(ctx, world);
      if (world.screen === SCREENS.BITE) this.drawBiteBanner(ctx, world);
      if (world.screen === SCREENS.FIGHT) this.drawFight(ctx, world);
      if (world.screen === SCREENS.CAUGHT) this.drawCatchCard(ctx, world);
      if (world.screen === SCREENS.DAY_END) this.drawDayEnd(ctx, world);
      if (world.screen === SCREENS.SHOP) this.drawShop(ctx, world);
      if (world.screen === SCREENS.GAME_OVER) this.drawGameOver(ctx, world);
    }
    if (world.messageVisible) this.drawMessage(ctx, world);
    this.drawStatusLine(ctx, world);
  }

  // --- Scenery -------------------------------------------------------------
  drawSky(ctx, sky, world) {
    const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
    g.addColorStop(0, sky.top);
    g.addColorStop(1, sky.horizon);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CANVAS_W, WATER_Y);
    // Sun with a soft halo.
    const sx = sky.sunX * CANVAS_W;
    const sy = sky.sunY * WATER_Y;
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 110);
    halo.addColorStop(0, sky.sun);
    halo.addColorStop(1, 'rgba(255, 220, 140, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sx - 110, sy - 110, 220, 220);
    ctx.fillStyle = sky.sun;
    ctx.beginPath();
    ctx.arc(sx, sy, 30, 0, Math.PI * 2);
    ctx.fill();
    // Slow clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 340 + world.now * (6 + i * 2)) % (CANVAS_W + 260)) - 130;
      const cy = 52 + i * 34;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 64, 15, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 44, cy + 6, 46, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawDistantShore(ctx, sky) {
    ctx.fillStyle = '#4a6b4f';
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y);
    ctx.lineTo(0, WATER_Y - 26);
    ctx.quadraticCurveTo(300, WATER_Y - 58, 640, WATER_Y - 30);
    ctx.quadraticCurveTo(980, WATER_Y - 52, CANVAS_W, WATER_Y - 24);
    ctx.lineTo(CANVAS_W, WATER_Y);
    ctx.closePath();
    ctx.fill();
    // A line of pines on the far shore.
    ctx.fillStyle = '#33503a';
    for (let x = 30; x < CANVAS_W; x += 46) {
      const h = 22 + ((x * 7) % 18);
      ctx.beginPath();
      ctx.moveTo(x, WATER_Y - 30);
      ctx.lineTo(x + 9, WATER_Y - 30 - h);
      ctx.lineTo(x + 18, WATER_Y - 30);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawWater(ctx, sky, world) {
    const top = '#2f7fa8';
    const deep = '#0e3d5c';
    const g = ctx.createLinearGradient(0, WATER_Y, 0, CANVAS_H);
    g.addColorStop(0, top);
    g.addColorStop(1, deep);
    ctx.fillStyle = g;
    ctx.fillRect(0, WATER_Y, CANVAS_W, CANVAS_H - WATER_Y);
    // Sun glitter on the water.
    ctx.fillStyle = 'rgba(255, 220, 130, 0.35)';
    const gx = SKIES[world.timeOfDay].sunX * CANVAS_W;
    for (let i = 0; i < 14; i++) {
      const y = WATER_Y + 18 + i * 26;
      const w = 26 + i * 9 + Math.sin(this.wavePhase * 2 + i) * 8;
      ctx.fillRect(gx - w / 2 + Math.sin(this.wavePhase + i * 1.7) * 10, y, w, 3);
    }
    // Wave lines.
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 7; row++) {
      const y = WATER_Y + 34 + row * 52;
      ctx.beginPath();
      for (let x = 0; x <= CANVAS_W; x += 24) {
        const yy = y + Math.sin(x / 90 + this.wavePhase * 1.4 + row) * 4;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    // Light shafts under the surface.
    ctx.fillStyle = 'rgba(255, 240, 180, 0.05)';
    for (let i = 0; i < 5; i++) {
      const x = 200 + i * 220 + Math.sin(this.wavePhase * 0.5 + i) * 12;
      ctx.beginPath();
      ctx.moveTo(x, WATER_Y);
      ctx.lineTo(x + 60, WATER_Y);
      ctx.lineTo(x + 130, CANVAS_H);
      ctx.lineTo(x + 30, CANVAS_H);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawLilyPads(ctx, world) {
    const pads = [
      { x: 980, y: 380, r: 26 }, { x: 1050, y: 420, r: 20 }, { x: 1120, y: 372, r: 24 },
      { x: 240, y: 640, r: 22 }, { x: 310, y: 668, r: 18 },
    ];
    for (const p of pads) {
      ctx.fillStyle = '#3f7d44';
      ctx.beginPath();
      ctx.arc(p.x, p.y + Math.sin(this.wavePhase + p.x) * 2, p.r, 0.3, Math.PI * 2 - 0.3);
      ctx.lineTo(p.x, p.y);
      ctx.fill();
      ctx.fillStyle = '#e8a7c8';
      ctx.beginPath();
      ctx.arc(p.x - 4, p.y - 6, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Reeds on the left bank.
    ctx.strokeStyle = '#3d6b35';
    ctx.lineWidth = 4;
    for (let i = 0; i < 9; i++) {
      const x = 190 + i * 12;
      const sway = Math.sin(this.wavePhase * 0.9 + i) * 5;
      ctx.beginPath();
      ctx.moveTo(x, WATER_Y + 6);
      ctx.quadraticCurveTo(x + sway, WATER_Y - 34, x + sway * 1.6, WATER_Y - 62 - (i % 3) * 10);
      ctx.stroke();
    }
  }

  drawDockAndAngler(ctx, world) {
    // Wooden dock from the left bank.
    ctx.fillStyle = '#8a6a45';
    ctx.fillRect(0, WATER_Y - 8, 190, 14);
    ctx.fillStyle = '#6f5334';
    for (let x = 8; x < 190; x += 26) ctx.fillRect(x, WATER_Y - 8, 3, 14);
    ctx.fillStyle = '#5d452a';
    ctx.fillRect(168, WATER_Y + 6, 10, 60);
    ctx.fillRect(30, WATER_Y + 6, 10, 60);
    // The angler: hat, shirt, waders, and a rod that follows the aim.
    const ax = 96;
    const ay = WATER_Y - 8;
    ctx.fillStyle = '#3b2f2f';
    ctx.fillRect(ax - 12, ay - 62, 24, 40); // torso
    ctx.fillStyle = '#c98d5f';
    ctx.beginPath();
    ctx.arc(ax, ay - 72, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a5a2e';
    ctx.beginPath();
    ctx.arc(ax, ay - 76, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(ax - 16, ay - 78, 32, 4); // hat brim
    ctx.fillStyle = '#2e4a6b';
    ctx.fillRect(ax - 12, ay - 22, 10, 22); // legs
    ctx.fillRect(ax + 2, ay - 22, 10, 22);
    // Rod: from the hands toward the aim (or the hook once cast).
    const rodBase = { x: ax + 8, y: ay - 48 };
    let rodTip;
    if (world.screen === SCREENS.AIM || world.screen === SCREENS.TITLE) {
      rodTip = { x: rodBase.x + 86, y: rodBase.y - 46 };
    } else if (world.hook) {
      rodTip = { x: rodBase.x + 96, y: rodBase.y - 30 };
    } else {
      rodTip = { x: rodBase.x + 86, y: rodBase.y - 46 };
    }
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rodBase.x, rodBase.y);
    ctx.lineTo(rodTip.x, rodTip.y);
    ctx.stroke();
    ctx.strokeStyle = '#8a6a45';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rodTip.x, rodTip.y);
    ctx.lineTo(rodTip.x + 26, rodTip.y - 12);
    ctx.stroke();
    this.rodTip = { x: rodTip.x + 26, y: rodTip.y - 12 };
  }

  drawSchool(ctx, world) {
    for (const fish of world.school) {
      if (fish.state === 'gone') continue;
      this.drawFish(ctx, fish);
    }
  }

  // A fish drawn from its species: body, tail, fin, eye and belly, with a
  // darker silhouette the deeper it swims.
  drawFish(ctx, fish) {
    const spec = fish.species;
    const depthShade = 1 - fish.depth * 0.45;
    const len = fish.length;
    const h = len * 0.42;
    const x = fish.centerX;
    const y = fish.centerY;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(fish.dir, 1);
    ctx.globalAlpha = clamp(0.55 + depthShade * 0.45, 0.55, 1);
    // Tail.
    ctx.fillStyle = spec.fin;
    ctx.beginPath();
    ctx.moveTo(-len / 2 + 4, 0);
    ctx.lineTo(-len / 2 - 12, -h * 0.7);
    ctx.lineTo(-len / 2 - 12, h * 0.7);
    ctx.closePath();
    ctx.fill();
    // Body.
    ctx.fillStyle = spec.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, len / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Belly.
    ctx.fillStyle = spec.belly;
    ctx.beginPath();
    ctx.ellipse(2, h * 0.18, len * 0.32, h * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dorsal fin.
    ctx.fillStyle = spec.fin;
    ctx.beginPath();
    ctx.moveTo(-len * 0.1, -h / 2 + 2);
    ctx.quadraticCurveTo(0, -h * 0.95, len * 0.18, -h / 2 + 2);
    ctx.closePath();
    ctx.fill();
    // Stripes for the perch, whiskers for the catfish, spots for the koi.
    if (spec.id === 'perch') {
      ctx.strokeStyle = 'rgba(40,60,20,0.6)';
      ctx.lineWidth = 3;
      for (const sx of [-0.18, 0.02, 0.2]) {
        ctx.beginPath();
        ctx.moveTo(sx * len, -h * 0.32);
        ctx.lineTo(sx * len + 4, h * 0.32);
        ctx.stroke();
      }
    }
    if (spec.id === 'catfish') {
      ctx.strokeStyle = '#d9d9d9';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(len / 2 - 2, -2);
      ctx.quadraticCurveTo(len / 2 + 12, -8, len / 2 + 16, -14);
      ctx.moveTo(len / 2 - 2, 3);
      ctx.quadraticCurveTo(len / 2 + 12, 8, len / 2 + 15, 14);
      ctx.stroke();
    }
    if (spec.id === 'koi') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(-len * 0.12, -h * 0.12, 4, 0, Math.PI * 2);
      ctx.arc(len * 0.18, h * 0.08, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (spec.id === 'mossback') {
      ctx.fillStyle = 'rgba(120,150,90,0.7)';
      ctx.beginPath();
      ctx.arc(-len * 0.1, -h * 0.3, 6, 0, Math.PI * 2);
      ctx.arc(len * 0.2, -h * 0.2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Eye.
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath();
    ctx.arc(len * 0.32, -h * 0.12, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(len * 0.32 + 1, -h * 0.12 - 1, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // A hooked fish flashes a ring so the eye finds it in the fight.
    if (fish.state === 'hooked') {
      ctx.strokeStyle = 'rgba(255, 217, 77, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, len * 0.75 + Math.sin(this.wavePhase * 6) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawLineAndHook(ctx, world) {
    const tip = this.rodTip ?? { x: 210, y: 190 };
    ctx.strokeStyle = 'rgba(240,240,230,0.85)';
    ctx.lineWidth = 1.5;
    if (world.screen === SCREENS.CASTING && world.castTarget) {
      // The line flies: the bobber travels from the rod tip to the target.
      const t = clamp(world.castFlight, 0, 1);
      const bx = lerp(tip.x, world.castTarget.x, t);
      const by = lerp(tip.y, world.castTarget.y, t) - Math.sin(t * Math.PI) * 90;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y);
      ctx.quadraticCurveTo((tip.x + bx) / 2, Math.min(tip.y, by) - 40, bx, by);
      ctx.stroke();
      this.drawBobber(ctx, bx, by);
      return;
    }
    if (!world.hook) return;
    const hx = world.hook.x;
    const hy = world.hook.y;
    const slack = world.screen === SCREENS.FIGHT && world.fight ? 1 - world.fight.tension / 100 : 0.35;
    const sag = 26 + slack * 60;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + hx) / 2, Math.max(tip.y, hy) - sag + 30, hx, hy);
    ctx.stroke();
    const biting = world.screen === SCREENS.BITE;
    const dip = biting ? 8 + Math.sin(this.wavePhase * 22) * 4 : 0;
    this.drawBobber(ctx, hx, hy + dip);
    if (biting) this.drawRipples(ctx, hx, hy, 3);
    else if (world.hook.settled) this.drawRipples(ctx, hx, hy, 1);
    // The hooked fish hangs just below the bobber in the fight.
    if (world.screen === SCREENS.FIGHT && world.hookedFish) {
      const fish = world.hookedFish;
      fish.x = hx + Math.sin(this.wavePhase * 3) * 14;
      fish.y = hy + 46 + Math.sin(this.wavePhase * 5) * 6;
      fish.dir = fish.x > hx ? -1 : 1;
      this.drawFish(ctx, fish);
      if (fish.jumpHeight > 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath();
        ctx.arc(hx, hy + 10, 12 + fish.jumpHeight * 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawBobber(ctx, x, y) {
    ctx.fillStyle = '#e23b2e';
    ctx.beginPath();
    ctx.arc(x, y - 4, 7, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f5f5f5';
    ctx.beginPath();
    ctx.arc(x, y + 3, 7, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = '#222';
    ctx.fillRect(x - 1, y - 12, 2, 8);
  }

  drawRipples(ctx, x, y, count) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < count; i++) {
      const r = 12 + ((this.wavePhase * 30 + i * 18) % 54);
      ctx.globalAlpha = clamp(0.6 - r / 90, 0.05, 0.6);
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // --- HUD and panels --------------------------------------------------------
  panel(ctx, x, y, w, h, alpha = 0.88) {
    ctx.fillStyle = `rgba(16, 28, 40, ${alpha})`;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 217, 120, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  text(ctx, str, x, y, size, color, align = 'left', weight = '600') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.fillText(str, x, y);
  }

  drawHud(ctx, world) {
    // Top bar: day, time, casts left, coins, catches.
    this.panel(ctx, 12, 12, 560, 44, 0.82);
    this.text(ctx, `Day ${world.day}`, 28, 24, 20, '#ffd979');
    this.text(ctx, world.timeOfDay, 120, 24, 20, '#f5f0e0');
    this.text(ctx, `Casts left: ${world.castsLeft}/${CASTS_PER_DAY}`, 250, 24, 18, '#cfe3b8');
    this.text(ctx, `🪙 ${world.coins}c`, 440, 24, 20, '#ffd979', 'left', '700');
    // Spot tabs.
    SPOTS.forEach((spot, i) => {
      const x = 590 + i * 130;
      const active = i === world.spotIndex;
      ctx.fillStyle = active ? 'rgba(255, 217, 120, 0.9)' : 'rgba(16, 28, 40, 0.82)';
      ctx.beginPath();
      ctx.roundRect(x, 12, 120, 44, 10);
      ctx.fill();
      this.text(ctx, `${spot.key} ${spot.name}`, x + 60, 25, 15, active ? '#1c2a3a' : '#f5f0e0', 'center');
    });
    // Best day, quietly, top right.
    if (world.best) {
      this.text(ctx, `Best day: ${world.best.coins}c (${world.best.catches} fish)`, 1268, 26, 15, '#cfe3b8', 'right');
    }
    this.text(ctx, 'M sound · P pause', 1268, 48, 13, 'rgba(245,240,224,0.6)', 'right');
  }

  drawLogPanel(ctx, world) {
    // The catch log: what the day was worth, always visible on the right.
    const x = 1000;
    const y = 88;
    const w = 268;
    const h = 210;
    this.panel(ctx, x, y, w, h, 0.8);
    this.text(ctx, '🎣 Catch log — today', x + 14, y + 10, 17, '#ffd979');
    this.text(ctx, `Day ${world.day} · ${world.dayCoins}c · ${world.catchesToday} fish`, x + 14, y + 36, 14, '#cfe3b8');
    const entries = world.dayLog.slice(-5);
    if (entries.length === 0) {
      this.text(ctx, 'No catches yet today.', x + 14, y + 66, 14, 'rgba(245,240,224,0.65)');
      this.text(ctx, 'Cast a line and watch the bobber.', x + 14, y + 88, 13, 'rgba(245,240,224,0.5)');
    } else {
      entries.forEach((c, i) => {
        const yy = y + 64 + i * 24;
        this.text(ctx, `${c.species.name}`, x + 14, yy, 14, RARITY_COLORS[c.species.rarity] ?? '#f5f0e0');
        this.text(ctx, `${formatKg(c.kg)} · ${c.value}c`, x + w - 14, yy, 14, '#ffd979', 'right');
      });
    }
    this.text(ctx, `All-time: ${world.totalCatches} fish · ${world.coins}c banked`, x + 14, y + h - 26, 13, 'rgba(245,240,224,0.7)');
  }

  drawAim(ctx, world) {
    // Power meter beside the angler, and the aim marker on the water.
    const x = 24;
    const y = 330;
    this.panel(ctx, x, y, 150, 150, 0.8);
    this.text(ctx, 'CAST POWER', x + 12, y + 10, 14, '#ffd979');
    const barH = 96;
    const barY = y + 34;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x + 18, barY, 26, barH);
    const fillH = (world.castPower / 100) * barH;
    const grad = ctx.createLinearGradient(0, barY + barH, 0, barY);
    grad.addColorStop(0, '#7ec850');
    grad.addColorStop(0.6, '#ffd94d');
    grad.addColorStop(1, '#e23b2e');
    ctx.fillStyle = grad;
    ctx.fillRect(x + 18, barY + barH - fillH, 26, fillH);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 18, barY, 26, barH);
    this.text(ctx, `${Math.round(world.castPower)}%`, x + 56, barY + 34, 18, '#f5f0e0');
    this.text(ctx, 'Click the water\nto cast, or press\nSpace to cast here.', x + 56, barY + 58, 12, 'rgba(245,240,224,0.75)');
    // Aim marker.
    const ax = world.aimX;
    const ay = world.aimY;
    ctx.strokeStyle = 'rgba(255, 217, 120, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ax, ay, 26, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax, ay - 16);
    ctx.lineTo(ax, ay + 16);
    ctx.moveTo(ax - 16, ay);
    ctx.lineTo(ax + 16, ay);
    ctx.stroke();
    this.text(ctx, `${world.spot.name} — ${world.spot.blurb}`, ax, ay + 22, 14, '#f5f0e0', 'center');
    this.text(ctx, '1 / 2 / 3 switch spot · Arrows move the aim', 640, 688, 14, 'rgba(245,240,224,0.75)', 'center');
  }

  drawBiteBanner(ctx, world) {
    const pulse = 1 + Math.sin(this.wavePhase * 14) * 0.06;
    ctx.save();
    ctx.translate(640, 150);
    ctx.scale(pulse, pulse);
    this.text(ctx, '❗ STRIKE! ❗', 0, -30, 54, '#ffd94d', 'center', '800');
    ctx.restore();
    this.text(ctx, 'Click or press Space to set the hook!', 640, 205, 20, '#ffffff', 'center');
    const left = Math.max(0, world.biteDeadline - world.now);
    ctx.fillStyle = 'rgba(16,28,40,0.8)';
    ctx.fillRect(540, 240, 200, 10);
    ctx.fillStyle = '#e23b2e';
    ctx.fillRect(540, 240, 200 * (left / 1.4), 10);
  }

  drawFight(ctx, world) {
    const f = world.fight;
    if (!f) return;
    // Tension gauge, bottom centre — the fight lives here.
    const x = 390;
    const y = 600;
    const w = 500;
    this.panel(ctx, x, y, w, 84, 0.85);
    this.text(ctx, 'LINE TENSION', x + 16, y + 10, 15, '#ffd979');
    const fish = world.hookedFish;
    this.text(ctx, fish ? `${fish.species.name} · ${formatKg(fish.weightKg)}` : '', x + w - 16, y + 10, 15, '#f5f0e0', 'right');
    const barX = x + 16;
    const barY = y + 38;
    const barW = w - 32;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(barX, barY, barW, 18);
    const t = clamp(f.tension, 0, 100);
    const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    grad.addColorStop(0, '#7ec850');
    grad.addColorStop(0.55, '#ffd94d');
    grad.addColorStop(0.8, '#ff9d3c');
    grad.addColorStop(1, '#e23b2e');
    ctx.fillStyle = grad;
    ctx.fillRect(barX, barY, barW * (t / 100), 18);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(barX + barW * 0.08, barY - 4);
    ctx.lineTo(barX + barW * 0.08, barY + 22);
    ctx.stroke();
    this.text(ctx, 'too slack — it slips!', barX + 4, barY + 24, 12, 'rgba(245,240,224,0.7)');
    this.text(ctx, 'SNAP!', barX + barW - 44, barY + 24, 12, '#ff9d9d');
    const distLeft = Math.max(0, f.distance);
    this.text(ctx, `Line out: ${Math.round(distLeft)}m — ${f.running ? 'IT RUNS! Ease off!' : 'Hold to reel'}`, 640, y + 66, 14, f.running ? '#ff9d5c' : '#cfe3b8', 'center');
    if (f.slackSeconds > 0.4) {
      this.text(ctx, '⚠ SLACK — reel a little!', 640, 560, 18, '#ffd94d', 'center', '700');
    }
  }

  drawCatchCard(ctx, world) {
    const c = world.caughtFish;
    if (!c) return;
    const x = 390;
    const y = 150;
    const w = 500;
    const h = 300;
    this.panel(ctx, x, y, w, h, 0.94);
    this.text(ctx, '🎣 CAUGHT!', x + w / 2, y + 18, 30, '#ffd979', 'center', '800');
    this.text(ctx, c.species.name, x + w / 2, y + 66, 28, RARITY_COLORS[c.species.rarity] ?? '#f5f0e0', 'center', '700');
    this.text(ctx, c.species.rarity.toUpperCase(), x + w / 2, y + 100, 15, RARITY_COLORS[c.species.rarity] ?? '#f5f0e0', 'center');
    this.text(ctx, c.species.blurb, x + w / 2, y + 126, 15, 'rgba(245,240,224,0.8)', 'center');
    this.text(ctx, `${formatKg(c.kg)}`, x + w / 2, y + 162, 34, '#ffffff', 'center', '700');
    this.text(ctx, `worth ${c.value} coins`, x + w / 2, y + 204, 20, '#ffd979', 'center');
    this.text(ctx, `${c.spot} · ${c.time} · Day ${c.day}`, x + w / 2, y + 234, 14, 'rgba(245,240,224,0.7)', 'center');
    this.text(ctx, 'Click or press Space to keep fishing', x + w / 2, y + 268, 14, 'rgba(245,240,224,0.75)', 'center');
  }

  drawDayEnd(ctx, world) {
    ctx.fillStyle = 'rgba(10, 18, 30, 0.55)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const x = 280;
    const y = 90;
    const w = 720;
    const h = 440;
    this.panel(ctx, x, y, w, h, 0.96);
    this.text(ctx, `Day ${world.day} — the sun goes down`, x + w / 2, y + 22, 30, '#ffd979', 'center', '800');
    if (world.newBest) {
      this.text(ctx, '★ NEW BEST DAY! ★', x + w / 2, y + 62, 20, '#ffd94d', 'center', '700');
    }
    this.text(ctx, `You earned ${world.dayCoins} coins from ${world.catchesToday} fish today.`, x + w / 2, y + 96, 20, '#f5f0e0', 'center');
    this.text(ctx, `Purse: ${world.coins}c · All-time catches: ${world.totalCatches}`, x + w / 2, y + 124, 16, '#cfe3b8', 'center');
    // The day's log, in full.
    const entries = world.dayLog;
    if (entries.length === 0) {
      this.text(ctx, 'No fish today. The lake keeps its secrets — try another spot tomorrow.', x + w / 2, y + 170, 15, 'rgba(245,240,224,0.75)', 'center');
    } else {
      this.text(ctx, "Today's catch:", x + 40, y + 160, 16, '#ffd979');
      entries.forEach((c, i) => {
        const yy = y + 186 + i * 24;
        this.text(ctx, `${i + 1}. ${c.species.name}`, x + 40, yy, 15, RARITY_COLORS[c.species.rarity] ?? '#f5f0e0');
        this.text(ctx, `${formatKg(c.kg)} · ${c.time} · ${c.value}c`, x + w - 40, yy, 15, '#ffd979', 'right');
      });
    }
    this.drawButtons(ctx, world.dayEndButtons());
  }

  drawShop(ctx, world) {
    ctx.fillStyle = 'rgba(10, 18, 30, 0.55)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const x = 140;
    const y = 70;
    const w = 1000;
    const h = 600;
    this.panel(ctx, x, y, w, h, 0.96);
    this.text(ctx, '🛒 Tackle Shop — spend the day’s catch', x + w / 2, y + 20, 28, '#ffd979', 'center', '800');
    this.text(ctx, `Your purse: ${world.coins} coins`, x + w / 2, y + 56, 18, '#f5f0e0', 'center');
    if (world.shopMessage) {
      this.text(ctx, world.shopMessage, x + w / 2, y + 82, 15, '#ffd94d', 'center');
    }
    SHOP.forEach((item, i) => {
      const iy = y + 120 + i * 110;
      const level = item.levels[world.gear[item.id]];
      const next = item.levels[world.gear[item.id] + 1];
      this.text(ctx, `${item.icon} ${item.name}`, x + 40, iy, 20, '#f5f0e0', 'left', '700');
      this.text(ctx, `Now: ${level.name} — ${level.blurb}`, x + 40, iy + 28, 14, '#cfe3b8');
      if (next) {
        this.text(ctx, `Next: ${next.name} — ${next.blurb}`, x + 40, iy + 50, 14, 'rgba(245,240,224,0.8)');
      } else {
        this.text(ctx, 'Fully upgraded — the best gear on the lake.', x + 40, iy + 50, 14, '#ffd94d');
      }
    });
    this.drawButtons(ctx, world.shopButtons());
  }

  drawButtons(ctx, buttons) {
    for (const b of buttons) {
      const disabled = b.disabled;
      ctx.fillStyle = disabled ? 'rgba(120,120,120,0.5)' : 'rgba(255, 217, 120, 0.92)';
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 10);
      ctx.fill();
      this.text(ctx, b.label, b.x + b.w / 2, b.y + 16, 16, disabled ? '#dddddd' : '#1c2a3a', 'center', '700');
    }
  }

  drawGameOver(ctx, world) {
    ctx.fillStyle = 'rgba(10, 18, 30, 0.6)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const x = 340;
    const y = 180;
    const w = 600;
    const h = 320;
    this.panel(ctx, x, y, w, h, 0.96);
    this.text(ctx, 'The trip is over', x + w / 2, y + 24, 30, '#ffd979', 'center', '800');
    this.text(ctx, `${world.day} days on the lake · ${world.totalCatches} fish · ${world.coins} coins banked`, x + w / 2, y + 76, 18, '#f5f0e0', 'center');
    if (world.best) {
      this.text(ctx, `Best day: ${world.best.coins}c on day ${world.best.day} (${world.best.catches} fish)`, x + w / 2, y + 112, 16, '#cfe3b8', 'center');
    }
    const biggest = world.log.reduce((best, c) => (!best || c.kg > best.kg ? c : best), null);
    if (biggest) {
      this.text(ctx, `Biggest catch: ${biggest.species.name}, ${formatKg(biggest.kg)}`, x + w / 2, y + 142, 16, '#ffd979', 'center');
    }
    this.text(ctx, 'Press Space or click to fish again', x + w / 2, y + 200, 16, 'rgba(245,240,224,0.8)', 'center');
  }

  drawTitle(ctx, world) {
    ctx.fillStyle = 'rgba(10, 18, 30, 0.45)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    this.text(ctx, 'GOLDEN HOUR', 640, 130, 84, '#ffd979', 'center', '800');
    this.text(ctx, 'A N G L E R', 640, 224, 34, '#f5f0e0', 'center', '600');
    this.text(ctx, 'One lake. Six casts a day. The fish decide the rest.', 640, 280, 20, '#f5f0e0', 'center');
    this.text(ctx, 'Cast with a click, strike on the bite, and mind the line —', 640, 312, 17, 'rgba(245,240,224,0.85)', 'center');
    this.text(ctx, 'reel too hard and it snaps; let it slack and the fish is gone.', 640, 336, 17, 'rgba(245,240,224,0.85)', 'center');
    // Species strip: what swims here.
    this.text(ctx, 'In the lake: Sunny Bluegill · Reed Perch · Mud Catfish · Largemouth Bass · Golden Koi · Old Mossback', 640, 400, 15, '#cfe3b8', 'center');
    if (world.best) {
      this.text(ctx, `Best day so far: ${world.best.coins} coins (${world.best.catches} fish, day ${world.best.day})`, 640, 432, 15, '#ffd94d', 'center');
    }
    ctx.fillStyle = 'rgba(255, 217, 120, 0.92)';
    ctx.beginPath();
    ctx.roundRect(490, 470, 300, 56, 12);
    ctx.fill();
    this.text(ctx, 'Click or press Space to fish', 640, 488, 20, '#1c2a3a', 'center', '700');
    this.text(ctx, 'Mouse + click to cast · Hold to reel · 1/2/3 spots · M sound · P pause', 640, 548, 14, 'rgba(245,240,224,0.8)', 'center');
  }

  drawMessage(ctx, world) {
    ctx.font = `600 17px Georgia, 'Times New Roman', serif`;
    const w = ctx.measureText(world.message).width + 44;
    const x = (CANVAS_W - Math.min(w, 900)) / 2;
    ctx.fillStyle = 'rgba(16, 28, 40, 0.88)';
    ctx.beginPath();
    ctx.roundRect(x, 78, Math.min(w, 900), 38, 10);
    ctx.fill();
    this.text(ctx, world.message, CANVAS_W / 2, 88, 17, '#ffd979', 'center');
  }

  drawStatusLine(ctx, world) {
    // Screen-reader status, off the visible canvas edge in spirit: a
    // visually-hidden live region is in index.html; this line is the
    // visible echo for sighted players who want the state read back.
    if (world.paused) {
      ctx.fillStyle = 'rgba(10, 18, 30, 0.6)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      this.text(ctx, '⏸ Paused — press P to carry on', 640, 330, 30, '#f5f0e0', 'center', '700');
    }
  }
}
