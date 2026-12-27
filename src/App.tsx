import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { FULL_ROSTER, LEAGUE_TIERS } from './data/leagues';
import { soundEngine } from './engine/soundEngine';
import { decodeSignedSave, encodeSignedSave } from './utils/saveIntegrity';
import { CareerScreen } from './components/CareerScreen';
import { FightCampScreen } from './components/FightCampScreen';
import { FighterCreatorScreen } from './components/FighterCreatorScreen';
import { GymScreen } from './components/GymScreen';
import { MatchScreen } from './components/MatchScreen';
import { OnlineLobbyScreen, OnlineSession } from './components/OnlineLobbyScreen';
import { PostFightModal } from './components/PostFightModal';
import {
  createNewTournament,
  TournamentScreen,
  TournamentState,
} from './components/TournamentScreen';
import {
  FightContract,
  FighterIdentity,
  GymStation,
  MatchMode,
  MatchTelemetry,
  MoveId,
  MoveMasteryMap,
  OpponentProfile,
  PlayerProgress,
  PostFightSummary,
  StatKey,
} from './types';

const STORAGE_KEY = 'iron_table_franchise_v2';

const DEFAULT_MASTERY: MoveMasteryMap = {
  postingTopRoll: { level: 1, xp: 0 },
  lowHandTopRoll: { level: 1, xp: 0 },
  deepHook: { level: 1, xp: 0 },
  flopWristPress: { level: 1, xp: 0 },
  kingsMove: { level: 1, xp: 0 },
  sidePressureHit: { level: 1, xp: 0 },
  shoulderRoll: { level: 1, xp: 0 },
  defensiveDrag: { level: 1, xp: 0 },
};

const DEFAULT_PROGRESS: PlayerProgress = {
  name: 'CHALLENGER',
  fighter: {
    name: 'CHALLENGER',
    nickname: 'IRON GRIP',
    country: 'USA',
    weightClass: '95kg',
    archetype: 'allRounder',
    skinTone: '#d9a47e',
    shirtColor: '#1d4ed8',
    wristbandColor: '#0077ff',
    appearance: {
      build: 'athletic',
      hairStyle: 'shortFade',
      hairColor: '#1a1614',
      beardStyle: 'stubble',
      outfit: 'compressionTee',
    },
    created: false,
  },
  stats: {
    pronation: 24,
    cupping: 24,
    rising: 22,
    backPressure: 25,
    sidePressure: 24,
    press: 22,
  },
  prHistory: {
    pronation: 24,
    cupping: 24,
    rising: 22,
    backPressure: 25,
    sidePressure: 24,
    press: 22,
  },
  moveMastery: DEFAULT_MASTERY,
  tier: 1,
  rankedElo: 1000,
  belts: [],
  titleDefenses: 0,
  fans: 1200,
  fitness: 72,
  weeklyPoints: 100,
  activeContract: null,
  tendonHealth: 100,
  energy: 100,
  day: 1,
  cash: 150,
  wins: 0,
  losses: 0,
  tournamentsWon: 0,
  defeatedIds: [],
  loadout: ['postingTopRoll', 'deepHook', 'flopWristPress', 'kingsMove'],
};

type ActiveTab = 'camp' | 'gym' | 'arena' | 'career' | 'tournament' | 'online' | 'fighter';

function addMoveXp(
  mastery: MoveMasteryMap,
  moveId: MoveId,
  xpGain: number
): MoveMasteryMap {
  const cur = mastery[moveId];
  if (!cur || cur.level >= 5) return mastery;
  let totalXp = cur.xp + xpGain;
  let lvl = cur.level;
  while (totalXp >= 100 && lvl < 5) {
    totalXp -= 100;
    lvl = (lvl + 1) as 1 | 2 | 3 | 4 | 5;
  }
  return {
    ...mastery,
    [moveId]: { level: lvl, xp: lvl >= 5 ? 100 : totalXp },
  };
}

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const { progress: decoded, tampered } = decodeSignedSave(saved);
      if (tampered) {
        console.warn('[IRON TABLE] Tampered save detected — reset to default profile.');
        return DEFAULT_PROGRESS;
      }
      if (decoded) {
        return {
          ...DEFAULT_PROGRESS,
          ...decoded,
          fighter: { ...DEFAULT_PROGRESS.fighter, ...(decoded.fighter ?? {}) },
          moveMastery: {
            ...DEFAULT_MASTERY,
            ...(decoded.moveMastery ?? {}),
          },
        };
      }
    } catch {
      // ignore
    }
    return DEFAULT_PROGRESS;
  });

  const [tab, setTab] = useState<ActiveTab>('camp');
  const [matchMode, setMatchMode] = useState<MatchMode>('career');
  const [selectedOpponent, setSelectedOpponent] = useState<OpponentProfile>(
    FULL_ROSTER[0]
  );
  const [matchKey, setMatchKey] = useState(0);
  const [muted, setMuted] = useState(false);
  const [customFighterUrl, setCustomFighterUrl] = useState<string | null>(null);
  const [customFighterName, setCustomFighterName] = useState<string | null>(null);
  const [postFight, setPostFight] = useState<PostFightSummary | null>(null);
  const [tournament, setTournament] = useState<TournamentState | null>(null);
  const [onlineSession, setOnlineSession] = useState<OnlineSession | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, encodeSignedSave(progress));
    } catch {
      // ignore
    }
  }, [progress]);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  };

  const handleUploadFighterGlb = (file: File) => {
    if (customFighterUrl) URL.revokeObjectURL(customFighterUrl);
    const url = URL.createObjectURL(file);
    setCustomFighterUrl(url);
    setCustomFighterName(file.name);
  };

  const handleSaveFighter = (identity: FighterIdentity, applyArchetype: boolean) => {
    setProgress((prev) => {
      let nextStats = { ...prev.stats };
      let nextMastery = { ...prev.moveMastery };
      if (applyArchetype) {
        if (identity.archetype === 'topRoller') {
          nextStats = { pronation: 28, cupping: 22, rising: 27, backPressure: 26, sidePressure: 21, press: 20 };
          nextMastery = { ...nextMastery, postingTopRoll: { level: 2, xp: 0 } };
        } else if (identity.archetype === 'hooker') {
          nextStats = { pronation: 22, cupping: 29, rising: 21, backPressure: 27, sidePressure: 26, press: 22 };
          nextMastery = { ...nextMastery, deepHook: { level: 2, xp: 0 } };
        } else if (identity.archetype === 'presser') {
          nextStats = { pronation: 22, cupping: 23, rising: 20, backPressure: 23, sidePressure: 27, press: 30 };
          nextMastery = { ...nextMastery, flopWristPress: { level: 2, xp: 0 } };
        } else {
          nextMastery = { ...nextMastery, lowHandTopRoll: { level: 2, xp: 0 } };
        }
      }
      return {
        ...prev,
        name: identity.name,
        fighter: identity,
        stats: nextStats,
        moveMastery: nextMastery,
      };
    });
    setTab('camp');
  };

  const handleCompleteTraining = (station: GymStation, gainKg: number) => {
    if (station.stat === 'recovery') return;
    const statKey = station.stat as StatKey;
    setProgress((prev) => {
      const cur = prev.stats[statKey];
      // Diminishing returns above 80 KG so players don't trivially out-scale Tier 4 & Ranked!
      const dimMult =
        cur >= 130 ? 0.15 : cur >= 105 ? 0.3 : cur >= 80 ? 0.55 : 1.0;
      const effectiveGain = Math.max(0.2, gainKg * dimMult);
      const nextVal = Math.min(155, Math.round((cur + effectiveGain) * 10) / 10);
      return {
        ...prev,
        stats: { ...prev.stats, [statKey]: nextVal },
        prHistory: {
          ...prev.prHistory,
          [statKey]: Math.max(prev.prHistory[statKey], nextVal),
        },
        energy: Math.max(0, prev.energy - station.energyCost),
        tendonHealth: Math.max(15, prev.tendonHealth - station.tendonStrain),
        fitness: Math.min(100, prev.fitness + 5),
      };
    });
  };

  const handleRestDay = (proRehab: boolean) => {
    setProgress((prev) => {
      if (proRehab) {
        if (prev.cash < 35) return prev;
        return {
          ...prev,
          day: prev.day + 1,
          cash: prev.cash - 35,
          energy: 100,
          tendonHealth: Math.min(100, prev.tendonHealth + 32),
        };
      }
      const nextStats = { ...prev.stats };
      if (prev.energy > 75) {
        const keys = Object.keys(nextStats) as StatKey[];
        const topKey = keys.reduce((a, b) => (nextStats[a] >= nextStats[b] ? a : b));
        nextStats[topKey] = Math.max(18, Math.round((nextStats[topKey] - 0.3) * 10) / 10);
      }
      return {
        ...prev,
        day: prev.day + 1,
        stats: nextStats,
        energy: Math.min(100, prev.energy + 55),
        tendonHealth: Math.min(100, prev.tendonHealth + 10),
      };
    });
  };

  // Fight Camp Actions
  const handleSignContract = (contract: FightContract) => {
    setProgress((prev) => ({
      ...prev,
      activeContract: contract,
      weeklyPoints: 100,
    }));
  };

  const handleCampSparMove = (moveId: MoveId) => {
    setProgress((prev) => {
      if (prev.weeklyPoints < 25) return prev;
      return {
        ...prev,
        weeklyPoints: prev.weeklyPoints - 25,
        fitness: Math.min(100, prev.fitness + 10),
        moveMastery: addMoveXp(prev.moveMastery, moveId, 50),
      };
    });
  };

  const handleCampMediaHype = () => {
    setProgress((prev) => {
      if (prev.weeklyPoints < 20 || !prev.activeContract) return prev;
      return {
        ...prev,
        weeklyPoints: prev.weeklyPoints - 20,
        fans: prev.fans + 280,
        activeContract: {
          ...prev.activeContract,
          hype: Math.min(100, prev.activeContract.hype + 18),
        },
      };
    });
  };

  const handleCampRecovery = () => {
    setProgress((prev) => {
      if (prev.weeklyPoints < 20) return prev;
      return {
        ...prev,
        weeklyPoints: prev.weeklyPoints - 20,
        tendonHealth: Math.min(100, prev.tendonHealth + 20),
        fitness: Math.min(100, prev.fitness + 16),
        energy: 100,
      };
    });
  };

  const handleAdvanceWeek = () => {
    setProgress((prev) => {
      if (!prev.activeContract) return prev;
      return {
        ...prev,
        day: prev.day + 7,
        weeklyPoints: 100,
        energy: 100,
        tendonHealth: Math.min(100, prev.tendonHealth + 14),
        activeContract: {
          ...prev.activeContract,
          weeksLeft: Math.max(0, prev.activeContract.weeksLeft - 1),
        },
      };
    });
  };

  const handleUpdateLoadout = (slotIndex: number, moveId: MoveId) => {
    setProgress((prev) => {
      const nextLoadout = [...prev.loadout] as [MoveId, MoveId, MoveId, MoveId];
      nextLoadout[slotIndex] = moveId;
      return { ...prev, loadout: nextLoadout };
    });
  };

  const handleStartMatch = (opp: OpponentProfile, mode: MatchMode) => {
    setSelectedOpponent(opp);
    setMatchMode(mode);
    setOnlineSession(null);
    setMatchKey((k) => k + 1);
    setTab('arena');
  };

  const handleStartVersusMatch = () => {
    setMatchMode('versus');
    setOnlineSession(null);
    setMatchKey((k) => k + 1);
    setTab('arena');
  };

  const handleOnlineMatchReady = (session: OnlineSession) => {
    setOnlineSession(session);
    setMatchMode('online');
    setMatchKey((k) => k + 1);
    setTab('arena');
  };

  const handleMatchFinish = (
    won: boolean,
    opp: OpponentProfile | undefined,
    telemetry: MatchTelemetry,
    scoreText: string
  ) => {
    if (!opp) return;

    // Tournament progression
    if (matchMode === 'tournament' && tournament) {
      if (!won) {
        setTournament({ ...tournament, round: 'ELIMINATED', currentOpponent: null });
      } else if (tournament.round === 'QF') {
        const qfW = [
          progress.fighter.name,
          tournament.opponents[1].name,
          tournament.opponents[3].name,
          tournament.opponents[5].name,
        ];
        setTournament({
          ...tournament,
          round: 'SF',
          qfWinners: qfW,
          currentOpponent: tournament.opponents[1],
        });
      } else if (tournament.round === 'SF') {
        const sfW = [progress.fighter.name, tournament.opponents[5].name];
        setTournament({
          ...tournament,
          round: 'FINAL',
          sfWinners: sfW,
          currentOpponent: tournament.opponents[5],
        });
      } else if (tournament.round === 'FINAL') {
        setTournament({
          ...tournament,
          round: 'WON',
          currentOpponent: null,
          championName: progress.fighter.name,
        });
        setProgress((prev) => ({
          ...prev,
          cash: prev.cash + 750,
          fans: prev.fans + 1200,
          tournamentsWon: prev.tournamentsWon + 1,
        }));
      }
      return;
    }

    // Career / Fight Night progression & Post-Fight Telemetry Modal
    const contract = progress.activeContract;
    const isContractMatch = contract && contract.opponentId === opp.id;
    const basePurse = won ? opp.rewardCash : Math.round(opp.rewardCash * 0.2);
    const hypeBonus =
      won && isContractMatch
        ? Math.round(basePurse * ((contract.hype + contract.purseBonusPct) / 140))
        : 0;
    const fansDelta = won
      ? 350 + (isContractMatch ? contract.hype * 6 : 0)
      : -120;

    let beltAwarded: string | undefined;
    let nextTier = progress.tier;
    if (won && opp.isTierChampion) {
      const tierInfo = LEAGUE_TIERS.find((t) => t.tier === opp.tier);
      if (tierInfo && !progress.belts.includes(tierInfo.beltName)) {
        beltAwarded = tierInfo.beltName;
      }
      if (opp.tier === progress.tier && progress.tier < 4) {
        nextTier = (progress.tier + 1) as 1 | 2 | 3 | 4;
      }
    }

    const isRankedMatch = opp.id.startsWith('online-bot-');
    const eloDelta = isRankedMatch ? (won ? 34 : -20) : 0;

    // Move XP from moves used in the match
    const moveXpGained: Partial<Record<MoveId, number>> = {};
    for (const [mId, secs] of Object.entries(telemetry.movesUsed)) {
      const xp = Math.min(45, Math.max(8, Math.round((secs ?? 0) * 6)));
      moveXpGained[mId as MoveId] = xp;
    }

    setProgress((prev) => {
      let nextMastery = { ...prev.moveMastery };
      for (const [mId, xp] of Object.entries(moveXpGained)) {
        nextMastery = addMoveXp(nextMastery, mId as MoveId, xp ?? 0);
      }
      const alreadyBeat = prev.defeatedIds.includes(opp.id);
      return {
        ...prev,
        wins: prev.wins + (won ? 1 : 0),
        losses: prev.losses + (won ? 0 : 1),
        rankedElo: Math.max(800, (prev.rankedElo ?? 1000) + eloDelta),
        cash: prev.cash + basePurse + hypeBonus,
        fans: Math.max(100, prev.fans + fansDelta),
        tier: nextTier,
        belts: beltAwarded ? [...prev.belts, beltAwarded] : prev.belts,
        titleDefenses:
          won && opp.tier === 3 && prev.belts.length >= 3
            ? prev.titleDefenses + 1
            : prev.titleDefenses,
        activeContract: isContractMatch ? null : prev.activeContract,
        tendonHealth: Math.max(20, prev.tendonHealth - 8),
        moveMastery: nextMastery,
        defeatedIds:
          won && !alreadyBeat ? [...prev.defeatedIds, opp.id] : prev.defeatedIds,
      };
    });

    setPostFight({
      won,
      opponent: opp,
      scoreText,
      telemetry,
      basePurse,
      hypeBonus,
      fansDelta,
      beltAwarded,
      moveXpGained,
    });
  };

  return (
    <div className="app-shell">
      {/* Brutalist PPV Franchise Top Bar */}
      <header className="ppv-topbar">
        <div className="ppv-brand">
          <span className="ppv-brand-title">IRON TABLE</span>
          <span className="ppv-brand-tag">TIER {progress.tier} // PPV</span>
        </div>

        <nav className="ppv-nav">
          <button
            type="button"
            className={`ppv-tab ${tab === 'camp' ? 'active' : ''}`}
            onClick={() => setTab('camp')}
          >
            01 // CAMP
          </button>
          <button
            type="button"
            className={`ppv-tab ${tab === 'gym' ? 'active' : ''}`}
            onClick={() => setTab('gym')}
          >
            02 // IRON BAY
          </button>
          <button
            type="button"
            className={`ppv-tab ${tab === 'career' ? 'active' : ''}`}
            onClick={() => setTab('career')}
          >
            03 // FIGHT CARD
          </button>
          <button
            type="button"
            className={`ppv-tab ${tab === 'tournament' ? 'active' : ''}`}
            onClick={() => setTab('tournament')}
          >
            04 // GRAND PRIX
          </button>
          <button
            type="button"
            className={`ppv-tab ${tab === 'online' ? 'active' : ''}`}
            onClick={() => setTab('online')}
          >
            05 // ONLINE PVP
          </button>
          <button
            type="button"
            className={`ppv-tab ${tab === 'fighter' ? 'active' : ''}`}
            onClick={() => setTab('fighter')}
          >
            ARM WRESTLER
          </button>
        </nav>

        <div className="ppv-telemetry-strip">
          <div className="ppv-cell">
            REC <strong>{progress.wins}-{progress.losses}</strong>
          </div>
          <div className="ppv-cell accent">
            PURSE <strong>${progress.cash}</strong>
          </div>
          <button
            type="button"
            className="ppv-mute-btn"
            onClick={toggleMute}
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? <VolumeX size={16} color="#ff2200" /> : <Volume2 size={16} color="#ffd400" />}
          </button>
        </div>
      </header>

      <main className="screen-body">
        {tab === 'camp' && (
          <FightCampScreen
            progress={progress}
            onSignContract={handleSignContract}
            onCampSparMove={handleCampSparMove}
            onCampMediaHype={handleCampMediaHype}
            onCampRecovery={handleCampRecovery}
            onAdvanceWeek={handleAdvanceWeek}
            onGoToIronBay={() => setTab('gym')}
            onStartFightNight={(opp) => handleStartMatch(opp, 'career')}
          />
        )}

        {tab === 'gym' && (
          <GymScreen
            progress={progress}
            onCompleteTraining={handleCompleteTraining}
            onRestDay={handleRestDay}
          />
        )}

        {tab === 'arena' && (
          <MatchScreen
            key={matchKey}
            mode={matchMode}
            progress={progress}
            opponent={selectedOpponent}
            customFighterUrl={customFighterUrl}
            onlineSession={onlineSession}
            onMatchFinish={handleMatchFinish}
            onExit={() => {
              if (onlineSession) {
                onlineSession.peer.destroy();
                setOnlineSession(null);
              }
              setTab(
                matchMode === 'tournament'
                  ? 'tournament'
                  : matchMode === 'online'
                  ? 'online'
                  : 'camp'
              );
            }}
          />
        )}

        {tab === 'career' && (
          <CareerScreen
            progress={progress}
            customFighterName={customFighterName}
            onUploadFighterGlb={handleUploadFighterGlb}
            onUpdateLoadout={handleUpdateLoadout}
            onStartCareerMatch={(opp) => handleStartMatch(opp, 'career')}
            onStartVersusMatch={handleStartVersusMatch}
          />
        )}

        {tab === 'tournament' && (
          <TournamentScreen
            progress={progress}
            tournament={tournament}
            onStartNewTournament={() =>
              setTournament(createNewTournament(progress.tier))
            }
            onFightNextMatch={(opp) => handleStartMatch(opp, 'tournament')}
          />
        )}

        {tab === 'online' && (
          <OnlineLobbyScreen
            progress={progress}
            onOnlineMatchReady={handleOnlineMatchReady}
            onBotBackfillMatch={(botOpp) => handleStartMatch(botOpp, 'career')}
          />
        )}

        {tab === 'fighter' && (
          <FighterCreatorScreen
            progress={progress}
            onSaveFighter={handleSaveFighter}
          />
        )}
      </main>

      {postFight && (
        <PostFightModal
          summary={postFight}
          onContinue={() => {
            setPostFight(null);
            setTab('camp');
          }}
        />
      )}
    </div>
  );
}
