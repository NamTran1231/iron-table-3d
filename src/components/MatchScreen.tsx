import React, { useEffect, useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { MOVES } from '../data/moves';
import {
  AIControllerMemory,
  applyGripClimb,
  createInitialMatchState,
  startNextRound,
  stepMatchPhysics,
  triggerIntentionalSlip,
  triggerReGripClimb,
  triggerShoulderCommit,
  triggerSurge,
} from '../engine/matchEngine';
import { soundEngine } from '../engine/soundEngine';
import { sanitizeFighterStats } from '../utils/saveIntegrity';
import {
  MatchLiveState,
  MatchMode,
  MatchTelemetry,
  MoveId,
  OpponentProfile,
  PlayerProgress,
} from '../types';
import { Arena3D } from './Arena3D';
import { MoveWheel } from './MoveWheel';
import { OnlineSession } from './OnlineLobbyScreen';

interface MatchScreenProps {
  mode: MatchMode;
  progress: PlayerProgress;
  opponent?: OpponentProfile;
  customFighterUrl?: string | null;
  onlineSession?: OnlineSession | null;
  onMatchFinish: (
    won: boolean,
    opponent: OpponentProfile | undefined,
    telemetry: MatchTelemetry,
    scoreText: string
  ) => void;
  onExit: () => void;
}

const SegmentedMeter: React.FC<{
  value: number;
  variant: 'on-blue' | 'on-red' | 'on-warn';
}> = ({ value, variant }) => {
  const filled = Math.round((Math.max(0, Math.min(100, value)) / 100) * 10);
  return (
    <div className="seg-blocks">
      {Array.from({ length: 10 }).map((_, idx) => (
        <div
          key={idx}
          className={`seg-block ${idx < filled ? variant : ''}`}
        />
      ))}
    </div>
  );
};

const EQUALIZED_ONLINE_STATS = {
  pronation: 45,
  cupping: 45,
  rising: 45,
  backPressure: 45,
  sidePressure: 45,
  press: 45,
};

function mirrorStateForGuest(st: MatchLiveState): MatchLiveState {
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
    winner: st.winner === 'p1' ? 'p2' : st.winner === 'p2' ? 'p1' : null,
    p1: st.p2,
    p2: st.p1,
  };
}

export const MatchScreen: React.FC<MatchScreenProps> = ({
  mode,
  progress,
  opponent,
  customFighterUrl,
  onlineSession,
  onMatchFinish,
  onExit,
}) => {
  const isOnlineEqualized =
    mode === 'online' && onlineSession?.ruleMode === 'equalized';

  const initialState = createInitialMatchState({
    mode,
    bestOf:
      (mode === 'career' || mode === 'tournament') && opponent
        ? opponent.bestOf
        : 3,
    p1Name: mode === 'versus' ? 'PLAYER 01' : progress.fighter.name,
    p1Stats: isOnlineEqualized
      ? { ...EQUALIZED_ONLINE_STATS }
      : sanitizeFighterStats(progress.stats),
    p1Loadout: progress.loadout,
    p1TendonHealth: mode === 'versus' || mode === 'online' ? 100 : progress.tendonHealth,
    p1MoveMastery: progress.moveMastery,
    p1Fitness: progress.fitness,
    p1SkinTone: progress.fighter.skinTone,
    p1ShirtColor: progress.fighter.shirtColor,
    p1WristbandColor: progress.fighter.wristbandColor,
    p1Appearance: progress.fighter.appearance,
    opponent,
    p2Stats:
      mode === 'online' && onlineSession
        ? isOnlineEqualized
          ? { ...EQUALIZED_ONLINE_STATS }
          : sanitizeFighterStats(onlineSession.remoteFighter.stats, 45)
        : undefined,
    p2Loadout:
      mode === 'online' && onlineSession
        ? onlineSession.remoteFighter.loadout
        : undefined,
    p2Appearance:
      mode === 'online' && onlineSession
        ? onlineSession.remoteFighter.appearance
        : undefined,
  });

  if (mode === 'online' && onlineSession) {
    initialState.p2.name = onlineSession.remoteFighter.name;
    initialState.p2.skinTone = onlineSession.remoteFighter.skinTone;
    initialState.p2.shirtColor = onlineSession.remoteFighter.shirtColor;
    initialState.p2.appearance = onlineSession.remoteFighter.appearance;
  }

  const matchRef = useRef<MatchLiveState>(initialState);
  const aiMemRef = useRef<AIControllerMemory>({
    nextDecisionTimer: 1.0,
    goReactionTimer: 0.25,
  });
  const finishReportedRef = useRef(false);

  const [hud, setHud] = useState<MatchLiveState>(initialState);
  const [cameraMode, setCameraMode] = useState<'pov' | 'broadcast'>('pov');

  // Online P2P WebRTC DataChannel Listener
  useEffect(() => {
    if (mode !== 'online' || !onlineSession) return;
    const { conn, isHost } = onlineSession;

    let lastRemoteClimbMs = 0;

    const onData = (raw: unknown) => {
      const msg = raw as {
        type?: string;
        action?: string;
        value?: boolean;
        moveId?: MoveId;
        state?: MatchLiveState;
      };
      if (!msg?.type) return;

      if (isHost && msg.type === 'input') {
        const st = matchRef.current;
        const nowMs = performance.now();
        if (msg.action === 'pull') st.p2.pulling = !!msg.value;
        else if (msg.action === 'move' && msg.moveId && MOVES[msg.moveId]) {
          st.p2.activeMove = msg.moveId;
        } else if (msg.action === 'climb') {
          // Anti-macro rate limit: max ~11 climbs/sec
          if (nowMs - lastRemoteClimbMs >= 90) {
            lastRemoteClimbMs = nowMs;
            matchRef.current = applyGripClimb(st, 'p2');
          }
        } else if (msg.action === 'surge') matchRef.current = triggerSurge(st, 'p2');
        else if (msg.action === 'regrip') matchRef.current = triggerReGripClimb(st, 'p2');
        else if (msg.action === 'slip') matchRef.current = triggerIntentionalSlip(st, 'p2');
        else if (msg.action === 'commit') matchRef.current = triggerShoulderCommit(st, 'p2');
      } else if (!isHost && msg.type === 'state' && msg.state) {
        matchRef.current = msg.state;
        setHud({ ...msg.state, p1: { ...msg.state.p1 }, p2: { ...msg.state.p2 } });
      }
    };

    const onClose = () => {
      matchRef.current.phase = 'matchEnd';
      matchRef.current.bannerText = 'OPPONENT DISCONNECTED';
      matchRef.current.bannerSub = 'P2P connection closed.';
      matchRef.current.bannerTimer = 99;
      setHud({ ...matchRef.current });
    };

    conn.on('data', onData);
    conn.on('close', onClose);
    return () => {
      conn.off('data', onData);
      conn.off('close', onClose);
    };
  }, [mode, onlineSession]);

  useEffect(() => {
    // Guest receives mirrored state from Host; Host + offline modes run local physics
    if (mode === 'online' && onlineSession && !onlineSession.isHost) return;
    let lastTs = performance.now();
    let hudTimer = 0;
    let netTimer = 0;
    let rafId = 0;

    const loop = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      const updated = stepMatchPhysics(
        matchRef.current,
        dt,
        mode === 'versus' || mode === 'online' ? 100 : progress.tendonHealth,
        opponent,
        aiMemRef.current
      );
      matchRef.current = updated;

      if (
        updated.phase === 'matchEnd' &&
        updated.winner &&
        !finishReportedRef.current
      ) {
        finishReportedRef.current = true;
        if (mode === 'career' || mode === 'tournament') {
          onMatchFinish(
            updated.winner === 'p1',
            opponent,
            updated.telemetry,
            `${updated.p1.roundsWon} – ${updated.p2.roundsWon}`
          );
        }
      }

      // Host broadcasts mirrored state to Guest over WebRTC at ~25Hz
      if (mode === 'online' && onlineSession?.isHost && onlineSession.conn.open) {
        netTimer += dt;
        if (netTimer >= 0.04) {
          netTimer = 0;
          onlineSession.conn.send({
            type: 'state',
            state: mirrorStateForGuest(updated),
          });
        }
      }

      hudTimer += dt;
      if (hudTimer >= 0.04) {
        hudTimer = 0;
        setHud({ ...updated, p1: { ...updated.p1 }, p2: { ...updated.p2 } });
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [mode, opponent, onlineSession, progress.tendonHealth, onMatchFinish]);

  const sendOnlineInput = (payload: object) => {
    if (
      mode === 'online' &&
      onlineSession &&
      !onlineSession.isHost &&
      onlineSession.conn.open
    ) {
      onlineSession.conn.send({ type: 'input', ...payload });
    }
  };

  const isOnlineGuest = mode === 'online' && !!onlineSession && !onlineSession.isHost;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const st = matchRef.current;

      if (e.code === 'Space') {
        e.preventDefault();
        if (isOnlineGuest) {
          if (st.phase === 'setup') sendOnlineInput({ action: 'climb' });
          else sendOnlineInput({ action: 'pull', value: true });
          return;
        }
        if (st.phase === 'setup') {
          matchRef.current = applyGripClimb(st, 'p1');
        } else {
          st.p1.pulling = true;
        }
      } else if (e.code === 'KeyE') {
        if (isOnlineGuest) {
          sendOnlineInput({ action: 'surge' });
          soundEngine.playSurge();
        } else {
          matchRef.current = triggerSurge(st, 'p1');
        }
      } else if (e.code === 'KeyQ') {
        if (isOnlineGuest) {
          sendOnlineInput({ action: 'regrip' });
          soundEngine.playGripClimb();
        } else {
          matchRef.current = triggerReGripClimb(st, 'p1');
        }
      } else if (e.code === 'KeyR') {
        if (isOnlineGuest) {
          sendOnlineInput({ action: 'slip' });
          soundEngine.playGripClimb();
        } else {
          matchRef.current = triggerIntentionalSlip(st, 'p1');
        }
      } else if (e.code === 'ShiftLeft') {
        if (isOnlineGuest) {
          sendOnlineInput({ action: 'commit' });
          soundEngine.playSurge();
        } else {
          matchRef.current = triggerShoulderCommit(st, 'p1');
        }
      } else if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        const idx = Number(e.key) - 1;
        const moveId = st.p1.loadout[idx];
        if (isOnlineGuest) {
          sendOnlineInput({ action: 'move', moveId });
        } else {
          st.p1.activeMove = moveId;
        }
        soundEngine.playMoveSwitch();
      }

      if (st.mode === 'versus') {
        if (e.code === 'Enter') {
          e.preventDefault();
          if (st.phase === 'setup') {
            matchRef.current = applyGripClimb(st, 'p2');
          } else {
            st.p2.pulling = true;
          }
        } else if (e.code === 'ShiftRight') {
          matchRef.current = triggerSurge(st, 'p2');
        } else if (e.key === '7') {
          st.p2.activeMove = st.p2.loadout[0];
          soundEngine.playMoveSwitch();
        } else if (e.key === '8') {
          st.p2.activeMove = st.p2.loadout[1];
          soundEngine.playMoveSwitch();
        } else if (e.key === '9') {
          st.p2.activeMove = st.p2.loadout[2];
          soundEngine.playMoveSwitch();
        } else if (e.key === '0') {
          st.p2.activeMove = st.p2.loadout[3];
          soundEngine.playMoveSwitch();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const st = matchRef.current;
      if (e.code === 'Space') {
        if (isOnlineGuest) sendOnlineInput({ action: 'pull', value: false });
        else st.p1.pulling = false;
      }
      if (st.mode === 'versus' && e.code === 'Enter') st.p2.pulling = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const handleSelectMove = (side: 'p1' | 'p2', moveId: MoveId) => {
    if (isOnlineGuest && side === 'p1') {
      sendOnlineInput({ action: 'move', moveId });
      soundEngine.playMoveSwitch();
      return;
    }
    matchRef.current[side].activeMove = moveId;
    soundEngine.playMoveSwitch();
    setHud({
      ...matchRef.current,
      p1: { ...matchRef.current.p1 },
      p2: { ...matchRef.current.p2 },
    });
  };

  const handleSetPulling = (side: 'p1' | 'p2', pulling: boolean) => {
    if (isOnlineGuest && side === 'p1') {
      if (pulling && matchRef.current.phase === 'setup') {
        sendOnlineInput({ action: 'climb' });
      } else {
        sendOnlineInput({ action: 'pull', value: pulling });
      }
      return;
    }
    if (pulling && matchRef.current.phase === 'setup') {
      matchRef.current = applyGripClimb(matchRef.current, side);
      return;
    }
    matchRef.current[side].pulling = pulling;
  };

  const handleSurge = (side: 'p1' | 'p2') => {
    if (isOnlineGuest && side === 'p1') {
      sendOnlineInput({ action: 'surge' });
      soundEngine.playSurge();
      return;
    }
    matchRef.current = triggerSurge(matchRef.current, side);
  };

  const handleNextRound = () => {
    matchRef.current = startNextRound(matchRef.current);
    setHud({ ...matchRef.current });
  };

  const handleRematch = () => {
    finishReportedRef.current = false;
    const fresh = createInitialMatchState({
      mode,
      bestOf: mode === 'career' && opponent ? opponent.bestOf : 3,
      p1Name: mode === 'versus' ? 'PLAYER 01' : progress.name,
      p1Stats: progress.stats,
      p1Loadout: progress.loadout,
      p1TendonHealth: mode === 'versus' ? 100 : progress.tendonHealth,
      opponent,
    });
    matchRef.current = fresh;
    setHud(fresh);
  };

  const markerPercent = 50 + hud.armAngle * 46;

  return (
    <div className="arena-wrapper">
      <Arena3D
        matchRef={matchRef}
        cameraMode={cameraMode}
        customFighterUrl={customFighterUrl}
      />

      {/* High-Visibility UFC-Style Top Broadcast HUD */}
      <div className="hud-top-bar">
        {/* P1 Blue Corner Plate */}
        <div className="ufc-plate blue">
          <div className="ufc-header-strip">
            <div className="ufc-slashes" />
            <span className="ufc-name">{hud.p1.name}</span>
            <span className="ufc-stance-tag">
              {MOVES[hud.p1.activeMove].shortName}
            </span>
          </div>

          <div className="ufc-stamina-wrap">
            <div className="ufc-stamina-track">
              <div
                className="ufc-stamina-max"
                style={{ width: `${hud.p1.maxStamina}%` }}
              />
              <div
                className={`ufc-stamina-fill ${
                  hud.p1.stamina < 24 ? 'low' : ''
                }`}
                style={{ width: `${hud.p1.stamina}%` }}
              />
              <div className="ufc-stamina-label">
                <span>STAMINA</span>
                <span>{Math.round(hud.p1.stamina)}%</span>
              </div>
            </div>
            {(hud.p1.stamina < 30 || hud.p1.foulMeter > 65) && (
              <div className="ufc-warn-diamond">
                <span>!</span>
              </div>
            )}
          </div>

          <div className="ufc-sub-rows">
            <div className="ufc-sub-row">
              <span className="ufc-sub-label">WRIST</span>
              <div className="ufc-sub-track">
                <div
                  className="ufc-sub-fill"
                  style={{
                    width: `${Math.max(8, Math.min(100, 50 + hud.wristControl * 0.5))}%`,
                    background:
                      hud.wristControl <= -55 ? '#ff2200' : '#00e676',
                  }}
                />
              </div>
              {hud.wristControl <= -55 && (
                <span className="ufc-foul-badge" style={{ color: '#ff2200' }}>
                  CRACKED!
                </span>
              )}
            </div>
            <div className="ufc-sub-row">
              <span className="ufc-sub-label">ELBOW</span>
              <div className="ufc-sub-track">
                <div
                  className="ufc-sub-fill"
                  style={{
                    width: `${Math.max(6, 100 - hud.p1.foulMeter)}%`,
                    background:
                      hud.p1.foulMeter > 68 ? '#ff2200' : '#00e676',
                  }}
                />
              </div>
              <span className="ufc-foul-badge">
                {hud.p1.fouls}/2 FOUL
              </span>
            </div>
          </div>
        </div>

        {/* Center Broadcast Ticker (Score + Force) */}
        <div className="center-ticker">
          <div className="ticker-score-row">
            <span style={{ fontSize: 12, color: '#c8cdd6' }}>
              RND 0{hud.roundNumber} / 0{hud.bestOf}
            </span>
            <div className="ticker-score-num">
              <span style={{ color: '#3b82f6' }}>{hud.p1.roundsWon}</span>
              <span style={{ color: '#4b5563', fontSize: 18 }}>—</span>
              <span style={{ color: '#ff2200' }}>{hud.p2.roundsWon}</span>
            </div>
            <span style={{ fontSize: 12, textAlign: 'right', color: '#ffd400', fontWeight: 700 }}>
              {hud.phase === 'setup'
                ? `SETUP ${hud.setupTimer.toFixed(1)}S`
                : hud.strapActive
                ? 'STRAP LOCK'
                : `SLIP ${Math.round(hud.slipMeter)}%`}
            </span>
          </div>

          <div className="ticker-force-row">
            <div className="force-digits">
              <span style={{ color: '#60a5fa' }}>
                {hud.p1.currentForceKg.toFixed(1)} KGF
                {hud.counterStatus === 'p1' && (
                  <span style={{ color: '#00e676', marginLeft: 8 }}>▲ COUNTER</span>
                )}
              </span>
              <span style={{ color: '#f87171' }}>
                {hud.counterStatus === 'p2' && (
                  <span style={{ color: '#ff2200', marginRight: 8 }}>COUNTER ▲</span>
                )}
                {hud.p2.currentForceKg.toFixed(1)} KGF
              </span>
            </div>

            <div className="brutal-track">
              <div className="brutal-midline" />
              <div className="brutal-cursor" style={{ left: `${markerPercent}%` }} />
            </div>
          </div>

          {hud.strapActive && (
            <div className="strap-strip">REFEREE&apos;S STRAP TIED // NO SLIPS</div>
          )}
        </div>

        {/* P2 Red Corner Plate */}
        <div className="ufc-plate red">
          <div className="ufc-header-strip">
            <div className="ufc-slashes" />
            <span className="ufc-name">{hud.p2.name}</span>
            <span className="ufc-stance-tag">
              {MOVES[hud.p2.activeMove].shortName}
            </span>
          </div>

          <div className="ufc-stamina-wrap">
            <div className="ufc-stamina-track">
              <div
                className="ufc-stamina-max"
                style={{ width: `${hud.p2.maxStamina}%` }}
              />
              <div
                className={`ufc-stamina-fill ${
                  hud.p2.stamina < 24 ? 'low' : ''
                }`}
                style={{ width: `${hud.p2.stamina}%` }}
              />
              <div className="ufc-stamina-label">
                <span>STAMINA</span>
                <span>{Math.round(hud.p2.stamina)}%</span>
              </div>
            </div>
            {(hud.p2.stamina < 30 || hud.p2.foulMeter > 65) && (
              <div className="ufc-warn-diamond">
                <span>!</span>
              </div>
            )}
          </div>

          <div className="ufc-sub-rows">
            <div className="ufc-sub-row">
              <span className="ufc-sub-label">WRIST</span>
              <div className="ufc-sub-track">
                <div
                  className="ufc-sub-fill"
                  style={{
                    width: `${Math.max(8, Math.min(100, 50 - hud.wristControl * 0.5))}%`,
                    background:
                      hud.wristControl >= 55 ? '#ff2200' : '#00e676',
                  }}
                />
              </div>
              {hud.wristControl >= 55 && (
                <span className="ufc-foul-badge" style={{ color: '#00e676' }}>
                  CRACKED!
                </span>
              )}
            </div>
            <div className="ufc-sub-row">
              <span className="ufc-sub-label">ELBOW</span>
              <div className="ufc-sub-track">
                <div
                  className="ufc-sub-fill"
                  style={{
                    width: `${Math.max(6, 100 - hud.p2.foulMeter)}%`,
                    background:
                      hud.p2.foulMeter > 68 ? '#ff2200' : '#00e676',
                  }}
                />
              </div>
              <span className="ufc-foul-badge">
                {hud.p2.fouls}/2 FOUL
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Width PPV Broadcast Slash Stinger */}
      {(hud.bannerTimer > 0 ||
        hud.phase === 'roundEnd' ||
        hud.phase === 'matchEnd') && (
        <div className="ppv-slash-banner">
          <div className="ppv-slash-title">{hud.bannerText}</div>
          <div className="ppv-slash-sub">{hud.bannerSub}</div>

          {hud.phase === 'roundEnd' && (
            <div style={{ marginTop: 14 }}>
              <button
                type="button"
                className="btn-brutal"
                onClick={handleNextRound}
              >
                START ROUND 0{hud.roundNumber + 1}
              </button>
            </div>
          )}

          {hud.phase === 'matchEnd' && (
            <div
              style={{
                marginTop: 14,
                display: 'flex',
                justifyContent: 'center',
                gap: 10,
              }}
            >
              <button
                type="button"
                className="btn-brutal"
                onClick={handleRematch}
              >
                REMATCH
              </button>
              <button
                type="button"
                className="btn-steel"
                onClick={onExit}
              >
                BACK TO FIGHT CARD
              </button>
            </div>
          )}
        </div>
      )}

      {/* Bottom Dock: Machined Move Dial + Brutalist Controls */}
      <div className="hud-bottom-dock">
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16 }}>
          <MoveWheel
            loadout={hud.p1.loadout}
            activeMove={hud.p1.activeMove}
            opponentMove={hud.p2.activeMove}
            hotkeys={['1', '2', '3', '4']}
            label="P1 DIAL"
            onSelect={(m) => handleSelectMove('p1', m)}
          />

          <div className="action-controls">
            <button
              type="button"
              className={`pull-btn ${hud.p1.pulling ? 'holding' : ''}`}
              onMouseDown={() => handleSetPulling('p1', true)}
              onMouseUp={() => handleSetPulling('p1', false)}
              onMouseLeave={() => handleSetPulling('p1', false)}
              onTouchStart={(e) => {
                e.preventDefault();
                handleSetPulling('p1', true);
              }}
              onTouchEnd={() => handleSetPulling('p1', false)}
            >
              {hud.phase === 'setup'
                ? 'TAP CLIMB [SPACE]'
                : hud.p1.pulling
                ? 'PULLING...'
                : 'HOLD PULL [SPACE]'}
            </button>

            <button
              type="button"
              className="surge-btn"
              disabled={
                hud.phase !== 'pulling' ||
                hud.p1.surgeCooldown > 0 ||
                hud.p1.stamina < 12
              }
              onClick={() => handleSurge('p1')}
            >
              {hud.p1.surgeCooldown > 0
                ? `SURGE // ${hud.p1.surgeCooldown.toFixed(1)}S`
                : 'SURGE HIT [E]'}
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginTop: 4 }}>
              <button
                type="button"
                className="btn-steel"
                style={{ padding: '7px 6px', fontSize: 11 }}
                disabled={
                  hud.phase !== 'pulling' ||
                  (hud.p1.climbCooldown ?? 0) > 0 ||
                  hud.p1.stamina < 8
                }
                onClick={() => {
                  if (isOnlineGuest) sendOnlineInput({ action: 'regrip' });
                  else matchRef.current = triggerReGripClimb(matchRef.current, 'p1');
                }}
              >
                {(hud.p1.climbCooldown ?? 0) > 0
                  ? `CLIMB ${(hud.p1.climbCooldown ?? 0).toFixed(1)}S`
                  : 'RE-GRIP [Q]'}
              </button>

              <button
                type="button"
                className="btn-steel"
                style={{ padding: '7px 6px', fontSize: 11 }}
                disabled={
                  hud.phase !== 'pulling' ||
                  hud.strapActive ||
                  (hud.p1.slipCooldown ?? 0) > 0 ||
                  hud.p1.stamina < 7
                }
                onClick={() => {
                  if (isOnlineGuest) sendOnlineInput({ action: 'slip' });
                  else matchRef.current = triggerIntentionalSlip(matchRef.current, 'p1');
                }}
              >
                {hud.strapActive
                  ? 'IN STRAP'
                  : (hud.p1.slipCooldown ?? 0) > 0
                  ? `SLIP ${(hud.p1.slipCooldown ?? 0).toFixed(1)}S`
                  : 'SLIP [R]'}
              </button>

              <button
                type="button"
                className="btn-steel"
                style={{
                  padding: '7px 6px',
                  fontSize: 11,
                  borderColor: (hud.p1.commitActive ?? 0) > 0 ? '#f97316' : undefined,
                  color: (hud.p1.commitActive ?? 0) > 0 ? '#ffd400' : undefined,
                }}
                disabled={
                  hud.phase !== 'pulling' ||
                  (hud.p1.commitCooldown ?? 0) > 0 ||
                  hud.p1.stamina < 14
                }
                onClick={() => {
                  if (isOnlineGuest) sendOnlineInput({ action: 'commit' });
                  else matchRef.current = triggerShoulderCommit(matchRef.current, 'p1');
                }}
              >
                {(hud.p1.commitCooldown ?? 0) > 0
                  ? `COMMIT ${(hud.p1.commitCooldown ?? 0).toFixed(1)}S`
                  : 'COMMIT [SHFT]'}
              </button>
            </div>
          </div>
        </div>

        {mode === 'versus' ? (
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16 }}>
            <div className="action-controls">
              <button
                type="button"
                className={`pull-btn ${hud.p2.pulling ? 'holding' : ''}`}
                style={{ background: '#ff2200' }}
                onMouseDown={() => handleSetPulling('p2', true)}
                onMouseUp={() => handleSetPulling('p2', false)}
                onMouseLeave={() => handleSetPulling('p2', false)}
              >
                {hud.phase === 'setup'
                  ? 'P2 CLIMB [ENTER]'
                  : hud.p2.pulling
                  ? 'P2 PULLING...'
                  : 'P2 PULL [ENTER]'}
              </button>
              <button
                type="button"
                className="surge-btn"
                disabled={
                  hud.phase !== 'pulling' ||
                  hud.p2.surgeCooldown > 0 ||
                  hud.p2.stamina < 12
                }
                onClick={() => handleSurge('p2')}
              >
                {hud.p2.surgeCooldown > 0
                  ? `P2 SURGE // ${hud.p2.surgeCooldown.toFixed(1)}S`
                  : 'P2 SURGE [R-SHIFT]'}
              </button>
            </div>
            <MoveWheel
              loadout={hud.p2.loadout}
              activeMove={hud.p2.activeMove}
              opponentMove={hud.p1.activeMove}
              hotkeys={['7', '8', '9', '0']}
              label="P2 DIAL"
              onSelect={(m) => handleSelectMove('p2', m)}
            />
          </div>
        ) : (
          <div
            style={{
              pointerEvents: 'auto',
              display: 'flex',
              gap: 6,
            }}
          >
            <button
              type="button"
              className="btn-steel"
              onClick={() =>
                setCameraMode((m) => (m === 'pov' ? 'broadcast' : 'pov'))
              }
            >
              <Camera size={14} />
              {cameraMode === 'pov' ? 'CAM: POV' : 'CAM: SIDE'}
            </button>
            <button
              type="button"
              className="btn-steel"
              onClick={onExit}
            >
              EXIT TABLE
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
