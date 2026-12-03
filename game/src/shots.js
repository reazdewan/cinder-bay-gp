// Screenshot scenes behind ?shot=start|play|end. Each plays the real rules
// forward from a fresh world, steered by a simple autopilot (full throttle,
// steer toward the racing line), so the frame is what a real race looks like
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_FINISH } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Autopilot: steer the player toward a smooth racing line (offset follows a
// slow sine across the track) and keep the throttle down.
function autopilot(state) {
  const p = state.cars[0];
  const want = Math.sin(p.dist * 0.0016) * 16;
  const steer = want > p.off + 4 ? 1 : want < p.off - 4 ? -1 : 0;
  return { steer, throttle: 1 };
}

export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // title: cars on the grid, track and grandstand behind the panel
    return { screen: SCREEN_TITLE, best: 0 };
  }
  // play: ~20 s of racing (lap 2, mid-pack battle, speed up)
  // end: race the full 3 laps to the finish screen
  const limit = name === 'end' ? 36000 : 20 / STEP;
  for (let i = 0; i < limit; i += 1) {
    const a = autopilot(world.state);
    if (world.step(STEP, a.steer, a.throttle, false) & EVENT_FINISH) break;
  }
  if (world.state.finished) return { screen: SCREEN_OVER, best: world.state.finishTime };
  return { screen: SCREEN_PLAY, best: world.state.bestLap };
}
