// Match state for Greenfield Derby: players, ball, clock, goals and stamina.
// The match is 5-a-side on a 960x600 pitch. The human plays for the Harbor
// Herons (teal, attacking right); the Ember Foxes (orange) are AI. The
// controlled Heron is the outfield player nearest the ball, switching
// automatically when possession changes.

import { BALL, FORMATION, MATCH, PITCH, PLAYER, TEAMS, clamp, dist, mulberry32 } from './config.js';

export const PHASE = {
  TITLE: 'title',       // menu screen, press any key / click to kick off
  KICKOFF: 'kickoff',   // brief pause before play resumes
  PLAY: 'play',
  GOAL: 'goal',         // celebration freeze
  FULLTIME: 'fulltime', // match over, R restarts
};

export function makePlayer(team, slot, index, rand) {
  const base = FORMATION[slot];
  const x = team.attackX === 1 ? PITCH.width * base.x : PITCH.width * (1 - base.x);
  const y = PITCH.height * base.y;
  return {
    team: team.key,
    role: base.role,
    index,
    homeX: x,
    homeY: y,
    x: x + (rand() - 0.5) * 8,
    y: y + (rand() - 0.5) * 8,
    vx: 0,
    vy: 0,
    stamina: PLAYER.staminaMax,
    tackleTimer: 0,
    faceX: team.attackX,
    faceY: 0,
    hasBall: false,
    kickCooldown: 0,
  };
}

export class Match {
  constructor(seed = 20261207) {
    this.rand = mulberry32(seed);
    this.phase = PHASE.TITLE;
    this.phaseTimer = 0;
    this.clock = MATCH.durationSeconds;
    this.score = { home: 0, away: 0 };
    this.lastScorer = null;      // 'home' | 'away' | null
    this.goalFlash = 0;          // 0..1 crowd excitement after a goal
    this.crowdMood = 0.25;       // baseline crowd energy
    this.events = [];            // {kind, text, t} — recent match events for the ticker
    this.players = [];
    for (const team of [TEAMS.home, TEAMS.away]) {
      for (let i = 0; i < FORMATION.length; i++) {
        this.players.push(makePlayer(team, i, i, this.rand));
      }
    }
    this.ball = {
      x: PITCH.centreSpot.x,
      y: PITCH.centreSpot.y,
      vx: 0,
      vy: 0,
      z: 0,      // height above the pitch (lofted shots)
      vz: 0,
      owner: null,   // player currently dribbling it, or null when loose
    };
    this.controlled = this.players[3]; // a Herons midfielder starts on the ball
    this.possession = 'home';
    this.shotsOnTarget = { home: 0, away: 0 };
    this.passes = { home: 0, away: 0 };
    this._resetPositions('home');
  }

  // Put everyone on their formation spots; `kickoffTeam` takes the centre.
  _resetPositions(kickoffTeam) {
    for (const p of this.players) {
      const team = p.team === 'home' ? TEAMS.home : TEAMS.away;
      const base = FORMATION[p.index];
      p.x = team.attackX === 1 ? PITCH.width * base.x : PITCH.width * (1 - base.x);
      p.y = PITCH.height * base.y;
      p.vx = 0;
      p.vy = 0;
      p.hasBall = false;
      p.kickCooldown = 0;
    }
    const taker = this.players.find(
      (p) => p.team === kickoffTeam && p.role === 'FW',
    );
    taker.x = PITCH.centreSpot.x - (kickoffTeam === 'home' ? 14 : -14);
    taker.y = PITCH.centreSpot.y;
    taker.hasBall = true;
    this.ball.owner = taker;
    this.ball.x = taker.x;
    this.ball.y = taker.y;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.z = 0;
    this.ball.vz = 0;
    this.possession = kickoffTeam;
    this.controlled = kickoffTeam === 'home'
      ? taker
      : this.players.find((p) => p.team === 'home' && p.role === 'MF');
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.clock = MATCH.durationSeconds;
    this.lastScorer = null;
    this.shotsOnTarget = { home: 0, away: 0 };
    this.passes = { home: 0, away: 0 };
    this.events = [];
    this._resetPositions('home');
    this.phase = PHASE.KICKOFF;
    this.phaseTimer = MATCH.kickoffPauseSeconds;
    this.logEvent('kickoff', 'Harbor Herons kick off — Greenfield Derby is under way!');
  }

  logEvent(kind, text) {
    this.events.unshift({ kind, text, t: this.clock });
    if (this.events.length > 4) this.events.pop();
  }

  // The Herons outfield player nearest the ball (goalkeeper excluded).
  nearestHeron() {
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.team !== 'home' || p.role === 'GK') continue;
      const d = dist(p.x, p.y, this.ball.x, this.ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  // Pass to the teammate best placed ahead of the passer, in the direction
  // of (tx, ty) — the mouse position in pitch coordinates.
  passBall(passer, tx, ty) {
    if (!passer.hasBall || passer.kickCooldown > 0) return false;
    let best = null;
    let bestScore = -Infinity;
    const dx = tx - passer.x;
    const dy = ty - passer.y;
    const aimLen = Math.hypot(dx, dy) || 1;
    for (const p of this.players) {
      if (p.team !== passer.team || p === passer) continue;
      const px = p.x - passer.x;
      const py = p.y - passer.y;
      const len = Math.hypot(px, py) || 1;
      const align = (px * dx + py * dy) / (len * aimLen); // 1 = straight at the mouse
      const forward = p.team === 'home' ? px : -px;      // reward attacking runs
      const score = align * 2 + forward / 400 - len / 900;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (!best) return false;
    const d = dist(passer.x, passer.y, best.x, best.y);
    const speed = Math.min(BALL.passSpeed, 240 + d * 0.9);
    this._kick(passer, (best.x - passer.x) / d, (best.y - passer.y) / d, speed, 0);
    this.passes[passer.team] += 1;
    this._passTarget = best;
    return true;
  }

  // Shoot at the opposing goal, aimed at (tx, ty). Power grows with how
  // far the aim point is past the goal line; the ball rises (z) on hard shots.
  shootBall(shooter, tx, ty) {
    if (!shooter.hasBall || shooter.kickCooldown > 0) return false;
    const team = shooter.team === 'home' ? TEAMS.home : TEAMS.away;
    const goalX = team.attackX === 1 ? PITCH.width : 0;
    const goalY = PITCH.height / 2 + clamp(ty - PITCH.height / 2, -PITCH.goalWidth / 2 + 12, PITCH.goalWidth / 2 - 12);
    const dx = goalX - shooter.x;
    const dy = goalY - shooter.y;
    const d = Math.hypot(dx, dy) || 1;
    const power = clamp(0.55 + d / 1400, 0.55, 1);
    const speed = BALL.maxShotSpeed * power;
    // A rising shot: the further out, the more lift, so it reads as a shot.
    this._kick(shooter, dx / d, dy / d, speed, 170 * power + 60);
    this.shotsOnTarget[shooter.team] += 1;
    return true;
  }

  _kick(player, nx, ny, speed, vz) {
    player.hasBall = false;
    player.kickCooldown = 0.35;
    this.ball.owner = null;
    this.ball.vx = nx * speed;
    this.ball.vy = ny * speed;
    this.ball.vz = vz;
    this.ball.z = 2;
  }

  // A defender within tackling range wins a loose-ball challenge.
  tryTackle(defender) {
    if (defender.tackleTimer > 0 || this.ball.owner === null) return false;
    const owner = this.ball.owner;
    if (owner.team === defender.team) return false;
    if (dist(defender.x, defender.y, owner.x, owner.y) > PLAYER.tackleRadius) return false;
    defender.tackleTimer = PLAYER.tackleCooldown;
    owner.hasBall = false;
    this.ball.owner = defender;
    defender.hasBall = true;
    this.possession = defender.team;
    this.logEvent('tackle', `${defender.team === 'home' ? 'Herons' : 'Foxes'} win it back with a crunching tackle!`);
    return true;
  }

  update(dt, input, sounds) {
    if (this.phase === PHASE.TITLE || this.phase === PHASE.FULLTIME) return;
    if (this.phase === PHASE.KICKOFF || this.phase === PHASE.GOAL) {
      this.phaseTimer -= dt;
      this._updateBall(dt);
      this._updateCrowd(dt);
      if (this.phaseTimer <= 0) {
        if (this.phase === PHASE.GOAL) {
          this._resetPositions(this.lastScorer === 'home' ? 'away' : 'home');
          this.phase = PHASE.KICKOFF;
          this.phaseTimer = MATCH.kickoffPauseSeconds;
        } else {
          this.phase = PHASE.PLAY;
          if (this.clock <= 0) this._fullTime(sounds);
        }
      }
      return;
    }

    // --- PLAY ---
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this._fullTime(sounds);
      return;
    }
    this._updateCrowd(dt);
    for (const p of this.players) {
      p.tackleTimer = Math.max(0, p.tackleTimer - dt);
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    }
    this._updateControlled(dt, input, sounds);
    this._updateBall(dt);
    this._checkGoal(sounds);
    this._checkOutOfBounds();
    // Auto-switch control to the nearest Heron when the ball is loose or
    // the Foxes have it (chase) — never to the goalkeeper.
    if (this.ball.owner === null || this.ball.owner.team === 'away') {
      const near = this.nearestHeron();
      if (near && near !== this.controlled) this.controlled = near;
    }
  }

  _fullTime(sounds) {
    this.phase = PHASE.FULLTIME;
    this.phaseTimer = 0;
    sounds.whistle(3);
    const winner = this.score.home === this.score.away
      ? 'It ends level — honours shared at Greenfield!'
      : this.score.home > this.score.away
        ? 'Harbor Herons take the derby!'
        : 'Ember Foxes take the derby!';
    this.logEvent('fulltime', `Full time: ${this.score.home}–${this.score.away}. ${winner}`);
  }

  _updateCrowd(dt) {
    this.goalFlash = Math.max(0, this.goalFlash - dt * 0.35);
    const target = 0.25 + this.goalFlash * 0.75;
    this.crowdMood += (target - this.crowdMood) * dt * 2;
  }

  _updateControlled(dt, input, sounds) {
    const p = this.controlled;
    const mv = input.moveVector();
    const wantSprint = input.sprinting && p.stamina > PLAYER.tiredBelow && (mv.x !== 0 || mv.y !== 0);
    const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    p.vx += (mv.x * speed - p.vx) * Math.min(1, dt * 10);
    p.vy += (mv.y * speed - p.vy) * Math.min(1, dt * 10);
    p.x = clamp(p.x + p.vx * dt, 8, PITCH.width - 8);
    p.y = clamp(p.y + p.vy * dt, 8, PITCH.height - 8);
    if (mv.x !== 0 || mv.y !== 0) {
      p.faceX = mv.x;
      p.faceY = mv.y;
    }
    if (wantSprint) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
    else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);

    // Dribbling: the ball sticks to its owner's feet.
    if (p.hasBall) {
      this.ball.x = p.x + p.faceX * 16;
      this.ball.y = p.y + p.faceY * 16;
      this.ball.vx = p.vx;
      this.ball.vy = p.vy;
    }
    // Pressing: step into the ball carrier and try to win it.
    if (this.ball.owner && this.ball.owner.team === 'away') {
      this.tryTackle(p);
    }
  }

  _updateBall(dt) {
    const b = this.ball;
    if (b.owner) {
      // Owner keeps the ball glued; handled in _updateControlled / AI.
      return;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const friction = b.z > 1 ? BALL.airFriction : BALL.friction;
    const keep = Math.pow(friction, dt * 10);
    b.vx *= keep;
    b.vy *= keep;
    if (b.z > 0 || b.vz > 0) {
      b.z += b.vz * dt;
      b.vz -= BALL.gravity * dt;
      if (b.z <= 0) {
        b.z = 0;
        b.vz = 0;
        b.vx *= 0.7; // bounce scrub
        b.vy *= 0.7;
      }
    }
    // A slow loose ball is picked up by the nearest player.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < 130 && b.z < 8) {
      let best = null;
      let bestD = 26;
      for (const p of this.players) {
        const d = dist(p.x, p.y, b.x, b.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best) {
        best.hasBall = true;
        b.owner = best;
        this.possession = best.team;
        if (best.team === 'home' && best.role !== 'GK') this.controlled = best;
      }
    }
  }

  _checkGoal(sounds) {
    const b = this.ball;
    if (b.owner || b.z > 40) return; // a high ball over the bar is not a goal
    const cy = PITCH.height / 2;
    const halfGoal = PITCH.goalWidth / 2;
    if (b.x < -6 && Math.abs(b.y - cy) < halfGoal) {
      this._goal('away', sounds); // Foxes attack left, so a left goal is theirs
    } else if (b.x > PITCH.width + 6 && Math.abs(b.y - cy) < halfGoal) {
      this._goal('home', sounds);
    }
  }

  _goal(team, sounds) {
    this.score[team] += 1;
    this.lastScorer = team;
    this.goalFlash = 1;
    this.phase = PHASE.GOAL;
    this.phaseTimer = MATCH.goalPauseSeconds;
    this.ball.vx = 0;
    this.ball.vy = 0;
    const name = team === 'home' ? 'Harbor Herons' : 'Ember Foxes';
    this.logEvent('goal', `GOAL! ${name} score — ${this.score.home}–${this.score.away}!`);
    sounds.cheer();
    sounds.goalJingle();
    sounds.whistle(1);
  }

  _checkOutOfBounds() {
    const b = this.ball;
    if (b.owner) return;
    const cy = PITCH.height / 2;
    const halfGoal = PITCH.goalWidth / 2;
    const inGoalMouth = Math.abs(b.y - cy) < halfGoal;
    // Behind the goal line but outside the goal mouth: goal kick / corner.
    if (b.x < 0 && !inGoalMouth) {
      this._deadBall('away'); // Foxes attack the left goal
    } else if (b.x > PITCH.width && !inGoalMouth) {
      this._deadBall('home'); // Herons attack the right goal
    }
    // Touchlines: throw-in to the team that did not touch it last.
    if (b.y < 0 || b.y > PITCH.height) {
      const team = this.possession === 'home' ? 'away' : 'home';
      b.y = clamp(b.y, 4, PITCH.height - 4);
      b.vx = 0;
      b.vy = 0;
      const taker = this.players.find((p) => p.team === team && p.role === 'MF');
      taker.x = clamp(b.x, 60, PITCH.width - 60);
      taker.y = b.y < PITCH.height / 2 ? 14 : PITCH.height - 14;
      taker.hasBall = true;
      b.owner = taker;
      this.possession = team;
      this.logEvent('throw', 'Throw-in — play resumes quickly.');
    }
  }

  _deadBall(attackingTeam) {
    // Goal kick for the defending team, taken from near their own goal.
    const defending = attackingTeam === 'home' ? 'away' : 'home';
    const gk = this.players.find((p) => p.team === defending && p.role === 'GK');
    gk.hasBall = true;
    this.ball.owner = gk;
    this.ball.x = gk.x;
    this.ball.y = gk.y;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.z = 0;
    this.ball.vz = 0;
    this.possession = defending;
    this.logEvent('goalkick', 'Goal kick — the keeper restarts play.');
  }

  clockText() {
    const total = Math.max(0, Math.ceil(this.clock));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }
}
