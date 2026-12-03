// Cinder Bay GP — tuning, colours and track definition.
// Playfield is a fixed 1280x720 logical area; the whole circuit fits on screen,
// so the track is recognisable from a single screenshot.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const TOTAL_LAPS = 3;
export const TRACK_HALF = 39; // half-width of the asphalt in px
export const CAR = { length: 30, width: 16 };

// Closed-loop centreline control points (Catmull-Rom, closed). Shape: long bottom
// straight with the start/finish, a hairpin on the right, an S-curve top-right,
// a fast top straight and a sweeping left-hand bowl.
export const TRACK_POINTS = [
  [560, 612], [900, 606], [1080, 560], [1165, 445], [1105, 300],
  [955, 208], [825, 262], [700, 168], [520, 148], [350, 192],
  [228, 282], [168, 432], [242, 560], [382, 602],
];

export const PLAYER = {
  maxSpeed: 195, accel: 200, brake: 380, drag: 0.35,
  offTrackMax: 115, steerRate: 62, // px/s of lateral movement at full speed
};

export const AI_SPEEDS = [175, 170, 165, 160, 155, 150, 145]; // px/s, fastest first

export const CAR_COLORS = [
  '#ff2e4d', '#2e7dff', '#22c55e', '#a855f7', '#f8fafc', '#22d3ee', '#f97316', '#ec4899',
];
export const CAR_NAMES = ['YOU', 'VEX', 'NOVA', 'JUNO', 'KAI', 'MIRA', 'ORIN', 'ZED'];

export const PALETTE = {
  backdrop: '#0d1f14', grass: '#3f9e4d', grassDark: '#358843', sand: '#e8d28a',
  water: '#2b7fd4', waterDark: '#1f63ad', asphalt: '#3a3f46', asphaltEdge: '#2c3036',
  curbRed: '#e11d48', curbWhite: '#f8fafc', dash: '#facc15', line: '#f8fafc',
  boost: '#22d3ee', panel: 'rgba(10,16,12,0.88)', text: '#f8fafc', muted: '#cbd5e1',
  gold: '#facc15', hud: 'rgba(8,12,10,0.72)',
};
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'cinder-bay-gp.best';
