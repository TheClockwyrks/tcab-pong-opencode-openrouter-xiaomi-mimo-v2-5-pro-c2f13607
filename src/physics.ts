import {
  W, H, BALL_RADIUS, SERVE_SPEED, SPEED_MULT, SPEED_CAP,
  SPIN_DECAY_HALF_LIFE, SPIN_PADDLE_FACTOR, SPIN_MAX,
  PHYSICS_DT, PADDLE_W, PADDLE_H, PADDLE_LEFT_X, PADDLE_RIGHT_X,
  PADDLE_MIN_CY, PADDLE_MAX_CY, PADDLE_SPEED,
  OBSTACLE_W, OBSTACLE_H,
  MAX_BOUNCE_ANGLE, SERVE_ANGLE_RANGE, COUNTDOWN_DURATION,
  AI_MAX_SPEED, AI_DEADZONE, AI_REACTION_DELAY,
} from './constants';
import type { Paddle, Ball, Obstacle, Score, Mode, Side } from './types';
import { RNG } from './rng';

export interface PhysicsState {
  paddles: { left: Paddle; right: Paddle };
  ball: Ball;
  obstacles: Obstacle[];
  score: Score;
  mode: Mode;
  winner: Side | null;
  simTime: number;
  countdownTimer: number;
  inCountdown: boolean;
  servingToward: 'left' | 'right';
  aiControlled: boolean;
  rng: RNG;
  events: { type: 'paddleHit' | 'wallBounce' | 'obstacleBounce' | 'score'; side?: Side }[];
}

export function createPhysicsState(mode: Mode, rng: RNG): PhysicsState {
  return {
    paddles: {
      left: { cx: PADDLE_LEFT_X + PADDLE_W / 2, cy: H / 2, vy: 0 },
      right: { cx: PADDLE_RIGHT_X + PADDLE_W / 2, cy: H / 2, vy: 0 },
    },
    ball: {
      x: W / 2, y: H / 2,
      vx: 0, vy: 0,
      speed: SERVE_SPEED,
      spin: 0,
      held: true,
    },
    obstacles: [
      { cx: 490, cy: 220, hw: OBSTACLE_W / 2, hh: OBSTACLE_H / 2 },
      { cx: 790, cy: 500, hw: OBSTACLE_W / 2, hh: OBSTACLE_H / 2 },
    ],
    score: { p1: 0, p2: 0 },
    mode,
    winner: null,
    simTime: 0,
    countdownTimer: COUNTDOWN_DURATION,
    inCountdown: true,
    servingToward: 'left',
    aiControlled: false,
    rng,
    events: [],
  };
}

export function serveBall(state: PhysicsState): void {
  const { ball, rng, servingToward } = state;
  ball.x = W / 2;
  ball.y = H / 2;
  ball.held = false;
  ball.spin = 0;
  ball.speed = SERVE_SPEED;

  const angle = rng.range(-SERVE_ANGLE_RANGE, SERVE_ANGLE_RANGE);
  const dir = servingToward === 'left' ? -1 : 1;
  ball.vx = dir * SERVE_SPEED * Math.cos(angle);
  ball.vy = SERVE_SPEED * Math.sin(angle);
}

export function resetAfterPoint(state: PhysicsState, scoredAgainst: Side): void {
  const { ball } = state;
  ball.x = W / 2;
  ball.y = H / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.speed = SERVE_SPEED;
  ball.spin = 0;
  ball.held = true;
  state.countdownTimer = COUNTDOWN_DURATION;
  state.inCountdown = true;
  state.servingToward = scoredAgainst;
}

function resolveWallCollision(ball: Ball): boolean {
  let hit = false;
  if (ball.y - BALL_RADIUS < 0) {
    ball.y = BALL_RADIUS;
    ball.vy = Math.abs(ball.vy);
    hit = true;
  } else if (ball.y + BALL_RADIUS > H) {
    ball.y = H - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy);
    hit = true;
  }
  return hit;
}

function resolvePaddleCollision(ball: Ball, paddle: Paddle, isLeft: boolean, events: PhysicsState['events']): boolean {
  const px = isLeft ? PADDLE_LEFT_X : PADDLE_RIGHT_X;
  const pcy = paddle.cy;
  const hw = PADDLE_W / 2;
  const hh = PADDLE_H / 2;

  const closestX = Math.max(px, Math.min(ball.x, px + PADDLE_W));
  const closestY = Math.max(pcy - hh, Math.min(ball.y, pcy + hh));

  const dx = ball.x - closestX;
  const dy = ball.y - closestY;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist < BALL_RADIUS) {
    const offset = (ball.y - pcy) / hh;
    const clampedOffset = Math.max(-1, Math.min(1, offset));
    const theta = clampedOffset * MAX_BOUNCE_ANGLE;

    const newSpeed = Math.min(ball.speed * SPEED_MULT, SPEED_CAP);
    const dir = isLeft ? 1 : -1;
    ball.vx = dir * newSpeed * Math.cos(theta);
    ball.vy = newSpeed * Math.sin(theta);
    ball.speed = newSpeed;

    ball.spin += paddle.vy * SPIN_PADDLE_FACTOR;
    ball.spin = Math.max(-SPIN_MAX, Math.min(SPIN_MAX, ball.spin));

    if (isLeft) {
      ball.x = px + PADDLE_W + BALL_RADIUS;
    } else {
      ball.x = px - BALL_RADIUS;
    }

    events.push({ type: 'paddleHit', side: isLeft ? 'left' : 'right' });
    return true;
  }
  return false;
}

function resolveObstacleCollision(ball: Ball, obs: Obstacle): boolean {
  const closestX = Math.max(obs.cx - obs.hw, Math.min(ball.x, obs.cx + obs.hw));
  const closestY = Math.max(obs.cy - obs.hh, Math.min(ball.y, obs.cy + obs.hh));

  const dx = ball.x - closestX;
  const dy = ball.y - closestY;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist < BALL_RADIUS) {
    const penX = BALL_RADIUS - Math.abs(dx);
    const penY = BALL_RADIUS - Math.abs(dy);

    if (penX < penY) {
      ball.vx = -ball.vx;
      ball.x += (dx > 0 ? penX : -penX);
    } else {
      ball.vy = -ball.vy;
      ball.y += (dy > 0 ? penY : -penY);
    }

    return true;
  }
  return false;
}

function applySpin(ball: Ball): void {
  if (Math.abs(ball.spin) < 0.01) {
    ball.spin = 0;
    return;
  }

  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (speed < 0.01) return;

  const nx = -ball.vy / speed;
  const ny = ball.vx / speed;

  const accel = ball.spin;
  ball.vx += nx * accel * PHYSICS_DT;
  ball.vy += ny * accel * PHYSICS_DT;

  const newSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  if (newSpeed > 0.01) {
    const scale = ball.speed / newSpeed;
    ball.vx *= scale;
    ball.vy *= scale;
  }

  ball.spin *= Math.pow(0.5, PHYSICS_DT / SPIN_DECAY_HALF_LIFE);
  if (Math.abs(ball.spin) < 0.01) ball.spin = 0;
}

function checkGoal(ball: Ball): 'left' | 'right' | null {
  if (ball.x + BALL_RADIUS < 0) return 'left';
  if (ball.x - BALL_RADIUS > W) return 'right';
  return null;
}

export function stepPhysics(state: PhysicsState, dt: number = PHYSICS_DT): void {
  state.events = [];

  if (state.inCountdown) {
    state.countdownTimer -= dt;
    if (state.countdownTimer <= 0) {
      state.inCountdown = false;
      serveBall(state);
    }
    state.simTime += dt;
    return;
  }

  if (state.ball.held) return;

  const { ball, paddles, obstacles } = state;

  applySpin(ball);

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  ball.speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);

  if (resolveWallCollision(ball)) {
    state.events.push({ type: 'wallBounce' });
  }

  if (resolvePaddleCollision(ball, paddles.left, true, state.events)) {
    // event already added
  } else if (resolvePaddleCollision(ball, paddles.right, false, state.events)) {
    // event already added
  }

  for (const obs of obstacles) {
    if (resolveObstacleCollision(ball, obs)) {
      state.events.push({ type: 'obstacleBounce' });
    }
  }

  const goal = checkGoal(ball);
  if (goal) {
    if (goal === 'left') {
      state.score.p2++;
      state.events.push({ type: 'score', side: 'right' });
    } else {
      state.score.p1++;
      state.events.push({ type: 'score', side: 'left' });
    }

    if (state.score.p1 >= 11 || state.score.p2 >= 11) {
      const diff = state.score.p1 - state.score.p2;
      if (Math.abs(diff) >= 2) {
        state.winner = diff > 0 ? 'left' : 'right';
      }
    }

    resetAfterPoint(state, goal === 'right' ? 'right' : 'left');
  }

  state.simTime += dt;
}

export function updatePaddleAI(state: PhysicsState, dt: number): void {
  const { ball, paddles } = state;
  const paddle = paddles.right;

  if (ball.vx > 0 && !ball.held) {
    const reactionTime = AI_REACTION_DELAY;
    const predictedY = ball.y + ball.vy * reactionTime;
    const targetY = Math.max(PADDLE_MIN_CY, Math.min(PADDLE_MAX_CY, predictedY));
    const diff = targetY - paddle.cy;

    if (Math.abs(diff) > AI_DEADZONE) {
      const move = Math.min(AI_MAX_SPEED * dt, Math.abs(diff));
      paddle.vy = diff > 0 ? AI_MAX_SPEED : -AI_MAX_SPEED;
      paddle.cy += (diff > 0 ? move : -move);
    } else {
      paddle.vy = 0;
    }
  } else {
    const center = H / 2;
    const diff = center - paddle.cy;
    if (Math.abs(diff) > 2) {
      const speed = AI_MAX_SPEED * 0.6;
      const move = Math.min(speed * dt, Math.abs(diff));
      paddle.vy = diff > 0 ? speed : -speed;
      paddle.cy += (diff > 0 ? move : -move);
    } else {
      paddle.vy = 0;
    }
  }

  paddle.cy = Math.max(PADDLE_MIN_CY, Math.min(PADDLE_MAX_CY, paddle.cy));
}
