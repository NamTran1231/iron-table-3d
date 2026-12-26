import React from 'react';
import { MOVES } from '../data/moves';
import { MoveId, PostFightSummary } from '../types';

interface PostFightModalProps {
  summary: PostFightSummary;
  onContinue: () => void;
}

export const PostFightModal: React.FC<PostFightModalProps> = ({
  summary,
  onContinue,
}) => {
  const wristPct =
    summary.telemetry.totalPullTicks > 0
      ? Math.round(
          (summary.telemetry.wristAdvantageTicks /
            summary.telemetry.totalPullTicks) *
            100
        )
      : 50;

  const moveEntries = Object.entries(summary.moveXpGained) as [MoveId, number][];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(6, 7, 10, 0.92)',
        zIndex: 80,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        style={{
          width: 'min(760px, 96vw)',
          background: '#0d0f15',
          border: `3px solid ${summary.won ? '#ffd400' : '#ff2200'}`,
        }}
      >
        <div
          style={{
            padding: '16px 24px',
            background: summary.won ? '#ffd400' : '#ff2200',
            color: summary.won ? '#08090c' : '#ffffff',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 700 }}>
              OFFICIAL PPV POST-FIGHT TELEMETRY
            </div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 38, lineHeight: 1 }}>
              {summary.won ? 'VICTORY BY PIN' : 'DEFEAT ON THE TABLE'}
            </div>
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 40 }}>
            {summary.scoreText}
          </div>
        </div>

        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {summary.beltAwarded && (
            <div
              style={{
                padding: '12px 16px',
                background: '#1f1a06',
                border: '2px solid #ffd400',
                fontFamily: 'var(--font-display)',
                fontSize: 24,
                color: '#ffd400',
                textAlign: 'center',
                letterSpacing: '0.06em',
              }}
            >
              NEW CHAMPION CROWNED // {summary.beltAwarded}
            </div>
          )}

          {/* Fight Telemetry Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 10,
              fontFamily: 'var(--font-mono)',
            }}
          >
            <div style={{ padding: 12, background: '#13161f', border: '1px solid var(--line-hard)' }}>
              <div style={{ fontSize: 11, color: '#c4cbd6' }}>PEAK FORCE</div>
              <div style={{ fontSize: 22, color: '#ffd400', fontWeight: 700 }}>
                {summary.telemetry.peakForceP1.toFixed(1)} KG
              </div>
            </div>
            <div style={{ padding: 12, background: '#13161f', border: '1px solid var(--line-hard)' }}>
              <div style={{ fontSize: 11, color: '#c4cbd6' }}>WRIST CONTROL</div>
              <div style={{ fontSize: 22, color: '#00e676', fontWeight: 700 }}>
                {wristPct}%
              </div>
            </div>
            <div style={{ padding: 12, background: '#13161f', border: '1px solid var(--line-hard)' }}>
              <div style={{ fontSize: 11, color: '#c4cbd6' }}>SURGES HIT</div>
              <div style={{ fontSize: 22, color: '#60a5fa', fontWeight: 700 }}>
                {summary.telemetry.surgesP1}
              </div>
            </div>
            <div style={{ padding: 12, background: '#13161f', border: '1px solid var(--line-hard)' }}>
              <div style={{ fontSize: 11, color: '#c4cbd6' }}>FIGHT TIME</div>
              <div style={{ fontSize: 22, color: '#f5f5f2', fontWeight: 700 }}>
                {summary.telemetry.durationSec.toFixed(1)}S
              </div>
            </div>
          </div>

          {/* Payout & Fan Growth */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 12,
              fontFamily: 'var(--font-mono)',
              fontSize: 15,
              padding: 14,
              background: '#11141c',
              border: '1px solid var(--line-dim)',
            }}
          >
            <div>
              FIGHT PURSE: <strong style={{ color: '#00e676' }}>+${summary.basePurse}</strong>
              {summary.hypeBonus > 0 && (
                <span style={{ color: '#ffd400', marginLeft: 8 }}>
                  (+${summary.hypeBonus} HYPE)
                </span>
              )}
            </div>
            <div style={{ textAlign: 'right' }}>
              PPV FANS:{' '}
              <strong style={{ color: summary.fansDelta >= 0 ? '#00e676' : '#ff2200' }}>
                {summary.fansDelta >= 0 ? '+' : ''}
                {summary.fansDelta.toLocaleString()}
              </strong>
            </div>
          </div>

          {/* Move XP Earned */}
          {moveEntries.length > 0 && (
            <div>
              <div className="pane-kicker" style={{ marginBottom: 8 }}>
                MOVE EVOLUTION XP EARNED IN BOUT
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {moveEntries.map(([mId, xp]) => (
                  <span key={mId} className="stamp-tag hazard">
                    {MOVES[mId].shortName}: +{xp} XP
                  </span>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            className="btn-brutal"
            style={{ width: '100%', padding: '15px', fontSize: 20 }}
            onClick={onContinue}
          >
            RETURN TO FIGHT CAMP
          </button>
        </div>
      </div>
    </div>
  );
};
