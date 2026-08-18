export const W = 1280;
export const H = 720;

export const PADDLE_W = 16;
export const PADDLE_H = 110;
export const PADDLE_SPEED = 720;
export const PADDLE_LEFT_X = 48;
export const PADDLE_RIGHT_X = 1216;
export const PADDLE_MIN_CY = 55;
export const PADDLE_MAX_CY = 665;

export const OBSTACLE_W = 20;
export const OBSTACLE_H = 140;
export const OBS_A_CX = 490;
export const OBS_A_CY = 220;
export const OBS_B_CX = 790;
export const OBS_B_CY = 500;

export const BALL_RADIUS = 11;
export const SERVE_SPEED = 520;
export const SPEED_MULT = 1.04;
export const SPEED_CAP = 980;

export const SPIN_DECAY_HALF_LIFE = 0.8;
export const SPIN_PADDLE_FACTOR = 0.85;
export const SPIN_MAX = 900;

export const PHYSICS_HZ = 120;
export const PHYSICS_DT = 1 / PHYSICS_HZ;

export const SERVE_ANGLE_RANGE = 30 * Math.PI / 180;
export const MAX_BOUNCE_ANGLE = 55 * Math.PI / 180;

export const COUNTDOWN_DURATION = 1.0;

export const WIN_SCORE = 11;
export const DEUCE_SCORE = 10;

export const AI_MAX_SPEED = 560;
export const AI_DEADZONE = 10;
export const AI_REACTION_DELAY = 0.12;

export const TRAIL_DURATION = 0.12;

export const COLORS = {
  bg: '#0b0e14',
  p1: '#3ae7c4',
  p2: '#ff5c8a',
  ball: '#f2f5f7',
  obstacle: '#ffb454',
  net: '#243044',
  textPrimary: '#e6edf3',
  textSecondary: '#8a94a6',
} as const;

export const FONT = 'monospace';
