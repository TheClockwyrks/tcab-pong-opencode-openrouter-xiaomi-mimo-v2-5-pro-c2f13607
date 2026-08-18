export class Input {
  private held = new Set<string>();
  private justPressed = new Set<string>();
  private apiJustPressed = new Set<string>();

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (!this.held.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.held.add(e.code);
      e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.held.delete(e.code);
      e.preventDefault();
    });
  }

  isHeld(code: string): boolean {
    return this.held.has(code);
  }

  wasPressed(code: string): boolean {
    return this.justPressed.has(code) || this.apiJustPressed.has(code);
  }

  consumePress(code: string): boolean {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      this.apiJustPressed.delete(code);
      return true;
    }
    if (this.apiJustPressed.has(code)) {
      this.apiJustPressed.delete(code);
      return true;
    }
    return false;
  }

  clearFrame(): void {
    this.justPressed.clear();
    // apiJustPressed persists until consumed
  }

  simulateKeyDown(code: string): void {
    if (!this.held.has(code)) {
      this.apiJustPressed.add(code);
    }
    this.held.add(code);
  }

  simulateKeyUp(code: string): void {
    this.held.delete(code);
  }

  simulatePress(code: string): void {
    this.apiJustPressed.add(code);
  }
}
