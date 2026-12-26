import React, { useMemo, useState } from 'react';
import { FULL_ROSTER, generateContractOffers, LEAGUE_TIERS } from '../data/leagues';
import { MOVE_LIST, MOVES } from '../data/moves';
import { FightContract, MoveId, OpponentProfile, PlayerProgress } from '../types';

interface FightCampScreenProps {
  progress: PlayerProgress;
  onSignContract: (contract: FightContract) => void;
  onCampSparMove: (moveId: MoveId) => void;
  onCampMediaHype: () => void;
  onCampRecovery: () => void;
  onAdvanceWeek: () => void;
  onGoToIronBay: () => void;
  onStartFightNight: (opponent: OpponentProfile) => void;
}

export const FightCampScreen: React.FC<FightCampScreenProps> = ({
  progress,
  onSignContract,
  onCampSparMove,
  onCampMediaHype,
  onCampRecovery,
  onAdvanceWeek,
  onGoToIronBay,
  onStartFightNight,
}) => {
  const [refreshSeed, setRefreshSeed] = useState(0);
  const [sparMove, setSparMove] = useState<MoveId>(progress.loadout[0]);
  const [campLog, setCampLog] = useState<string>(
    'MANAGE WEEKLY CAMP POINTS: TRAIN, EVOLVE MOVE STARS, BUILD PPV HYPE.'
  );

  const tierInfo =
    LEAGUE_TIERS.find((t) => t.tier === progress.tier) ?? LEAGUE_TIERS[0];

  const offers = useMemo(
    () => generateContractOffers(progress.tier, progress.defeatedIds),
    [progress.tier, progress.defeatedIds, refreshSeed]
  );

  const contract = progress.activeContract;
  const bookedOpponent = contract
    ? FULL_ROSTER.find((o) => o.id === contract.opponentId) ?? FULL_ROSTER[0]
    : null;

  const renderStars = (lvl: number) => '★'.repeat(lvl) + '☆'.repeat(5 - lvl);

  return (
    <div className="split-console">
      {/* LEFT PANE: CONTRACT INBOX OR ACTIVE 4-WEEK FIGHT CAMP */}
      <div className="split-pane left">
        <div className="pane-header">
          <div>
            <div className="pane-kicker">
              {tierInfo.shortName} // {progress.fighter.name} ({progress.fighter.country})
            </div>
            <div className="pane-title">
              {contract ? 'UFC FIGHT CAMP HEADQUARTERS' : 'FIGHT CONTRACT INBOX'}
            </div>
          </div>
          <span className="stamp-tag hazard">
            FANS {progress.fans.toLocaleString()}
          </span>
        </div>

        {!contract ? (
          <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div
              style={{
                padding: 14,
                background: '#11141c',
                borderLeft: '5px solid #ffd400',
                fontFamily: 'var(--font-mono)',
                fontSize: 14,
              }}
            >
              <strong style={{ color: '#ffd400' }}>{tierInfo.name}</strong> —{' '}
              {tierInfo.description}
            </div>

            {offers.map((offer) => {
              const opp =
                FULL_ROSTER.find((o) => o.id === offer.opponentId) ??
                FULL_ROSTER[0];
              return (
                <div
                  key={offer.id}
                  style={{
                    padding: 16,
                    background: '#13161f',
                    border: `2px solid ${
                      offer.isTitleFight ? '#ffd400' : 'var(--line-hard)'
                    }`,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <span
                      className={`stamp-tag ${
                        offer.isTitleFight
                          ? 'hazard'
                          : offer.isShortNotice
                          ? 'red'
                          : ''
                      }`}
                    >
                      {offer.title}
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 14, color: '#00e676' }}>
                      {offer.totalWeeks}-WEEK CAMP // BASE ${opp.rewardCash}
                      {offer.purseBonusPct > 0 ? ` (+${offer.purseBonusPct}%)` : ''}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: 24 }}>
                        VS. {opp.name} [{opp.country}]
                      </div>
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: '#c4cbd6' }}>
                        RANK #{opp.rank} // {opp.style.toUpperCase()} // BEST OF {opp.bestOf}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-brutal"
                      onClick={() => {
                        onSignContract(offer);
                        setCampLog(`CONTRACT SIGNED: VS ${opp.name.toUpperCase()}!`);
                      }}
                    >
                      SIGN CONTRACT
                    </button>
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              className="btn-steel"
              onClick={() => setRefreshSeed((s) => s + 1)}
            >
              REQUEST NEW MATCHUP OFFERS
            </button>
          </div>
        ) : (
          <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Active Fight Countdown Banner */}
            <div
              style={{
                padding: 16,
                background: '#13161f',
                border: '2px solid #ffd400',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div className="pane-kicker">{contract.title}</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 28 }}>
                  VS. {bookedOpponent?.name}
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 14, color: '#c4cbd6' }}>
                  PPV HYPE: <strong style={{ color: '#ffd400' }}>{contract.hype}%</strong> // PEAK FITNESS:{' '}
                  <strong style={{ color: progress.fitness >= 80 ? '#00e676' : '#f5f5f2' }}>
                    {progress.fitness}%
                  </strong>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 34,
                    color: contract.weeksLeft === 0 ? '#00e676' : '#ffd400',
                    lineHeight: 1,
                  }}
                >
                  {contract.weeksLeft === 0
                    ? 'FIGHT NIGHT!'
                    : `${contract.weeksLeft} WKS LEFT`}
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: '#c4cbd6', marginTop: 4 }}>
                  WEEKLY CAMP PTS: <strong>{progress.weeklyPoints}/100</strong>
                </div>
              </div>
            </div>

            {contract.weeksLeft === 0 && bookedOpponent ? (
              <button
                type="button"
                className="btn-brutal"
                style={{ width: '100%', padding: '20px', fontSize: 26 }}
                onClick={() => onStartFightNight(bookedOpponent)}
              >
                WALK OUT TO PPV TABLE // FIGHT NIGHT
              </button>
            ) : (
              <>
                {/* Weekly Camp Actions */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    className="btn-steel"
                    style={{ padding: '14px', flexDirection: 'column', alignItems: 'flex-start' }}
                    onClick={onGoToIronBay}
                  >
                    <span style={{ fontSize: 17, color: '#ffd400' }}>01 // IRON BAY LIFTS</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#c4cbd6' }}>
                      Train 3D machines to raise raw kg PRs
                    </span>
                  </button>

                  <button
                    type="button"
                    className="btn-steel"
                    style={{ padding: '14px', flexDirection: 'column', alignItems: 'flex-start' }}
                    disabled={progress.weeklyPoints < 20}
                    onClick={() => {
                      onCampMediaHype();
                      setCampLog('PRESS CONFERENCE COMPLETE: +18% PPV HYPE, +280 FANS!');
                    }}
                  >
                    <span style={{ fontSize: 17, color: '#00e676' }}>02 // PRESS &amp; HYPE (-20 PTS)</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#c4cbd6' }}>
                      +18% PPV Hype &amp; +280 Fans (Bigger Purse!)
                    </span>
                  </button>

                  <button
                    type="button"
                    className="btn-steel"
                    style={{ padding: '14px', flexDirection: 'column', alignItems: 'flex-start' }}
                    disabled={progress.weeklyPoints < 20}
                    onClick={() => {
                      onCampRecovery();
                      setCampLog('PHYSIO & PEAK CONDITIONING: +20% TENDONS, +16% FITNESS.');
                    }}
                  >
                    <span style={{ fontSize: 17, color: '#60a5fa' }}>03 // PEAK PHYSIO (-20 PTS)</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#c4cbd6' }}>
                      +20% Tendon Health &amp; +16% Peak Fitness
                    </span>
                  </button>

                  <button
                    type="button"
                    className="btn-brutal"
                    style={{ padding: '14px', fontSize: 18 }}
                    onClick={() => {
                      onAdvanceWeek();
                      setCampLog('ADVANCED TO NEXT CAMP WEEK. +100 CAMP PTS.');
                    }}
                  >
                    ADVANCE WEEK →
                  </button>
                </div>

                {/* Table Sparring (Move Evolution 1★ -> 5★) */}
                <div
                  style={{
                    padding: 14,
                    background: '#11141c',
                    border: '1px solid var(--line-hard)',
                  }}
                >
                  <div className="pane-kicker" style={{ marginBottom: 8 }}>
                    04 // TABLE SPARRING — EVOLVE MOVE MASTERY (1★ → 5★)
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <select
                      value={sparMove}
                      onChange={(e) => setSparMove(e.target.value as MoveId)}
                      style={{
                        flex: 1,
                        padding: '10px 12px',
                        background: '#090b0f',
                        color: '#f5f5f2',
                        border: '1px solid var(--line-hard)',
                        fontFamily: 'var(--font-ui)',
                        fontWeight: 800,
                        fontSize: 16,
                      }}
                    >
                      {MOVE_LIST.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name.toUpperCase()} ({renderStars(progress.moveMastery[m.id].level)})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn-brutal"
                      disabled={
                        progress.weeklyPoints < 25 ||
                        progress.moveMastery[sparMove].level >= 5
                      }
                      onClick={() => {
                        onCampSparMove(sparMove);
                        setCampLog(
                          `SPARRED ${MOVES[sparMove].name.toUpperCase()}: +50 MOVE XP & +10% FITNESS!`
                        );
                      }}
                    >
                      SPAR MOVE (-25 PTS)
                    </button>
                  </div>
                </div>
              </>
            )}

            <div
              style={{
                paddingTop: 10,
                borderTop: '1px solid var(--line-dim)',
                fontFamily: 'var(--font-mono)',
                fontSize: 13,
                color: '#c4cbd6',
              }}
            >
              CAMP LOG // {campLog}
            </div>
          </div>
        )}
      </div>

      {/* RIGHT PANE: MOVE EVOLUTION MATRIX (1★-5★) & CHAMPIONSHIP BELTS */}
      <div className="split-pane right">
        <div className="pane-header">
          <div>
            <div className="pane-kicker">UFC MOVE EVOLUTION (+4% TORQUE &amp; -5% DRAIN PER ★)</div>
            <div className="pane-title">TECHNIQUE MASTERY</div>
          </div>
        </div>

        <div>
          {MOVE_LIST.map((m) => {
            const entry = progress.moveMastery[m.id];
            return (
              <div key={m.id} className="rack-row" style={{ cursor: 'default' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="rack-title">{m.name}</span>
                    <span style={{ color: '#ffd400', fontSize: 18, letterSpacing: 2 }}>
                      {renderStars(entry.level)}
                    </span>
                  </div>
                  <div className="ledger-bar" style={{ marginTop: 6, height: 10 }}>
                    <div
                      className="ledger-bar-fill"
                      style={{
                        width: `${entry.level >= 5 ? 100 : entry.xp}%`,
                        background: entry.level >= 5 ? '#00e676' : '#ffd400',
                      }}
                    />
                  </div>
                  <div className="rack-meta">
                    LVL {entry.level}/5 // +{((entry.level - 1) * 4)}% TORQUE // -
                    {(entry.level - 1) * 5}% STAMINA DRAIN
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
