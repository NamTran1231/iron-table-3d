import React, { useEffect, useRef, useState } from 'react';
import { FULL_ROSTER } from '../data/leagues';
import { MatchLiveState, OpponentProfile, PlayerProgress } from '../types';

export interface OnlineSession {
  ws: WebSocket;
  roomCode: string;
  ruleMode: 'equalized' | 'open';
  side: 'p1' | 'p2';
  latestStateRef: React.MutableRefObject<MatchLiveState | null>;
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
  const avg =
    Object.values(playerStats).reduce((a, b) => a + b, 0) / 6;
  const targetKg = ruleMode === 'equalized' ? 45 : Math.max(22, Math.round(avg * 0.98));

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
  const [status, setStatus] = useState<string>('CONNECTING TO MATCH SERVER...');
  const [connected, setConnected] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [searchingBotCountdown, setSearchingBotCountdown] = useState<number | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const latestStateRef = useRef<MatchLiveState | null>(null);
  const handedOffRef = useRef(false);
  const botTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const envUrl = import.meta.env.VITE_WS_URL as string | undefined;
    const isHttps = window.location.protocol === 'https:';
    const host = window.location.hostname || 'localhost';

    // On HTTPS (e.g. Vercel), never attempt insecure ws:// — browsers throw a synchronous SecurityError!
    if (isHttps && (!envUrl || !envUrl.trim().startsWith('wss://'))) {
      setConnected(false);
      setStatus('VERCEL STATIC MODE // QUICK MATCH READY WITH RANKED ONLINE BOTS (SET VITE_WS_URL FOR LIVE HUMAN PVP)');
      return;
    }

    const wsUrl = envUrl && envUrl.trim().length > 0 ? envUrl.trim() : `ws://${host}:8081`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      setConnected(false);
      setStatus('MATCH SERVER UNAVAILABLE — QUICK MATCH READY WITH RANKED BOTS');
      return;
    }
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setStatus(`CONNECTED // ONLINE MATCH SERVER READY (${wsUrl})`);
    };

    ws.onerror = () => {
      setConnected(false);
      setStatus('SERVER OFFLINE — QUICK MATCH WILL USE RANKED ONLINE BOT BACKFILL');
    };

    ws.onclose = () => {
      if (!handedOffRef.current) {
        setConnected(false);
        setStatus('SERVER OFFLINE — QUICK MATCH AVAILABLE WITH BOT BACKFILL');
      }
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'room_created') {
          setCreatedCode(msg.code);
          setStatus(`ROOM ${msg.code} CREATED — SHARE THIS CODE WITH YOUR OPPONENT!`);
        } else if (msg.type === 'queued') {
          setStatus(`SEARCHING HUMAN OPPONENT (${msg.ruleMode.toUpperCase()}) — BOT BACKFILL IN 5S...`);
        } else if (msg.type === 'error') {
          setStatus(`ERROR: ${msg.message}`);
        } else if (msg.type === 'state') {
          latestStateRef.current = msg.state;
        } else if (msg.type === 'match_start') {
          if (botTimerRef.current) window.clearInterval(botTimerRef.current);
          handedOffRef.current = true;
          onOnlineMatchReady({
            ws,
            roomCode: msg.code,
            ruleMode: msg.ruleMode,
            side: msg.side,
            latestStateRef,
          });
        }
      } catch {
        // ignore
      }
    };

    return () => {
      if (botTimerRef.current) window.clearInterval(botTimerRef.current);
      if (!handedOffRef.current && ws.readyState <= 1) {
        ws.close();
      }
    };
  }, [onOnlineMatchReady]);

  const startQuickMatchWithBackfill = () => {
    if (botTimerRef.current) window.clearInterval(botTimerRef.current);

    if (connected) {
      send({ type: 'quick_match', ruleMode, fighter: fighterPayload });
    } else {
      setStatus('MATCHING AGAINST RANKED ONLINE BOT...');
    }

    let secs = connected ? 5 : 2;
    setSearchingBotCountdown(secs);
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

  const fighterPayload = {
    name: progress.fighter.name,
    stats: progress.stats,
    loadout: progress.loadout,
    skinTone: progress.fighter.skinTone,
    shirtColor: progress.fighter.shirtColor,
  };

  const send = (payload: object) => {
    if (wsRef.current && wsRef.current.readyState === 1) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  return (
    <div className="split-console">
      <div className="split-pane left">
        <div className="pane-header">
          <div>
            <div className="pane-kicker">REAL-TIME WEBSOCKET 1V1 ARENA</div>
            <div className="pane-title">ONLINE MULTIPLAYER LOBBY</div>
          </div>
          <span className={`stamp-tag ${connected ? 'green' : 'red'}`}>
            {connected ? 'SERVER ONLINE' : 'OFFLINE'}
          </span>
        </div>

        <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Fair-Play Mode Toggle */}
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
                  Equal 45 KG base stats — 100% skill, setup &amp; move counters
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
                  OPEN WEIGHT (CAREER)
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#c4cbd6' }}>
                  Bring your trained Iron Bay PRs straight to the table
                </div>
              </button>
            </div>
          </div>

          {/* Quick Match & Create Room */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <button
              type="button"
              className="btn-brutal"
              style={{ padding: '16px', fontSize: 20 }}
              disabled={searchingBotCountdown !== null}
              onClick={startQuickMatchWithBackfill}
            >
              {searchingBotCountdown !== null
                ? `MATCHING (${searchingBotCountdown}S)...`
                : 'QUICK MATCH (AUTO-BOT 5S)'}
            </button>

            <button
              type="button"
              className="btn-steel"
              style={{ padding: '16px', fontSize: 16 }}
              disabled={!connected}
              onClick={() =>
                send({ type: 'create_room', ruleMode, fighter: fighterPayload })
              }
            >
              CREATE PRIVATE ROOM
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
              <div className="pane-kicker">PRIVATE ROOM CODE (OPEN A 2ND TAB TO TEST!)</div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 44, color: '#ffd400', letterSpacing: '0.12em' }}>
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
              JOIN PRIVATE ROOM BY CODE
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <input
                placeholder="IRON-1234"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  background: '#090b0f',
                  border: '1px solid var(--line-hard)',
                  color: '#ffd400',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 18,
                  letterSpacing: '0.1em',
                }}
              />
              <button
                type="button"
                className="btn-brutal"
                disabled={!connected || joinCode.trim().length < 4}
                onClick={() =>
                  send({
                    type: 'join_room',
                    code: joinCode.trim(),
                    fighter: fighterPayload,
                  })
                }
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

      {/* RIGHT PANE: HOW TO PLAY ONLINE 1V1 */}
      <div className="split-pane right">
        <div className="pane-header">
          <div>
            <div className="pane-kicker">30HZ AUTHORITATIVE SERVER</div>
            <div className="pane-title">ONLINE PVP BRIEFING</div>
          </div>
        </div>
        <div style={{ padding: 22, fontFamily: 'var(--font-mono)', fontSize: 14, color: '#c4cbd6', lineHeight: 1.7 }}>
          <p><strong style={{ color: '#ffd400' }}>01 // MIRRORED 1ST-PERSON POV:</strong> Both players pull from their own first-person perspective across the 3D table.</p>
          <p style={{ marginTop: 12 }}><strong style={{ color: '#ffd400' }}>02 // INSTANT 2-TAB TEST:</strong> Open a second browser tab to <code style={{ color: '#f5f5f2' }}>http://localhost:5173/</code>, click <strong>CREATE PRIVATE ROOM</strong> here, and enter the <strong>IRON-XXXX</strong> code in the second tab.</p>
          <p style={{ marginTop: 12 }}><strong style={{ color: '#ffd400' }}>03 // CONTROLS:</strong> Tap <code>SPACE</code> during Grip Setup, hold <code>SPACE</code> to Pull, press <code>E</code> for Surge, and use <code>1-4</code> (or click the Move Dial) to counter your opponent in real time!</p>
        </div>
      </div>
    </div>
  );
};
