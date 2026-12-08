// The ten players: who they are, where they stand, how the AI plays them, and
// how the human's controlled player switches, sprints, tackles and tires.
// The human always plays Garuda Merah (team 0).
import {
  FORMATION,
  GOAL_MOUTH,
  PHYSICS,
  PLAYER_NAMES,
  PLAYER_RADIUS,
  TEAM_SIZE,
  clamp,
  distance,
} from './config.js';
import { ballSpeed } from './ball.js';

/** Build both teams from the formation table, mirrored for the visitors. */
export function makePlayers() {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    const attack = team === 0 ? 1 : -1;
    for (let i = 0; i < TEAM_SIZE; i += 1) {
      const spot = FORMATION[i];
      const x = attack === 1 ? spot.x : 1040 - spot.x;
      players.push({
        team,
        index: i,
        role: spot.role,
        number: i + 1,
        name: PLAYER_NAMES[team][i],
        x,
        y: spot.y,
        vx: 0,
        vy: 0,
        face: attack === 1 ? 0 : Math.PI,
        homeX: x,
        homeY: spot.y,
        stamina: 100,
        sprinting: false,
        tackleCooldown: 0,
        kickCooldown: 0,
        stumble: 0,
        speed: PHYSICS.playerBaseSpeed,
      });
    }
  }
  return players;
}

/** The player of `team` nearest the ball (goalkeepers count only near their box). */
export function nearestToBall(players, team, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    if (player.team !== team) continue;
    const d = distance(player.x, player.y, ball.x, ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}

/** Where a player wants to stand when their team is defending. */
function defensiveSpot(player, ball, ownGoalX) {
  // Goal-side: between the ball and our goal, spread out by shirt number.
  const spread = (player.index - 2) * 70;
  const t = player.role === 'GK' ? 0.92 : 0.5;
  return {
    x: ball.x + (ownGoalX - ball.x) * t,
    y: clamp(ball.y * 0.6 + player.homeY * 0.4 + spread * 0.4, 60, 540),
  };
}

/** Where a player wants to stand when their team is attacking (not the carrier). */
function supportSpot(player, ball, attack) {
  const ahead = ball.x + attack * (150 + player.index * 55);
  const lane = 120 + player.index * 95;
  return {
    x: clamp(ahead, 80, 960),
    y: clamp(lane + (ball.y - 300) * 0.25, 60, 540),
  };
}

/**
 * Decide what an AI-controlled player does this step. Returns the movement
 * target, whether to sprint, and an action ('pass' | 'shoot' | null) with its
 * aim. The same brain drives the autopilot that stages screenshots.
 */
export function decideAiAction(match, player) {
  const ball = match.ball;
  const attack = player.team === 0 ? 1 : -1;
  const ownGoalX = attack === 1 ? 0 : 1040;
  const foeGoalX = attack === 1 ? 1040 : 0;
  const hasBall = ball.owner && ball.owner.team === player.team;
  const isCarrier = ball.owner === player;
  const rng = match.rng;

  if (player.role === 'GK') {
    // A keeper with the ball distributes it upfield at once: a keeper who
    // holds it forever is how matches stall at 0-0.
    if (ball.owner === player && player.kickCooldown <= 0) {
      return {
        target: { x: ownGoalX, y: 300 },
        sprint: false,
        action: 'pass',
        aimX: ownGoalX + attack * 420,
        aimY: 150 + rng() * 300,
      };
    }
    // Track the ball along the line, with a fixed positioning error for the
    // match: a keeper who guesses the wrong side leaves a corner open.
    // Dive at the ball where it is now, not where it will be — keepers react,
    // they do not predict perfectly.
    const dive = ballSpeed(ball) > 320 && Math.abs(ball.vx) > 200 &&
      ((attack === 1 && ball.vx < 0) || (attack === -1 && ball.vx > 0)) &&
      distance(ball.x, ball.y, ownGoalX, ball.y) < 320;
    const error = player.keeperError || 0;
    const targetY = clamp(ball.y + error, GOAL_MOUTH.top - 30, GOAL_MOUTH.bottom + 30);
    const targetX = ownGoalX + (attack === 1 ? 26 : -26);
    if (dive) {
      return {
        target: { x: ball.x + ball.vx * 0.12, y: ball.y + ball.vy * 0.12 },
        sprint: true,
        action: null,
      };
    }
    return { target: { x: targetX, y: targetY }, sprint: false, action: null };
  }

  if (hasBall && isCarrier) {
    // Dribble at the goal; pass when pressed, shoot when in range. Every kick
    // costs a cooldown, so a carrier shapes one move at a time instead of
    // machine-gunning shots.
    const goalDist = distance(ball.x, ball.y, foeGoalX, 300);
    let nearestFoe = Infinity;
    for (const foe of match.players) {
      if (foe.team !== player.team) {
        nearestFoe = Math.min(nearestFoe, distance(ball.x, ball.y, foe.x, foe.y));
      }
    }
    if (player.kickCooldown <= 0 && goalDist < 320 && rng() < 0.5) {
      // One in four shots misses the target entirely: footballers miss too.
      const missesWide = rng() < 0.25;
      const aimY = missesWide
        ? (rng() < 0.5 ? GOAL_MOUTH.top - 30 - rng() * 30 : GOAL_MOUTH.bottom + 30 + rng() * 30)
        : 300 + (rng() - 0.5) * 140;
      return {
        target: { x: foeGoalX, y: 300 },
        sprint: false,
        action: 'shoot',
        aimY,
      };
    }
    if (player.kickCooldown <= 0 && nearestFoe < 62 && rng() < 0.45) {
      return {
        target: { x: foeGoalX, y: 300 },
        sprint: false,
        action: 'pass',
        aimX: ball.x + attack * 260,
        aimY: 120 + rng() * 360,
      };
    }
    const zigzag = Math.sin(match.time * 2.2 + player.index) * 40;
    return {
      target: { x: foeGoalX, y: clamp(300 + zigzag, 90, 510) },
      sprint: goalDist > 320,
      action: null,
    };
  }

  if (hasBall) {
    const spot = supportSpot(player, ball, attack);
    return { target: spot, sprint: false, action: null };
  }

  const foeHasBall = ball.owner && ball.owner.team !== player.team;
  if (foeHasBall || !ball.owner) {
    // Press: the nearest outfielder hunts the ball, the next cuts the lane,
    // the rest stay goal-side. One hunter leaves room for a dribble.
    const hunters = [...match.players]
      .filter((p) => p.team === player.team && p.role !== 'GK')
      .sort((a, b) => distance(a.x, a.y, ball.x, ball.y) - distance(b.x, b.y, ball.x, ball.y));
    const rank = hunters.indexOf(player);
    if (rank === 0) {
      return {
        target: { x: ball.x + ball.vx * 0.15, y: ball.y + ball.vy * 0.15 },
        sprint: true,
        action: null,
      };
    }
    return { target: defensiveSpot(player, ball, ownGoalX), sprint: false, action: null };
  }

  // Our team is chasing a loose ball: nearest goes, the rest hold shape.
  const chaser = nearestToBall(match.players, player.team, ball);
  if (chaser === player) {
    return { target: { x: ball.x, y: ball.y }, sprint: true, action: null };
  }
  return { target: defensiveSpot(player, ball, ownGoalX), sprint: false, action: null };
}

/** Move a player toward `target` at up to `speed`, with smooth acceleration. */
function moveToward(player, target, speed, dt) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 4) {
    player.vx *= Math.max(0, 1 - dt * 10);
    player.vy *= Math.max(0, 1 - dt * 10);
  } else {
    const wantX = (dx / dist) * speed;
    const wantY = (dy / dist) * speed;
    const blend = Math.min(1, dt * 9);
    player.vx += (wantX - player.vx) * blend;
    player.vy += (wantY - player.vy) * blend;
  }
  player.x = clamp(player.x + player.vx * dt, PLAYER_RADIUS, 1040 - PLAYER_RADIUS);
  player.y = clamp(player.y + player.vy * dt, PLAYER_RADIUS, 600 - PLAYER_RADIUS);
  if (Math.abs(player.vx) > 12 || Math.abs(player.vy) > 12) {
    player.face = Math.atan2(player.vy, player.vx);
  }
}

/** Speed a player can reach right now: sprint, stamina and Semangat all count. */
function currentSpeed(match, player, wantSprint) {
  let speed = PHYSICS.playerBaseSpeed;
  if (wantSprint && player.stamina > PHYSICS.minStaminaToSprint) speed *= PHYSICS.sprintMultiplier;
  if (player.stamina < 25) speed *= PHYSICS.tiredMultiplier;
  if (match.isBoosted(player.team)) speed *= 1.12;
  if (player.stumble > 0) speed *= 0.45;
  return speed;
}

/** One step for every player: human control, AI, stamina, tackles, separation. */
export function updatePlayers(match, input, dt) {
  const ball = match.ball;

  // The human controls whoever is closest to the action: the ball's owner when
  // Garuda has it, otherwise the nearest red shirt to the ball.
  let wanted = match.controlled;
  if (ball.owner && ball.owner.team === 0) wanted = ball.owner;
  else wanted = nearestToBall(match.players, 0, ball);
  if (wanted) match.controlled = wanted;

  for (const player of match.players) {
    player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
    player.kickCooldown = Math.max(0, player.kickCooldown - dt);
    player.stumble = Math.max(0, player.stumble - dt);
    const isHuman = player === match.controlled && !match.autopilot;
    let decision;
    if (isHuman) {
      const dir = input.moveDirection();
      const sprint = input.sprinting && player.stamina > PHYSICS.minStaminaToSprint;
      const speed = currentSpeed(match, player, sprint);
      player.sprinting = sprint;
      player.vx += (dir.x * speed - player.vx) * Math.min(1, dt * 10);
      player.vy += (dir.y * speed - player.vy) * Math.min(1, dt * 10);
      player.x = clamp(player.x + player.vx * dt, PLAYER_RADIUS, 1040 - PLAYER_RADIUS);
      player.y = clamp(player.y + player.vy * dt, PLAYER_RADIUS, 600 - PLAYER_RADIUS);
      if (Math.abs(player.vx) > 12 || Math.abs(player.vy) > 12) {
        player.face = Math.atan2(player.vy, player.vx);
      }
      // Human kicks: pass toward the mouse, shoot at the goal it faces.
      if (ball.owner === player && player.kickCooldown <= 0) {
        const mouseWorld = input.mouseWorld();
        if (input.consumePass()) {
          match.passFrom(player, mouseWorld.x, mouseWorld.y);
          player.kickCooldown = 1.1;
        } else if (input.consumeShoot()) {
          match.shootFrom(player, mouseWorld.y);
          player.kickCooldown = 1.1;
        }
      } else {
        input.consumePass();
        input.consumeShoot();
      }
      decision = null;
    } else {
      decision = decideAiAction(match, player);
      const sprint = decision.sprint && player.stamina > PHYSICS.minStaminaToSprint;
      player.sprinting = sprint;
      moveToward(player, decision.target, currentSpeed(match, player, sprint), dt);
      if (ball.owner === player) {
        if (decision.action === 'pass') {
          match.passFrom(player, decision.aimX, decision.aimY);
          player.kickCooldown = 1.1;
        } else if (decision.action === 'shoot') {
          match.shootFrom(player, decision.aimY);
          player.kickCooldown = 1.1;
        }
      }
    }

    // Stamina: sprinting drains it, everything else lets it come back.
    if (player.sprinting && (player.vx !== 0 || player.vy !== 0)) {
      player.stamina = Math.max(0, player.stamina - PHYSICS.sprintDrainPerSecond * dt);
    } else {
      player.stamina = Math.min(100, player.stamina + PHYSICS.staminaRegenPerSecond * dt);
    }
  }

  // Tackles: a defender arriving at the ball can knock it loose.
  if (ball.owner) {
    for (const defender of match.players) {
      if (defender.team === ball.owner.team || defender.tackleCooldown > 0) continue;
      if (distance(defender.x, defender.y, ball.x, ball.y) > PHYSICS.tackleRadius) continue;
      defender.tackleCooldown = PHYSICS.tackleCooldownSeconds;
      if (match.rng() < 0.5) {
        const carrier = ball.owner;
        const away = Math.atan2(ball.y - carrier.y, ball.x - carrier.x) + (match.rng() - 0.5) * 1.2;
        ball.owner = null;
        ball.vx = Math.cos(away) * 230;
        ball.vy = Math.sin(away) * 230;
        ball.lastKickerTeam = defender.team;
        match.stats.tackles[defender.team] += 1;
        match.addMomentum(defender.team, 12);
        match.sound.kick(false);
      } else {
        defender.stumble = 0.3;
      }
      break;
    }
  }

  // Gentle separation so players never stack on one spot.
  for (let i = 0; i < match.players.length; i += 1) {
    for (let j = i + 1; j < match.players.length; j += 1) {
      const a = match.players[i];
      const b = match.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
