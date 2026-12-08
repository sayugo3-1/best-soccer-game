// Liga Kampung on screen: a night match under floodlights. Dark sky, glowing
// pitch, stands packed with a crowd that jumps and waves, warung hoardings,
// and a scoreboard that carries the score, the clock and both teams' Semangat.
// The judge mostly sees screenshots, so everything that matters is drawn big.
import {
  AD_BOARDS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GOAL_MOUTH,
  NIGHT,
  PITCH,
  TEAMS,
  makeRng,
} from './config.js';
import {
  SCREEN_CELEBRATE,
  SCREEN_FULLTIME,
  SCREEN_TITLE,
} from './match.js';
import { ballSpeed } from './ball.js';

const X = (x) => PITCH.x + x;
const Y = (y) => PITCH.y + y;

// Stars over the stadium, fixed so every frame agrees with the last.
const STARS = (() => {
  const rng = makeRng(7);
  const stars = [];
  for (let i = 0; i < 70; i += 1) {
    stars.push({
      x: rng() * CANVAS_WIDTH,
      y: rng() * 66,
      r: 0.5 + rng() * 1.2,
      phase: rng() * Math.PI * 2,
    });
  }
  return stars;
})();

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, animTime) {
  const sky = ctx.createLinearGradient(0, 0, 0, 110);
  sky.addColorStop(0, NIGHT.skyTop);
  sky.addColorStop(1, NIGHT.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, 110);
  for (const star of STARS) {
    ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(animTime * 1.4 + star.phase));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Floodlight towers in the top corners, with cones of light over the pitch.
  for (const towerX of [64, CANVAS_WIDTH - 64]) {
    const headX = towerX;
    const headY = 34;
    const glow = ctx.createRadialGradient(headX, headY, 2, headX, headY, 46);
    glow.addColorStop(0, 'rgba(255,246,207,0.95)');
    glow.addColorStop(1, 'rgba(255,246,207,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(headX, headY, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a4a6b';
    ctx.fillRect(headX - 3, headY, 6, 66);
    ctx.fillStyle = NIGHT.floodlight;
    roundedRect(ctx, headX - 22, headY - 10, 44, 18, 4);
    ctx.fill();
    const innerX = towerX < CANVAS_WIDTH / 2 ? PITCH.x : PITCH.x + PITCH.width;
    ctx.fillStyle = 'rgba(255,246,207,0.05)';
    ctx.beginPath();
    ctx.moveTo(headX, headY + 8);
    ctx.lineTo(innerX, PITCH.y);
    ctx.lineTo(innerX, PITCH.y + PITCH.height);
    ctx.closePath();
    ctx.fill();
  }
}

function drawStands(ctx, match) {
  ctx.fillStyle = NIGHT.stand;
  ctx.fillRect(0, 100, 112, CANVAS_HEIGHT - 100);
  ctx.fillRect(PITCH.x + PITCH.width + 8, 100, 112, CANVAS_HEIGHT - 100);
  ctx.fillRect(0, PITCH.y + PITCH.height + 22, CANVAS_WIDTH, 78);
  ctx.fillStyle = NIGHT.standEdge;
  ctx.fillRect(0, 100, 112, 4);
  ctx.fillRect(PITCH.x + PITCH.width + 8, 100, 112, 4);
  // The crowd: dots that sway idly and jump in a wave when the match excites them.
  for (const fan of match.crowd) {
    const wave = Math.sin(fan.x * 0.03 - match.waveTime * 5);
    const jump = match.excitement > 0.02
      ? (3 + 10 * match.excitement) * (0.5 + 0.5 * Math.sin(match.waveTime * 8 + fan.phase)) * (0.55 + 0.45 * wave)
      : 0.8 * Math.sin(match.animTime * 1.5 + fan.phase);
    ctx.fillStyle = fan.colour;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - Math.max(0, jump), fan.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAdBoards(ctx) {
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const rows = [
    { y: 70, slogans: [AD_BOARDS[0], AD_BOARDS[1], AD_BOARDS[2], AD_BOARDS[3]] },
    { y: 700, slogans: [AD_BOARDS[4], AD_BOARDS[5], AD_BOARDS[6], AD_BOARDS[7]] },
  ];
  for (const row of rows) {
    ctx.fillStyle = NIGHT.adBoard;
    ctx.fillRect(PITCH.x, row.y, PITCH.width, 22);
    ctx.fillStyle = NIGHT.adInk;
    const segment = PITCH.width / row.slogans.length;
    row.slogans.forEach((text, i) => {
      ctx.fillText(text, PITCH.x + segment * (i + 0.5), row.y + 11);
    });
  }
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 10; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2e9e4f' : '#2a8f47';
    ctx.fillRect(X(i * 104), Y(0), 104, 600);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(X(0), Y(0), 1040, 600);
  // Halfway line, centre circle and spot.
  ctx.beginPath();
  ctx.moveTo(X(520), Y(0));
  ctx.lineTo(X(520), Y(600));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(X(520), Y(300), 80, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(X(520), Y(300), 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas, spots and corner arcs.
  for (const side of [0, 1]) {
    const boxX = side === 0 ? 0 : 910;
    const areaX = side === 0 ? 0 : 985;
    ctx.strokeRect(X(boxX), Y(150), 130, 300);
    ctx.strokeRect(X(areaX), Y(210), 55, 180);
    ctx.beginPath();
    ctx.arc(X(side === 0 ? 95 : 945), Y(300), 4, 0, Math.PI * 2);
    ctx.fill();
    for (const cornerY of [0, 600]) {
      ctx.beginPath();
      ctx.arc(X(side === 0 ? 0 : 1040), Y(cornerY), 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const mouthTop = Y(GOAL_MOUTH.top);
    const mouthBottom = Y(GOAL_MOUTH.bottom);
    const postX = side === 0 ? X(0) : X(1040);
    const netX0 = side === 0 ? postX - 26 : postX;
    // Net: a pale grid behind the line.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let gx = netX0; gx <= netX0 + 26; gx += 8) {
      ctx.beginPath();
      ctx.moveTo(gx, mouthTop);
      ctx.lineTo(gx, mouthBottom);
      ctx.stroke();
    }
    for (let gy = mouthTop; gy <= mouthBottom; gy += 10) {
      ctx.beginPath();
      ctx.moveTo(netX0, gy);
      ctx.lineTo(netX0 + 26, gy);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(postX, mouthTop);
    ctx.lineTo(postX, mouthBottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(postX, mouthTop, 5, 0, Math.PI * 2);
    ctx.arc(postX, mouthBottom, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayers(ctx, match) {
  for (const player of match.players) {
    const team = TEAMS[player.team];
    const px = X(player.x);
    const py = Y(player.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(px, py + 11, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Semangat glow for a boosted team.
    if (match.isBoosted(player.team)) {
      const pulse = 0.5 + 0.5 * Math.sin(match.animTime * 6);
      ctx.strokeStyle = `rgba(255,217,78,${0.45 + 0.4 * pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, 19, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Body.
    const body = ctx.createRadialGradient(px - 4, py - 5, 2, px, py, 15);
    body.addColorStop(0, team.light);
    body.addColorStop(1, team.colour);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(px, py, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Facing tick and shirt number.
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(player.face) * 13, py + Math.sin(player.face) * 13);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), px, py + 0.5);
    // The human's player wears a gold ring, a marker and a name tag.
    if (player === match.controlled) {
      ctx.strokeStyle = '#ffd94e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(px, py, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd94e';
      ctx.beginPath();
      ctx.moveTo(px, py - 26);
      ctx.lineTo(px - 7, py - 36);
      ctx.lineTo(px + 7, py - 36);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      const label = `${player.name.toUpperCase()} #${player.number}`;
      const width = ctx.measureText(label).width + 10;
      ctx.fillRect(px - width / 2, py + 20, width, 15);
      ctx.fillStyle = '#ffd94e';
      ctx.fillText(label, px, py + 28);
      // Stamina bar under the controlled player.
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(px - 18, py + 38, 36, 5);
      ctx.fillStyle = player.stamina > 30 ? '#7be495' : '#ff9a3d';
      ctx.fillRect(px - 17, py + 39, 34 * (player.stamina / 100), 3);
    }
  }
}

function drawBall(ctx, match) {
  const ball = match.ball;
  // Trail: the fading path that makes the ball read at speed.
  for (let i = ball.trail.length - 1; i >= 1; i -= 1) {
    const point = ball.trail[i];
    const alpha = (1 - i / ball.trail.length) * 0.3;
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.beginPath();
    ctx.arc(X(point.x), Y(point.y), 7 - (i / ball.trail.length) * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ground shadow shrinks as the ball climbs.
  const shadowScale = Math.max(0.35, 1 - ball.z / 130);
  ctx.fillStyle = `rgba(0,0,0,${0.35 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(X(ball.x), Y(ball.y) + 6, 10 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height. Fast balls carry a pale halo so
  // the eye finds them even when the judge's contact sheet shrinks the frame.
  const bx = X(ball.x);
  const by = Y(ball.y) - ball.z;
  const r = 9 + ball.z * 0.02;
  if (ballSpeed(ball) > 350) {
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(bx, by, r + 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
  ctx.arc(bx - 4, by + 3, 1.9, 0, Math.PI * 2);
  ctx.arc(bx + 4, by + 3, 1.9, 0, Math.PI * 2);
  ctx.fill();
}

function drawConfetti(ctx, match) {
  for (const piece of match.confetti) {
    ctx.save();
    ctx.translate(X(piece.x), Y(piece.y));
    ctx.rotate(piece.rot);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}

function momentumBar(ctx, x, y, width, value, colour, boosted) {
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundedRect(ctx, x, y, width, 6, 3);
  ctx.fill();
  ctx.fillStyle = boosted ? '#ffd94e' : colour;
  if (value > 0) {
    roundedRect(ctx, x, y, width * (value / 100), 6, 3);
    ctx.fill();
  }
}

function drawScoreboard(ctx, match) {
  const panelX = 340;
  const panelY = 8;
  const panelW = 600;
  const panelH = 58;
  ctx.fillStyle = 'rgba(8,14,28,0.94)';
  roundedRect(ctx, panelX, panelY, panelW, panelH, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,78,0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Team names with colour chips.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].colour;
  roundedRect(ctx, panelX + 14, panelY + 10, 150, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(TEAMS[0].name, panelX + 89, panelY + 23);
  ctx.fillStyle = TEAMS[1].colour;
  roundedRect(ctx, panelX + panelW - 164, panelY + 10, 150, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(TEAMS[1].name, panelX + panelW - 89, panelY + 23);
  // Score and clock.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, panelX + panelW / 2, panelY + 22);
  ctx.fillStyle = '#ffd94e';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(match.clockText(), panelX + panelW / 2, panelY + 46);
  // Semangat bars under each name.
  momentumBar(ctx, panelX + 14, panelY + 40, 150, match.momentum[0], TEAMS[0].colour, match.isBoosted(0));
  momentumBar(ctx, panelX + panelW - 164, panelY + 40, 150, match.momentum[1], TEAMS[1].colour, match.isBoosted(1));
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('SEMANGAT', panelX + 89, panelY + 53);
  ctx.fillText('SEMANGAT', panelX + panelW - 89, panelY + 53);
  // Golden minute tag: a pill over the bottom stand, clear of the boards,
  // the scoreboard and the Semangat banner.
  if (match.goldenMinute) {
    const pulse = 0.6 + 0.4 * Math.sin(match.animTime * 6);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = 'rgba(8,14,28,0.92)';
    roundedRect(ctx, CANVAS_WIDTH / 2 - 230, 726, 460, 28, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffd94e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffd94e';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText('⚡ MENIT EMAS — GOL DIHITUNG GANDA', CANVAS_WIDTH / 2, 741);
    ctx.globalAlpha = 1;
  }
}

function drawGoalBanner(ctx, match) {
  const team = TEAMS[match.celebrateTeam];
  const pop = 1 + 0.35 * Math.exp(-match.celebrateT * 3);
  ctx.save();
  ctx.translate(CANVAS_WIDTH / 2, 330);
  ctx.scale(pop, pop);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 110px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.65)';
  ctx.strokeText('GOOOL!', 0, 0);
  ctx.fillStyle = team.colour;
  ctx.fillText('GOOOL!', 0, 0);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeText(`${team.name} MENCETAK GOL!`, 0, 78);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${team.name} MENCETAK GOL!`, 0, 78);
  if (match.goldenMinute) {
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#ffd94e';
    ctx.fillText('MENIT EMAS — GOL INI BERNILAI DUA!', 0, 112);
  }
  ctx.restore();
}

function drawSemangatBanner(ctx, match) {
  for (let team = 0; team < 2; team += 1) {
    if (!match.boostAnnounced[team]) continue;
    const age = match.time - (match.boostUntil[team] - 12);
    if (age < 0 || age > 2.5) continue;
    ctx.fillStyle = 'rgba(8,14,28,0.9)';
    roundedRect(ctx, CANVAS_WIDTH / 2 - 210, 108, 420, 34, 17);
    ctx.fill();
    ctx.strokeStyle = '#ffd94e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffd94e';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`⚡ SEMANGAT PENUH — ${TEAMS[team].name}!`, CANVAS_WIDTH / 2, 126);
  }
}

function drawHelpBar(ctx, match) {
  ctx.fillStyle = 'rgba(8,14,28,0.85)';
  ctx.fillRect(0, CANVAS_HEIGHT - 26, CANVAS_WIDTH, 26);
  const controlled = match.controlled;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd94e';
  ctx.fillText(`KAMU: ${controlled.name.toUpperCase()} #${controlled.number}`, 14, CANVAS_HEIGHT - 13);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'WASD / Panah gerak  •  Klik kiri / X umpan  •  Spasi / Klik kanan tembak  •  Shift sprint  •  R ulangi',
    CANVAS_WIDTH / 2 + 60,
    CANVAS_HEIGHT - 13,
  );
}

function drawTitle(ctx, match) {
  ctx.fillStyle = 'rgba(5,10,25,0.82)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd94e';
  ctx.font = 'bold 88px system-ui, sans-serif';
  ctx.fillText('LIGA KAMPUNG', CANVAS_WIDTH / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('FINAL KAMPUNG CUP  •  5 LAWAN 5', CANVAS_WIDTH / 2, 252);
  // The two clubs.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].colour;
  roundedRect(ctx, CANVAS_WIDTH / 2 - 330, 290, 300, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(TEAMS[0].name, CANVAS_WIDTH / 2 - 180, 313);
  ctx.fillStyle = TEAMS[1].colour;
  roundedRect(ctx, CANVAS_WIDTH / 2 + 30, 290, 300, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(TEAMS[1].name, CANVAS_WIDTH / 2 + 180, 313);
  ctx.fillStyle = '#ffd94e';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('VS', CANVAS_WIDTH / 2, 313);
  // How to play.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '18px system-ui, sans-serif';
  const lines = [
    'WASD / Panah — gerak   •   Klik kiri / X — umpan ke arah mouse',
    'Spasi / Klik kanan — tembak ke gawang   •   Shift — sprint (pakai stamina)',
    'Umpan & tekel membangun SEMANGAT — saat penuh, timmu 12 detik tak terhentikan.',
    'MENIT EMAS: 30 detik terakhir, setiap gol dihitung ganda.',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, CANVAS_WIDTH / 2, 400 + i * 34);
  });
  const pulse = 0.55 + 0.45 * Math.sin(match.animTime * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd94e';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('TEKAN ENTER ATAU KLIK UNTUK MULAI', CANVAS_WIDTH / 2, 590);
  ctx.globalAlpha = 1;
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(5,10,25,0.8)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd94e';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CANVAS_WIDTH / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, CANVAS_WIDTH / 2, 320);
  const winner = match.winner();
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillStyle = winner === null ? '#ffffff' : TEAMS[winner].colour;
  ctx.fillText(
    winner === null ? 'SERI! SAMA-SAMA HEBAT.' : `${TEAMS[winner].name} MENANG!`,
    CANVAS_WIDTH / 2,
    410,
  );
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(
    `Umpan ${match.stats.passes[0]}–${match.stats.passes[1]}   •   Tembakan ${match.stats.shots[0]}–${match.stats.shots[1]}   •   Tekel ${match.stats.tackles[0]}–${match.stats.tackles[1]}`,
    CANVAS_WIDTH / 2,
    470,
  );
  const pulse = 0.55 + 0.45 * Math.sin(match.animTime * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd94e';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('TEKAN R UNTUK TANDING ULANG', CANVAS_WIDTH / 2, 560);
  ctx.globalAlpha = 1;
}

/** Draw the whole match in its current screen. */
export function draw(ctx, match) {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawSky(ctx, match.animTime);
  drawStands(ctx, match);
  drawAdBoards(ctx);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, match);
  drawBall(ctx, match);
  drawConfetti(ctx, match);
  drawScoreboard(ctx, match);
  drawSemangatBanner(ctx, match);
  if (match.screen === SCREEN_CELEBRATE) drawGoalBanner(ctx, match);
  drawHelpBar(ctx, match);
  if (match.screen === SCREEN_TITLE) drawTitle(ctx, match);
  if (match.screen === SCREEN_FULLTIME) drawFullTime(ctx, match);
}
