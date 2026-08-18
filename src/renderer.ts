import {
  W, H, PADDLE_W, PADDLE_H, PADDLE_LEFT_X, PADDLE_RIGHT_X,
  BALL_RADIUS, COLORS, FONT, TRAIL_DURATION, PHYSICS_DT,
} from './constants';
import type { PhysicsState } from './physics';
import type { Screen, Mode, Side } from './types';

interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private trail: TrailPoint[] = [];
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;
  showDebug = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private resize(): void {
    const ww = window.innerWidth;
    const wh = window.innerHeight;
    const scale = Math.min(ww / W, wh / H);
    this.scale = scale;
    this.canvas.width = Math.floor(W * scale);
    this.canvas.height = Math.floor(H * scale);
    this.offsetX = (ww - this.canvas.width) / 2;
    this.offsetY = (wh - this.canvas.height) / 2;
    this.canvas.style.left = `${this.offsetX}px`;
    this.canvas.style.top = `${this.offsetY}px`;
    this.canvas.style.transform = 'none';
  }

  clear(): void {
    this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    this.ctx.fillStyle = COLORS.bg;
    this.ctx.fillRect(0, 0, W, H);
  }

  updateTrail(ball: { x: number; y: number; held: boolean }): void {
    if (!ball.held) {
      this.trail.push({ x: ball.x, y: ball.y, age: 0 });
    }
    this.trail = this.trail.filter(p => {
      p.age += PHYSICS_DT;
      return p.age <= TRAIL_DURATION;
    });
  }

  clearTrail(): void {
    this.trail = [];
  }

  drawNet(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = COLORS.net;
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(W / 2, 0);
    ctx.lineTo(W / 2, H);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  drawObstacles(state: PhysicsState): void {
    const ctx = this.ctx;
    for (const obs of state.obstacles) {
      ctx.save();
      ctx.shadowColor = COLORS.obstacle;
      ctx.shadowBlur = 15;
      ctx.fillStyle = COLORS.obstacle;
      const r = 6;
      const x = obs.cx - obs.hw;
      const y = obs.cy - obs.hh;
      const w = obs.hw * 2;
      const h = obs.hh * 2;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  drawPaddle(paddle: { cx: number; cy: number }, isLeft: boolean): void {
    const ctx = this.ctx;
    const color = isLeft ? COLORS.p1 : COLORS.p2;
    const x = isLeft ? PADDLE_LEFT_X : PADDLE_RIGHT_X;
    const y = paddle.cy - PADDLE_H / 2;
    const r = PADDLE_W / 2;

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + PADDLE_W - r, y);
    ctx.quadraticCurveTo(x + PADDLE_W, y, x + PADDLE_W, y + r);
    ctx.lineTo(x + PADDLE_W, y + PADDLE_H - r);
    ctx.quadraticCurveTo(x + PADDLE_W, y + PADDLE_H, x + PADDLE_W - r, y + PADDLE_H);
    ctx.lineTo(x + r, y + PADDLE_H);
    ctx.quadraticCurveTo(x, y + PADDLE_H, x, y + PADDLE_H - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawBall(ball: { x: number; y: number; held: boolean }): void {
    const ctx = this.ctx;

    // Draw trail
    if (this.trail.length > 1) {
      for (let i = 1; i < this.trail.length; i++) {
        const p = this.trail[i];
        const prev = this.trail[i - 1];
        const alpha = 1 - p.age / TRAIL_DURATION;
        const width = BALL_RADIUS * 2 * alpha * 0.8;

        ctx.save();
        ctx.globalAlpha = alpha * 0.6;
        ctx.strokeStyle = COLORS.ball;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Draw ball
    ctx.save();
    ctx.shadowColor = COLORS.ball;
    ctx.shadowBlur = 15;
    ctx.fillStyle = COLORS.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawScore(score: { p1: number; p2: number }): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `76px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    ctx.fillStyle = COLORS.p1;
    ctx.fillText(String(score.p1), 520, 40);

    ctx.fillStyle = COLORS.p2;
    ctx.fillText(String(score.p2), 760, 40);

    ctx.restore();
  }

  drawModeLabel(mode: Mode): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = `16px ${FONT}`;
    ctx.fillStyle = COLORS.textSecondary;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(mode.toUpperCase(), 16, 16);
    ctx.restore();
  }

  drawCountdown(timer: number): void {
    const ctx = this.ctx;
    const num = Math.ceil(timer);
    ctx.save();
    ctx.font = `120px ${FONT}`;
    ctx.fillStyle = COLORS.textPrimary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.8;
    ctx.fillText(String(Math.max(1, num)), W / 2, H / 2);
    ctx.restore();
  }

  drawTitle(selectedIndex: number): void {
    const ctx = this.ctx;

    // Dim field furniture
    ctx.save();
    ctx.globalAlpha = 0.15;
    this.drawNet();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = 0.08;
    this.drawObstacle_raw(490, 220);
    this.drawObstacle_raw(790, 500);
    ctx.restore();

    // Title
    ctx.save();
    ctx.font = `bold 96px ${FONT}`;
    ctx.fillStyle = COLORS.textPrimary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = COLORS.p1;
    ctx.shadowBlur = 30;
    ctx.fillText('CAROM', W / 2, 200);
    ctx.restore();

    ctx.save();
    ctx.font = `24px ${FONT}`;
    ctx.fillStyle = COLORS.textSecondary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NEON PADDLE DUEL', W / 2, 270);
    ctx.restore();

    // Menu
    const items = ['SOLO', 'VERSUS', 'HOW TO PLAY'];
    const startY = 380;
    const spacing = 60;
    for (let i = 0; i < items.length; i++) {
      ctx.save();
      ctx.font = `32px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (i === selectedIndex) {
        ctx.fillStyle = COLORS.p1;
        ctx.shadowColor = COLORS.p1;
        ctx.shadowBlur = 15;
      } else {
        ctx.fillStyle = COLORS.textSecondary;
      }
      ctx.fillText(items[i], W / 2, startY + i * spacing);
      ctx.restore();
    }
  }

  private drawObstacle_raw(cx: number, cy: number): void {
    const ctx = this.ctx;
    const hw = 10, hh = 70;
    ctx.fillStyle = COLORS.obstacle;
    ctx.beginPath();
    const x = cx - hw, y = cy - hh, w = hw * 2, h = hh * 2, r = 6;
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  }

  drawHowToPlay(): void {
    const ctx = this.ctx;
    const lines = [
      'HOW TO PLAY',
      '',
      'Two paddles face each other across a neon field.',
      'A ball ricochets between them. Score by getting',
      'the ball past your opponent\'s paddle.',
      '',
      'CONTROLS',
      '  Player 1 (left):  W / S  or  Up / Down',
      '  Player 2 (right): Up / Down (Versus mode)',
      '  Pause:  Esc / P',
      '  Mute:  M',
      '',
      'SPIN',
      '  Swipe your paddle as you hit the ball to curve',
      '  its flight. Moving the paddle down curves the',
      '  ball one way, up curves it the other.',
      '',
      'OBSTACLES',
      '  Two fixed obstacles sit in the middle of the',
      '  field. Use them for bank shots!',
      '',
      'FIRST TO 11 WINS (must lead by 2)',
      '',
      'Press Enter or Escape to return',
    ];

    ctx.save();
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = COLORS.textPrimary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i < lines.length; i++) {
      if (i === 0) {
        ctx.font = `bold 36px ${FONT}`;
        ctx.fillStyle = COLORS.p1;
        ctx.fillText(lines[i], W / 2, 80);
        ctx.font = `18px ${FONT}`;
        ctx.fillStyle = COLORS.textPrimary;
      } else {
        ctx.fillText(lines[i], W / 2, 140 + i * 28);
      }
    }
    ctx.restore();
  }

  drawPaused(selectedIndex: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(11, 14, 20, 0.7)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    const items = ['RESUME', 'RESTART', 'QUIT TO MENU'];
    ctx.save();
    ctx.font = `bold 48px ${FONT}`;
    ctx.fillStyle = COLORS.textPrimary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', W / 2, 240);
    ctx.restore();

    const startY = 340;
    const spacing = 60;
    for (let i = 0; i < items.length; i++) {
      ctx.save();
      ctx.font = `28px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (i === selectedIndex) {
        ctx.fillStyle = COLORS.p1;
        ctx.shadowColor = COLORS.p1;
        ctx.shadowBlur = 15;
      } else {
        ctx.fillStyle = COLORS.textSecondary;
      }
      ctx.fillText(items[i], W / 2, startY + i * spacing);
      ctx.restore();
    }
  }

  drawMatchOver(winner: Side, score: { p1: number; p2: number }, selectedIndex: number): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = 'rgba(11, 14, 20, 0.85)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    const winnerColor = winner === 'left' ? COLORS.p1 : COLORS.p2;
    const winnerLabel = winner === 'left' ? 'PLAYER 1' : 'PLAYER 2';

    ctx.save();
    ctx.font = `bold 56px ${FONT}`;
    ctx.fillStyle = winnerColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = winnerColor;
    ctx.shadowBlur = 25;
    ctx.fillText(`${winnerLabel} WINS`, W / 2, 220);
    ctx.restore();

    ctx.save();
    ctx.font = `80px ${FONT}`;
    ctx.fillStyle = COLORS.textPrimary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${score.p1} — ${score.p2}`, W / 2, 330);
    ctx.restore();

    const items = ['PLAY AGAIN', 'MENU'];
    const startY = 440;
    const spacing = 60;
    for (let i = 0; i < items.length; i++) {
      ctx.save();
      ctx.font = `28px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (i === selectedIndex) {
        ctx.fillStyle = COLORS.p1;
        ctx.shadowColor = COLORS.p1;
        ctx.shadowBlur = 15;
      } else {
        ctx.fillStyle = COLORS.textSecondary;
      }
      ctx.fillText(items[i], W / 2, startY + i * spacing);
      ctx.restore();
    }
  }

  drawDebugOverlay(state: PhysicsState, screen: Screen, mode: Mode, muted: boolean): void {
    if (!this.showDebug) return;
    const ctx = this.ctx;
    const { ball, paddles, score } = state;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(8, 8, 280, 260);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = '#0f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    const lines = [
      `screen: ${screen}`,
      `mode: ${mode}`,
      `score: ${score.p1} - ${score.p2}`,
      `muted: ${muted}`,
      `simTime: ${state.simTime.toFixed(3)}`,
      ``,
      `ball:`,
      `  x: ${ball.x.toFixed(1)}  y: ${ball.y.toFixed(1)}`,
      `  vx: ${ball.vx.toFixed(1)}  vy: ${ball.vy.toFixed(1)}`,
      `  speed: ${ball.speed.toFixed(1)}`,
      `  spin: ${ball.spin.toFixed(1)}`,
      `  held: ${ball.held}`,
      ``,
      `left paddle:`,
      `  cy: ${paddles.left.cy.toFixed(1)}  vy: ${paddles.left.vy.toFixed(1)}`,
      ``,
      `right paddle:`,
      `  cy: ${paddles.right.cy.toFixed(1)}  vy: ${paddles.right.vy.toFixed(1)}`,
    ];

    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], 16, 16 + i * 15);
    }
    ctx.restore();
  }
}
