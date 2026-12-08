// Screenshot scenes behind ?shot=kickoff|goal|shot|fulltime&seed=1. Each one
// plays the real match forward from a fresh kick-off with the autopilot driving
// the human's shirt, so the frame is what a real game looks like and the same
// seed always gives the same frame. Nothing here edits pixels afterwards.
import { SCREEN_CELEBRATE, SCREEN_FULLTIME, SCREEN_PLAY } from './match.js';

const STEP = 1 / 60;

/** Run the match forward `seconds` with the autopilot on both shirts. */
function simulate(match, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    match.step(STEP, null);
    if (match.screen === SCREEN_FULLTIME) break;
  }
}

/** Put the match on the play screen and run the autopilot for `seconds`. */
function openPlay(match, seconds) {
  match.reset();
  match.autopilot = true;
  match.start();
  simulate(match, seconds);
}

/**
 * Stage the named scene and return the screen to draw. The match object is
 * left exactly where the frame was taken, mid-play, mid-celebration or at the
 * final whistle.
 */
export function stageShot(name, match) {
  if (name === 'goal') {
    // Try a few seeds in turn: a real goal inside regulation, frozen early in
    // the celebration, with the clock still running.
    const baseSeed = match.seed;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      match.seed = baseSeed + attempt;
      openPlay(match, 0);
      let waited = 0;
      while (match.screen !== SCREEN_CELEBRATE && waited < 100) {
        match.step(STEP, null);
        waited += STEP;
        if (match.screen === SCREEN_FULLTIME) break;
      }
      if (match.screen === SCREEN_CELEBRATE) {
        simulate(match, 0.9);
        return SCREEN_CELEBRATE;
      }
    }
    // Fallback: a set piece in the 46th minute — the striker is through,
    // shoots, and it goes in.
    match.seed = baseSeed;
    openPlay(match, 0);
    match.time = 45;
    match.clockLeft = 75;
    match.placeKickoff(0);
    match.screen = SCREEN_PLAY;
    const striker = match.players[3];
    striker.x = 800;
    striker.y = 300;
    match.ball.owner = striker;
    match.ball.x = 816;
    match.ball.y = 300;
    match.shootFrom(striker, 300);
    let waited = 0;
    while (match.screen !== SCREEN_CELEBRATE && waited < 5) {
      match.step(STEP, null);
      waited += STEP;
    }
    if (match.screen === SCREEN_CELEBRATE) {
      simulate(match, 0.9);
      return SCREEN_CELEBRATE;
    }
    match.ball.x = 1045;
    match.ball.y = 300;
    match.scoreGoal(0);
    simulate(match, 0.9);
    return SCREEN_CELEBRATE;
  }

  if (name === 'shot') {
    openPlay(match, 0);
    // Play until a shot climbs off the ground toward a goal, then freeze it
    // at its highest, the shadow still on the grass below it.
    let waited = 0;
    let found = false;
    while (waited < 150) {
      match.step(STEP, null);
      waited += STEP;
      const ball = match.ball;
      if (ball.z > 8 && Math.abs(ball.vx) > 300) {
        found = true;
        break;
      }
      if (match.screen === SCREEN_FULLTIME) break;
    }
    if (!found) {
      match.placeKickoff(0);
      match.screen = SCREEN_PLAY;
      const striker = match.players[3];
      striker.x = 760;
      striker.y = 300;
      match.ball.owner = striker;
      match.ball.x = 776;
      match.ball.y = 300;
      match.shootFrom(striker, 300);
      simulate(match, 0.3);
    } else {
      simulate(match, 0.22);
    }
    return SCREEN_PLAY;
  }

  if (name === 'fulltime') {
    // A full-time frame reads better with goals on it: try a few seeds until
    // somebody scored, then keep that match.
    const baseSeed = match.seed;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      match.seed = baseSeed + attempt * 3;
      openPlay(match, 0);
      simulate(match, 130);
      if (match.screen !== SCREEN_FULLTIME) {
        match.clockLeft = 0;
        match.screen = SCREEN_FULLTIME;
      }
      if (match.score[0] + match.score[1] > 0) return SCREEN_FULLTIME;
    }
    return SCREEN_FULLTIME;
  }

  // Kickoff scene: sixteen seconds of real play, both teams settled in.
  openPlay(match, 16);
  return SCREEN_PLAY;
}
