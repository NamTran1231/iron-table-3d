import React, { useEffect, useRef, useState } from 'react';
import { MOVES, STAT_META } from '../data/moves';
import { GYM_STATIONS } from '../data/training';
import { soundEngine } from '../engine/soundEngine';
import { GymStation, PlayerProgress, StatKey } from '../types';
import { GymScene3D } from './GymScene3D';

interface GymScreenProps {
  progress: PlayerProgress;
  onCompleteTraining: (
    station: GymStation,
    gainKg: number,
    qualityLabel: string
  ) => void;
  onRestDay: (proRehab: boolean) => void;
}

const STAT_KEYS: StatKey[] = [
  'pronation',
  'cupping',
  'rising',
  'backPressure',
  'sidePressure',
  'press',
];

export const GymScreen: React.FC<GymScreenProps> = ({
  progress,
  onCompleteTraining,
  onRestDay,
}) => {
  const [unit, setUnit] = useState<'kg' | 'lbs'>('kg');
  const [selectedId, setSelectedId] = useState<string>(GYM_STATIONS[0].id);
  const [activeStation, setActiveStation] = useState<GymStation | null>(null);
  const [drillTimeLeft, setDrillTimeLeft] = useState(0);
  const [cursorPos, setCursorPos] = useState(50);
  const [repsDone, setRepsDone] = useState(0);
  const [perfectReps, setPerfectReps] = useState(0);
  const [liveScaleKg, setLiveScaleKg] = useState(0);
  const [lastResult, setLastResult] = useState<string>(
    'SELECT A MACHINE FROM THE RACK TO MOUNT IT IN THE 3D BAY.'
  );
  const [feedbackFlash, setFeedbackFlash] = useState<string>('');

  const cursorRef = useRef(50);
  const dirRef = useRef(1);
  const repsRef = useRef(0);
  const perfectRef = useRef(0);
  const peakScaleRef = useRef(0);
  const activeStationRef = useRef<GymStation | null>(null);

  const selectedStation =
    GYM_STATIONS.find((s) => s.id === (activeStation?.id ?? selectedId)) ??
    GYM_STATIONS[0];

  const fmtWeight = (kg: number) =>
    unit === 'lbs' ? `${(kg * 2.20462).toFixed(1)} LB` : `${kg.toFixed(1)} KG`;

  const totalIndexKg = STAT_KEYS.reduce((acc, k) => acc + progress.stats[k], 0);

  const startDrill = (station: GymStation, proRehab = false) => {
    setSelectedId(station.id);
    if (station.stat === 'recovery') {
      if (progress.energy >= 100 && progress.tendonHealth >= 100) {
        setLastResult('PEAK CONDITION — 100% ENERGY & TENDONS. HIT THE IRON.');
        return;
      }
      if (proRehab) {
        if (progress.cash < 35) {
          setLastResult('INSUFFICIENT PURSE ($35 REQUIRED FOR PRO ICE BATH).');
          return;
        }
        onRestDay(true);
        setLastResult('PRO ICE BATH ($35): ENERGY 100% // TENDONS +32% // ZERO DETRAINING.');
      } else {
        const detrained = progress.energy > 75;
        onRestDay(false);
        setLastResult(
          detrained
            ? 'SLEEP (+1 DAY): +55% ENERGY // +10% TENDONS // -0.3 KG DETRAINING.'
            : 'SLEEP (+1 DAY): +55% ENERGY // +10% TENDONS.'
        );
      }
      return;
    }

    if (progress.energy < station.energyCost) {
      setLastResult('LOW ENERGY — TAKE A SLEEP DAY OR PRO ICE BATH.');
      return;
    }

    setActiveStation(station);
    activeStationRef.current = station;
    setDrillTimeLeft(9.0);
    cursorRef.current = 15;
    dirRef.current = 1;
    repsRef.current = 0;
    perfectRef.current = 0;
    peakScaleRef.current = progress.stats[station.stat];
    setCursorPos(15);
    setRepsDone(0);
    setPerfectReps(0);
    setLiveScaleKg(progress.stats[station.stat]);
    setFeedbackFlash('HIT [SPACE] INSIDE THE HAZARD ZONE!');
  };

  const triggerRep = () => {
    const station = activeStationRef.current;
    if (!station || station.stat === 'recovery') return;

    const pos = cursorRef.current;
    const dist = Math.abs(pos - 50);
    repsRef.current += 1;
    setRepsDone(repsRef.current);

    const baseStat = progress.stats[station.stat];
    if (dist <= 11) {
      perfectRef.current += 1;
      setPerfectReps(perfectRef.current);
      const peak = baseStat * (1.03 + perfectRef.current * 0.015);
      peakScaleRef.current = Math.max(peakScaleRef.current, peak);
      setLiveScaleKg(peakScaleRef.current);
      setFeedbackFlash('PERFECT REP // PEAK TENSION');
      soundEngine.playIronClank(true);
    } else if (dist <= 22) {
      const peak = baseStat * (1.0 + repsRef.current * 0.008);
      peakScaleRef.current = Math.max(peakScaleRef.current, peak);
      setLiveScaleKg(peakScaleRef.current);
      setFeedbackFlash('SOLID REP');
      soundEngine.playIronClank(false);
    } else {
      setFeedbackFlash('MISSED TIMING — LOCK IN!');
    }
  };

  useEffect(() => {
    if (!activeStation) return;

    let lastTs = performance.now();
    let remaining = 9.0;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      remaining -= dt;
      setDrillTimeLeft(Math.max(0, remaining));

      const speed = 92 * activeStation.drillSpeed;
      cursorRef.current += dirRef.current * speed * dt;
      if (cursorRef.current >= 95) {
        cursorRef.current = 95;
        dirRef.current = -1;
      } else if (cursorRef.current <= 5) {
        cursorRef.current = 5;
        dirRef.current = 1;
      }
      setCursorPos(cursorRef.current);

      if (remaining <= 0) {
        const score = Math.min(
          1.6,
          0.35 +
            perfectRef.current * 0.22 +
            (repsRef.current - perfectRef.current) * 0.06
        );
        const tendonFactor = progress.tendonHealth < 40 ? 0.65 : 1.0;
        const gain =
          Math.round(activeStation.baseGainKg * score * tendonFactor * 10) / 10;
        const quality =
          perfectRef.current >= 5
            ? 'ELITE SET'
            : perfectRef.current >= 3
            ? 'STRONG SET'
            : 'LIGHT SET';

        onCompleteTraining(activeStation, gain, quality);
        setLastResult(
          `${quality} // ${activeStation.name.toUpperCase()}: +${gain.toFixed(1)} KG ${
            STAT_META[activeStation.stat as StatKey].short
          } (PEAK ${peakScaleRef.current.toFixed(1)} KG)`
        );
        setActiveStation(null);
        activeStationRef.current = null;
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        triggerRep();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeStation]);

  const isRecoverySelected = selectedStation.stat === 'recovery';

  return (
    <div className="split-console">
      {/* LEFT PANE: LIVE 3D MACHINE BAY + INDUSTRIAL LCD CRANE SCALE */}
      <div className="split-pane left">
        <div className="pane-header">
          <div>
            <div className="pane-kicker">
              DAY {String(progress.day).padStart(2, '0')} // LIVE 3D BAY
            </div>
            <div className="pane-title">{selectedStation.name}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="stamp-tag">EN {progress.energy}%</span>
            <span
              className={`stamp-tag ${
                progress.tendonHealth < 45 ? 'red' : 'green'
              }`}
            >
              TEN {progress.tendonHealth}%
            </span>
            <button
              type="button"
              className="btn-steel"
              style={{ padding: '4px 10px', fontSize: 11 }}
              onClick={() => setUnit((u) => (u === 'kg' ? 'lbs' : 'kg'))}
            >
              {unit.toUpperCase()}
            </button>
          </div>
        </div>

        {/* 3D Machine Viewport */}
        <div
          style={{
            position: 'relative',
            flex: '1 1 320px',
            minHeight: 280,
            borderBottom: '2px solid var(--line-hard)',
          }}
        >
          <GymScene3D
            stationId={selectedStation.id}
            isDrilling={!!activeStation}
            liftPhase={cursorPos / 100}
            repPulse={repsDone}
            skinTone={progress.fighter.skinTone}
            shirtColor={progress.fighter.shirtColor}
            appearance={progress.fighter.appearance}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 12,
              left: 14,
              background: '#08090c',
              border: '1px solid var(--line-hard)',
              borderLeft: '4px solid var(--hazard)',
              padding: '6px 12px',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <div style={{ fontSize: 10, color: '#8b919e' }}>
              CRANE SCALE DYNAMOMETER
            </div>
            <div style={{ fontSize: 28, color: '#ffd400', lineHeight: 1.05 }}>
              {activeStation
                ? fmtWeight(liveScaleKg)
                : isRecoverySelected
                ? 'REHAB MODE'
                : fmtWeight(progress.stats[selectedStation.stat as StatKey])}
            </div>
          </div>
        </div>

        {/* Drill Controls / Machine Spec Footer */}
        <div style={{ padding: 18, background: '#0a0c10' }}>
          {activeStation ? (
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12,
                  marginBottom: 8,
                }}
              >
                <span style={{ color: '#ffd400' }}>{feedbackFlash}</span>
                <span>
                  TIME {drillTimeLeft.toFixed(1)}S // PERFECT {perfectReps}/{repsDone}
                </span>
              </div>

              <div
                style={{
                  position: 'relative',
                  height: 30,
                  background: '#13161f',
                  border: '2px solid var(--line-hard)',
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    left: '39%',
                    width: '22%',
                    top: 0,
                    bottom: 0,
                    background: 'rgba(255, 212, 0, 0.28)',
                    borderLeft: '2px solid #ffd400',
                    borderRight: '2px solid #ffd400',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: `${cursorPos}%`,
                    top: -2,
                    bottom: -2,
                    width: 6,
                    transform: 'translateX(-50%)',
                    background: '#f2f2ee',
                  }}
                />
              </div>

              <button
                type="button"
                className="btn-brutal"
                style={{ width: '100%', padding: '14px 20px', fontSize: 20 }}
                onClick={triggerRep}
              >
                PULL REP! [SPACE]
              </button>
            </div>
          ) : (
            <div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 11,
                  color: '#ffd400',
                  marginBottom: 6,
                }}
              >
                {selectedStation.equipment.toUpperCase()}
              </div>
              <p
                style={{
                  fontSize: 14,
                  color: '#c8cdd6',
                  lineHeight: 1.4,
                  marginBottom: 14,
                }}
              >
                {selectedStation.description}
              </p>

              {isRecoverySelected ? (
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="btn-steel"
                    style={{ flex: 1, padding: '12px' }}
                    disabled={
                      progress.energy >= 100 && progress.tendonHealth >= 100
                    }
                    onClick={() => startDrill(selectedStation, false)}
                  >
                    {progress.energy >= 100 && progress.tendonHealth >= 100
                      ? 'PEAK CONDITION'
                      : 'FREE SLEEP (+1 DAY // +55% EN / +10% TEN)'}
                  </button>
                  <button
                    type="button"
                    className="btn-brutal"
                    style={{ flex: 1 }}
                    disabled={
                      progress.cash < 35 ||
                      (progress.energy >= 100 && progress.tendonHealth >= 100)
                    }
                    onClick={() => startDrill(selectedStation, true)}
                  >
                    PRO ICE BATH ($35 // +100% / +32%)
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-brutal"
                  style={{ width: '100%' }}
                  disabled={progress.energy < selectedStation.energyCost}
                  onClick={() => startDrill(selectedStation)}
                >
                  START 9S REP DRILL (-{selectedStation.energyCost} EN / -
                  {selectedStation.tendonStrain}% TEN)
                </button>
              )}
            </div>
          )}

          {/* Status Ticker */}
          <div
            style={{
              marginTop: 12,
              paddingTop: 10,
              borderTop: '1px solid var(--line-dim)',
              fontFamily: 'var(--font-mono)',
              fontSize: 13,
              color: '#c4cbd6',
            }}
          >
            LOG // {lastResult}
          </div>
        </div>
      </div>

      {/* RIGHT PANE: STEEL PR SPEC LEDGER + EQUIPMENT RACK LIST */}
      <div className="split-pane right">
        <div className="pane-header">
          <div>
            <div className="pane-kicker">6-VECTOR TELEMETRY</div>
            <div className="pane-title">STRENGTH PR LEDGER</div>
          </div>
          <div style={{ fontFamily: 'var(--font-mono)', textAlign: 'right' }}>
            <div style={{ fontSize: 12, color: '#c4cbd6' }}>TOTAL INDEX</div>
            <div style={{ fontSize: 24, color: '#ffd400', fontWeight: 700 }}>
              {fmtWeight(totalIndexKg)}
            </div>
          </div>
        </div>

        {/* Dense Rule-Divided PR Rows */}
        <div>
          {STAT_KEYS.map((key) => {
            const meta = STAT_META[key];
            const val = progress.stats[key];
            const pct = Math.min(100, (val / 90) * 100);
            return (
              <div key={key} className="ledger-row">
                <span style={{ color: '#f2f2ee', fontWeight: 700 }}>
                  {meta.label.toUpperCase()}
                </span>
                <div className="ledger-bar">
                  <div
                    className="ledger-bar-fill"
                    style={{ width: `${pct}%`, background: meta.color }}
                  />
                </div>
                <span style={{ textAlign: 'right', color: '#ffd400' }}>
                  {fmtWeight(val)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Equipment Rack List */}
        <div className="pane-header" style={{ borderTop: '2px solid var(--line-hard)' }}>
          <div>
            <div className="pane-kicker">SELECT STATION TO MOUNT</div>
            <div className="pane-title">EQUIPMENT RACK</div>
          </div>
        </div>

        <div>
          {GYM_STATIONS.map((st) => {
            const isSelected = st.id === selectedStation.id;
            const isRec = st.stat === 'recovery';
            return (
              <div
                key={st.id}
                className={`rack-row ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  if (!activeStation) setSelectedId(st.id);
                }}
              >
                <div>
                  <div className="rack-title">{st.name}</div>
                  <div className="rack-meta">
                    {st.equipment.toUpperCase()}
                    {st.powersMoves.length > 0 &&
                      ` // ${st.powersMoves
                        .map((m) => MOVES[m].shortName.toUpperCase())
                        .join(' · ')}`}
                  </div>
                </div>
                <span className={`stamp-tag ${isRec ? 'green' : 'hazard'}`}>
                  {isRec ? 'REHAB' : STAT_META[st.stat as StatKey].short}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
