import React, { useEffect, useRef, useState } from 'react';
import Peer, { DataConnection } from 'peerjs';
import { FULL_ROSTER } from '../data/leagues';
import { FighterStats, MoveId, OpponentProfile, PlayerProgress } from '../types';

export interface OnlineFighterPayload {
  name: string;
  stats: FighterStats;
  loadout: [MoveId, MoveId, MoveId, MoveId];
  skinTone: string;
  shirtColor: string;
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
  'KINGS_MOVE_99',
  'PRONATOR_PRO',
  'HOOK_MONSTER',
  'IRON_WRIST_X',
  'FLOP_PRESS_GOD',
  'STRAP_DEMON',
];

function createRankedBot(
  ruleMode: 'equalized' | 'open',
  playerStats: PlayerProgress['stats']
): OpponentProfile {
  const base = FULL_ROSTER[Math.floor(Math.random() * FULL_ROSTER.length)];
  const tag = BOT_TAGS[Math.floor(Math.random() * BOT_TAGS.length)];
  const avg = Object.values(playerStats).reduce((a, b) => a + b, 0) / 6;
  const targetKg =
    ruleMode === 'equalized' ? 45 : Math.max(22, Math.round(avg * 0.98));

  return {
    ...base,
    id: `online-bot-${Date.now()}`,
    name: `${tag} [ONLINE BOT]`,
    bestOf: 3,
    stats: {
      pronation: targetKg,
      cupping: targetKg,
      rising: targetKg,
      backPressure: targetKg,
      sidePressure: targetKg,
      press: targetKg,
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
          onOnlineMatchReady({
            peer,
            conn,
            isHost: true,
            roomCode: code,
            ruleMode,
            remoteFighter: msg.fighter,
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
          onOnlineMatchReady({
            peer,
            conn,
            isHost: false,
            roomCode: displayCode,
            ruleMode: msg.ruleMode ?? 'equalized',
            remoteFighter: msg.fighter,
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
        onBotBackfillMatch(createRankedBot(ruleMode, progress.stats));
      }
    }, 1000);
  };

  const shareUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://iron-table-3d.vercel.app';

  return (
    <div className="split-console">
      <div className="split-pane left">
        <div className="pane-header">
          <div>
            <div className="pane-kicker">SERVERLESS PEER-TO-PEER WEBRTC 1V1</div>
            <div className="pane-title">ONLINE MULTIPLAYER LOBBY</div>
          </div>
          <span className="stamp-tag green">P2P LIVE</span>
        </div>

        <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 18 }}>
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
