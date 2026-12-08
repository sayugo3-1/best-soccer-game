// The ball: free physics, a dribble glue, passes with a lead, shots that rise,
// and the goal line. Everything the ball does is decided here, never in render.
import { GOAL_MOUTH, GOAL_HEIGHT, PHYSICS, clamp, distance } from './config.js';

/** A fresh ball at the centre spot, still. */
export function makeBall() {
  return {
    x: 520,
    y: 300,
    z: 0,
    vz: 0,
    vx: 0,
    vy: 0,
    trail: [],
    owner: null,
    lastKickerTeam: null,
  };
}

/** The ball's ground speed right now. */
export function ballSpeed(ball) {
  return Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
}

/**
 * Kick the ball from `player` toward a point. `rise` lifts it off the ground
 * (a shot climbs, then gravity brings it down); a pass stays flat.
 * Returns nothing; the match records the shot when it matters.
 */
export function kickBall(match, player, targetX, targetY, speed, rise) {
  const ball = match.ball;
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const length = Math.sqrt(dx * dx + dy * dy) || 1;
  ball.vx = (dx / length) * speed;
  ball.vy = (dy / length) * speed;
  ball.vz = rise;
  ball.owner = null;
  ball.lastKickerTeam = player.team;
  match.sound.kick(speed > 550);
}

/** Pass toward the aim point: the best-aligned open teammate gets the ball. */
export function passBall(match, passer, aimX, aimY) {
  const ball = match.ball;
  const aimDx = aimX - ball.x;
  const aimDy = aimY - ball.y;
  const aimLength = Math.sqrt(aimDx * aimDx + aimDy * aimDy) || 1;
  const aimXNorm = aimDx / aimLength;
  const aimYNorm = aimDy / aimLength;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of match.players) {
    if (mate.team !== passer.team || mate === passer) continue;
    const dx = mate.x - ball.x;
    const dy = mate.y - ball.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    if (dist < 30) continue;
    const alignment = (dx / dist) * aimXNorm + (dy / dist) * aimYNorm;
    let nearestFoe = Infinity;
    for (const foe of match.players) {
      if (foe.team === passer.team) continue;
      nearestFoe = Math.min(nearestFoe, distance(mate.x, mate.y, foe.x, foe.y));
    }
    const score = alignment * 2 + Math.min(nearestFoe, 220) / 220 - dist / 1400;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) {
    kickBall(match, passer, aimX, aimY, PHYSICS.passSpeed, 0);
    return;
  }
  // Lead the receiver: aim where they will be, not where they stand.
  const lead = 0.35;
  kickBall(
    match,
    passer,
    best.x + best.vx * lead,
    best.y + best.vy * lead,
    PHYSICS.passSpeed,
    0,
  );
  match.passInFlight = { target: best, team: passer.team };
}

/** Shoot at the opponent's goal, aiming the height at the mouse's height. */
export function shootBall(match, shooter, aimY) {
  const ball = match.ball;
  const attack = shooter.team === 0 ? 1 : -1;
  const goalX = attack === 1 ? 1040 : 0;
  const mouthTop = GOAL_MOUTH.top + 18;
  const mouthBottom = GOAL_MOUTH.bottom - 18;
  const targetY = clamp(aimY, mouthTop, mouthBottom);
  const dist = distance(ball.x, ball.y, goalX, targetY);
  const boosted = match.isBoosted(shooter.team);
  const speed = PHYSICS.shootSpeed * (boosted ? 1.15 : 1);
  // A shot climbs, but never so high it sails over the bar: at 320 yards the
  // ball is back near the grass by the line, under the 34-unit crossbar.
  const rise = dist > 200 ? 170 : 90;
  kickBall(match, shooter, goalX, targetY, speed, rise);
  match.stats.shots[shooter.team] += 1;
  match.lastShotAt = match.time;
  match.lastShotTeam = shooter.team;
}

/**
 * One physics step. Returns 'goal-left' / 'goal-right' when the ball crosses a
 * goal line under the bar, 'over-bar' / 'behind' when it crosses high or wide
 * (a goal kick), or null while play goes on.
 */
export function stepBall(match, dt) {
  const ball = match.ball;

  if (ball.owner) {
    // Dribble glue: the ball rides just ahead of its owner's run.
    const owner = ball.owner;
    const faceX = Math.cos(owner.face);
    const faceY = Math.sin(owner.face);
    const targetX = owner.x + faceX * 16;
    const targetY = owner.y + faceY * 16;
    ball.x += (targetX - ball.x) * Math.min(1, dt * 18);
    ball.y += (targetY - ball.y) * Math.min(1, dt * 18);
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.z = 0;
    ball.vz = 0;
  } else {
    const friction = Math.max(0, 1 - PHYSICS.ballFrictionPerSecond * dt);
    ball.vx *= friction;
    ball.vy *= friction;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    // Height: a shot climbs, gravity pulls it back, it bounces once, softly.
    if (ball.z > 0 || ball.vz !== 0) {
      ball.vz -= PHYSICS.shotGravity * dt;
      ball.z += ball.vz * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = Math.abs(ball.vz) > 90 ? -ball.vz * 0.35 : 0;
      }
    }
    // Top and bottom walls bounce; the goal lines are handled below.
    if (ball.y < 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy) * PHYSICS.ballBounceRestitution;
    }
    if (ball.y > 600) {
      ball.y = 600;
      ball.vy = -Math.abs(ball.vy) * PHYSICS.ballBounceRestitution;
    }
  }

  // The keeper's reach: a fast ball arriving at the goal inside the keeper's
  // gloves is parried away instead of counted — but only when the keeper can
  // actually react. A ball that reaches the line in under 0.22 s beats any
  // keeper, and a high ball over his head does too. Slow balls are caught by
  // the ownership rule below.
  if (!ball.owner && ball.z < 30 && ballSpeed(ball) > 200) {
    const defendingTeam = ball.x < 520 ? 0 : 1;
    const keeper = match.players[defendingTeam * 5];
    const keeperNear = distance(ball.x, ball.y, keeper.x, keeper.y) < 38;
    const comingIn = defendingTeam === 0 ? ball.vx < 0 : ball.vx > 0;
    const inRange = defendingTeam === 0 ? ball.x < 130 : ball.x > 910;
    const distToLine = defendingTeam === 0 ? ball.x : 1040 - ball.x;
    const timeToLine = distToLine / Math.max(1, Math.abs(ball.vx));
    if (keeperNear && comingIn && inRange && timeToLine >= 0.15) {
      ball.vx = -ball.vx * 0.45 + (match.rng() - 0.5) * 200;
      ball.vy = ball.vy * 0.3 + (match.rng() - 0.5) * 320;
      ball.vz = 70;
      match.addMomentum(defendingTeam, 5);
    }
  }

  // The trail is what makes the ball read at speed.
  ball.trail.unshift({ x: ball.x, y: ball.y });
  if (ball.trail.length > 10) ball.trail.pop();

  // A slow ball near a foot is owned again; a pass that arrives counts.
  if (!ball.owner && ballSpeed(ball) < 260) {
    let nearest = null;
    let nearestDist = PHYSICS.dribbleRadius;
    for (const player of match.players) {
      const d = distance(ball.x, ball.y, player.x, player.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = player;
      }
    }
    if (nearest) {
      if (match.passInFlight && match.passInFlight.target === nearest) {
        match.stats.passes[nearest.team] += 1;
        match.addMomentum(nearest.team, 8);
        match.passInFlight = null;
      }
      ball.owner = nearest;
    }
  }

  // Goal lines.
  const inMouth = ball.y > GOAL_MOUTH.top && ball.y < GOAL_MOUTH.bottom;
  if (ball.x <= -10) {
    if (inMouth && ball.z < GOAL_HEIGHT) return 'goal-left';
    return ball.z >= GOAL_HEIGHT ? 'over-bar' : 'behind';
  }
  if (ball.x >= 1050) {
    if (inMouth && ball.z < GOAL_HEIGHT) return 'goal-right';
    return ball.z >= GOAL_HEIGHT ? 'over-bar' : 'behind';
  }
  return null;
}
