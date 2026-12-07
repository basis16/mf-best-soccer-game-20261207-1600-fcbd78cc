// Opponent and teammate AI for Greenfield Derby.
// Foxes press the ball, pass sideways when crowded and shoot when close.
// Herons without the ball hold their shape, push up in support and make
// runs; both goalkeepers track the ball along their line and rush out
// when it gets close.

import { BALL, PITCH, PLAYER, clamp, dist } from './config.js';

function moveToward(p, tx, ty, dt, speed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const sp = Math.min(speed, d * 6);
  p.vx += ((dx / d) * sp - p.vx) * Math.min(1, dt * 8);
  p.vy += ((dy / d) * sp - p.vy) * Math.min(1, dt * 8);
  p.x = clamp(p.x + p.vx * dt, 8, PITCH.width - 8);
  p.y = clamp(p.y + p.vy * dt, 8, PITCH.height - 8);
  p.faceX = dx / d;
  p.faceY = dy / d;
}

function holdSpot(p, dt, pullX, pullY) {
  // Drift back toward the formation spot, pulled toward the ball.
  const tx = p.homeX * 0.55 + pullX * 0.45;
  const ty = p.homeY * 0.55 + pullY * 0.45;
  moveToward(p, tx, ty, dt, PLAYER.walkSpeed * 0.75);
}

export function updateAI(match, dt, sounds) {
  const ball = match.ball;
  for (const p of match.players) {
    if (p === match.controlled) continue; // the human drives this one
    const isFox = p.team === 'away';
    const team = isFox ? 1 : -1; // Foxes attack left (-x), Herons right (+x)
    const attackDir = isFox ? -1 : 1;

    // Stamina recovers for AI players when they are not sprinting.
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt * 0.8);

    if (p.role === 'GK') {
      updateKeeper(match, p, dt);
      continue;
    }

    if (ball.owner === p) {
      updateCarrier(match, p, dt, attackDir, sounds);
      continue;
    }

    if (ball.owner && ball.owner.team === p.team) {
      // Teammate has it: spread out, push up, offer a passing lane.
      const spreadX = p.homeX + attackDir * 70;
      const spreadY = p.homeY + (ball.y - PITCH.height / 2) * 0.25;
      moveToward(p, spreadX, spreadY, dt, PLAYER.walkSpeed * 0.85);
      continue;
    }

    if (ball.owner && ball.owner.team !== p.team) {
      // Opponent has it: the nearest player presses, the rest hold shape
      // and cut the passing lanes.
      const mates = match.players.filter((q) => q.team === p.team && q.role !== 'GK' && q !== match.controlled);
      const nearest = mates.reduce((a, b) =>
        dist(a.x, a.y, ball.x, ball.y) < dist(b.x, b.y, ball.x, ball.y) ? a : b);
      if (p === nearest) {
        const sprint = p.stamina > 40;
        moveToward(p, ball.x, ball.y, dt, sprint ? PLAYER.sprintSpeed * 0.92 : PLAYER.walkSpeed);
        if (sprint) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt * 0.8);
        match.tryTackle(p);
      } else {
        holdSpot(p, dt, ball.x, ball.y);
      }
      continue;
    }

    // Loose ball: the nearest player of each team chases it.
    const mates = match.players.filter((q) => q.team === p.team && q.role !== 'GK' && q !== match.controlled);
    const nearest = mates.reduce((a, b) =>
      dist(a.x, a.y, ball.x, ball.y) < dist(b.x, b.y, ball.x, ball.y) ? a : b);
    if (p === nearest) {
      moveToward(p, ball.x, ball.y, dt, PLAYER.walkSpeed * 1.05);
    } else {
      holdSpot(p, dt, ball.x, ball.y);
    }
  }
}

function updateCarrier(match, p, dt, attackDir, sounds) {
  const ball = match.ball;
  const goalX = attackDir === 1 ? PITCH.width : 0;
  const goalY = PITCH.height / 2;
  const dGoal = dist(p.x, p.y, goalX, goalY);
  const goalHalf = PITCH.goalWidth / 2;

  // Keep the ball glued to the carrier's feet.
  ball.x = p.x + p.faceX * 16;
  ball.y = p.y + p.faceY * 16;
  ball.vx = p.vx;
  ball.vy = p.vy;

  // Shoot when in range and roughly central.
  if (dGoal < 250 && Math.abs(p.y - goalY) < goalHalf + 90 && p.kickCooldown <= 0) {
    match.shootBall(p, goalX, goalY + (match.rand() - 0.5) * 90);
    sounds.kick(1);
    return;
  }

  // Pass when a defender is breathing down the carrier's neck.
  const nearestFoe = match.players
    .filter((q) => q.team !== p.team)
    .reduce((a, b) => (dist(a.x, a.y, p.x, p.y) < dist(b.x, b.y, p.x, p.y) ? a : b));
  const pressure = dist(nearestFoe.x, nearestFoe.y, p.x, p.y);
  if (pressure < 42 && p.kickCooldown <= 0 && match.rand() < 0.6) {
    // Aim the pass at the best-placed teammate ahead.
    const mates = match.players.filter((q) => q.team === p.team && q !== p);
    const mate = mates.reduce((a, b) => ((b.x - p.x) * attackDir > (a.x - p.x) * attackDir ? b : a));
    if (match.passBall(p, mate.x, mate.y)) {
      sounds.pass();
      return;
    }
  }

  // Dribble toward goal, veering away from the nearest defender.
  let tx = goalX;
  let ty = goalY + Math.sin(p.y * 0.01) * 60;
  if (pressure < 60) {
    const awayX = p.x - nearestFoe.x;
    const awayY = p.y - nearestFoe.y;
    const len = Math.hypot(awayX, awayY) || 1;
    tx = p.x + attackDir * 120 + (awayX / len) * 70;
    ty = p.y + (awayY / len) * 70;
  }
  moveToward(p, tx, ty, dt, BALL.dribbleSpeed);
}

function updateKeeper(match, p, dt) {
  const ball = match.ball;
  const ownGoalX = p.team === 'home' ? 6 : PITCH.width - 6;
  const goalY = PITCH.height / 2;
  const dBall = dist(p.x, p.y, ball.x, ball.y);

  // Rush out for a close loose ball.
  if (!ball.owner && dBall < 110 && ball.z < 20) {
    moveToward(p, ball.x, ball.y, dt, PLAYER.walkSpeed * 1.1);
    return;
  }
  // Otherwise shuffle along the goal line, tracking the ball.
  const trackY = goalY + clamp((ball.y - goalY) * 0.28, -60, 60);
  const homeX = ownGoalX + (p.team === 'home' ? 14 : -14);
  moveToward(p, homeX, trackY, dt, PLAYER.walkSpeed * 0.9);

  // A keeper who somehow ends up with the ball clears it upfield.
  if (ball.owner === p && p.kickCooldown <= 0) {
    const dir = p.team === 'home' ? 1 : -1;
    const mate = match.players
      .filter((q) => q.team === p.team && q.role === 'MF')
      .reduce((a, b) => a); // the one midfielder
    match.passBall(p, mate.x + dir * 120, mate.y);
  }
}
