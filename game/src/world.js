// Cinder Bay GP rules, no drawing and no browser in it.
// Cars live on the track by arc length: each car has a distance travelled `dist`
// (lap = floor(dist / trackLength) + 1) and a lateral offset `off` from the
// centreline. That makes lap counting, checkpoints and AI following exact, and
// a car can never get lost off the circuit. step() advances one fixed step and
// returns what happened as bit flags.
import { AI_SPEEDS, CAR, CAR_COLORS, CAR_NAMES, PLAYER, TOTAL_LAPS, TRACK_HALF, TRACK_POINTS } from './config.js';

export const EVENT_CHECKPOINT = 1;
export const EVENT_LAP = 2;
export const EVENT_BOOST = 4;
export const EVENT_FINISH = 8;
export const EVENT_BUMP = 16;

// ---- closed Catmull-Rom centreline, sampled ----
// 40 samples per segment, ~560 points; tangents, normals and curvature precomputed.
function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const raw = [];
  const per = 40;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j += 1) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      raw.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  const count = raw.length;
  const s = new Float64Array(count + 1);
  for (let i = 1; i <= count; i += 1) {
    const a = raw[i - 1], b = raw[i % count];
    s[i] = s[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const length = s[count];
  const x = new Float64Array(count), y = new Float64Array(count);
  const tx = new Float64Array(count), ty = new Float64Array(count);
  const nx = new Float64Array(count), ny = new Float64Array(count);
  const curve = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = raw[(i - 1 + count) % count], b = raw[(i + 1) % count];
    x[i] = raw[i][0]; y[i] = raw[i][1];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    tx[i] = dx; ty[i] = dy; nx[i] = -dy; ny[i] = dx;
    // curvature from the turn of the tangent over the neighbours
    const a2 = raw[(i - 2 + count) % count], b2 = raw[(i + 2) % count];
    const ang1 = Math.atan2(raw[(i + 1) % count][1] - a2[1], raw[(i + 1) % count][0] - a2[0]);
    const ang2 = Math.atan2(b2[1] - raw[(i - 1 + count) % count][1], b2[0] - raw[(i - 1 + count) % count][0]);
    let d = ang2 - ang1;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    curve[i] = Math.abs(d);
  }
  return { count, length, s, x, y, tx, ty, nx, ny, curve };
}

export const TRACK = buildTrack();

// Boost pads: arc-length fractions along the lap.
export const BOOST_PADS = [0.22, 0.52, 0.82].map((f) => f * TRACK.length);
const CHECKPOINTS = 8;

function sampleAt(dist) {
  const L = TRACK.length;
  let d = ((dist % L) + L) % L;
  // binary search the sampled arc lengths
  let lo = 0, hi = TRACK.count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (TRACK.s[mid] <= d) lo = mid + 1; else hi = mid;
  }
  const i = Math.max(0, lo - 1);
  const i2 = (i + 1) % TRACK.count;
  const seg = TRACK.s[i + 1] - TRACK.s[i] || 1;
  const f = Math.min(1, Math.max(0, (d - TRACK.s[i]) / seg));
  return {
    x: TRACK.x[i] + (TRACK.x[i2] - TRACK.x[i]) * f,
    y: TRACK.y[i] + (TRACK.y[i2] - TRACK.y[i]) * f,
    tx: TRACK.tx[i], ty: TRACK.ty[i], nx: TRACK.nx[i], ny: TRACK.ny[i],
    curve: TRACK.curve[i], index: i,
  };
}

export function createWorld(random) {
  // Scenery, fixed by the seeded random: trees, tyre stacks, a pond and sand,
  // all kept clear of the asphalt (distance to the nearest sampled centre point).
  const scenery = [];
  const pond = { x: 640, y: 390, rx: 130, ry: 78 };
  const sand = { x: 880, y: 420, rx: 105, ry: 52 };
  for (let i = 0; i < 90; i += 1) {
    const x = 30 + random() * 1220, y = 30 + random() * 660;
    let near = 1e9;
    for (let j = 0; j < TRACK.count; j += 16) {
      const d = Math.hypot(TRACK.x[j] - x, TRACK.y[j] - y);
      if (d < near) near = d;
    }
    if (near < 78) continue;
    // keep the infield pond / sand clear of trees
    const inPond = ((x - pond.x) / pond.rx) ** 2 + ((y - pond.y) / pond.ry) ** 2 < 1.15;
    const inSand = ((x - sand.x) / sand.rx) ** 2 + ((y - sand.y) / sand.ry) ** 2 < 1.15;
    if (inPond || inSand) continue;
    scenery.push({ kind: random() < 0.72 ? 'tree' : 'tyres', x, y, r: 7 + random() * 7 });
  }

  const cars = [];
  for (let i = 0; i < 8; i += 1) {
    cars.push({
      index: i, name: CAR_NAMES[i], color: CAR_COLORS[i], isPlayer: i === 0,
      dist: 0, off: 0, speed: 0, angle: 0, x: 0, y: 0,
      targetSpeed: i === 0 ? 0 : AI_SPEEDS[i - 1],
      phase: random() * Math.PI * 2, boost: 0, lapTime: 0, finished: false,
      finishTime: 0, lastPad: -1,
    });
  }

  const state = {
    cars, scenery, pond, sand, trackLength: TRACK.length,
    elapsed: 0, lap: 1, position: 8, bestLap: 0, lastLap: 0,
    lapStart: 0, checkpoint: 0, finished: false, finishTime: 0,
    results: null, boostFlash: 0, offTrack: false,
  };

  function placeCar(car) {
    const p = sampleAt(car.dist);
    car.x = p.x + p.nx * car.off;
    car.y = p.y + p.ny * car.off;
    car.angle = Math.atan2(p.ty, p.tx);
  }

  function reset() {
    state.elapsed = 0; state.lap = 1; state.position = 8; state.bestLap = 0;
    state.lastLap = 0; state.lapStart = 0; state.checkpoint = 0;
    state.finished = false; state.finishTime = 0; state.results = null;
    state.boostFlash = 0; state.offTrack = false;
    // Starting grid: two columns just behind the start/finish line (dist < 0 wraps
    // to just before s=0, so the cars cross the line a moment after GO).
    cars.forEach((car, i) => {
      const row = Math.floor(i / 2), col = i % 2;
      car.dist = -46 - row * 38;
      car.off = col === 0 ? -17 : 17;
      car.speed = 0; car.boost = 0; car.lapTime = 0; car.finished = false;
      car.finishTime = 0; car.lastPad = -1;
      placeCar(car);
    });
  }

  function ranking() {
    return [...cars].sort((a, b) => (b.finished - a.finished) || (b.dist - a.dist));
  }

  function step(dt, steer, throttle, harmless) {
    let events = 0;
    if (state.finished) return events;
    state.elapsed += dt;
    const L = TRACK.length;
    const player = cars[0];

    for (const car of cars) {
      const prevDist = car.dist;
      const p = sampleAt(car.dist);
      // corner severity ahead: slow the target speed in tight bends
      const ahead = sampleAt(car.dist + 90);
      const corner = Math.max(p.curve, ahead.curve);
      if (car.isPlayer) {
        const offTrack = Math.abs(car.off) > TRACK_HALF - 4;
        if (throttle > 0) car.speed += PLAYER.accel * dt * (offTrack ? 0.45 : 1);
        else if (throttle < 0) car.speed -= PLAYER.brake * dt;
        else car.speed -= PLAYER.drag * 90 * dt;
        let cap = PLAYER.maxSpeed;
        if (offTrack) cap = Math.min(cap, PLAYER.offTrackMax);
        if (car.boost > 0) { cap = 265; car.boost -= dt; }
        car.speed = Math.max(0, Math.min(cap, car.speed));
        // steering: lateral, speed-sensitive, with a little drift yaw
        const steerEffect = steer * PLAYER.steerRate * Math.min(1, car.speed / 160) * dt;
        car.off += steerEffect;
        car.off = Math.max(-58, Math.min(58, car.off));
        car.yaw = (car.yaw ?? 0) * 0.82 + steer * Math.min(1, car.speed / 200) * 0.28;
        if (car.speed > 0 && Math.abs(car.off) > TRACK_HALF + 14) {
          // deep in the grass: drag the car back toward the track gently
          car.off -= Math.sign(car.off) * 55 * dt;
        }
      } else {
        // AI: follow the centreline with a wandering offset, ease off in corners
        let target = car.targetSpeed * (corner > 0.09 ? 0.72 : corner > 0.05 ? 0.86 : 1);
        if (car.boost > 0) { target = 215; car.boost -= dt; }
        car.speed += Math.max(-320 * dt, Math.min(240 * dt, target - car.speed));
        const wantOff = Math.sin(car.dist * 0.0022 + car.phase) * 19;
        car.off += Math.max(-40 * dt, Math.min(40 * dt, wantOff - car.off));
        car.yaw = 0;
      }
      car.dist += car.speed * dt;
      // record a car's own finish the moment it completes 3 laps
      if (!car.finished && car.dist >= TOTAL_LAPS * L) {
        car.finished = true;
        car.finishTime = state.elapsed;
      }
      // boost pads
      for (let pi = 0; pi < BOOST_PADS.length; pi += 1) {
        const pad = BOOST_PADS[pi];
        const crossed = Math.floor((prevDist - pad) / L) !== Math.floor((car.dist - pad) / L)
          || (prevDist < pad && car.dist >= pad && car.dist - pad < 60);
        if (crossed && car.lastPad !== pi + Math.floor(car.dist / L) * 10) {
          car.lastPad = pi + Math.floor(car.dist / L) * 10;
          if (Math.abs(car.off) < TRACK_HALF) {
            car.boost = 0.9;
            car.speed = Math.min(265, car.speed + 55);
            if (car.isPlayer) { events |= EVENT_BOOST; state.boostFlash = 0.6; }
          }
        }
      }
      // simple bumper-to-bumper contact: push the trailing car sideways, slow it
      for (const other of cars) {
        if (other === car) continue;
        if (Math.abs(other.dist - car.dist) < CAR.length + 4 && Math.abs(other.off - car.off) < 15) {
          if (car.dist < other.dist) {
            car.speed = Math.min(car.speed, other.speed * 0.97);
            if (car.isPlayer) events |= EVENT_BUMP;
          }
          car.off += (car.off >= other.off ? 1 : -1) * 6 * dt;
        }
      }
      placeCar(car);
      if (car.isPlayer) {
        state.offTrack = Math.abs(car.off) > TRACK_HALF - 4;
      }
    }

    // player lap / checkpoint bookkeeping (dist is monotonic: no reverse)
    const lapFloat = player.dist / L;
    const lap = Math.min(TOTAL_LAPS, Math.floor(lapFloat) + 1);
    if (lap > state.lap) {
      const lapTime = state.elapsed - state.lapStart;
      state.lastLap = lapTime;
      if (state.bestLap === 0 || lapTime < state.bestLap) state.bestLap = lapTime;
      state.lapStart = state.elapsed;
      state.lap = lap;
      events |= EVENT_LAP;
    }
    const cp = Math.floor(((player.dist % L) + L) % L / (L / CHECKPOINTS));
    if (cp !== state.checkpoint) {
      state.checkpoint = cp;
      events |= EVENT_CHECKPOINT;
    }
    if (state.boostFlash > 0) state.boostFlash -= dt;

    const order = ranking();
    state.position = order.indexOf(player) + 1;

    if (player.dist >= TOTAL_LAPS * L) {
      state.finished = true;
      state.finishTime = state.elapsed;
      player.finished = true; player.finishTime = state.elapsed;
      // AI finish times: those ahead are already done; the rest get an estimate
      // from their current speed over the distance they still owe.
      for (const car of cars) {
        if (car.finished) continue;
        const remaining = TOTAL_LAPS * L - car.dist;
        car.finishTime = state.elapsed + Math.max(0, remaining) / Math.max(60, car.speed);
        car.finished = true;
      }
      state.results = [...cars].sort((a, b) => a.finishTime - b.finishTime).map((car, i) => ({
        pos: i + 1, name: car.name, color: car.color, isPlayer: car.isPlayer,
        time: car.finishTime,
      }));
      events |= EVENT_FINISH;
    }
    return events;
  }

  reset();
  return { state, reset, step, sampleAt, ranking };
}
