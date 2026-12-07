// Keyboard + mouse input for Greenfield Derby.
// WASD / arrows move, Shift sprints, Space or left-click passes toward the
// mouse, K / right-click shoots toward the mouse, R restarts, P pauses.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, inside: false };
    this.passPressed = false;   // edge-triggered, consumed by the game
    this.shootPressed = false;
    this.restartPressed = false;
    this.pausePressed = false;
    this.anyKeyPressed = false;
    this._onKeyDown = (e) => this._key(e, true);
    this._onKeyUp = (e) => this._key(e, false);
    this._onMouseMove = (e) => this._mouse(e);
    this._onMouseDown = (e) => this._click(e, true);
    this._onMouseUp = (e) => this._click(e, false);
    this._onBlur = () => this.keys.clear();
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('mousemove', this._onMouseMove);
    canvas.addEventListener('mousedown', this._onMouseDown);
    canvas.addEventListener('mouseup', this._onMouseUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _key(e, down) {
    const gameKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '];
    if (gameKeys.includes(e.key)) e.preventDefault();
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (down && !e.repeat) {
      this.anyKeyPressed = true;
      if (key === ' ' || key === 'j') this.passPressed = true;
      if (key === 'k') this.shootPressed = true;
      if (key === 'r') this.restartPressed = true;
      if (key === 'p') this.pausePressed = true;
    }
    if (down) this.keys.add(key);
    else this.keys.delete(key);
  }

  _mouse(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = e.clientX - rect.left;
    this.mouse.y = e.clientY - rect.top;
    this.mouse.inside = true;
  }

  _click(e, down) {
    this._mouse(e);
    if (!down) return;
    this.anyKeyPressed = true;
    if (e.button === 0) this.passPressed = true;
    if (e.button === 2) this.shootPressed = true;
  }

  // Normalised movement vector from WASD / arrows.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('w') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('s') || this.keys.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  }

  get sprinting() {
    return this.keys.has('Shift');
  }

  // Edge-triggered flags are read once per frame by the game.
  consumeEdges() {
    const edges = {
      pass: this.passPressed,
      shoot: this.shootPressed,
      restart: this.restartPressed,
      pause: this.pausePressed,
      anyKey: this.anyKeyPressed,
    };
    this.passPressed = false;
    this.shootPressed = false;
    this.restartPressed = false;
    this.pausePressed = false;
    this.anyKeyPressed = false;
    return edges;
  }
}
