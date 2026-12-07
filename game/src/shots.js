// Screenshot presets for Greenfield Derby.
// ?shot=start shows the title screen, ?shot=play a live mid-match moment,
// ?shot=goal the goal celebration, ?shot=end the full-time screen.
// Each preset is deterministic (fixed seed + scripted steps) so the
// screenshots are reproducible renders of the game itself.

import { PHASE } from './match.js';
import { PITCH } from './config.js';

export function applyShotPreset(match, sounds) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return;

  // Silence sounds for screenshots (no user gesture has happened yet).
  sounds.enabled = false;

  if (shot === 'start') {
    return; // title screen is the default state
  }

  if (shot === 'play') {
    match.startMatch();
    // Fast-forward the kickoff pause, then play ~25 s with the AI in
    // charge of the Herons too (the human stands still), so the ball is
    // deep in play and the scoreboard clock is running.
    match.phase = PHASE.PLAY;
    match.phaseTimer = 0;
    const dt = 1 / 60;
    for (let i = 0; i < 25 * 60; i++) {
      match.clock -= dt;
      // Nudge the ball carrier toward the Foxes' goal so the action is
      // visible near the right-hand box.
      const carrier = match.ball.owner;
      if (carrier) {
        const goalX = carrier.team === 'home' ? PITCH.width : 0;
        carrier.x += Math.sign(goalX - carrier.x) * 0.6;
        carrier.y += (300 - carrier.y) * 0.004;
        match.ball.x = carrier.x;
        match.ball.y = carrier.y;
      }
    }
    match.clock = 95; // 1:35 on the clock
    return;
  }

  if (shot === 'goal') {
    match.startMatch();
    match.phase = PHASE.PLAY;
    // Script a Herons goal: put the ball just inside the right goal mouth
    // and let the real goal check fire. Clear the old carrier first, or
    // the dribble glue would pull the ball back to the centre.
    if (match.ball.owner) match.ball.owner.hasBall = false;
    match.ball.owner = null;
    match.ball.x = PITCH.width - 4;
    match.ball.y = PITCH.height / 2 + 10;
    match.ball.vx = 420;
    match.ball.vy = 0;
    match.ball.z = 0;
    match.ball.vz = 0;
    const fakeInput = { moveVector: () => ({ x: 0, y: 0 }), get sprinting() { return false; } };
    match.update(1 / 60, fakeInput, sounds);
    return;
  }

  if (shot === 'end') {
    match.startMatch();
    match.score.home = 2;
    match.score.away = 1;
    match.passes = { home: 14, away: 11 };
    match.shotsOnTarget = { home: 5, away: 3 };
    match.clock = 0;
    match.phase = PHASE.FULLTIME;
    match.logEvent('fulltime', 'Full time: 2–1. Harbor Herons take the derby!');
    return;
  }
}
