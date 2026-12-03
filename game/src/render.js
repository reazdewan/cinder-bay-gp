// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred.
import { CAR, FIELD, FONT, PALETTE, TOTAL_LAPS, TRACK_HALF } from './config.js';
import { BOOST_PADS, TRACK } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function fmtTime(t) {
  if (!t || !isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
function kmh(speed) { return Math.round(speed * 1.15); } // px/s -> km/h feel

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = size + (bold ? 'b' : '');
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }
  function trackPath() {
    context.beginPath();
    context.moveTo(TRACK.x[0], TRACK.y[0]);
    for (let i = 1; i < TRACK.count; i += 1) context.lineTo(TRACK.x[i], TRACK.y[i]);
    context.closePath();
  }
  function edgePoints(side) {
    const pts = [];
    for (let i = 0; i < TRACK.count; i += 1) {
      pts.push([TRACK.x[i] + TRACK.nx[i] * side * (TRACK_HALF + 5), TRACK.y[i] + TRACK.ny[i] * side * (TRACK_HALF + 5)]);
    }
    return pts;
  }
  const edgeL = edgePoints(-1), edgeR = edgePoints(1);

  function drawScenery(state) {
    // grass with mowing stripes
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.grassDark;
    for (let x = 0; x < FIELD.width; x += 160) context.fillRect(x, 0, 80, FIELD.height);
    // pond and sand in the infield
    context.fillStyle = PALETTE.water;
    context.beginPath(); context.ellipse(state.pond.x, state.pond.y, state.pond.rx, state.pond.ry, 0, 0, Math.PI * 2); context.fill();
    context.fillStyle = PALETTE.waterDark;
    context.beginPath(); context.ellipse(state.pond.x, state.pond.y, state.pond.rx * 0.7, state.pond.ry * 0.62, 0, 0, Math.PI * 2); context.fill();
    context.fillStyle = PALETTE.sand;
    context.beginPath(); context.ellipse(state.sand.x, state.sand.y, state.sand.rx, state.sand.ry, 0, 0, Math.PI * 2); context.fill();
    // grandstand below the start straight
    context.fillStyle = '#8b5a2b';
    context.fillRect(470, 668, 340, 44);
    context.fillStyle = '#f8fafc';
    for (let r = 0; r < 3; r += 1) for (let c = 0; c < 16; c += 1) {
      context.fillRect(478 + c * 21, 674 + r * 13, 12, 8);
    }
    // trees and tyre stacks
    for (const s of state.scenery) {
      if (s.kind === 'tree') {
        context.fillStyle = '#1e6b2e';
        context.beginPath(); context.arc(s.x, s.y, s.r, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#2f9e44';
        context.beginPath(); context.arc(s.x - 2, s.y - 2, s.r * 0.62, 0, Math.PI * 2); context.fill();
      } else {
        context.fillStyle = '#111827';
        context.beginPath(); context.arc(s.x, s.y, s.r, 0, Math.PI * 2); context.fill();
        context.fillStyle = '#374151';
        context.beginPath(); context.arc(s.x, s.y, s.r * 0.55, 0, Math.PI * 2); context.fill();
      }
    }
  }

  function drawTrack() {
    // red/white curbs: alternating segments along both edges
    context.lineWidth = 10; context.lineCap = 'butt';
    for (const edge of [edgeL, edgeR]) {
      for (let i = 0; i < TRACK.count; i += 6) {
        context.strokeStyle = (Math.floor(i / 6) % 2 === 0) ? PALETTE.curbRed : PALETTE.curbWhite;
        context.beginPath();
        context.moveTo(edge[i][0], edge[i][1]);
        for (let j = 1; j <= 6; j += 1) {
          const p = edge[(i + j) % TRACK.count];
          context.lineTo(p[0], p[1]);
        }
        context.stroke();
      }
    }
    // asphalt
    trackPath();
    context.strokeStyle = PALETTE.asphalt; context.lineWidth = TRACK_HALF * 2;
    context.lineJoin = 'round'; context.stroke();
    // centre dashes
    trackPath();
    context.strokeStyle = PALETTE.dash; context.lineWidth = 3;
    context.setLineDash([20, 26]); context.stroke(); context.setLineDash([]);
    // start / finish chequered line at s = 0
    const x0 = TRACK.x[0], y0 = TRACK.y[0], nx = TRACK.nx[0], ny = TRACK.ny[0];
    const tx = TRACK.tx[0], ty = TRACK.ty[0];
    for (let r = 0; r < 2; r += 1) for (let c = 0; c < 8; c += 1) {
      const cx = x0 + nx * (-TRACK_HALF + c * 9.75) + tx * (r * 9 - 9);
      const cy = y0 + ny * (-TRACK_HALF + c * 9.75) + ty * (r * 9 - 9);
      context.fillStyle = (r + c) % 2 === 0 ? '#111827' : '#f8fafc';
      context.save(); context.translate(cx, cy); context.rotate(Math.atan2(ty, tx));
      context.fillRect(-5, -5, 10, 10); context.restore();
    }
    // boost pads: cyan chevrons across the track
    for (const pad of BOOST_PADS) {
      const idx = Math.floor((pad / TRACK.length) * TRACK.count) % TRACK.count;
      const px = TRACK.x[idx], py = TRACK.y[idx];
      const ang = Math.atan2(TRACK.ty[idx], TRACK.tx[idx]);
      context.save(); context.translate(px, py); context.rotate(ang);
      context.fillStyle = PALETTE.boost;
      for (let k = -1; k <= 1; k += 1) {
        context.beginPath();
        context.moveTo(-6 + k * 12, -TRACK_HALF + 6); context.lineTo(6 + k * 12, 0);
        context.lineTo(-6 + k * 12, TRACK_HALF - 6); context.lineTo(2 + k * 12, 0);
        context.closePath(); context.fill();
      }
      context.restore();
    }
  }

  function drawCar(car) {
    context.save();
    context.translate(car.x, car.y);
    context.rotate(car.angle + (car.yaw || 0));
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath(); context.ellipse(1, 2, CAR.length / 2 + 2, CAR.width / 2 + 2, 0, 0, Math.PI * 2); context.fill();
    if (car.isPlayer) {
      context.strokeStyle = PALETTE.gold; context.lineWidth = 3;
      context.strokeRect(-CAR.length / 2 - 2, -CAR.width / 2 - 2, CAR.length + 4, CAR.width + 4);
    }
    context.fillStyle = car.color;
    context.beginPath(); context.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 5); context.fill();
    context.fillStyle = '#111827';
    context.fillRect(2, -CAR.width / 2 + 3, 8, CAR.width - 6); // windshield
    context.fillRect(-CAR.length / 2 + 2, -CAR.width / 2 + 2, 5, CAR.width - 4); // rear wing
    context.fillStyle = 'rgba(255,255,255,0.85)';
    context.fillRect(-2, -2, 3, 4);
    context.restore();
    // name tag above the car
    text(car.isPlayer ? 'YOU' : car.name, car.x, car.y - 16, 11, car.isPlayer ? PALETTE.gold : '#e2e8f0', 'center', car.isPlayer);
  }

  function drawHud(state) {
    const p = state.cars[0];
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, 56);
    context.fillStyle = PALETTE.gold; context.fillRect(0, 56, FIELD.width, 3);
    text(`LAP ${Math.min(TOTAL_LAPS, state.lap)}/${TOTAL_LAPS}`, 24, 38, 26, PALETTE.text, 'left', true);
    text(`POS ${state.position}/8`, 190, 38, 26, state.position <= 3 ? PALETTE.gold : PALETTE.text, 'left', true);
    text(`${kmh(p.speed)}`, 640, 42, 34, PALETTE.text, 'center', true);
    text('km/h', 640, 54, 12, PALETTE.muted, 'center');
    if (state.boostFlash > 0) text('BOOST!', 760, 38, 24, PALETTE.boost, 'left', true);
    if (state.offTrack) text('OFF TRACK', 760, 38, 24, '#f97316', 'left', true);
    text(`TIME ${fmtTime(state.elapsed)}`, 980, 26, 18, PALETTE.text, 'left', true);
    text(`BEST ${fmtTime(state.bestLap)}`, 980, 48, 18, PALETTE.muted, 'left', true);
    // minimap, bottom-right: whole circuit + car dots
    const mw = 196, mh = 108, mx = FIELD.width - mw - 14, my = FIELD.height - mh - 14;
    context.fillStyle = PALETTE.hud; context.fillRect(mx - 6, my - 6, mw + 12, mh + 12);
    const sc = Math.min(mw / FIELD.width, mh / FIELD.height);
    const ox = mx + (mw - FIELD.width * sc) / 2, oy = my + (mh - FIELD.height * sc) / 2;
    context.strokeStyle = '#94a3b8'; context.lineWidth = 5; context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(ox + TRACK.x[0] * sc, oy + TRACK.y[0] * sc);
    for (let i = 1; i < TRACK.count; i += 4) context.lineTo(ox + TRACK.x[i] * sc, oy + TRACK.y[i] * sc);
    context.closePath(); context.stroke();
    for (const car of state.cars) {
      context.fillStyle = car.color;
      context.beginPath();
      context.arc(ox + car.x * sc, oy + car.y * sc, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2); context.fill();
      if (car.isPlayer) { context.strokeStyle = PALETTE.gold; context.lineWidth = 1.5; context.stroke(); }
    }
  }

  function drawPanel(title, lines, prompt, titleSize) {
    const w = 680, lineH = 32;
    const h = 150 + lines.length * lineH + 64;
    const x = (FIELD.width - w) / 2, y = (FIELD.height - h) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath(); context.roundRect(x, y, w, h, 14); context.fill();
    context.strokeStyle = PALETTE.gold; context.lineWidth = 3; context.stroke();
    text(title, FIELD.width / 2, y + (titleSize || 52), titleSize || 52, PALETTE.gold, 'center', true);
    lines.forEach((line, i) => text(line, FIELD.width / 2, y + 118 + i * lineH, 21, PALETTE.muted, 'center'));
    text(prompt, FIELD.width / 2, y + h - 28, 23, PALETTE.text, 'center', true);
  }

  function draw(state, screen, best, countdown) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawScenery(state);
    drawTrack();
    // AI cars first, player on top
    for (const car of state.cars) if (!car.isPlayer) drawCar(car);
    drawCar(state.cars[0]);

    if (screen === SCREEN_TITLE) {
      drawPanel('CINDER BAY GP', [
        'Top-down circuit racing on a bay-side track — 3 laps, 8 cars.',
        'Hairpin, S-curves and a long straight. Hit the cyan boost pads.',
        '↑ / W accelerate    ↓ / S brake    ← → / A D steer    P pause',
        best ? `Best race time: ${fmtTime(best)}` : 'No best time yet — set one!',
      ], 'Press Space or click to start', 56);
      return;
    }
    drawHud(state);
    if (screen === SCREEN_COUNTDOWN) {
      const n = countdown > 0.5 ? Math.ceil(countdown) : 'GO!';
      text(String(n), FIELD.width / 2, 400, 130, n === 'GO!' ? PALETTE.gold : PALETTE.text, 'center', true);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The race will wait for you.'], 'Press P or Space to resume', 48);
    } else if (screen === SCREEN_OVER) {
      const w = 680, h = 430, x = (FIELD.width - w) / 2, y = (FIELD.height - h) / 2;
      context.fillStyle = PALETTE.panel;
      context.beginPath(); context.roundRect(x, y, w, h, 14); context.fill();
      context.strokeStyle = PALETTE.gold; context.lineWidth = 3; context.stroke();
      const pos = state.results ? state.results.find((r) => r.isPlayer).pos : state.position;
      text(pos === 1 ? 'YOU WIN!' : `FINISH — P${pos} of 8`, FIELD.width / 2, y + 62, 46, PALETTE.gold, 'center', true);
      text(`Your time: ${fmtTime(state.finishTime)}   Best lap: ${fmtTime(state.bestLap)}`, FIELD.width / 2, y + 100, 20, PALETTE.text, 'center');
      (state.results || []).forEach((r, i) => {
        const yy = y + 140 + i * 32;
        context.fillStyle = r.color;
        context.fillRect(x + 90, yy - 16, 18, 18);
        text(`${r.pos}.  ${r.name}${r.isPlayer ? '  (YOU)' : ''}`, x + 122, yy, 20, r.isPlayer ? PALETTE.gold : PALETTE.text, 'left', r.isPlayer);
        text(fmtTime(r.time), x + w - 90, yy, 20, PALETTE.muted, 'right');
      });
      text('Press Space or click to race again', FIELD.width / 2, y + h - 26, 22, PALETTE.text, 'center', true);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
