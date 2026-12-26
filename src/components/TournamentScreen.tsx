import React from 'react';
import { FULL_ROSTER } from '../data/leagues';
import { OpponentProfile, PlayerProgress } from '../types';

export interface TournamentState {
  active: boolean;
  round: 'QF' | 'SF' | 'FINAL' | 'WON' | 'ELIMINATED';
  opponents: OpponentProfile[]; // 7 AI entrants seeded with player
  currentOpponent: OpponentProfile | null;
  qfWinners: string[];
  sfWinners: string[];
  championName: string | null;
}

export function createNewTournament(playerTier: 1 | 2 | 3 | 4): TournamentState {
  // Pick 7 opponents weighted around player's tier
  const pool = [...FULL_ROSTER].sort(
    (a, b) => Math.abs(a.tier - playerTier) - Math.abs(b.tier - playerTier)
  );
  const picked = pool.slice(0, 7);
  return {
    active: true,
    round: 'QF',
    opponents: picked,
    currentOpponent: picked[0],
    qfWinners: [],
    sfWinners: [],
    championName: null,
  };
}

interface TournamentScreenProps {
  progress: PlayerProgress;
  tournament: TournamentState | null;
  onStartNewTournament: () => void;
  onFightNextMatch: (opponent: OpponentProfile) => void;
}

export const TournamentScreen: React.FC<TournamentScreenProps> = ({
  progress,
  tournament,
  onStartNewTournament,
  onFightNextMatch,
}) => {
  return (
    <div style={{ height: '100%', overflowY: 'auto', padding: 24, background: '#0a0c10' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div className="pane-header" style={{ border: '2px solid var(--line-hard)' }}>
          <div>
            <div className="pane-kicker">SINGLE-ELIMINATION BRACKET // $750 GRAND PRIZE</div>
            <div className="pane-title">8-MAN GRAND PRIX TOURNAMENT</div>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span className="stamp-tag hazard">TROPHIES WON: {progress.tournamentsWon}</span>
            <button type="button" className="btn-brutal" onClick={onStartNewTournament}>
              {tournament ? 'RESET BRACKET' : 'ENTER 8-MAN GRAND PRIX'}
            </button>
          </div>
        </div>

        {!tournament ? (
          <div
            style={{
              padding: 40,
              background: '#11141c',
              border: '2px solid var(--line-hard)',
              textAlign: 'center',
            }}
          >
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 34, color: '#ffd400' }}>
              3 STRAIGHT MATCHES TO CLAIM THE GRAND PRIX CUP
            </div>
            <p style={{ fontFamily: 'var(--font-mono)', fontSize: 15, color: '#c4cbd6', marginTop: 10 }}>
              Quarterfinal → Semifinal → Championship Final. Win all 3 to earn $750 Purse + 1,200 PPV Fans!
            </p>
            <button
              type="button"
              className="btn-brutal"
              style={{ marginTop: 22, padding: '16px 32px', fontSize: 22 }}
              onClick={onStartNewTournament}
            >
              SEED 8-MAN BRACKET
            </button>
          </div>
        ) : (
          <>
            {/* Status Bar */}
            <div
              style={{
                padding: 18,
                background: '#13161f',
                border: `2px solid ${
                  tournament.round === 'WON'
                    ? '#00e676'
                    : tournament.round === 'ELIMINATED'
                    ? '#ff2200'
                    : '#ffd400'
                }`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div className="pane-kicker">CURRENT STAGE: {tournament.round}</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 28 }}>
                  {tournament.round === 'WON'
                    ? `GRAND PRIX CHAMPION: ${progress.fighter.name}!`
                    : tournament.round === 'ELIMINATED'
                    ? 'ELIMINATED FROM TOURNAMENT'
                    : `NEXT BOUT: VS. ${tournament.currentOpponent?.name}`}
                </div>
              </div>

              {tournament.currentOpponent &&
                tournament.round !== 'WON' &&
                tournament.round !== 'ELIMINATED' && (
                  <button
                    type="button"
                    className="btn-brutal"
                    style={{ padding: '14px 28px', fontSize: 20 }}
                    onClick={() => onFightNextMatch(tournament.currentOpponent!)}
                  >
                    FIGHT {tournament.round} BOUT →
                  </button>
                )}
            </div>

            {/* Visual 3-Column Bracket */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 18 }}>
              {/* Quarterfinals */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="pane-kicker">QUARTERFINALS (8)</div>
                {[
                  [progress.fighter.name, tournament.opponents[0]?.name],
                  [tournament.opponents[1]?.name, tournament.opponents[2]?.name],
                  [tournament.opponents[3]?.name, tournament.opponents[4]?.name],
                  [tournament.opponents[5]?.name, tournament.opponents[6]?.name],
                ].map((pair, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: 12,
                      background: '#11141c',
                      border: `1px solid ${idx === 0 ? '#ffd400' : 'var(--line-hard)'}`,
                      fontFamily: 'var(--font-mono)',
                      fontSize: 14,
                    }}
                  >
                    <div style={{ color: idx === 0 ? '#60a5fa' : '#f5f5f2', fontWeight: 700 }}>
                      {pair[0]}
                    </div>
                    <div style={{ color: '#c4cbd6', marginTop: 4, borderTop: '1px solid var(--line-dim)', paddingTop: 4 }}>
                      {pair[1]}
                    </div>
                  </div>
                ))}
              </div>

              {/* Semifinals */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18, justifyContent: 'center' }}>
                <div className="pane-kicker">SEMIFINALS (4)</div>
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: 14,
                      background: '#11141c',
                      border: '1px solid var(--line-hard)',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 14,
                    }}
                  >
                    <div style={{ color: '#ffd400', fontWeight: 700 }}>
                      {tournament.qfWinners[idx * 2] ?? 'TBD'}
                    </div>
                    <div style={{ color: '#c4cbd6', marginTop: 6, borderTop: '1px solid var(--line-dim)', paddingTop: 6 }}>
                      {tournament.qfWinners[idx * 2 + 1] ?? 'TBD'}
                    </div>
                  </div>
                ))}
              </div>

              {/* Championship Final */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, justifyContent: 'center' }}>
                <div className="pane-kicker">GRAND PRIX FINAL (2)</div>
                <div
                  style={{
                    padding: 18,
                    background: '#161a24',
                    border: '2px solid #ffd400',
                    fontFamily: 'var(--font-mono)',
                    fontSize: 15,
                  }}
                >
                  <div style={{ color: '#00e676', fontWeight: 700 }}>
                    {tournament.sfWinners[0] ?? 'TBD'}
                  </div>
                  <div style={{ color: '#f5f5f2', marginTop: 8, borderTop: '1px solid var(--line-hard)', paddingTop: 8 }}>
                    {tournament.sfWinners[1] ?? 'TBD'}
                  </div>
                </div>

                {tournament.championName && (
                  <div
                    style={{
                      padding: 14,
                      background: '#ffd400',
                      color: '#08090c',
                      fontFamily: 'var(--font-display)',
                      fontSize: 24,
                      textAlign: 'center',
                    }}
                  >
                    CHAMPION: {tournament.championName}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
