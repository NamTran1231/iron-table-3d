import React from 'react';
import { MOVES } from '../data/moves';
import { MoveId } from '../types';

interface MoveWheelProps {
  loadout: [MoveId, MoveId, MoveId, MoveId];
  activeMove: MoveId;
  opponentMove: MoveId;
  hotkeys: [string, string, string, string];
  label?: string;
  onSelect: (move: MoveId) => void;
}

const POS_CLASSES = ['pos-top', 'pos-right', 'pos-bottom', 'pos-left'] as const;

export const MoveWheel: React.FC<MoveWheelProps> = ({
  loadout,
  activeMove,
  opponentMove,
  hotkeys,
  label = 'DIAL',
  onSelect,
}) => {
  return (
    <div className="move-wheel-container" aria-label="Move selector dial">
      <div className="move-wheel-ring" />
      <div className="move-wheel-cross-h" />
      <div className="move-wheel-cross-v" />

      <div className="move-wheel-center">
        <span
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 9,
            color: '#8b919e',
            letterSpacing: '0.1em',
          }}
        >
          {label}
        </span>
        <span
          style={{
            fontFamily: 'var(--font-ui)',
            fontSize: 11,
            fontWeight: 800,
            color: '#ffd400',
            textTransform: 'uppercase',
            marginTop: 1,
          }}
        >
          {MOVES[activeMove].shortName}
        </span>
      </div>

      {loadout.map((moveId, idx) => {
        const move = MOVES[moveId];
        const isActive = moveId === activeMove;
        const isCounter = move.counters.includes(opponentMove);

        return (
          <button
            key={`${moveId}-${idx}`}
            type="button"
            className={`wheel-node ${POS_CLASSES[idx]} ${isActive ? 'active' : ''} ${
              !isActive && isCounter ? 'counter-good' : ''
            }`}
            onClick={() => onSelect(moveId)}
            title={`${move.name} — ${move.tagline}`}
          >
            <span className="wheel-key">[{hotkeys[idx]}]</span>
            <span className="wheel-label">{move.shortName}</span>
            {isCounter && (
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 8,
                  fontWeight: 700,
                  color: isActive ? '#08090c' : '#00e676',
                  marginTop: 1,
                }}
              >
                CNTR
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
