// Keyboard and mouse input for Liga Kampung. The canvas is fixed at
// CANVAS_WIDTH x CANVAS_HEIGHT internally, so pointer positions are scaled
// from the displayed size back into canvas coordinates.
import { CANVAS_WIDTH, CANVAS_HEIGHT, PITCH } from './config.js';

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseX = CANVAS_WIDTH / 2;
    this.mouseY = CANVAS_HEIGHT / 2;
    this.passQueued = false;
    this.shootQueued = false;
    this.anyQueued = false;
    this.onFirstGesture = null;
    this.attach(canvas);
  }

  attach(canvas) {
    window.addEventListener('keydown', (event) => {
      if (event.code === 'Space') event.preventDefault();
      if (event.repeat) return;
      this.keys.add(event.code);
      if (event.code === 'Space') this.shootQueued = true;
      if (event.code === 'KeyX') this.passQueued = true;
      if (event.code === 'Enter' || event.code === 'Space') this.anyQueued = true;
      this.gesture();
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
      this.mouseY = ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
      this.mouseY = ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
      if (event.button === 0) this.passQueued = true;
      if (event.button === 2) this.shootQueued = true;
      this.anyQueued = true;
      this.gesture();
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  gesture() {
    if (this.onFirstGesture) {
      const callback = this.onFirstGesture;
      this.onFirstGesture = null;
      callback();
    }
  }

  /** Movement direction from WASD / arrows, normalised. */
  moveDirection() {
    let x = 0;
    let y = 0;
    for (const code of this.keys) {
      const dir = MOVE_KEYS[code];
      if (dir) {
        x += dir[0];
        y += dir[1];
      }
    }
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const length = Math.sqrt(x * x + y * y);
    return { x: x / length, y: y / length };
  }

  /** Mouse position in pitch (world) coordinates, for aiming passes and shots. */
  mouseWorld() {
    return { x: this.mouseX - PITCH.x, y: this.mouseY - PITCH.y };
  }

  get sprinting() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  get restartQueued() {
    return this.keys.has('KeyR');
  }

  consumePass() {
    const queued = this.passQueued;
    this.passQueued = false;
    return queued;
  }

  consumeShoot() {
    const queued = this.shootQueued;
    this.shootQueued = false;
    return queued;
  }

  consumeAny() {
    const queued = this.anyQueued;
    this.anyQueued = false;
    return queued;
  }
}
