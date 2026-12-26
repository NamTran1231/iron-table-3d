import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 8081);
const wss = new WebSocketServer({ port: PORT });

const MOVES = {
  postingTopRoll: {
    weights: { pronation: 0.42, rising: 0.3, backPressure: 0.28 },
    counters: ['deepHook', 'sidePressureHit'],
    staminaDrain: 1.0,
    foulRisk: 0.65,
    slipFactor: 1.45,
    strapBonus: 1.12,
    defenseBonus: 1.0,
  },
  lowHandTopRoll: {
    weights: { pronation: 0.48, cupping: 0.24, backPressure: 0.28 },
    counters: ['postingTopRoll', 'sidePressureHit'],
    staminaDrain: 0.95,
    foulRisk: 0.55,
    slipFactor: 1.35,
    strapBonus: 1.15,
    defenseBonus: 1.05,
  },
  deepHook: {
    weights: { cupping: 0.42, sidePressure: 0.32, backPressure: 0.26 },
    counters: ['lowHandTopRoll', 'flopWristPress', 'sidePressureHit'],
    staminaDrain: 1.1,
    foulRisk: 0.8,
    slipFactor: 0.45,
    strapBonus: 0.98,
    defenseBonus: 1.08,
  },
  flopWristPress: {
    weights: { press: 0.52, sidePressure: 0.33, pronation: 0.15 },
    counters: ['kingsMove', 'postingTopRoll'],
    staminaDrain: 1.25,
    foulRisk: 1.05,
    slipFactor: 0.65,
    strapBonus: 1.18,
    defenseBonus: 0.88,
  },
  kingsMove: {
    weights: { pronation: 0.45, backPressure: 0.35, rising: 0.2 },
    counters: ['deepHook', 'sidePressureHit'],
    staminaDrain: 0.55,
    foulRisk: 1.55,
    slipFactor: 1.1,
    strapBonus: 1.14,
    defenseBonus: 1.38,
  },
  sidePressureHit: {
    weights: { sidePressure: 0.58, cupping: 0.22, press: 0.2 },
    counters: [],
    staminaDrain: 1.35,
    foulRisk: 1.2,
    slipFactor: 0.9,
    strapBonus: 1.04,
    defenseBonus: 0.85,
  },
};

const EQUALIZED_STATS = {
  pronation: 45,
  cupping: 45,
  rising: 45,
  backPressure: 45,
  sidePressure: 45,
  press: 45,
};

const rooms = new Map();
const quickQueues = { equalized: [], open: [] };

function genCode() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `IRON-${num}`;
}

function makeFighter(payload, ruleMode) {
  const stats =
    ruleMode === 'equalized'
      ? { ...EQUALIZED_STATS }
      : payload.stats || { ...EQUALIZED_STATS };
  const loadout = payload.loadout || [
    'postingTopRoll',
    'deepHook',
    'flopWristPress',
    'kingsMove',
  ];
  return {
    name: payload.name || 'PLAYER',
    stats,
    loadout,
    activeMove: loadout[0],
    stamina: 100,
    maxStamina: 100,
    foulMeter: 0,
    fouls: 0,
    surgeCooldown: 0,
    surgeActive: 0,
    pulling: false,
    currentForceKg: 0,
    roundsWon: 0,
    skinTone: payload.skinTone || '#d9a47e',
    shirtColor: payload.shirtColor || '#1d4ed8',
  };
}

function createRoomState(ruleMode, p1Payload, p2Payload) {
  return {
    mode: 'online',
    bestOf: 3,
    roundNumber: 1,
    phase: 'setup',
    armAngle: 0,
    armVelocity: 0,
    wristControl: 0,
    setupTimer: 2.5,
    strapActive: false,
    slipMeter: 0,
    readyTimer: 1.4,
    bannerText: 'ONLINE PVP // GRIP SETUP!',
    bannerSub: 'Tap SPACE to fight for knuckle height!',
    bannerTimer: 2.5,
    counterStatus: 'neutral',
    p1: makeFighter(p1Payload, ruleMode),
    p2: makeFighter(p2Payload, ruleMode),
    winner: null,
    lastEvent: 'Online 1v1 locked in!',
    cameraShake: 0,
    telemetry: {
      peakForceP1: 0,
      peakForceP2: 0,
      surgesP1: 0,
      surgesP2: 0,
      wristAdvantageTicks: 0,
      totalPullTicks: 0,
      durationSec: 0,
      movesUsed: {},
    },
  };
}

function mirrorForP2(st) {
  return {
    ...st,
    armAngle: -st.armAngle,
    armVelocity: -st.armVelocity,
    wristControl: -st.wristControl,
    counterStatus:
      st.counterStatus === 'p1'
        ? 'p2'
        : st.counterStatus === 'p2'
        ? 'p1'
        : 'neutral',
    winner:
      st.winner === 'p1' ? 'p2' : st.winner === 'p2' ? 'p1' : null,
    p1: st.p2,
    p2: st.p1,
  };
}

function computeMoveForce(stats, moveId) {
  const m = MOVES[moveId] || MOVES.postingTopRoll;
  let total = 0;
  for (const [k, w] of Object.entries(m.weights)) {
    total += (stats[k] || 30) * w;
  }
  return total;
}

function stepRoom(room, dt) {
  const st = room.state;
  if (!st || st.phase === 'matchEnd') return;

  if (st.bannerTimer > 0) st.bannerTimer = Math.max(0, st.bannerTimer - dt);
  st.cameraShake = Math.max(0, st.cameraShake - dt * 2.8);

  if (st.phase === 'roundEnd') {
    room.roundResetTimer -= dt;
    if (room.roundResetTimer <= 0) {
      st.roundNumber += 1;
      st.phase = 'setup';
      st.armAngle = 0;
      st.armVelocity = 0;
      st.wristControl = 0;
      st.setupTimer = 2.5;
      st.strapActive = false;
      st.slipMeter = 0;
      st.bannerText = `ROUND ${st.roundNumber} // GRIP SETUP!`;
      st.bannerSub = 'Tap SPACE to fight for knuckle height!';
      st.bannerTimer = 2.5;
      for (const f of [st.p1, st.p2]) {
        f.maxStamina = Math.max(64, f.maxStamina - 6);
        f.stamina = f.maxStamina;
        f.foulMeter = 0;
        f.fouls = 0;
        f.surgeCooldown = 0;
        f.surgeActive = 0;
        f.pulling = false;
        f.currentForceKg = 0;
      }
    }
    return;
  }

  if (st.phase === 'setup') {
    st.setupTimer -= dt;
    if (st.setupTimer <= 0) {
      st.phase = 'ready';
      st.p1.pulling = false;
      st.p2.pulling = false;
      st.readyTimer = 1.3 + Math.random() * 0.7;
      st.bannerText = "DON'T MOVE — READY...";
      st.bannerSub = 'Wait for GO!';
      st.bannerTimer = 1.5;
    }
    return;
  }

  if (st.phase === 'ready') {
    st.readyTimer -= dt;
    if (st.readyTimer <= 0) {
      st.phase = 'pulling';
      st.bannerText = 'GO!!';
      st.bannerSub = '';
      st.bannerTimer = 0.35;
    }
    return;
  }

  // Pulling physics
  const m1 = MOVES[st.p1.activeMove] || MOVES.postingTopRoll;
  const m2 = MOVES[st.p2.activeMove] || MOVES.postingTopRoll;
  const p1Cntr = m1.counters.includes(st.p2.activeMove);
  const p2Cntr = m2.counters.includes(st.p1.activeMove);
  st.counterStatus =
    p1Cntr && !p2Cntr ? 'p1' : p2Cntr && !p1Cntr ? 'p2' : 'neutral';

  for (const [side, f] of [
    ['p1', st.p1],
    ['p2', st.p2],
  ]) {
    const mv = MOVES[f.activeMove] || MOVES.postingTopRoll;
    f.surgeCooldown = Math.max(0, f.surgeCooldown - dt);
    f.surgeActive = Math.max(0, f.surgeActive - dt);
    const isDef =
      (side === 'p1' && st.armAngle < -0.25) ||
      (side === 'p2' && st.armAngle > 0.25);
    if (f.pulling) {
      const drain = 7.8 * mv.staminaDrain * (f.surgeActive > 0 ? 1.55 : 1.0);
      f.stamina = Math.max(0, f.stamina - drain * dt);
      f.foulMeter = Math.min(
        100,
        f.foulMeter +
          (f.surgeActive > 0 ? 14 : 3.2) * mv.foulRisk * (isDef ? 1.4 : 0.75) * dt
      );
    } else {
      f.stamina = Math.min(f.maxStamina, f.stamina + 9.5 * dt);
      f.foulMeter = Math.max(0, f.foulMeter - 22 * dt);
    }
  }

  // Wrist control layer
  const hand1 =
    (st.p1.stats.pronation * 0.45 +
      st.p1.stats.cupping * 0.35 +
      st.p1.stats.rising * 0.2) *
    (st.p1.pulling ? 1 : 0.55);
  const hand2 =
    (st.p2.stats.pronation * 0.45 +
      st.p2.stats.cupping * 0.35 +
      st.p2.stats.rising * 0.2) *
    (st.p2.pulling ? 1 : 0.55);
  st.wristControl = Math.max(
    -100,
    Math.min(
      100,
      st.wristControl + ((hand1 - hand2) / Math.max(15, hand1 + hand2)) * 120 * dt
    )
  );

  const calcF = (f, side) => {
    const mv = MOVES[f.activeMove] || MOVES.postingTopRoll;
    let force = computeMoveForce(f.stats, f.activeMove);
    force *= 0.4 + 0.6 * (f.stamina / 100);
    if (st.counterStatus === side) force *= 1.24;
    else if (st.counterStatus !== 'neutral') force *= 0.82;
    const cracked =
      (side === 'p1' && st.wristControl <= -55) ||
      (side === 'p2' && st.wristControl >= 55);
    if (cracked && f.activeMove !== 'flopWristPress') {
      force *= f.activeMove === 'kingsMove' ? 0.92 : 0.72;
    }
    if (st.strapActive) force *= mv.strapBonus;
    force *= f.pulling ? 1.0 : 0.46;
    if (f.surgeActive > 0) force *= 1.44;
    return Math.round(force * 10) / 10;
  };

  st.p1.currentForceKg = calcF(st.p1, 'p1');
  st.p2.currentForceKg = calcF(st.p2, 'p2');

  const net = st.p1.currentForceKg - st.p2.currentForceKg;
  const total = Math.max(20, st.p1.currentForceKg + st.p2.currentForceKg);
  const accel = (net / total) * 3.1;
  st.armVelocity = st.armVelocity * Math.pow(0.08, dt) + accel * dt * 2.6;
  st.armAngle = Math.max(-1, Math.min(1, st.armAngle + st.armVelocity * dt));

  if (st.armAngle >= 0.99 || st.armAngle <= -0.99) {
    const roundWin = st.armAngle >= 0.99 ? 'p1' : 'p2';
    if (roundWin === 'p1') st.p1.roundsWon += 1;
    else st.p2.roundsWon += 1;
    st.p1.pulling = false;
    st.p2.pulling = false;
    st.cameraShake = 0.65;

    if (st.p1.roundsWon >= 2 || st.p2.roundsWon >= 2) {
      st.phase = 'matchEnd';
      st.winner = st.p1.roundsWon >= 2 ? 'p1' : 'p2';
      st.bannerText = `${st[st.winner].name} WINS!`;
      st.bannerSub = `FINAL ${st.p1.roundsWon} – ${st.p2.roundsWon}`;
      st.bannerTimer = 99;
    } else {
      st.phase = 'roundEnd';
      room.roundResetTimer = 2.4;
      st.bannerText = `${st[roundWin].name} TAKES ROUND ${st.roundNumber}!`;
      st.bannerSub = `Next round starting...`;
      st.bannerTimer = 2.4;
    }
  }
}

function sendJson(ws, data) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(data));
  }
}

wss.on('connection', (ws) => {
  ws.roomCode = null;
  ws.side = null;

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'create_room') {
      const code = genCode();
      const ruleMode = msg.ruleMode === 'open' ? 'open' : 'equalized';
      const room = {
        code,
        ruleMode,
        p1Ws: ws,
        p2Ws: null,
        p1Payload: msg.fighter || {},
        p2Payload: null,
        state: null,
        roundResetTimer: 0,
      };
      rooms.set(code, room);
      ws.roomCode = code;
      ws.side = 'p1';
      sendJson(ws, { type: 'room_created', code, ruleMode });
    } else if (msg.type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room || room.p2Ws) {
        sendJson(ws, { type: 'error', message: 'Room not found or full.' });
        return;
      }
      room.p2Ws = ws;
      room.p2Payload = msg.fighter || {};
      ws.roomCode = code;
      ws.side = 'p2';
      room.state = createRoomState(room.ruleMode, room.p1Payload, room.p2Payload);
      sendJson(room.p1Ws, { type: 'match_start', side: 'p1', code, ruleMode: room.ruleMode });
      sendJson(room.p2Ws, { type: 'match_start', side: 'p2', code, ruleMode: room.ruleMode });
    } else if (msg.type === 'quick_match') {
      const ruleMode = msg.ruleMode === 'open' ? 'open' : 'equalized';
      const q = quickQueues[ruleMode];
      // Clean stale sockets
      while (q.length > 0 && q[0].ws.readyState !== 1) q.shift();

      if (q.length > 0) {
        const waiting = q.shift();
        const code = genCode();
        const room = {
          code,
          ruleMode,
          p1Ws: waiting.ws,
          p2Ws: ws,
          p1Payload: waiting.fighter,
          p2Payload: msg.fighter || {},
          state: createRoomState(ruleMode, waiting.fighter, msg.fighter || {}),
          roundResetTimer: 0,
        };
        rooms.set(code, room);
        waiting.ws.roomCode = code;
        waiting.ws.side = 'p1';
        ws.roomCode = code;
        ws.side = 'p2';
        sendJson(room.p1Ws, { type: 'match_start', side: 'p1', code, ruleMode });
        sendJson(room.p2Ws, { type: 'match_start', side: 'p2', code, ruleMode });
      } else {
        q.push({ ws, fighter: msg.fighter || {} });
        sendJson(ws, { type: 'queued', ruleMode });
      }
    } else if (msg.type === 'input' && ws.roomCode) {
      const room = rooms.get(ws.roomCode);
      if (!room || !room.state) return;
      const f = ws.side === 'p1' ? room.state.p1 : room.state.p2;
      if (msg.action === 'pull') {
        f.pulling = !!msg.value;
      } else if (msg.action === 'move' && MOVES[msg.moveId]) {
        f.activeMove = msg.moveId;
      } else if (msg.action === 'climb' && room.state.phase === 'setup') {
        const delta = (2.8 + f.stats.rising * 0.09) * (ws.side === 'p1' ? 1 : -1);
        room.state.wristControl = Math.max(
          -40,
          Math.min(40, room.state.wristControl + delta)
        );
      } else if (
        msg.action === 'surge' &&
        room.state.phase === 'pulling' &&
        f.surgeCooldown <= 0 &&
        f.stamina >= 12
      ) {
        f.surgeActive = 0.85;
        f.surgeCooldown = 4.2;
        f.stamina = Math.max(0, f.stamina - 14);
        f.foulMeter = Math.min(96, f.foulMeter + 12);
        room.state.cameraShake = 0.45;
      }
    }
  });

  ws.on('close', () => {
    for (const q of Object.values(quickQueues)) {
      const idx = q.findIndex((item) => item.ws === ws);
      if (idx !== -1) q.splice(idx, 1);
    }
    if (ws.roomCode) {
      const room = rooms.get(ws.roomCode);
      if (room) {
        const other = ws.side === 'p1' ? room.p2Ws : room.p1Ws;
        sendJson(other, { type: 'opponent_left' });
        rooms.delete(ws.roomCode);
      }
    }
  });
});

// 30Hz Authoritative Tick & Broadcast
setInterval(() => {
  const dt = 1 / 30;
  for (const room of rooms.values()) {
    if (!room.state) continue;
    stepRoom(room, dt);
    sendJson(room.p1Ws, { type: 'state', state: room.state });
    sendJson(room.p2Ws, { type: 'state', state: mirrorForP2(room.state) });
  }
}, 1000 / 30);

console.log(`IRON TABLE Online 1v1 WebSocket Server listening on ws://localhost:${PORT}`);
