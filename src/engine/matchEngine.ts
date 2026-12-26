import { MOVES } from '../data/moves';
import { soundEngine } from './soundEngine';
import {
  FighterAppearance,
  FighterLiveState,
  FighterStats,
  MatchLiveState,
  MatchMode,
  MoveId,
  MoveMasteryMap,
  OpponentProfile,
} from '../types';

export function computeBaseMoveForceKg(
  stats: FighterStats,
  moveId: MoveId
): number {
  const move = MOVES[moveId];
  let total = 0;
  for (const [key, weight] of Object.entries(move.statWeights)) {
    const statVal = stats[key as keyof FighterStats] ?? 20;
    total += statVal * (weight ?? 0);
  }
  return total;
}

export function getCounterRelation(
  m1: MoveId,
  m2: MoveId
): 'p1' | 'p2' | 'neutral' {
  const move1 = MOVES[m1];
  const move2 = MOVES[m2];
  const p1Counters = move1.counters.includes(m2);
  const p2Counters = move2.counters.includes(m1);
  if (p1Counters && !p2Counters) return 'p1';
  if (p2Counters && !p1Counters) return 'p2';
  return 'neutral';
}

export function createInitialMatchState(params: {
  mode: MatchMode;
  bestOf: 3 | 5;
  p1Name: string;
  p1Stats: FighterStats;
  p1Loadout: [MoveId, MoveId, MoveId, MoveId];
  p1TendonHealth: number;
  p1MoveMastery?: MoveMasteryMap;
  p1Fitness?: number;
  p1SkinTone?: string;
  p1ShirtColor?: string;
  p1WristbandColor?: string;
  p1Appearance?: FighterAppearance;
  opponent?: OpponentProfile;
  p2Stats?: FighterStats;
  p2Loadout?: [MoveId, MoveId, MoveId, MoveId];
  p2Appearance?: FighterAppearance;
}): MatchLiveState {
  const isAiOpp = (params.mode === 'career' || params.mode === 'tournament') && !!params.opponent;
  const p2Name =
    isAiOpp && params.opponent
      ? params.opponent.name
      : 'PLAYER 02';
  const p2Stats: FighterStats =
    isAiOpp && params.opponent
      ? { ...params.opponent.stats }
      : params.p2Stats ?? { ...params.p1Stats };
  const p2Loadout: [MoveId, MoveId, MoveId, MoveId] =
    isAiOpp && params.opponent
      ? [...params.opponent.loadout]
      : params.p2Loadout ?? [
          'postingTopRoll',
          'deepHook',
          'flopWristPress',
          'kingsMove',
        ];
  const p2Primary: MoveId =
    isAiOpp && params.opponent
      ? params.opponent.primaryMove
      : p2Loadout[0];

  const fitnessBonus = params.p1Fitness && params.p1Fitness >= 80 ? 8 : 0;
  const p1MaxStamina = Math.min(
    100,
    Math.round(68 + (params.p1TendonHealth / 100) * 28 + fitnessBonus)
  );

  return {
    mode: params.mode,
    bestOf: params.bestOf,
    roundNumber: 1,
    phase: 'setup',
    armAngle: 0,
    armVelocity: 0,
    wristControl: 0,
    setupTimer: 2.5,
    strapActive: false,
    slipMeter: 0,
    readyTimer: 1.5 + Math.random() * 0.9,
    bannerText: 'GRIP SETUP — FIGHT FOR HEIGHT!',
    bannerSub: 'Tap SPACE (or CLIMB!) to win knuckle height before Ready-Go!',
    bannerTimer: 2.5,
    counterStatus: getCounterRelation(params.p1Loadout[0], p2Primary),
    winner: null,
    lastEvent: 'Fighting for knuckle height in the setup...',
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
    p1: {
      name: params.p1Name,
      stats: { ...params.p1Stats },
      loadout: [...params.p1Loadout],
      activeMove: params.p1Loadout[0],
      moveMastery: params.p1MoveMastery,
      stamina: p1MaxStamina,
      maxStamina: p1MaxStamina,
      foulMeter: 0,
      fouls: 0,
      surgeCooldown: 0,
      surgeActive: 0,
      pulling: false,
      currentForceKg: 0,
      roundsWon: 0,
      skinTone: params.p1SkinTone ?? '#d9a47e',
      shirtColor: params.p1ShirtColor ?? '#1d4ed8',
      wristbandColor: params.p1WristbandColor ?? '#0077ff',
      appearance: params.p1Appearance,
    },
    p2: {
      name: p2Name,
      stats: p2Stats,
      loadout: p2Loadout,
      activeMove: p2Primary,
      stamina: 100,
      maxStamina: 100,
      foulMeter: 0,
      fouls: 0,
      surgeCooldown: 0,
      surgeActive: 0,
      pulling: false,
      currentForceKg: 0,
      roundsWon: 0,
      skinTone: params.opponent?.skinTone ?? '#c88e68',
      shirtColor: params.opponent?.shirtColor ?? '#991b1b',
      appearance: params.opponent?.appearance ?? params.p2Appearance,
    },
  };
}

export interface AIControllerMemory {
  nextDecisionTimer: number;
  goReactionTimer: number;
}

export function stepMatchPhysics(
  state: MatchLiveState,
  dt: number,
  p1TendonHealth: number,
  opponent: OpponentProfile | undefined,
  aiMem: AIControllerMemory
): MatchLiveState {
  const clampedDt = Math.min(dt, 0.05);
  const next: MatchLiveState = {
    ...state,
    p1: { ...state.p1 },
    p2: { ...state.p2 },
    telemetry: {
      ...state.telemetry,
      movesUsed: { ...state.telemetry.movesUsed },
    },
  };

  if (next.bannerTimer > 0) {
    next.bannerTimer = Math.max(0, next.bannerTimer - clampedDt);
  }
  next.cameraShake = Math.max(0, next.cameraShake - clampedDt * 2.8);

  if (next.phase === 'roundEnd' || next.phase === 'matchEnd') {
    return next;
  }

  // SETUP PHASE — 2.5s Grip Fight for Knuckle Height (uses Rising stat)
  if (next.phase === 'setup') {
    next.setupTimer -= clampedDt;
    // AI fights for height based on its Rising stat & aggression
    if ((next.mode === 'career' || next.mode === 'tournament') && opponent) {
      const aiRisePull =
        (next.p2.stats.rising / 30) * (10 + opponent.aiAggression * 14);
      next.wristControl = Math.max(
        -40,
        Math.min(40, next.wristControl - aiRisePull * clampedDt)
      );
    }

    if (next.setupTimer <= 0) {
      next.phase = 'ready';
      next.p1.pulling = false;
      next.p2.pulling = false;
      next.readyTimer = 1.3 + Math.random() * 0.9;
      next.bannerText = "DON'T MOVE — READY...";
      next.bannerSub =
        next.wristControl > 8
          ? `You won the Setup (+${Math.round(next.wristControl)} Wrist)! Wait for GO!`
          : next.wristControl < -8
          ? `Opponent took High Hand (${Math.round(next.wristControl)} Wrist)! Wait for GO!`
          : 'Even Grip! Wait for GO! (Pulling early = False Start)';
      next.bannerTimer = 1.6;
      next.lastEvent = 'Referee locked the grip. Hands still!';
      soundEngine.playReadyBeep();
    }
    return next;
  }

  // READY PHASE — countdown to GO!
  if (next.phase === 'ready') {
    next.readyTimer -= clampedDt;
    // Check false starts
    if (next.p1.pulling && next.readyTimer > 0.12) {
      return applyFoul(next, 'p1', 'FALSE START FOUL!');
    }
    if (next.mode === 'versus' && next.p2.pulling && next.readyTimer > 0.12) {
      return applyFoul(next, 'p2', 'P2 FALSE START FOUL!');
    }

    if (next.readyTimer <= 0) {
      next.phase = 'pulling';
      next.bannerText = 'GO!!';
      next.bannerSub = '';
      next.bannerTimer = 0.35;
      next.lastEvent = 'Referee: READY... GO!';
      soundEngine.playGoWhistle();
      aiMem.goReactionTimer =
        0.15 + (1 - (opponent?.aiAggression ?? 0.6)) * 0.35;
      aiMem.nextDecisionTimer = 0.9;
    }
    return next;
  }

  // AI DECISION LOGIC (Career & Tournament modes)
  if ((next.mode === 'career' || next.mode === 'tournament') && opponent) {
    if (aiMem.goReactionTimer > 0) {
      aiMem.goReactionTimer -= clampedDt;
      next.p2.pulling = false;
    } else {
      // Pull unless critically low stamina or about to foul
      const dangerFoul = next.p2.foulMeter > 84;
      const gassed = next.p2.stamina < 10;
      next.p2.pulling = !dangerFoul && !gassed;

      aiMem.nextDecisionTimer -= clampedDt;
      if (aiMem.nextDecisionTimer <= 0) {
        aiMem.nextDecisionTimer =
          0.95 + (1 - opponent.aiCounterSkill) * 1.4 + Math.random() * 0.6;

        // Consider switching move to counter P1
        if (Math.random() < opponent.aiCounterSkill) {
          const counteringMove = next.p2.loadout.find((m) =>
            MOVES[m].counters.includes(next.p1.activeMove)
          );
          if (counteringMove && counteringMove !== next.p2.activeMove) {
            next.p2.activeMove = counteringMove;
            next.lastEvent = `${next.p2.name} switched to ${MOVES[counteringMove].shortName}!`;
          } else if (next.armAngle > 0.45 && next.p2.loadout.includes('kingsMove')) {
            next.p2.activeMove = 'kingsMove';
            next.lastEvent = `${next.p2.name} dropped into a King's Move!`;
          } else if (next.armAngle < -0.35 && next.p2.loadout.includes('flopWristPress')) {
            next.p2.activeMove = 'flopWristPress';
            next.lastEvent = `${next.p2.name} committed to a Flop-Wrist Press!`;
          }
        }

        // Consider Surge
        if (
          next.p2.surgeCooldown <= 0 &&
          next.p2.stamina > 24 &&
          next.p2.foulMeter < 68 &&
          (next.armAngle > 0.35 ||
            next.armAngle < -0.35 ||
            Math.random() < opponent.aiAggression * 0.45)
        ) {
          next.p2.surgeActive = 0.85;
          next.p2.surgeCooldown = 4.4;
          next.p2.stamina = Math.max(0, next.p2.stamina - 13);
          next.cameraShake = Math.max(next.cameraShake, 0.35);
          next.lastEvent = `${next.p2.name} hits a SURGE!`;
        }
      }
    }
  }

  // UPDATE COOLDOWNS & SURGES
  const updateFighterTimers = (f: FighterLiveState, isDefender: boolean) => {
    const move = MOVES[f.activeMove];
    f.surgeCooldown = Math.max(0, f.surgeCooldown - clampedDt);
    f.surgeActive = Math.max(0, f.surgeActive - clampedDt);
    f.climbCooldown = Math.max(0, (f.climbCooldown ?? 0) - clampedDt);
    f.slipCooldown = Math.max(0, (f.slipCooldown ?? 0) - clampedDt);
    f.commitCooldown = Math.max(0, (f.commitCooldown ?? 0) - clampedDt);
    f.commitActive = Math.max(0, (f.commitActive ?? 0) - clampedDt);

    if (f.pulling) {
      const masteryLvl = f.moveMastery?.[f.activeMove]?.level ?? 1;
      const masteryEff = 1 - (masteryLvl - 1) * 0.05; // up to -20% stamina drain at 5★!
      const surgeDrain = f.surgeActive > 0 ? 1.55 : 1.0;
      const buildStamMult = f.appearance?.build === 'lean' ? 0.94 : 1.0;
      const drainRate = 7.8 * move.staminaDrain * surgeDrain * masteryEff * buildStamMult;
      f.stamina = Math.max(0, f.stamina - drainRate * clampedDt);

      // Elbow foul accumulation (especially high on King's Move, Surges, or Shoulder Commit)
      const buildFoulMult = f.appearance?.build === 'stocky' ? 0.9 : 1.0;
      const commitFoul = (f.commitActive ?? 0) > 0 ? 18 : 0;
      const foulBuild =
        ((f.surgeActive > 0 ? 14 : 3.2) + commitFoul) *
        move.foulRisk *
        buildFoulMult *
        (isDefender ? 1.45 : 0.75);
      f.foulMeter = Math.min(100, f.foulMeter + foulBuild * clampedDt);
    } else {
      // Resting/holding recovers stamina and drops elbow foul tension
      f.stamina = Math.min(f.maxStamina, f.stamina + 9.5 * clampedDt);
      f.foulMeter = Math.max(0, f.foulMeter - 22 * clampedDt);
    }
  };

  updateFighterTimers(next.p1, next.armAngle < -0.25);
  updateFighterTimers(next.p2, next.armAngle > 0.25);

  // CHECK ELBOW FOULS
  if (next.p1.foulMeter >= 100) {
    return applyFoul(next, 'p1', 'ELBOW FOUL (P1)!');
  }
  if (next.p2.foulMeter >= 100) {
    return applyFoul(next, 'p2', `ELBOW FOUL (${next.p2.name})!`);
  }

  // COUNTER CALCULATION
  next.counterStatus = getCounterRelation(
    next.p1.activeMove,
    next.p2.activeMove
  );

  // === LAYER 1: HAND / WRIST CONTROL BATTLE (-100 to +100) ===
  const calcHandTorque = (f: FighterLiveState, side: 'p1' | 'p2') => {
    const baseHand =
      f.stats.pronation * 0.45 +
      f.stats.cupping * 0.35 +
      f.stats.rising * 0.2;
    let moveHandMult = 1.0;
    if (f.activeMove === 'postingTopRoll' || f.activeMove === 'lowHandTopRoll') {
      moveHandMult = 1.2;
    } else if (f.activeMove === 'deepHook') {
      moveHandMult = 1.15;
    } else if (f.activeMove === 'flopWristPress') {
      moveHandMult = 0.52; // intentionally sacrifices wrist to press!
    }
    const effort = f.pulling ? 1.0 : 0.55;
    const counterBoost =
      next.counterStatus === side
        ? 1.18
        : next.counterStatus !== 'neutral'
        ? 0.86
        : 1.0;
    const staminaScale = 0.5 + 0.5 * (f.stamina / 100);
    return baseHand * moveHandMult * effort * counterBoost * staminaScale;
  };

  const p1Hand = calcHandTorque(next.p1, 'p1');
  const p2Hand = calcHandTorque(next.p2, 'p2');
  const handDiff = (p1Hand - p2Hand) / Math.max(15, p1Hand + p2Hand);
  next.wristControl = Math.max(
    -100,
    Math.min(100, next.wristControl + handDiff * 125 * clampedDt)
  );

  // === LAYER 2: ARM / CENTER PIN FORCE IN KGF ===
  const calcForce = (
    f: FighterLiveState,
    side: 'p1' | 'p2',
    tendonPct: number
  ) => {
    const move = MOVES[f.activeMove];
    let force = computeBaseMoveForceKg(f.stats, f.activeMove);

    // UFC-style Move Mastery Star bonus (+4% torque per star above 1★ -> up to +16% at 5★!)
    const masteryLvl = f.moveMastery?.[f.activeMove]?.level ?? 1;
    force *= 1 + (masteryLvl - 1) * 0.04;

    // Tendon health impact (career P1)
    const tendonMult = 0.78 + 0.22 * Math.min(1, tendonPct / 85);
    force *= tendonMult;

    // Stamina curve
    const staminaMult = 0.4 + 0.6 * (f.stamina / 100);
    force *= staminaMult;

    // Two-layer wrist-break penalty!
    // If your wrist is cracked back, you lose ~28% force UNLESS you switch to Flop-Wrist Press or King's Move!
    const wristCracked =
      (side === 'p1' && next.wristControl <= -55) ||
      (side === 'p2' && next.wristControl >= 55);
    if (wristCracked) {
      if (f.activeMove === 'flopWristPress') {
        force *= 1.04; // Flop-wrist bypasses wrist loss!
      } else if (f.activeMove === 'kingsMove') {
        force *= 0.92; // Open-arm bone lock resists wrist break
      } else {
        force *= 0.72; // Transmission broken!
      }
    }

    // Tactical counter multiplier
    if (next.counterStatus === side) force *= 1.24;
    else if (next.counterStatus !== 'neutral') force *= 0.82;

    // Strap bonus
    if (next.strapActive) force *= move.strapBonus;

    // Shoulder Commit micro-movement burst (+35% instant pin torque!)
    if ((f.commitActive ?? 0) > 0) force *= 1.35;

    // Defensive bone-lock bonus when close to own pin pad (e.g. King's Move!)
    const losingSide =
      (side === 'p1' && next.armAngle < -0.35) ||
      (side === 'p2' && next.armAngle > 0.35);
    if (losingSide) {
      force *= move.defenseBonus;
    }

    // Effort: pulling vs defensive hold
    if (f.pulling) {
      force *= 1.0;
    } else {
      force *= 0.46;
    }

    // Surge burst
    if (f.surgeActive > 0) {
      force *= 1.44;
    }

    return Math.round(force * 10) / 10;
  };

  next.p1.currentForceKg = calcForce(next.p1, 'p1', p1TendonHealth);
  next.p2.currentForceKg = calcForce(next.p2, 'p2', 100);

  // Record live broadcast telemetry
  next.telemetry.durationSec += clampedDt;
  next.telemetry.peakForceP1 = Math.max(next.telemetry.peakForceP1, next.p1.currentForceKg);
  next.telemetry.peakForceP2 = Math.max(next.telemetry.peakForceP2, next.p2.currentForceKg);
  next.telemetry.totalPullTicks += 1;
  if (next.wristControl > 0) next.telemetry.wristAdvantageTicks += 1;
  if (next.p1.pulling) {
    next.telemetry.movesUsed[next.p1.activeMove] =
      (next.telemetry.movesUsed[next.p1.activeMove] ?? 0) + clampedDt;
  }

  // SLIP-TO-STRAP CHECK (only when strap is not yet tied)
  if (!next.strapActive && Math.abs(next.armAngle) < 0.55) {
    const slipRate =
      (MOVES[next.p1.activeMove].slipFactor +
        MOVES[next.p2.activeMove].slipFactor) *
      (next.p1.pulling && next.p2.pulling ? 7.2 : 1.5);
    next.slipMeter = Math.min(100, next.slipMeter + slipRate * clampedDt);
    if (next.slipMeter >= 100) {
      next.strapActive = true;
      next.slipMeter = 0;
      next.armAngle = 0;
      next.armVelocity = 0;
      next.phase = 'ready';
      next.readyTimer = 1.6;
      next.bannerText = "SLIP OUT — REFEREE'S STRAP!";
      next.bannerSub =
        'Hands strapped tight! No more slips — Top Roll & Press gain strap torque.';
      next.bannerTimer = 2.0;
      next.lastEvent = "Hands slipped! Referee tied the strap.";
      soundEngine.playStrapSnap();
      return next;
    }
  } else if (!next.strapActive) {
    next.slipMeter = Math.max(0, next.slipMeter - 8 * clampedDt);
  }

  // ARM ANGULAR PHYSICS
  const netForceKg = next.p1.currentForceKg - next.p2.currentForceKg;
  const totalForce = Math.max(20, next.p1.currentForceKg + next.p2.currentForceKg);
  const normalizedAccel = (netForceKg / totalForce) * 3.1;

  // Damping simulates muscle/tendon resistance
  next.armVelocity = next.armVelocity * Math.pow(0.08, clampedDt) + normalizedAccel * clampedDt * 2.6;
  next.armVelocity = Math.max(-1.6, Math.min(1.6, next.armVelocity));
  next.armAngle = Math.max(-1, Math.min(1, next.armAngle + next.armVelocity * clampedDt));

  // Add subtle camera tension shake when near pin pads or surging
  if (next.p1.surgeActive > 0 || next.p2.surgeActive > 0) {
    next.cameraShake = Math.max(next.cameraShake, 0.25);
  } else if (Math.abs(next.armAngle) > 0.72) {
    next.cameraShake = Math.max(next.cameraShake, 0.12);
  }

  // CHECK PIN!
  if (next.armAngle >= 0.99) {
    return finishRound(next, 'p1', 'PIN! PAD TOUCH!');
  }
  if (next.armAngle <= -0.99) {
    return finishRound(next, 'p2', 'PINNED!');
  }

  return next;
}

function applyFoul(
  state: MatchLiveState,
  offender: 'p1' | 'p2',
  title: string
): MatchLiveState {
  soundEngine.playFoulBuzz();
  const f = offender === 'p1' ? state.p1 : state.p2;
  f.fouls += 1;
  f.foulMeter = 0;

  if (f.fouls >= 2) {
    const winner = offender === 'p1' ? 'p2' : 'p1';
    return finishRound(
      state,
      winner,
      `${title} (2nd Foul — Round Lost)`
    );
  }

  state.armAngle = 0;
  state.armVelocity = 0;
  state.phase = 'ready';
  state.readyTimer = 1.6;
  state.bannerText = `${title} (1/2)`;
  state.bannerSub = 'Warning! One more elbow/start foul loses the round.';
  state.bannerTimer = 1.8;
  state.lastEvent = `${f.name} committed Foul #1.`;
  state.cameraShake = 0.4;
  return state;
}

function finishRound(
  state: MatchLiveState,
  roundWinner: 'p1' | 'p2',
  reason: string
): MatchLiveState {
  soundEngine.playPinThud();
  const winsNeeded = Math.ceil(state.bestOf / 2);
  if (roundWinner === 'p1') state.p1.roundsWon += 1;
  else state.p2.roundsWon += 1;

  state.cameraShake = 0.65;
  state.p1.pulling = false;
  state.p2.pulling = false;

  if (state.p1.roundsWon >= winsNeeded || state.p2.roundsWon >= winsNeeded) {
    state.phase = 'matchEnd';
    state.winner = state.p1.roundsWon >= winsNeeded ? 'p1' : 'p2';
    state.bannerText =
      state.winner === 'p1' ? 'VICTORY!!' : `${state.p2.name} WINS`;
    state.bannerSub = `${reason} • Final Score ${state.p1.roundsWon} – ${state.p2.roundsWon}`;
    state.bannerTimer = 99;
    state.lastEvent = `Match finished: ${state.bannerText}`;
    return state;
  }

  state.phase = 'roundEnd';
  state.bannerText =
    roundWinner === 'p1' ? `ROUND ${state.roundNumber} WON!` : `ROUND ${state.roundNumber} LOST`;
  state.bannerSub = `${reason} • Score ${state.p1.roundsWon} – ${state.p2.roundsWon}`;
  state.bannerTimer = 99;
  state.lastEvent = `${reason} (${state.p1.roundsWon}-${state.p2.roundsWon})`;
  return state;
}

export function startNextRound(state: MatchLiveState): MatchLiveState {
  // Carry over forearm pump/fatigue between rounds
  const p1NextMax = Math.max(62, Math.round(state.p1.maxStamina - 6));
  const p2NextMax = Math.max(62, Math.round(state.p2.maxStamina - 6));

  return {
    ...state,
    roundNumber: state.roundNumber + 1,
    phase: 'setup',
    armAngle: 0,
    armVelocity: 0,
    wristControl: 0,
    setupTimer: 2.5,
    strapActive: false,
    slipMeter: 0,
    readyTimer: 1.4 + Math.random() * 0.9,
    bannerText: `ROUND ${state.roundNumber + 1} — GRIP SETUP!`,
    bannerSub: 'Tap SPACE to fight for knuckle height before Ready-Go!',
    bannerTimer: 2.5,
    p1: {
      ...state.p1,
      maxStamina: p1NextMax,
      stamina: p1NextMax,
      foulMeter: 0,
      fouls: 0,
      surgeCooldown: 0,
      surgeActive: 0,
      pulling: false,
      currentForceKg: 0,
    },
    p2: {
      ...state.p2,
      maxStamina: p2NextMax,
      stamina: p2NextMax,
      foulMeter: 0,
      fouls: 0,
      surgeCooldown: 0,
      surgeActive: 0,
      pulling: false,
      currentForceKg: 0,
    },
  };
}

export function triggerSurge(
  state: MatchLiveState,
  side: 'p1' | 'p2'
): MatchLiveState {
  if (state.phase !== 'pulling') return state;
  const f = side === 'p1' ? state.p1 : state.p2;
  if (f.surgeCooldown > 0 || f.stamina < 12) return state;

  const updated: MatchLiveState = {
    ...state,
    p1: { ...state.p1 },
    p2: { ...state.p2 },
  };
  const target = side === 'p1' ? updated.p1 : updated.p2;
  target.surgeActive = 0.85;
  target.surgeCooldown = 4.2;
  target.stamina = Math.max(0, target.stamina - 14);
  target.foulMeter = Math.min(96, target.foulMeter + 12);
  updated.cameraShake = Math.max(updated.cameraShake, 0.45);
  updated.lastEvent = `${target.name} unleashed a SURGE!`;
  updated.telemetry = {
    ...updated.telemetry,
    surgesP1: updated.telemetry.surgesP1 + (side === 'p1' ? 1 : 0),
    surgesP2: updated.telemetry.surgesP2 + (side === 'p2' ? 1 : 0),
  };
  soundEngine.playSurge();
  return updated;
}

export function applyGripClimb(
  state: MatchLiveState,
  side: 'p1' | 'p2'
): MatchLiveState {
  if (state.phase !== 'setup') return state;
  const rising = side === 'p1' ? state.p1.stats.rising : state.p2.stats.rising;
  const buildMult =
    (side === 'p1' ? state.p1 : state.p2).appearance?.build === 'tallLanky'
      ? 1.08
      : 1.0;
  const delta = (2.8 + rising * 0.09) * buildMult * (side === 'p1' ? 1 : -1);
  soundEngine.playGripClimb();
  return {
    ...state,
    wristControl: Math.max(-40, Math.min(40, state.wristControl + delta)),
  };
}

/** [Q] Mid-Pull Re-Grip Climb: steals +15 Wrist Control to recover height */
export function triggerReGripClimb(
  state: MatchLiveState,
  side: 'p1' | 'p2'
): MatchLiveState {
  if (state.phase !== 'pulling') return state;
  const f = side === 'p1' ? state.p1 : state.p2;
  if ((f.climbCooldown ?? 0) > 0 || f.stamina < 8) return state;

  const updated: MatchLiveState = {
    ...state,
    p1: { ...state.p1 },
    p2: { ...state.p2 },
  };
  const target = side === 'p1' ? updated.p1 : updated.p2;
  const buildBonus = target.appearance?.build === 'tallLanky' ? 1.12 : 1.0;
  const gain = Math.round((13 + target.stats.rising * 0.08) * buildBonus);
  target.climbCooldown = 3.2;
  target.stamina = Math.max(0, target.stamina - 8);
  updated.wristControl = Math.max(
    -100,
    Math.min(100, updated.wristControl + gain * (side === 'p1' ? 1 : -1))
  );
  updated.lastEvent = `${target.name} RE-GRIP CLIMBED (+${gain} WRIST)!`;
  soundEngine.playGripClimb();
  return updated;
}

/** [E] Intentional Slip: deliberately opens fingers to escape a bad hook into the Strap! */
export function triggerIntentionalSlip(
  state: MatchLiveState,
  side: 'p1' | 'p2'
): MatchLiveState {
  if (state.phase !== 'pulling' || state.strapActive) return state;
  const f = side === 'p1' ? state.p1 : state.p2;
  if ((f.slipCooldown ?? 0) > 0 || f.stamina < 7) return state;

  const updated: MatchLiveState = {
    ...state,
    p1: { ...state.p1 },
    p2: { ...state.p2 },
  };
  const target = side === 'p1' ? updated.p1 : updated.p2;
  target.slipCooldown = 3.5;
  target.stamina = Math.max(0, target.stamina - 7);
  updated.slipMeter = Math.min(100, updated.slipMeter + 52);
  updated.lastEvent = `${target.name} went for an INTENTIONAL SLIP!`;
  soundEngine.playGripClimb();
  return updated;
}

/** [SHIFT] Shoulder Commit: dives shoulder behind hand for +35% pin torque (high foul risk!) */
export function triggerShoulderCommit(
  state: MatchLiveState,
  side: 'p1' | 'p2'
): MatchLiveState {
  if (state.phase !== 'pulling') return state;
  const f = side === 'p1' ? state.p1 : state.p2;
  if ((f.commitCooldown ?? 0) > 0 || f.stamina < 14) return state;

  const updated: MatchLiveState = {
    ...state,
    p1: { ...state.p1 },
    p2: { ...state.p2 },
  };
  const target = side === 'p1' ? updated.p1 : updated.p2;
  target.commitActive = 1.1;
  target.commitCooldown = 5.0;
  target.stamina = Math.max(0, target.stamina - 14);
  target.foulMeter = Math.min(95, target.foulMeter + 16);
  updated.cameraShake = Math.max(updated.cameraShake, 0.38);
  updated.lastEvent = `${target.name} COMMITTED THE SHOULDER (+35% PIN POWER)!`;
  soundEngine.playSurge();
  return updated;
}
