import React, { useState } from 'react';
import { MOVE_LIST, MOVES, STAT_META } from '../data/moves';
import { OPPONENTS } from '../data/opponents';
import { MoveId, OpponentProfile, PlayerProgress, StatKey } from '../types';

interface CareerScreenProps {
  progress: PlayerProgress;
  customFighterName?: string | null;
  onUploadFighterGlb: (file: File) => void;
  onUpdateLoadout: (slotIndex: number, moveId: MoveId) => void;
  onStartCareerMatch: (opponent: OpponentProfile) => void;
  onStartVersusMatch: () => void;
}

const SLOT_LABELS = ['TOP [1]', 'RIGHT [2]', 'BOT [3]', 'LEFT [4]'];
const STAT_KEYS: StatKey[] = [
  'pronation',
  'cupping',
  'rising',
  'backPressure',
  'sidePressure',
  'press',
];

export const CareerScreen: React.FC<CareerScreenProps> = ({
  progress,
  customFighterName,
  onUploadFighterGlb,
  onUpdateLoadout,
  onStartCareerMatch,
  onStartVersusMatch,
}) => {
  const [selectedOppId, setSelectedOppId] = useState<string>(OPPONENTS[0].id);
  const opp = OPPONENTS.find((o) => o.id === selectedOppId) ?? OPPONENTS[0];
  const isDefeated = progress.defeatedIds.includes(opp.id);

  return (
    <div className="split-console">
      {/* LEFT PANE: PPV TALE-OF-THE-TAPE FIGHT POSTER + 4-SLOT MOVE DIAL LOADOUT */}
      <div className="split-pane left">
        <div className="pane-header">
          <div>
            <div className="pane-kicker">
              RANK #{String(opp.rank).padStart(2, '0')} // BEST OF {opp.bestOf} SUPERMATCH
            </div>
            <div className="pane-title">{opp.name}</div>
          </div>
          <span className={`stamp-tag ${isDefeated ? 'green' : 'hazard'}`}>
            {isDefeated ? 'DEFEATED' : `PURSE $${opp.rewardCash}`}
          </span>
        </div>

        {/* Tale of the Tape Header */}
        <div
          style={{
            padding: '14px 18px',
            borderBottom: '1px solid var(--line-dim)',
            background: '#0e1016',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 8,
            }}
          >
            <span className="stamp-tag red">STYLE: {opp.style}</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#ffd400' }}>
              PRIMARY: {MOVES[opp.primaryMove].name.toUpperCase()}
            </span>
          </div>
          <p style={{ fontSize: 14, color: '#c8cdd6', lineHeight: 1.4 }}>
            {opp.bio}
          </p>
        </div>

        {/* Side-by-Side Tale of the Tape Stat Comparison (High-Visibility Scale) */}
        <div style={{ borderBottom: '2px solid var(--line-hard)' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '76px 1fr 110px 1fr 76px',
              padding: '9px 20px',
              background: '#090b0f',
              borderBottom: '1px solid var(--line-dim)',
              fontFamily: 'var(--font-mono)',
              fontSize: 13,
              fontWeight: 700,
              color: '#c4cbd6',
            }}
          >
            <span style={{ color: '#3b82f6' }}>YOU</span>
            <span />
            <span style={{ textAlign: 'center' }}>VECTOR</span>
            <span />
            <span style={{ textAlign: 'right', color: '#ff2200' }}>OPP</span>
          </div>

          {STAT_KEYS.map((sk) => {
            const pVal = progress.stats[sk];
            const oVal = opp.stats[sk];
            const pPct = Math.min(100, (pVal / 85) * 100);
            const oPct = Math.min(100, (oVal / 85) * 100);

            return (
              <div
                key={sk}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '76px 1fr 110px 1fr 76px',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 20px',
                  borderBottom: '1px solid var(--line-dim)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 15,
                  fontWeight: 700,
                }}
              >
                <span style={{ color: pVal >= oVal ? '#00e676' : '#f5f5f2' }}>
                  {pVal.toFixed(0)} KG
                </span>
                <div
                  style={{
                    height: 12,
                    background: '#1d222e',
                    display: 'flex',
                    justifyContent: 'flex-end',
                  }}
                >
                  <div style={{ width: `${pPct}%`, background: '#0077ff' }} />
                </div>
                <span
                  style={{
                    textAlign: 'center',
                    fontSize: 13,
                    color: '#c4cbd6',
                  }}
                >
                  {STAT_META[sk].short}
                </span>
                <div style={{ height: 12, background: '#1d222e' }}>
                  <div style={{ width: `${oPct}%`, background: '#ff2200' }} />
                </div>
                <span style={{ textAlign: 'right', color: '#f5f5f2' }}>
                  {oVal.toFixed(0)} KG
                </span>
              </div>
            );
          })}
        </div>

        {/* 4-Slot Move Wheel Loadout Strip */}
        <div style={{ padding: 18, background: '#0a0c10', flex: 1 }}>
          <div
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              color: '#ffd400',
              marginBottom: 10,
              letterSpacing: '0.08em',
            }}
          >
            EQUIP 4-SECTOR MOVE DIAL // SCOUT COUNTERS BEFORE PULLING
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 8,
              marginBottom: 16,
            }}
          >
            {progress.loadout.map((moveId, idx) => {
              const m = MOVES[moveId];
              const countersOpp = m.counters.includes(opp.primaryMove);
              return (
                <div
                  key={idx}
                  style={{
                    padding: '8px 10px',
                    background: '#13161f',
                    border: `1px solid ${
                      countersOpp ? '#00e676' : 'var(--line-hard)'
                    }`,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 10,
                      marginBottom: 4,
                    }}
                  >
                    <span style={{ color: '#8b919e' }}>{SLOT_LABELS[idx]}</span>
                    {countersOpp && (
                      <span style={{ color: '#00e676' }}>COUNTERS OPP</span>
                    )}
                  </div>
                  <select
                    value={moveId}
                    onChange={(e) =>
                      onUpdateLoadout(idx, e.target.value as MoveId)
                    }
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      background: '#090b0f',
                      color: '#f2f2ee',
                      border: '1px solid var(--line-dim)',
                      fontFamily: 'var(--font-ui)',
                      fontWeight: 700,
                      fontSize: 14,
                      textTransform: 'uppercase',
                    }}
                  >
                    {MOVE_LIST.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-brutal"
              style={{ flex: 1.5, padding: '14px 20px', fontSize: 20 }}
              onClick={() => onStartCareerMatch(opp)}
            >
              STEP TO TABLE // FIGHT #{opp.rank}
            </button>
            <button
              type="button"
              className="btn-steel"
              style={{ flex: 1, fontSize: 15 }}
              onClick={onStartVersusMatch}
            >
              LOCAL 2P VERSUS
            </button>
          </div>

          {/* Custom Rigged .glb Fighter Uploader */}
          <div
            style={{
              marginTop: 12,
              padding: '10px 12px',
              background: '#11141c',
              border: '1px solid var(--line-hard)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: '#c4cbd6' }}>
              3D ARM WRESTLER MESH:{' '}
              <strong style={{ color: '#ffd400' }}>
                {customFighterName ? customFighterName : 'BUILT-IN ATHLETE + 25-BONE HANDS'}
              </strong>
            </div>
            <label
              className="btn-steel"
              style={{ cursor: 'pointer', fontSize: 13, padding: '7px 12px' }}
            >
              LOAD CUSTOM .GLB
              <input
                type="file"
                accept=".glb,.gltf"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadFighterGlb(file);
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* RIGHT PANE: OFFICIAL PPV RANKED CONTENDER ROSTER TABLE */}
      <div className="split-pane right">
        <div className="pane-header">
          <div>
            <div className="pane-kicker">WORLD SUPERMATCH RANKINGS</div>
            <div className="pane-title">FIGHT CARD ROSTER</div>
          </div>
          <span className="stamp-tag">
            {progress.defeatedIds.length} / {OPPONENTS.length} CLEARED
          </span>
        </div>

        <div>
          {OPPONENTS.map((item) => {
            const selected = item.id === opp.id;
            const cleared = progress.defeatedIds.includes(item.id);
            const avgKg =
              Object.values(item.stats).reduce((a, b) => a + b, 0) / 6;

            return (
              <div
                key={item.id}
                className={`rack-row ${selected ? 'selected' : ''}`}
                onClick={() => setSelectedOppId(item.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 28,
                      color: item.rank === 1 ? '#ffd400' : '#3f4656',
                      width: 34,
                      lineHeight: 1,
                    }}
                  >
                    #{item.rank}
                  </div>
                  <div>
                    <div className="rack-title">{item.name}</div>
                    <div className="rack-meta">
                      {item.style.toUpperCase()} // BO{item.bestOf} // AVG{' '}
                      {avgKg.toFixed(0)} KG
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {cleared ? (
                    <span className="stamp-tag green">WIN</span>
                  ) : (
                    <span className="stamp-tag hazard">${item.rewardCash}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
