// The match itself: title, play, goal celebration, full time. It owns the clock,
// the score, Semangat momentum, the crowd's excitement, the confetti, and the
// seeded crowd. Everything random in a match comes from one seeded source, so a
// seed always replays the same match.
import {
  CROWD_COUNT,
  CROWD_SHIRT_COLOURS,
  FORMATION,
  GOLDEN_MINUTE_MULTIPLIER,
  GOLDEN_MINUTE_SECONDS,
  GOAL_MOUTH,
  MATCH_SECONDS,
  MOMENTUM,
  NIGHT,
  PITCH,
  TEAM_SIZE,
  clamp,
  makeRng,
} from './config.js';
import { makeBall, passBall, shootBall, stepBall } from './ball.js';
import { makePlayers, updatePlayers } from './players.js';
import { SoundKit } from './audio.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_CELEBRATE = 'celebrate';
export const SCREEN_FULLTIME = 'fulltime';

const CELEBRATE_SECONDS = 2.6;

/** Where the stands are: the ring around the pitch, in canvas coordinates. */
function crowdRegions() {
  return [
    { x0: 8, y0: 74, x1: 108, y1: 792 }, // left stand
    { x0: 1172, y0: 74, x1: 1272, y1: 792 }, // right stand
    { x0: 8, y0: 722, x1: 1272, y1: 792 }, // bottom stand
    { x0: 8, y0: 74, x1: 1272, y1: 92 }, // top strip
  ];
}

export class Match {
  constructor(seed) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.sound = new SoundKit();
    this.autopilot = false;
    this.reset();
  }

  reset() {
    this.rng = makeRng(this.seed);
    this.screen = SCREEN_TITLE;
    this.time = 0;
    this.clockLeft = MATCH_SECONDS;
    this.score = [0, 0];
    this.players = makePlayers();
    // Each keeper guesses a side for the match: one corner stays open.
    this.players[0].keeperError = (this.rng() - 0.5) * 30;
    this.players[TEAM_SIZE].keeperError = (this.rng() - 0.5) * 30;
    this.ball = makeBall();
    this.controlled = this.players[3];
    this.momentum = [0, 0];
    this.boostUntil = [-1, -1];
    this.boostAnnounced = [false, false];
    this.excitement = 0;
    this.waveTime = 0;
    this.animTime = 0;
    this.celebrateT = 0;
    this.celebrateTeam = 0;
    this.lastGoalAt = -1;
    this.lastShotAt = -1;
    this.lastShotTeam = 0;
    this.passInFlight = null;
    this.stats = { passes: [0, 0], shots: [0, 0], tackles: [0, 0] };
    this.goldenAnnounced = false;
    this.confetti = [];
    this.crowd = this.buildCrowd();
    this.kickoffTeam = 0;
    this.placeKickoff(0);
  }

  /** The crowd: hundreds of dots in the stands, each with a shirt and a phase. */
  buildCrowd() {
    const crowd = [];
    const regions = crowdRegions();
    for (let i = 0; i < CROWD_COUNT; i += 1) {
      const region = regions[Math.floor(this.rng() * regions.length)];
      crowd.push({
        x: region.x0 + this.rng() * (region.x1 - region.x0),
        y: region.y0 + this.rng() * (region.y1 - region.y0),
        colour: CROWD_SHIRT_COLOURS[Math.floor(this.rng() * CROWD_SHIRT_COLOURS.length)],
        phase: this.rng() * Math.PI * 2,
        size: 2.5 + this.rng() * 2.5,
      });
    }
    return crowd;
  }

  /** Both teams to their spots, ball on the centre spot for `team` to kick off. */
  placeKickoff(team) {
    this.kickoffTeam = team;
    for (const player of this.players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.face = player.team === 0 ? 0 : Math.PI;
      player.stamina = Math.min(100, player.stamina + 25);
    }
    // The kick-off taker stands beside the ball; the other forward waits ahead.
    const taker = this.players[team * TEAM_SIZE + 3];
    taker.x = 520 + (team === 0 ? -24 : 24);
    taker.y = 300;
    this.ball = makeBall();
    this.ball.owner = taker;
    this.passInFlight = null;
    this.controlled = team === 0 ? taker : this.players[3];
  }

  /** Is `team` in Semangat Penuh right now? */
  isBoosted(team) {
    return this.time < this.boostUntil[team];
  }

  /** Are we inside the golden minute? */
  get goldenMinute() {
    return this.clockLeft <= GOLDEN_MINUTE_SECONDS && this.screen !== SCREEN_FULLTIME;
  }

  /** Add momentum, capped; hitting full triggers Semangat Penuh. */
  addMomentum(team, amount) {
    if (this.screen !== SCREEN_PLAY) return;
    this.momentum[team] = clamp(this.momentum[team] + amount, 0, MOMENTUM.full);
    if (this.momentum[team] >= MOMENTUM.full && !this.isBoosted(team)) {
      this.boostUntil[team] = this.time + MOMENTUM.boostSeconds;
      this.momentum[team] = MOMENTUM.afterBoost;
      this.boostAnnounced[team] = true;
      this.excitement = 1;
      this.sound.cheer();
    }
  }

  passFrom(player, aimX, aimY) {
    passBall(this, player, aimX, aimY);
  }

  shootFrom(player, aimY) {
    shootBall(this, player, aimY);
  }

  /** A goal for `team`: score it, wake the crowd, throw the confetti. */
  scoreGoal(team) {
    const worth = this.goldenMinute ? GOLDEN_MINUTE_MULTIPLIER : 1;
    this.score[team] += worth;
    this.lastGoalAt = this.time;
    this.celebrateTeam = team;
    this.celebrateT = 0;
    this.screen = SCREEN_CELEBRATE;
    this.excitement = 1;
    this.addMomentum(team, 0);
    this.momentum[1 - team] = clamp(this.momentum[1 - team] + MOMENTUM.conceded, 0, MOMENTUM.full);
    this.spawnConfetti(team);
    this.sound.cheer();
    this.sound.whistle(false);
  }

  /** A burst of coloured paper from the goal that was just scored in. */
  spawnConfetti(team) {
    const goalX = team === 0 ? 1040 : 0;
    const colours = ['#f2c14e', '#e23b3b', '#2f7fe0', '#f5f0e6', '#57b26a'];
    for (let i = 0; i < 130; i += 1) {
      this.confetti.push({
        x: goalX + (this.rng() - 0.5) * 160,
        y: 240 + this.rng() * 120,
        vx: (this.rng() - 0.5) * 260,
        vy: -60 - this.rng() * 260,
        rot: this.rng() * Math.PI * 2,
        vr: (this.rng() - 0.5) * 12,
        colour: colours[Math.floor(this.rng() * colours.length)],
        size: 4 + this.rng() * 5,
      });
    }
  }

  /** A goal kick: the defending keeper takes the ball at the edge of the box. */
  goalKick(defendingTeam) {
    const keeper = this.players[defendingTeam * TEAM_SIZE];
    this.ball = makeBall();
    this.ball.x = defendingTeam === 0 ? 150 : 890;
    this.ball.y = 300;
    this.ball.owner = keeper;
    keeper.x = this.ball.x;
    keeper.y = 300;
    this.passInFlight = null;
  }

  /** One fixed step of the match. `input` may be null during celebrations. */
  step(dt, input) {
    this.animTime += dt;
    this.waveTime += dt;
    this.excitement = Math.max(0, this.excitement - dt * 0.18);

    for (const piece of this.confetti) {
      piece.vy += 320 * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.rot += piece.vr * dt;
    }
    this.confetti = this.confetti.filter((piece) => piece.y < PITCH.y + PITCH.height + 90);

    if (this.screen === SCREEN_CELEBRATE) {
      // The players freeze where the goal left them while the crowd and the
      // confetti do the celebrating; the kick-off reset follows.
      this.celebrateT += dt;
      if (this.celebrateT >= CELEBRATE_SECONDS) {
        this.placeKickoff(1 - this.celebrateTeam);
        this.screen = SCREEN_PLAY;
      }
      return;
    }

    if (this.screen !== SCREEN_PLAY) return;

    this.time += dt;
    this.clockLeft = Math.max(0, MATCH_SECONDS - this.time);

    if (!this.goldenAnnounced && this.goldenMinute) {
      this.goldenAnnounced = true;
      this.excitement = Math.max(this.excitement, 0.6);
      this.sound.whistle(false);
    }

    // Momentum slowly leaks away when a team is not building it.
    for (let team = 0; team < 2; team += 1) {
      if (!this.isBoosted(team)) {
        this.momentum[team] = Math.max(0, this.momentum[team] - MOMENTUM.decayPerSecond * dt);
      }
    }
    if (this.boostAnnounced[0] && this.time > this.boostUntil[0] + 2) this.boostAnnounced[0] = false;
    if (this.boostAnnounced[1] && this.time > this.boostUntil[1] + 2) this.boostAnnounced[1] = false;

    updatePlayers(this, input, dt);
    const result = stepBall(this, dt);
    if (result === 'goal-left') this.scoreGoal(1);
    else if (result === 'goal-right') this.scoreGoal(0);
    else if (result === 'over-bar' || result === 'behind') {
      const defending = this.ball.x < 520 ? 0 : 1;
      this.goalKick(defending);
    }

    if (this.clockLeft <= 0) {
      this.screen = SCREEN_FULLTIME;
      this.sound.whistle(true);
      this.excitement = Math.max(this.excitement, 0.7);
    }
  }

  /** Start the match from the title screen. */
  start() {
    this.placeKickoff(0);
    this.screen = SCREEN_PLAY;
    this.sound.unlock();
    this.sound.whistle(false);
  }

  /** The match as text, for the scoreboard. */
  clockText() {
    const total = Math.ceil(this.clockLeft);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  /** Who won, or null for a draw. */
  winner() {
    if (this.score[0] === this.score[1]) return null;
    return this.score[0] > this.score[1] ? 0 : 1;
  }
}
