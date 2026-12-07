// Greenfield Derby — bootstrap and game loop.
// Owns the animation frame, wires input/audio/AI/match/render together,
// and exposes a tiny debug handle (window.__derby) that the screenshot
// presets and play-tests drive.

import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Match, PHASE } from './match.js';
import { updateAI } from './ai.js';
import { Renderer } from './render.js';
import { applyShotPreset } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const input = new Input(canvas);
const sounds = new SoundBank();
const match = new Match();
const renderer = new Renderer(canvas);

let paused = false;
let lastTime = performance.now();
let statusText = '';

function setStatus(text) {
  if (text === statusText) return;
  statusText = text;
  statusEl.textContent = text;
}

// Convert a mouse position in canvas pixels to pitch coordinates.
function mouseToPitch() {
  const rect = canvas.getBoundingClientRect();
  const mx = (input.mouse.x / rect.width) * 1280;
  const my = (input.mouse.y / rect.height) * 720;
  return renderer.canvasToPitch(mx, my);
}

function handleEdges(edges) {
  if (edges.anyKey) sounds.unlock();
  if (edges.pause && match.phase === PHASE.PLAY) {
    paused = !paused;
    setStatus(paused ? 'Paused. Press P to resume.' : '');
    return;
  }
  if (match.phase === PHASE.TITLE) {
    if (edges.anyKey) {
      match.startMatch();
      sounds.whistle(1);
      setStatus('Match started. Harbor Herons kick off.');
    }
    return;
  }
  if (match.phase === PHASE.FULLTIME) {
    if (edges.restart) {
      paused = false;
      match.startMatch();
      sounds.whistle(1);
    }
    return;
  }
  if (paused) return;
  if (match.phase !== PHASE.PLAY) return;

  const carrier = match.ball.owner;
  const target = mouseToPitch();
  if (edges.pass && carrier && carrier.team === 'home' && carrier === match.controlled) {
    if (match.passBall(carrier, target.x, target.y)) sounds.pass();
  }
  if (edges.shoot && carrier && carrier.team === 'home' && carrier === match.controlled) {
    if (match.shootBall(carrier, target.x, target.y)) sounds.kick(1);
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const edges = input.consumeEdges();
  handleEdges(edges);
  if (!paused) {
    if (match.phase === PHASE.PLAY) updateAI(match, dt, sounds);
    match.update(dt, input, sounds);
  }
  renderer.draw(match, input, now / 1000);
  setStatus(
    match.phase === PHASE.PLAY
      ? `Harbor Herons ${match.score.home}, Ember Foxes ${match.score.away}, ${match.clockText()} left.`
      : match.phase === PHASE.GOAL
        ? `Goal! Harbor Herons ${match.score.home}, Ember Foxes ${match.score.away}.`
        : match.phase === PHASE.FULLTIME
          ? `Full time: Harbor Herons ${match.score.home}, Ember Foxes ${match.score.away}. Press R to play again.`
          : '',
  );
  requestAnimationFrame(frame);
}

// Screenshot presets (?shot=start|play|goal|end) jump straight to a
// readable match moment; see shots.js.
applyShotPreset(match, sounds);
requestAnimationFrame(frame);

// Debug / test handle: play-tests and screenshots drive the game through it.
window.__derby = {
  match,
  input,
  sounds,
  start: () => match.startMatch(),
  phase: () => match.phase,
  score: () => ({ ...match.score }),
  clock: () => match.clock,
};
