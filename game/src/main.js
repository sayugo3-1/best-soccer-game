// Liga Kampung: boot, game loop, and the ?shot= scenes for screenshots.
// Normal play runs on requestAnimationFrame; a ?shot= URL stages one scene,
// draws one frame and stops, so a screenshot is a real render of the game.
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { Match, SCREEN_FULLTIME, SCREEN_PLAY, SCREEN_TITLE } from './match.js';
import { Input } from './controls.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = parseInt(params.get('seed') || '1', 10) || 1;
const shot = params.get('shot');

const match = new Match(seed);
const input = new Input(canvas);
input.onFirstGesture = () => match.sound.unlock();

// For playtests and screenshots: the live match, reachable from the console.
window.__liga = { match, input };

if (shot) {
  stageShot(shot, match);
  draw(ctx, match);
} else {
  let last = performance.now();
  const status = document.getElementById('status');
  function frame(now) {
    const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (match.screen === SCREEN_TITLE && input.consumeAny()) {
      match.start();
    } else if (match.screen === SCREEN_FULLTIME && input.restartQueued) {
      match.reset();
      match.start();
    } else {
      match.step(dt, input);
    }
    draw(ctx, match);
    if (status) {
      status.textContent = `Liga Kampung: Garuda Merah ${match.score[0]}, Elang Biru ${match.score[1]}, ${match.clockText()}`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
