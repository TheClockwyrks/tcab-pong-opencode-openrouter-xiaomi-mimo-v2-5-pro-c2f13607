import { W, H, PADDLE_SPEED, PADDLE_MIN_CY, PADDLE_MAX_CY, PHYSICS_DT } from './constants';
import type { Screen, Mode, Side, Snapshot, CaromAPI } from './types';
import { RNG } from './rng';
import { Input } from './input';
import { Audio } from './audio';
import { Renderer } from './renderer';
import {
  createPhysicsState, stepPhysics, updatePaddleAI, serveBall, resetAfterPoint,
  type PhysicsState,
} from './physics';

export class Game {
  private renderer: Renderer;
  private input: Input;
  private audio: Audio;
  private state: PhysicsState;
  private rng: RNG;
  private mode: Mode = 'solo';
  private screen: Screen = 'title';
  private menuIndex = 0;
  private autoStep = true;
  private lastTime = 0;
  private accumulator = 0;
  private running = true;
  private restartMatch = false;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas);
    this.input = new Input();
    this.audio = new Audio();
    this.rng = new RNG(42);
    this.state = createPhysicsState('solo', this.rng);
    this.installAPI();
    this.lastTime = performance.now();
    this.loop();
  }

  private loop = (): void => {
    if (!this.running) return;
    requestAnimationFrame(this.loop);

    const now = performance.now();
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;

    if (dt > 0.1) dt = 0.1;

    if (this.autoStep) {
      this.accumulator += dt;
      while (this.accumulator >= PHYSICS_DT) {
        this.fixedUpdate();
        this.accumulator -= PHYSICS_DT;
      }
    }

    this.handleInput();
    this.render();
    this.input.clearFrame();
  };

  private fixedUpdate(): void {
    if (this.screen === 'playing' || this.screen === 'countdown') {
      if (this.restartMatch) {
        this.restartMatch = false;
        this.startMatchInternal(this.mode);
        return;
      }

      // Update paddle movement from held keys
      this.updatePaddlesFromInput();

      // AI
      if (this.mode === 'solo' && !this.state.aiControlled) {
        updatePaddleAI(this.state, PHYSICS_DT);
      }

      stepPhysics(this.state);

      // Process events
      for (const evt of this.state.events) {
        switch (evt.type) {
          case 'paddleHit': this.audio.paddleHit(); break;
          case 'wallBounce':
          case 'obstacleBounce': this.audio.wallBounce(); break;
          case 'score': this.audio.score(); break;
        }
      }

      // Update trail
      this.renderer.updateTrail(this.state.ball);

      // Check screen transitions
      if (this.state.inCountdown && this.screen === 'playing') {
        this.screen = 'countdown';
      } else if (!this.state.inCountdown && this.screen === 'countdown') {
        this.screen = 'playing';
      }

      if (this.state.winner && (this.screen as string) !== 'matchover') {
        this.screen = 'matchover';
        this.menuIndex = 0;
      }
    }
  }

  private updatePaddlesFromInput(): void {
    const { paddles } = this.state;

    // Player 1 (left) - W/S or Up/Down
    let p1vy = 0;
    if (this.input.isHeld('KeyW') || this.input.isHeld('ArrowUp')) {
      p1vy = -PADDLE_SPEED;
    }
    if (this.input.isHeld('KeyS') || this.input.isHeld('ArrowDown')) {
      p1vy = PADDLE_SPEED;
    }

    // In versus mode, Up/Down control player 2
    if (this.mode === 'versus') {
      p1vy = 0;
      if (this.input.isHeld('KeyW')) p1vy = -PADDLE_SPEED;
      if (this.input.isHeld('KeyS')) p1vy = PADDLE_SPEED;
    }

    paddles.left.vy = p1vy;
    paddles.left.cy += p1vy * PHYSICS_DT;
    paddles.left.cy = Math.max(PADDLE_MIN_CY, Math.min(PADDLE_MAX_CY, paddles.left.cy));

    // Player 2 (right) - only in versus mode
    if (this.mode === 'versus') {
      let p2vy = 0;
      if (this.input.isHeld('ArrowUp')) p2vy = -PADDLE_SPEED;
      if (this.input.isHeld('ArrowDown')) p2vy = PADDLE_SPEED;
      paddles.right.vy = p2vy;
      paddles.right.cy += p2vy * PHYSICS_DT;
      paddles.right.cy = Math.max(PADDLE_MIN_CY, Math.min(PADDLE_MAX_CY, paddles.right.cy));
    }
  }

  private handleInput(): void {
    // Mute toggle
    if (this.input.consumePress('KeyM')) {
      this.audio.muted = !this.audio.muted;
    }

    // Debug overlay toggle
    if (this.input.consumePress('Backquote')) {
      this.renderer.showDebug = !this.renderer.showDebug;
    }

    switch (this.screen) {
      case 'title':
        this.handleTitleInput();
        break;
      case 'howto':
        this.handleHowToInput();
        break;
      case 'playing':
      case 'countdown':
        this.handlePlayingInput();
        break;
      case 'paused':
        this.handlePausedInput();
        break;
      case 'matchover':
        this.handleMatchOverInput();
        break;
    }
  }

  private handleTitleInput(): void {
    if (this.input.consumePress('ArrowUp') || this.input.consumePress('KeyW')) {
      this.menuIndex = (this.menuIndex + 2) % 3;
    }
    if (this.input.consumePress('ArrowDown') || this.input.consumePress('KeyS')) {
      this.menuIndex = (this.menuIndex + 1) % 3;
    }
    if (this.input.consumePress('Enter') || this.input.consumePress('Space')) {
      this.audio.resume();
      switch (this.menuIndex) {
        case 0: // SOLO
          this.mode = 'solo';
          this.startMatchInternal('solo');
          break;
        case 1: // VERSUS
          this.mode = 'versus';
          this.startMatchInternal('versus');
          break;
        case 2: // HOW TO PLAY
          this.screen = 'howto';
          break;
      }
    }
  }

  private handleHowToInput(): void {
    if (this.input.consumePress('Enter') || this.input.consumePress('Space') || this.input.consumePress('Escape')) {
      this.screen = 'title';
      this.menuIndex = 0;
    }
  }

  private handlePlayingInput(): void {
    if (this.input.consumePress('Escape') || this.input.consumePress('KeyP')) {
      this.screen = 'paused';
      this.menuIndex = 0;
    }
  }

  private handlePausedInput(): void {
    if (this.input.consumePress('ArrowUp') || this.input.consumePress('KeyW')) {
      this.menuIndex = (this.menuIndex + 2) % 3;
    }
    if (this.input.consumePress('ArrowDown') || this.input.consumePress('KeyS')) {
      this.menuIndex = (this.menuIndex + 1) % 3;
    }
    if (this.input.consumePress('Enter') || this.input.consumePress('Space')) {
      switch (this.menuIndex) {
        case 0: // RESUME
          this.screen = this.state.inCountdown ? 'countdown' : 'playing';
          break;
        case 1: // RESTART
          this.startMatchInternal(this.mode);
          break;
        case 2: // QUIT
          this.screen = 'title';
          this.menuIndex = 0;
          break;
      }
    }
    if (this.input.consumePress('Escape')) {
      this.screen = this.state.inCountdown ? 'countdown' : 'playing';
    }
  }

  private handleMatchOverInput(): void {
    if (this.input.consumePress('ArrowUp') || this.input.consumePress('KeyW')) {
      this.menuIndex = (this.menuIndex + 1) % 2;
    }
    if (this.input.consumePress('ArrowDown') || this.input.consumePress('KeyS')) {
      this.menuIndex = (this.menuIndex + 1) % 2;
    }
    if (this.input.consumePress('Enter') || this.input.consumePress('Space')) {
      switch (this.menuIndex) {
        case 0: // PLAY AGAIN
          this.startMatchInternal(this.mode);
          break;
        case 1: // MENU
          this.screen = 'title';
          this.menuIndex = 0;
          break;
      }
    }
  }

  private startMatchInternal(mode: Mode): void {
    this.mode = mode;
    this.state = createPhysicsState(mode, this.rng);
    this.state.servingToward = 'left';
    this.state.inCountdown = true;
    this.state.countdownTimer = 1.0;
    this.screen = 'countdown';
    this.renderer.clearTrail();
  }

  private render(): void {
    this.renderer.clear();

    switch (this.screen) {
      case 'title':
        this.renderer.drawTitle(this.menuIndex);
        break;
      case 'howto':
        this.renderer.drawHowToPlay();
        break;
      case 'countdown':
      case 'playing':
        this.renderer.drawNet();
        this.renderer.drawObstacles(this.state);
        this.renderer.drawPaddle(this.state.paddles.left, true);
        this.renderer.drawPaddle(this.state.paddles.right, false);
        this.renderer.drawBall(this.state.ball);
        this.renderer.drawScore(this.state.score);
        this.renderer.drawModeLabel(this.mode);
        if (this.screen === 'countdown') {
          this.renderer.drawCountdown(this.state.countdownTimer);
        }
        break;
      case 'paused':
        this.renderer.drawNet();
        this.renderer.drawObstacles(this.state);
        this.renderer.drawPaddle(this.state.paddles.left, true);
        this.renderer.drawPaddle(this.state.paddles.right, false);
        this.renderer.drawBall(this.state.ball);
        this.renderer.drawScore(this.state.score);
        this.renderer.drawModeLabel(this.mode);
        this.renderer.drawPaused(this.menuIndex);
        break;
      case 'matchover':
        this.renderer.drawNet();
        this.renderer.drawObstacles(this.state);
        this.renderer.drawPaddle(this.state.paddles.left, true);
        this.renderer.drawPaddle(this.state.paddles.right, false);
        this.renderer.drawBall(this.state.ball);
        this.renderer.drawScore(this.state.score);
        this.renderer.drawMatchOver(this.state.winner!, this.state.score, this.menuIndex);
        break;
    }

    this.renderer.drawDebugOverlay(this.state, this.screen, this.mode, this.audio.muted);
  }

  private installAPI(): void {
    const self = this;

    const api: CaromAPI = {
      version: 1,

      reset(options?: { seed?: number }): void {
        if (options?.seed !== undefined) {
          self.rng.reseed(options.seed);
        }
        self.state = createPhysicsState('solo', self.rng);
        self.screen = 'title';
        self.menuIndex = 0;
        self.autoStep = false;
      },

      step(ticks: number): void {
        if (ticks < 0 || !Number.isInteger(ticks)) {
          throw new Error('step() requires a non-negative integer');
        }
        self.autoStep = false;
        for (let i = 0; i < ticks; i++) {
          self.fixedUpdate();
        }
      },

      setAutoStep(enabled: boolean): void {
        self.autoStep = enabled;
        if (enabled) {
          self.lastTime = performance.now();
          self.accumulator = 0;
        }
      },

      snapshot(): Snapshot {
        const { ball, paddles, score, state: physState } = { state: self.state, ...self.state };
        return {
          version: 1,
          screen: self.screen,
          mode: self.mode,
          score: { p1: score.p1, p2: score.p2 },
          winner: self.state.winner,
          muted: self.audio.muted,
          paddles: {
            left: { cy: paddles.left.cy, vy: paddles.left.vy },
            right: { cy: paddles.right.cy, vy: paddles.right.vy },
          },
          ball: {
            x: ball.x, y: ball.y,
            vx: ball.vx, vy: ball.vy,
            speed: ball.speed,
            spin: ball.spin,
            held: ball.held,
          },
          simTime: self.state.simTime,
        };
      },

      startMatch(mode: Mode): void {
        self.startMatchInternal(mode);
      },

      serve(): void {
        if (self.state.inCountdown) {
          self.state.inCountdown = false;
          self.state.countdownTimer = 0;
          serveBall(self.state);
          if (self.screen === 'countdown') self.screen = 'playing';
        } else {
          serveBall(self.state);
        }
      },

      setScore(p1: number, p2: number): void {
        self.state.score.p1 = p1;
        self.state.score.p2 = p2;
      },

      setPaddle(side: Side, state: { cy?: number; vy?: number }): void {
        const p = side === 'left' ? self.state.paddles.left : self.state.paddles.right;
        if (state.cy !== undefined) p.cy = state.cy;
        if (state.vy !== undefined) p.vy = state.vy;
      },

      setBall(index: number, state: { x?: number; y?: number; vx?: number; vy?: number; spin?: number }): void {
        if (index !== 0) throw new Error('Only ball index 0 exists');
        const b = self.state.ball;
        if (state.x !== undefined) b.x = state.x;
        if (state.y !== undefined) b.y = state.y;
        if (state.vx !== undefined) b.vx = state.vx;
        if (state.vy !== undefined) b.vy = state.vy;
        if (state.spin !== undefined) b.spin = state.spin;
        b.speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      },

      setAiControl(enabled: boolean): void {
        self.state.aiControlled = enabled;
      },

      keyDown(code: string): void {
        self.input.simulateKeyDown(code);
      },

      keyUp(code: string): void {
        self.input.simulateKeyUp(code);
      },

      press(code: string): void {
        self.input.simulatePress(code);
      },
    };

    (window as any).__carom = api;
  }
}
