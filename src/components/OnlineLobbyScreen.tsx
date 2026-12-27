import React, { useEffect, useRef, useState } from 'react';
import Peer, { DataConnection } from 'peerjs';
import { sanitizeFighterStats } from '../utils/saveIntegrity';
import {
  BeardStyle,
  BodyBuild,
  FighterAppearance,
  FighterStats,
  HairStyle,
  MoveId,
  OpponentProfile,
  OutfitStyle,
  PlayerProgress,
} from '../types';

export interface OnlineFighterPayload {
  name: string;
  stats: FighterStats;
  loadout: [MoveId, MoveId, MoveId, MoveId];
  skinTone: string;
  shirtColor: string;
  appearance?: FighterAppearance;
}

export interface OnlineSession {
  peer: Peer;
  conn: DataConnection;
  isHost: boolean;
  roomCode: string;
  ruleMode: 'equalized' | 'open';
  remoteFighter: OnlineFighterPayload;
}

interface OnlineLobbyScreenProps {
  progress: PlayerProgress;
  onOnlineMatchReady: (session: OnlineSession) => void;
  onBotBackfillMatch: (botOpponent: OpponentProfile) => void;
}

const BOT_TAGS = [
  { tag: 'KINGS_MOVE_99', country: 'USA' },
  { tag: 'PRONATOR_PRO', country: 'CAN' },
  { tag: 'HOOK_MONSTER', country: 'GEO' },
  { tag: 'IRON_WRIST_X', country: 'SWE' },
  { tag: 'FLOP_PRESS_GOD', country: 'RUS' },
  { tag: 'STRAP_DEMON', country: 'KAZ' },
  { tag: 'KNUCKLE_HIGH', country: 'UKR' },
  { tag: 'SIDE_HIT_KO', country: 'BUL' },
  { tag: 'TENDON_STEEL', country: 'TUR' },
  { tag: 'DEEP_CUP_77', country: 'ITA' },
  { tag: 'POST_TOPROLL', country: 'POL' },
  { tag: 'UNDER_TABLE_V', country: 'BRA' },
  { tag: 'FLASH_PIN_88', country: 'JPN' },
  { tag: 'BACK_PRESSURE', country: 'GER' },
  { tag: 'WRIST_CRUSHER', country: 'AUS' },
  { tag: 'CHALK_REAPER', country: 'GBR' },
  { tag: 'ELBOW_FOUL_0', country: 'ROU' },
  { tag: 'LOW_HAND_ACE', country: 'FRA' },
  { tag: 'PAD_HUNTER', country: 'NOR' },
  { tag: 'GRIP_CLIMBER', country: 'LAT' },
  { tag: 'SLIP_TO_STRAP', country: 'SVK' },
  { tag: 'FOREARM_KING', country: 'MEX' },
  { tag: 'SHOULDER_ROLL', country: 'HUN' },
  { tag: 'DEVIL_HOOK', country: 'SRB' },
];

interface BotArchetype {
  style: string;
  primaryMove: MoveId;
  loadout: [MoveId, MoveId, MoveId, MoveId];
  weights: FighterStats; // multipliers averaging ~1.00
  aiAggression: number;
  aiCounterSkill: number;
  bio: string;
}

const BOT_ARCHETYPES: BotArchetype[] = [
  {
    style: 'POSTING TOP-ROLL SNIPER',
    primaryMove: 'postingTopRoll',
    loadout: ['postingTopRoll', 'lowHandTopRoll', 'kingsMove', 'sidePressureHit'],
    weights: { pronation: 1.24, rising: 1.2, backPressure: 1.16, cupping: 0.78, sidePressure: 0.84, press: 0.78 },
    aiAggression: 0.72,
    aiCounterSkill: 0.78,
    bio: 'Climbs high on the fingers and peels wrists open with brutal pronation.',
  },
  {
    style: 'DEEP HOOK GRINDER',
    primaryMove: 'deepHook',
    loadout: ['deepHook', 'sidePressureHit', 'flopWristPress', 'lowHandTopRoll'],
    weights: { pronation: 0.82, rising: 0.82, backPressure: 0.94, cupping: 1.26, sidePressure: 1.22, press: 0.94 },
    aiAggression: 0.84,
    aiCounterSkill: 0.68,
    bio: 'Sets a crushing cup off the GO and drags opponents into an inside war.',
  },
  {
    style: 'FLOP-WRIST PRESSER',
    primaryMove: 'flopWristPress',
    loadout: ['flopWristPress', 'sidePressureHit', 'deepHook', 'postingTopRoll'],
    weights: { pronation: 0.76, rising: 0.84, backPressure: 0.82, cupping: 0.92, sidePressure: 1.26, press: 1.4 },
    aiAggression: 0.9,
    aiCounterSkill: 0.64,
    bio: 'Gives up wrist on purpose to commit the shoulder and smash straight down.',
  },
  {
    style: "KING'S MOVE WALL",
    primaryMove: 'kingsMove',
    loadout: ['kingsMove', 'postingTopRoll', 'lowHandTopRoll', 'flopWristPress'],
    weights: { pronation: 1.28, rising: 1.12, backPressure: 1.24, cupping: 0.74, sidePressure: 0.8, press: 0.82 },
    aiAggression: 0.48,
    aiCounterSkill: 0.88,
    bio: 'Drops under the table on bone lock, bleeds your stamina, then counters.',
  },
  {
    style: 'LOW-HAND ASSASSIN',
    primaryMove: 'lowHandTopRoll',
    loadout: ['lowHandTopRoll', 'postingTopRoll', 'deepHook', 'sidePressureHit'],
    weights: { pronation: 1.2, rising: 0.92, backPressure: 1.18, cupping: 1.04, sidePressure: 0.92, press: 0.74 },
    aiAggression: 0.76,
    aiCounterSkill: 0.82,
    bio: 'Attacks the bottom fingers to kill hookers before they can cup in.',
  },
  {
    style: 'SIDE-PRESSURE FLASH',
    primaryMove: 'shoulderRoll',
    loadout: ['shoulderRoll', 'sidePressureHit', 'flopWristPress', 'defensiveDrag'],
    weights: { pronation: 0.88, rising: 0.86, backPressure: 0.88, cupping: 1.12, sidePressure: 1.32, press: 0.94 },
    aiAggression: 0.94,
    aiCounterSkill: 0.68,
    bio: 'Explodes sideways on GO with a ferocious Shoulder Roll to flash-pin before you adjust.',
  },
];

const BOT_SKIN_TONES = ['#f2c9a8', '#e0b08b', '#d19972', '#b97c54', '#8d5535', '#6b3e26'];
const BOT_SHIRT_COLORS = ['#b91c1c', '#0f766e', '#7c2d12', '#4c1d95', '#1e3a8a', '#3f6212', '#334155', '#9f1239'];
const BOT_HAIR_STYLES: HairStyle[] = ['shortFade', 'buzz', 'longShaggy', 'mohawk', 'bald'];
const BOT_BEARD_STYLES: BeardStyle[] = ['none', 'stubble', 'goatee', 'fullBeard', 'heavyHulkBeard'];
const BOT_OUTFITS: OutfitStyle[] = ['compressionTee', 'tankTop', 'sleevelessHoodie'];
const BOT_HAIR_COLORS = ['#121010', '#2b1e16', '#5c4028', '#7a6c5d', '#3b2416'];
const ARCHETYPE_BUILDS: BodyBuild[][] = [
  ['tallLanky', 'lean'],       // Posting Top-Roll Sniper
  ['stocky', 'athletic'],      // Deep Hook Grinder
  ['hulk', 'stocky'],          // Flop-Wrist Presser
  ['tallLanky', 'stocky'],     // King's Move Wall
  ['athletic', 'lean'],        // Low-Hand Assassin
  ['hulk', 'athletic'],        // Side-Pressure Flash
];

let lastBotTagIdx = -1;
let lastBotArchetypeIdx = -1;

function pickNonRepeating(len: number, lastIdx: number): number {
  if (len <= 1) return 0;
  let idx = Math.floor(Math.random() * len);
  if (idx === lastIdx) idx = (idx + 1 + Math.floor(Math.random() * (len - 1))) % len;
  return idx;
}

export function getRankedDivision(elo: number): {
  label: string;
  color: string;
  tier: 1 | 2 | 3 | 4;
  kgMult: number;
  aiBoost: number;
} {
  if (elo >= 1800) {
    return { label: 'GRANDMASTER', color: '#f97316', tier: 4, kgMult: 1.12, aiBoost: 0.14 };
  }
  if (elo >= 1500) {
    return { label: 'DIAMOND', color: '#38bdf8', tier: 3, kgMult: 1.07, aiBoost: 0.1 };
  }
  if (elo >= 1250) {
    return { label: 'GOLD', color: '#ffd400', tier: 3, kgMult: 1.03, aiBoost: 0.06 };
  }
  if (elo >= 1080) {
    return { label: 'SILVER', color: '#cbd5e1', tier: 2, kgMult: 0.99, aiBoost: 0.03 };
  }
  return { label: 'BRONZE', color: '#d97706', tier: 1, kgMult: 0.95, aiBoost: 0 };
}

function createRankedBot(
  ruleMode: 'equalized' | 'open',
  progress: PlayerProgress
): OpponentProfile {
  const tagIdx = pickNonRepeating(BOT_TAGS.length, lastBotTagIdx);
  const archIdx = pickNonRepeating(BOT_ARCHETYPES.length, lastBotArchetypeIdx);
  lastBotTagIdx = tagIdx;
  lastBotArchetypeIdx = archIdx;

  const { tag, country } = BOT_TAGS[tagIdx];
  const arch = BOT_ARCHETYPES[archIdx];
  const avg = Object.values(progress.stats).reduce((a, b) => a + b, 0) / 6;
  const elo = progress.rankedElo ?? 1000;
  const division = getRankedDivision(elo);

  const jitter = 0.96 + Math.random() * 0.12; // challenging match-to-match variance
  const eloFloorKg = 24 + Math.max(0, (elo - 1000) * 0.085);
  const baseKg =
    ruleMode === 'equalized'
      ? 45
      : Math.max(eloFloorKg, Math.round(avg * division.kgMult * jitter));

  const scaleStat = (w: number) => Math.max(16, Math.round(baseKg * w));
  const skinTone = BOT_SKIN_TONES[Math.floor(Math.random() * BOT_SKIN_TONES.length)];
  const shirtColor = BOT_SHIRT_COLORS[Math.floor(Math.random() * BOT_SHIRT_COLORS.length)];
  const buildPool = ARCHETYPE_BUILDS[archIdx] ?? ['athletic'];
  const build = buildPool[Math.floor(Math.random() * buildPool.length)];
  const appearance: FighterAppearance = {
    build,
    hairStyle: BOT_HAIR_STYLES[Math.floor(Math.random() * BOT_HAIR_STYLES.length)],
    hairColor: BOT_HAIR_COLORS[Math.floor(Math.random() * BOT_HAIR_COLORS.length)],
    beardStyle:
      build === 'hulk'
        ? 'heavyHulkBeard'
        : BOT_BEARD_STYLES[Math.floor(Math.random() * BOT_BEARD_STYLES.length)],
    outfit: BOT_OUTFITS[Math.floor(Math.random() * BOT_OUTFITS.length)],
  };

  return {
    id: `online-bot-${Date.now()}-${archIdx}`,
    name: `${tag} [${division.label}]`,
    nickname: arch.style,
    country,
    tier: division.tier,
    style: arch.style,
    bio: arch.bio,
    rank: Math.max(1, Math.round((2200 - elo) / 40)),
    bestOf: division.tier >= 3 ? 5 : 3,
    rewardCash: 120 + division.tier * 65,
    primaryMove: arch.primaryMove,
    loadout: arch.loadout,
    aiAggression: Math.min(0.97, arch.aiAggression + division.aiBoost),
    aiCounterSkill: Math.min(0.97, arch.aiCounterSkill + division.aiBoost),
    skinTone,
    shirtColor,
    appearance,
    stats: {
      pronation: scaleStat(arch.weights.pronation),
      cupping: scaleStat(arch.weights.cupping),
      rising: scaleStat(arch.weights.rising),
      backPressure: scaleStat(arch.weights.backPressure),
      sidePressure: scaleStat(arch.weights.sidePressure),
      press: scaleStat(arch.weights.press),
    },
  };
}

export const OnlineLobbyScreen: React.FC<OnlineLobbyScreenProps> = ({
  progress,
  onOnlineMatchReady,
  onBotBackfillMatch,
}) => {
  const [ruleMode, setRuleMode] = useState<'equalized' | 'open'>('equalized');
  const [joinCode, setJoinCode] = useState('');
  const [status, setStatus] = useState<string>(
    'P2P WEBRTC READY // CREATE A ROOM CODE OR JOIN A FRIEND ANYWHERE'
  );
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [searchingBotCountdown, setSearchingBotCountdown] = useState<number | null>(null);

  const peerRef = useRef<Peer | null>(null);
  const handedOffRef = useRef(false);
  const botTimerRef = useRef<number | null>(null);

  const myFighter: OnlineFighterPayload = {
    name: progress.fighter.name,
    stats: progress.stats,
    loadout: progress.loadout,
    skinTone: progress.fighter.skinTone,
    shirtColor: progress.fighter.shirtColor,
    appearance: progress.fighter.appearance,
  };

  useEffect(() => {
    return () => {
      if (botTimerRef.current) window.clearInterval(botTimerRef.current);
      if (!handedOffRef.current && peerRef.current) {
        peerRef.current.destroy();
      }
    };
  }, []);

  const cleanupPeer = () => {
    if (peerRef.current) {
      peerRef.current.destroy();
      peerRef.current = null;
    }
  };

  const handleCreateRoom = () => {
    cleanupPeer();
    setBusy(true);
    const digits = String(Math.floor(1000 + Math.random() * 9000));
    const code = `IRON-${digits}`;
    const peerId = `irontable-${digits}`;
    setStatus(`OPENING P2P ROOM ${code}...`);

    const peer = new Peer(peerId, { debug: 0 });
    peerRef.current = peer;

    peer.on('open', () => {
      setCreatedCode(code);
      setBusy(false);
      setStatus(`ROOM ${code} LIVE! SEND THIS CODE TO YOUR FRIEND TO JOIN.`);
    });

    peer.on('connection', (conn) => {
      setStatus('OPPONENT CONNECTING... LOCKING HANDS!');
      conn.on('open', () => {
        conn.send({ type: 'hello', fighter: myFighter, ruleMode });
      });
      conn.on('data', (raw: unknown) => {
        const msg = raw as { type?: string; fighter?: OnlineFighterPayload };
        if (msg?.type === 'hello' && msg.fighter && !handedOffRef.current) {
          handedOffRef.current = true;
          const safeRemote: OnlineFighterPayload = {
            ...msg.fighter,
            name: String(msg.fighter.name || 'CHALLENGER').slice(0, 24),
            stats: sanitizeFighterStats(msg.fighter.stats, 45),
          };
          onOnlineMatchReady({
            peer,
            conn,
            isHost: true,
            roomCode: code,
            ruleMode,
            remoteFighter: safeRemote,
          });
        }
      });
    });

    peer.on('error', (err) => {
      setBusy(false);
      setStatus(`P2P ERROR: ${err.message || 'Could not open room — try again.'}`);
    });
  };

  const handleJoinRoom = () => {
    const clean = joinCode.trim().toUpperCase().replace(/^IRON-?/, '');
    if (clean.length < 4) {
      setStatus('ENTER A VALID 4-DIGIT CODE (E.G. IRON-4821)');
      return;
    }
    cleanupPeer();
    setBusy(true);
    const targetPeerId = `irontable-${clean}`;
    const displayCode = `IRON-${clean}`;
    setStatus(`CONNECTING TO ROOM ${displayCode}...`);

    const peer = new Peer({ debug: 0 });
    peerRef.current = peer;

    peer.on('open', () => {
      const conn = peer.connect(targetPeerId, { reliable: true });
      conn.on('open', () => {
        setStatus(`CONNECTED TO ${displayCode}! SYNCING FIGHTERS...`);
        conn.send({ type: 'hello', fighter: myFighter });
      });
      conn.on('data', (raw: unknown) => {
        const msg = raw as {
          type?: string;
          fighter?: OnlineFighterPayload;
          ruleMode?: 'equalized' | 'open';
        };
        if (msg?.type === 'hello' && msg.fighter && !handedOffRef.current) {
          handedOffRef.current = true;
          const safeRemote: OnlineFighterPayload = {
            ...msg.fighter,
            name: String(msg.fighter.name || 'HOST').slice(0, 24),
            stats: sanitizeFighterStats(msg.fighter.stats, 45),
          };
          onOnlineMatchReady({
            peer,
            conn,
            isHost: false,
            roomCode: displayCode,
            ruleMode: msg.ruleMode ?? 'equalized',
            remoteFighter: safeRemote,
          });
        }
      });
      conn.on('error', () => {
        setBusy(false);
        setStatus(`FAILED TO CONNECT TO ${displayCode}. CHECK THE CODE!`);
      });
    });

    peer.on('error', (err) => {
      setBusy(false);
      setStatus(`JOIN ERROR: ${err.message || 'Room not found.'}`);
    });
  };

  const startQuickMatchBot = () => {
    if (botTimerRef.current) window.clearInterval(botTimerRef.current);
    let secs = 2;
    setSearchingBotCountdown(secs);
    setStatus('MATCHING AGAINST RANKED ONLINE BOT...');
    botTimerRef.current = window.setInterval(() => {
      secs -= 1;
      setSearchingBotCountdown(secs);
      if (secs <= 0) {
        if (botTimerRef.current) window.clearInterval(botTimerRef.current);
        setSearchingBotCountdown(null);
        onBotBackfillMatch(createRankedBot(ruleMode, progress));
      }
    }, 1000);
  };

  const shareUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://iron-table-3d.vercel.app';
  const myElo = progress.rankedElo ?? 1000;
  const myDiv = getRankedDivision(myElo);

  return (
    <div className="split-console">
      <div className="split-pane left">
        <div className="pane-header">
          <div>
            <div className="pane-kicker">SERVERLESS PEER-TO-PEER WEBRTC 1V1</div>
            <div className="pane-title">ONLINE MULTIPLAYER LOBBY</div>
          </div>
          <span
            className="stamp-tag"
            style={{ background: myDiv.color, color: '#090b10', fontWeight: 900 }}
          >
            {myDiv.label} // {myElo} ELO
          </span>
        </div>

        <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Ranked Division Ladder Strip */}
          <div
            style={{
              padding: '12px 16px',
              background: '#0d1018',
              border: '1px solid var(--line-hard)',
              borderLeft: `5px solid ${myDiv.color}`,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: '#9ca3af' }}>RANKED LADDER STANDING</div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, color: myDiv.color }}>
                {myDiv.label} DIVISION — {myElo} ELO
              </div>
            </div>
            <div style={{ textAlign: 'right', fontSize: 12, color: '#cbd5e1' }}>
              <div>BRONZE → SILVER → GOLD → DIAMOND → GM</div>
              <div style={{ color: '#ffd400' }}>Bots scale dynamically to your Elo &amp; KG!</div>
            </div>
          </div>
          {/* Stat Rule Mode */}
          <div>
            <div className="pane-kicker" style={{ marginBottom: 8 }}>
              MATCH STAT RULES
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                type="button"
                onClick={() => setRuleMode('equalized')}
                style={{
                  padding: 14,
                  textAlign: 'left',
                  background: ruleMode === 'equalized' ? '#1f2535' : '#11141c',
                  border: `2px solid ${
                    ruleMode === 'equalized' ? '#ffd400' : 'var(--line-dim)'
                  }`,
                }}
              >
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 20 }}>
                  RANKED EQUALIZED
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#c4cbd6' }}>
                  Equal 45 KG base stats — 100% skill, setup &amp; counters
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRuleMode('open')}
                style={{
                  padding: 14,
                  textAlign: 'left',
                  background: ruleMode === 'open' ? '#1f2535' : '#11141c',
                  border: `2px solid ${
                    ruleMode === 'open' ? '#ffd400' : 'var(--line-dim)'
                  }`,
                }}
              >
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 20 }}>
                  OPEN WEIGHT (SAVED PRs)
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#c4cbd6' }}>
                  Both players bring their locally saved Iron Bay PRs
                </div>
              </button>
            </div>
          </div>

          {/* Create Room & Quick Match */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <button
              type="button"
              className="btn-brutal"
              style={{ padding: '16px', fontSize: 20 }}
              disabled={busy}
              onClick={handleCreateRoom}
            >
              CREATE PRIVATE ROOM
            </button>

            <button
              type="button"
              className="btn-steel"
              style={{ padding: '16px', fontSize: 16 }}
              disabled={searchingBotCountdown !== null}
              onClick={startQuickMatchBot}
            >
              {searchingBotCountdown !== null
                ? `MATCHING (${searchingBotCountdown}S)...`
                : 'QUICK MATCH (RANKED BOT)'}
            </button>
          </div>

          {createdCode && (
            <div
              style={{
                padding: 18,
                background: '#1a1707',
                border: '2px solid #ffd400',
                textAlign: 'center',
              }}
            >
              <div className="pane-kicker">
                SEND THIS CODE TO YOUR FRIEND ({shareUrl})
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 48,
                  color: '#ffd400',
                  letterSpacing: '0.12em',
                  lineHeight: 1.1,
                }}
              >
                {createdCode}
              </div>
            </div>
          )}

          {/* Join by Code */}
          <div
            style={{
              padding: 16,
              background: '#11141c',
              border: '1px solid var(--line-hard)',
            }}
          >
            <div className="pane-kicker" style={{ marginBottom: 8 }}>
              JOIN A FRIEND&apos;S ROOM BY CODE
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <input
                placeholder="IRON-4821"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  background: '#090b0f',
                  border: '1px solid var(--line-hard)',
                  color: '#ffd400',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 20,
                  letterSpacing: '0.1em',
                }}
              />
              <button
                type="button"
                className="btn-brutal"
                disabled={busy || joinCode.trim().length < 4}
                onClick={handleJoinRoom}
              >
                JOIN ROOM
              </button>
            </div>
          </div>

          <div
            style={{
              paddingTop: 10,
              borderTop: '1px solid var(--line-dim)',
              fontFamily: 'var(--font-mono)',
              fontSize: 14,
              color: '#ffd400',
            }}
          >
            STATUS // {status}
          </div>
        </div>
      </div>

      {/* RIGHT PANE: GLOBAL P2P BRIEFING */}
      <div className="split-pane right">
        <div className="pane-header">
          <div>
            <div className="pane-kicker">WORKS DIRECTLY ON VERCEL // ZERO SERVER</div>
            <div className="pane-title">HOW TO PLAY WITH FRIENDS</div>
          </div>
        </div>
        <div
          style={{
            padding: 22,
            fontFamily: 'var(--font-mono)',
            fontSize: 15,
            color: '#c4cbd6',
            lineHeight: 1.7,
          }}
        >
          <p>
            <strong style={{ color: '#ffd400' }}>01 // CREATE ROOM:</strong> Click{' '}
            <strong>CREATE PRIVATE ROOM</strong> to generate a live code like{' '}
            <code>IRON-4821</code>.
          </p>
          <p style={{ marginTop: 14 }}>
            <strong style={{ color: '#ffd400' }}>02 // FRIEND JOINS ANYWHERE:</strong> Send
            your friend <code style={{ color: '#f5f5f2' }}>{shareUrl}</code> and your code.
            They open <strong>05 // ONLINE PVP</strong>, enter the code, and click{' '}
            <strong>JOIN ROOM</strong>.
          </p>
          <p style={{ marginTop: 14 }}>
            <strong style={{ color: '#ffd400' }}>03 // MIRRORED 1ST-PERSON POV:</strong> Both
            browsers connect directly via WebRTC and pull from their own 1st-person POV!
          </p>
        </div>
      </div>
    </div>
  );
};
