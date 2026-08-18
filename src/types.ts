export type Screen = 'title' | 'howto' | 'countdown' | 'playing' | 'paused' | 'matchover';
export type Mode = 'solo' | 'versus';
export type Side = 'left' | 'right';

export interface Paddle {
  cx: number;
  cy: number;
  vy: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  spin: number;
  held: boolean;
}

export interface Obstacle {
  cx: number;
  cy: number;
  hw: number;
  hh: number;
}

export interface Score {
  p1: number;
  p2: number;
}

export interface Snapshot {
  version: 1;
  screen: Screen;
  mode: Mode;
  score: Score;
  winner: Side | null;
  muted: boolean;
  paddles: {
    left: { cy: number; vy: number };
    right: { cy: number; vy: number };
  };
  ball: { x: number; y: number; vx: number; vy: number; speed: number; spin: number; held: boolean };
  simTime: number;
}

export interface CaromAPI {
  version: 1;
  reset(options?: { seed?: number }): void;
  step(ticks: number): void;
  setAutoStep(enabled: boolean): void;
  snapshot(): Snapshot;
  startMatch(mode: Mode): void;
  serve(): void;
  setScore(p1: number, p2: number): void;
  setPaddle(side: Side, state: { cy?: number; vy?: number }): void;
  setBall(index: number, state: { x?: number; y?: number; vx?: number; vy?: number; spin?: number }): void;
  setAiControl(enabled: boolean): void;
  keyDown(code: string): void;
  keyUp(code: string): void;
  press(code: string): void;
}
