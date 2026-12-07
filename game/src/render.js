// Canvas rendering for Greenfield Derby: striped pitch, goals, crowd,
// players in readable kits, a ball with a loft shadow, the scoreboard,
// clock, stamina bar and the title / goal / full-time screens.

import { PITCH, TEAMS } from './config.js';
import { PHASE } from './match.js';

const SCALE = 720 / (PITCH.height + PITCH.margin * 2); // pitch + apron fits the 1280x720 canvas
const OX = (1280 - (PITCH.width + PITCH.margin * 2) * SCALE) / 2;
const OY = (720 - (PITCH.height + PITCH.margin * 2) * SCALE) / 2;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowd = [];
    // A fixed crowd of dots around the stands, each with its own colour
    // and a bounce phase for goal celebrations.
    const rand = (seed) => {
      let a = seed;
      return () => {
        a = (a * 16807) % 2147483647;
        return (a - 1) / 2147483646;
      };
    };
    const r = rand(42);
    const palette = ['#f5f0e6', '#ffd166', '#ef476f', '#118ab2', '#06d6a0', '#ff9f1c', '#e0fbfc', '#c77dff'];
    for (let i = 0; i < 420; i++) {
      const side = i % 4;
      let x;
      let y;
      if (side === 0) { x = 30 + r() * 1220; y = 14 + r() * 26; }
      else if (side === 1) { x = 30 + r() * 1220; y = 678 + r() * 26; }
      else if (side === 2) { x = 12 + r() * 22; y = 50 + r() * 620; }
      else { x = 1246 + r() * 22; y = 50 + r() * 620; }
      this.crowd.push({
        x, y,
        color: palette[Math.floor(r() * palette.length)],
        phase: r() * Math.PI * 2,
        size: 3 + r() * 2.5,
      });
    }
  }

  // Pitch coordinates -> canvas coordinates.
  px(x) { return OX + (x + PITCH.margin) * SCALE; }
  py(y) { return OY + (y + PITCH.margin) * SCALE; }

  // Canvas coordinates (1280x720 space) -> pitch coordinates.
  canvasToPitch(mx, my) {
    return { x: (mx - OX) / SCALE - PITCH.margin, y: (my - OY) / SCALE - PITCH.margin };
  }

  draw(match, input, time) {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, 1280, 720);
    this._drawStands(ctx, match, time);
    this._drawPitch(ctx);
    this._drawGoals(ctx);
    this._drawPlayers(ctx, match, time);
    this._drawBall(ctx, match);
    this._drawAim(ctx, match, input);
    this._drawScoreboard(ctx, match);
    this._drawHud(ctx, match);
    if (match.phase === PHASE.TITLE) this._drawTitle(ctx, match);
    if (match.phase === PHASE.GOAL) this._drawGoalBanner(ctx, match);
    if (match.phase === PHASE.FULLTIME) this._drawFullTime(ctx, match);
    ctx.restore();
  }

  _drawStands(ctx, match, time) {
    ctx.fillStyle = '#123f2a';
    ctx.fillRect(0, 0, 1280, 720);
    // Stand tiers.
    ctx.fillStyle = '#1b4d33';
    ctx.fillRect(0, 0, 1280, 52);
    ctx.fillRect(0, 668, 1280, 52);
    ctx.fillRect(0, 0, 52, 720);
    ctx.fillRect(1228, 0, 52, 720);
    // Crowd dots; they jump when the mood is high (after a goal).
    const bounce = match.crowdMood * 9;
    for (const c of this.crowd) {
      const jump = Math.abs(Math.sin(time * 7 + c.phase)) * bounce * match.crowdMood;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(c.x, c.y - jump, c.size, 0, Math.PI * 2);
      ctx.fill();
    }
    // Advertising boards between stands and pitch.
    ctx.fillStyle = '#f5f0e6';
    ctx.fillRect(56, 56, 1168, 10);
    ctx.fillRect(56, 654, 1168, 10);
    ctx.fillStyle = '#0b3d20';
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GREENFIELD DERBY  •  HARBOR HERONS vs EMBER FOXES  •  EST. 2026', 640, 64);
  }

  _drawPitch(ctx) {
    // Mowed stripes.
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
      ctx.fillRect(this.px(i * 80), this.py(0), 80 * SCALE, 600 * SCALE);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    // Touchlines and halfway line.
    ctx.strokeRect(this.px(0), this.py(0), 960 * SCALE, 600 * SCALE);
    ctx.beginPath();
    ctx.moveTo(this.px(480), this.py(0));
    ctx.lineTo(this.px(480), this.py(600));
    ctx.stroke();
    // Centre circle and spot.
    ctx.beginPath();
    ctx.arc(this.px(480), this.py(300), 80 * SCALE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.px(480), this.py(300), 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and penalty spots, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? 0 : 960;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(this.px(Math.min(x0, x0 + dir * 130)), this.py(150), 130 * SCALE, 300 * SCALE);
      ctx.strokeRect(this.px(Math.min(x0, x0 + dir * 52)), this.py(220), 52 * SCALE, 160 * SCALE);
      ctx.beginPath();
      ctx.arc(this.px(x0 + dir * 92), this.py(300), 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      for (const cy of [0, 600]) {
        ctx.beginPath();
        ctx.arc(this.px(x0), this.py(cy), 14 * SCALE, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  _drawGoals(ctx) {
    const cy = this.py(300);
    const half = (PITCH.goalWidth / 2) * SCALE;
    for (const side of [0, 1]) {
      const x = side === 0 ? this.px(0) : this.px(960);
      const depth = PITCH.goalDepth * SCALE * (side === 0 ? -1 : 1);
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(Math.min(x, x + depth), cy - half, Math.abs(depth), half * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(x + (depth * i) / 5, cy - half);
        ctx.lineTo(x + (depth * i) / 5, cy + half);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, cy - half);
      ctx.lineTo(x + depth, cy - half);
      ctx.lineTo(x + depth, cy + half);
      ctx.lineTo(x, cy + half);
      ctx.stroke();
    }
  }

  _drawPlayers(ctx, match, time) {
    for (const p of match.players) {
      const team = p.team === 'home' ? TEAMS.home : TEAMS.away;
      const x = this.px(p.x);
      const y = this.py(p.y);
      const r = 13 * SCALE;
      // Control ring + stamina arc for the human's player.
      if (p === match.controlled && match.phase !== PHASE.TITLE) {
        ctx.strokeStyle = '#ffe66d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, r + 6, 0, Math.PI * 2);
        ctx.stroke();
        // Direction tick showing where the player faces.
        ctx.strokeStyle = '#ffe66d';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + p.faceX * (r + 12), y + p.faceY * (r + 12));
        ctx.stroke();
      }
      // Shadow, body, head.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(x + 3, y + r * 0.75, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      const bob = Math.hypot(p.vx, p.vy) > 40 ? Math.sin(time * 14 + p.index * 2) * 2 : 0;
      ctx.fillStyle = team.kit;
      ctx.beginPath();
      ctx.arc(x, y + bob, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.kitDark;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Head.
      ctx.fillStyle = '#f2c89b';
      ctx.beginPath();
      ctx.arc(x, y + bob - r * 0.55, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      // Shirt number.
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.round(11 * SCALE)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.index + 1), x, y + bob + 1);
      // Goalkeeper gloves: a white band.
      if (p.role === 'GK') {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y + bob, r * 0.72, -0.6, 0.6);
        ctx.stroke();
      }
    }
  }

  _drawBall(ctx, match) {
    const b = match.ball;
    const x = this.px(b.x);
    const y = this.py(b.y);
    const lift = b.z * SCALE;
    // Shadow stays on the grass and shrinks as the ball rises.
    const shadowR = Math.max(3, 7 * SCALE * (1 - Math.min(0.6, b.z / 160)));
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, shadowR, shadowR * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // The ball itself, lifted by z.
    const r = 7 * SCALE;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y - lift, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c2733';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1c2733';
    ctx.beginPath();
    ctx.arc(x, y - lift, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - r * 0.55, y - lift - r * 0.4, r * 0.2, 0, Math.PI * 2);
    ctx.arc(x + r * 0.55, y - lift + r * 0.35, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Aim line from the ball carrier toward the mouse while playing.
  _drawAim(ctx, match, input) {
    if (match.phase !== 'play' || !input.mouse.inside) return;
    const carrier = match.ball.owner;
    if (!carrier || carrier.team !== 'home' || carrier !== match.controlled) return;
    const rect = this.canvas.getBoundingClientRect();
    const mx = (input.mouse.x / rect.width) * 1280;
    const my = (input.mouse.y / rect.height) * 720;
    const bx = this.px(match.ball.x);
    const by = this.py(match.ball.y);
    ctx.strokeStyle = 'rgba(255,230,109,0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  _drawScoreboard(ctx, match) {
    const w = 340;
    const h = 54;
    const x = (1280 - w) / 2;
    const y = 8;
    ctx.fillStyle = 'rgba(8,20,14,0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ffe66d';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('HER', x + 52, y + h / 2);
    ctx.fillText('FOX', x + w - 52, y + h / 2);
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(`${match.score.home}  –  ${match.score.away}`, x + w / 2, y + h / 2 + 1);
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(match.clockText(), x + w / 2, y + h + 16);
    // Team colour chips.
    ctx.fillStyle = TEAMS.home.kit;
    ctx.fillRect(x + 12, y + h / 2 - 8, 16, 16);
    ctx.fillStyle = TEAMS.away.kit;
    ctx.fillRect(x + w - 28, y + h / 2 - 8, 16, 16);
  }

  _drawHud(ctx, match) {
    if (match.phase === PHASE.TITLE) return;
    // Bottom-left: stamina of the controlled player + controls reminder.
    const p = match.controlled;
    const x = 66;
    const y = 668;
    ctx.fillStyle = 'rgba(8,20,14,0.8)';
    ctx.fillRect(x - 10, y - 26, 300, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('STAMINA', x, y - 12);
    ctx.fillStyle = '#234';
    ctx.fillRect(x + 78, y - 19, 160, 14);
    const frac = p.stamina / 100;
    ctx.fillStyle = frac > 0.5 ? '#06d6a0' : frac > 0.25 ? '#ffd166' : '#ef476f';
    ctx.fillRect(x + 78, y - 19, 160 * frac, 14);
    ctx.fillStyle = '#cfe8d8';
    ctx.font = '12px sans-serif';
    ctx.fillText('WASD move · Shift sprint · Space / click pass · K / right-click shoot · P pause', x, y + 8);
    // Bottom-right: match stats on a dark chip so they stay readable
    // over the grass and the boards.
    ctx.fillStyle = 'rgba(8,20,14,0.8)';
    ctx.fillRect(1006, y - 26, 208, 44);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`Passes  HER ${match.passes.home} · FOX ${match.passes.away}`, 1204, y - 12);
    ctx.fillText(`Shots  HER ${match.shotsOnTarget.home} · FOX ${match.shotsOnTarget.away}`, 1204, y + 8);
    // Event ticker, top-left under the stands.
    ctx.textAlign = 'left';
    ctx.font = '13px sans-serif';
    match.events.slice(0, 2).forEach((ev, i) => {
      ctx.fillStyle = i === 0 ? '#ffe66d' : 'rgba(255,255,255,0.75)';
      ctx.fillText(ev.text, 66, 92 + i * 20);
    });
  }

  _panel(ctx, x, y, w, h) {
    ctx.fillStyle = 'rgba(8,20,14,0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ffe66d';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
  }

  _drawTitle(ctx, match) {
    ctx.fillStyle = 'rgba(6,18,11,0.55)';
    ctx.fillRect(0, 0, 1280, 720);
    this._panel(ctx, 340, 150, 600, 400);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText('GREENFIELD DERBY', 640, 215);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText('Harbor Herons  vs  Ember Foxes — 5-a-side, 2 minutes', 640, 268);
    ctx.fillStyle = '#06d6a0';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('You are the Herons (teal). Attack the right-hand goal.', 640, 300);
    ctx.fillStyle = '#e8f5ee';
    ctx.font = '16px sans-serif';
    const lines = [
      'WASD / arrows — move      Shift — sprint (uses stamina)',
      'Space or left-click — pass toward the mouse',
      'K or right-click — shoot toward the mouse',
      'P — pause      R — restart after full time',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 350 + i * 28));
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('Press any key or click to kick off', 640, 500);
  }

  _drawGoalBanner(ctx, match) {
    const name = match.lastScorer === 'home' ? 'HARBOR HERONS' : 'EMBER FOXES';
    ctx.fillStyle = 'rgba(6,18,11,0.45)';
    ctx.fillRect(0, 250, 1280, 130);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText('GOAL!', 640, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`${name} — ${match.score.home}–${match.score.away}`, 640, 352);
  }

  _drawFullTime(ctx, match) {
    ctx.fillStyle = 'rgba(6,18,11,0.6)';
    ctx.fillRect(0, 0, 1280, 720);
    this._panel(ctx, 380, 170, 520, 360);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText('FULL TIME', 640, 230);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(`HER ${match.score.home} – ${match.score.away} FOX`, 640, 300);
    const winner = match.score.home === match.score.away
      ? 'Honours shared at Greenfield.'
      : match.score.home > match.score.away
        ? 'Harbor Herons take the derby!'
        : 'Ember Foxes take the derby.';
    ctx.font = '20px sans-serif';
    ctx.fillText(winner, 640, 352);
    ctx.fillStyle = '#cfe8d8';
    ctx.font = '16px sans-serif';
    ctx.fillText(`Passes  HER ${match.passes.home} · FOX ${match.passes.away}`, 640, 402);
    ctx.fillText(`Shots  HER ${match.shotsOnTarget.home} · FOX ${match.shotsOnTarget.away}`, 640, 430);
    ctx.fillStyle = '#ffe66d';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Press R to play again', 640, 486);
  }
}
