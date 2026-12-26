import React, { useState } from 'react';
import {
  BeardStyle,
  BodyBuild,
  FighterArchetype,
  FighterIdentity,
  HairStyle,
  OutfitStyle,
  PlayerProgress,
  WeightClass,
} from '../types';
import { BUILD_PROFILES, DEFAULT_APPEARANCE } from './three/proModels';
import { FighterPreview3D } from './FighterPreview3D';

interface FighterCreatorScreenProps {
  progress: PlayerProgress;
  onSaveFighter: (identity: FighterIdentity, resetStatsIfNew: boolean) => void;
}

const COUNTRIES = ['USA', 'GEO', 'CAN', 'KAZ', 'POL', 'JPN', 'BRA', 'VNM', 'ITA', 'UKR', 'MEX', 'GBR'];
const WEIGHT_CLASSES: { id: WeightClass; label: string; desc: string }[] = [
  { id: '75kg', label: '75 KG LIGHTWEIGHT', desc: 'Fast riser & stamina efficiency' },
  { id: '95kg', label: '95 KG MIDDLEWEIGHT', desc: 'Balanced speed & torque' },
  { id: '115kg', label: '115 KG HEAVYWEIGHT', desc: 'Heavy side pressure & cupping' },
  { id: 'Open', label: 'OPEN SUPERHEAVY', desc: 'Maximum raw power ceiling' },
];
const ARCHETYPES: { id: FighterArchetype; label: string; desc: string }[] = [
  { id: 'topRoller', label: 'POSTING TOP ROLLER', desc: 'Starts with 2★ Posting Top Roll + high Pronation & Rising' },
  { id: 'hooker', label: 'INSIDE HOOKER', desc: 'Starts with 2★ Deep Hook + high Cupping & Back Pressure' },
  { id: 'presser', label: 'FLOP-WRIST PRESSER', desc: 'Starts with 2★ Flop-Wrist Press + high Press & Side Power' },
  { id: 'allRounder', label: 'ADAPTIVE ALL-ROUNDER', desc: 'Balanced across all 6 vectors + 2★ Low-Hand Top Roll' },
];
const BODY_BUILDS: BodyBuild[] = ['lean', 'tallLanky', 'athletic', 'stocky', 'hulk'];
const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: 'shortFade', label: 'FADE' },
  { id: 'buzz', label: 'BUZZ' },
  { id: 'longShaggy', label: 'SHAGGY' },
  { id: 'mohawk', label: 'MOHAWK' },
  { id: 'bald', label: 'BALD' },
];
const BEARD_STYLES: { id: BeardStyle; label: string }[] = [
  { id: 'none', label: 'CLEAN' },
  { id: 'stubble', label: 'STUBBLE' },
  { id: 'goatee', label: 'GOATEE' },
  { id: 'fullBeard', label: 'FULL BEARD' },
  { id: 'heavyHulkBeard', label: 'HULK BEARD' },
];
const OUTFIT_STYLES: { id: OutfitStyle; label: string }[] = [
  { id: 'compressionTee', label: 'COMPRESSION TEE' },
  { id: 'tankTop', label: 'PRO TANK TOP' },
  { id: 'sleevelessHoodie', label: 'SLEEVELESS HOODIE' },
];
const HAIR_COLORS = ['#121010', '#3b2618', '#6b4c32', '#9c8a78', '#b88644'];
const SKIN_TONES = ['#f0c8a8', '#d9a47e', '#c6895e', '#9c623e', '#6b4028'];
const SHIRT_COLORS = ['#1d4ed8', '#b91c1c', '#15803d', '#18181b', '#6d28d9', '#c2410c'];
const WRISTBAND_COLORS = ['#0077ff', '#ef4444', '#ffd400', '#10b981', '#a855f7', '#f5f5f2'];

export const FighterCreatorScreen: React.FC<FighterCreatorScreenProps> = ({
  progress,
  onSaveFighter,
}) => {
  const [form, setForm] = useState<FighterIdentity>({
    ...progress.fighter,
    appearance: { ...DEFAULT_APPEARANCE, ...(progress.fighter.appearance ?? {}) },
  });
  const app = form.appearance ?? DEFAULT_APPEARANCE;
  const updateApp = (patch: Partial<typeof DEFAULT_APPEARANCE>) =>
    setForm({ ...form, appearance: { ...app, ...patch } });

  const handleSave = () => {
    onSaveFighter({ ...form, created: true }, !progress.fighter.created);
  };

  return (
    <div className="split-console">
      {/* LEFT PANE: IDENTITY, WEIGHT CLASS & ARCHETYPE */}
      <div className="split-pane left">
        <div className="pane-header">
          <div>
            <div className="pane-kicker">PRO ARM WRESTLING FRANCHISE PROFILE</div>
            <div className="pane-title">PRO ARM WRESTLER CREATOR</div>
          </div>
          <span className="stamp-tag hazard">
            {form.created ? 'ACTIVE LICENSE' : 'NEW ROOKIE'}
          </span>
        </div>

        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 120px', gap: 12 }}>
            <div>
              <div className="pane-kicker">ARM WRESTLER NAME</div>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value.toUpperCase() })}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#13161f',
                  border: '1px solid var(--line-hard)',
                  color: '#f5f5f2',
                  fontFamily: 'var(--font-display)',
                  fontSize: 20,
                  letterSpacing: '0.05em',
                }}
              />
            </div>
            <div>
              <div className="pane-kicker">NICKNAME</div>
              <input
                value={form.nickname}
                onChange={(e) => setForm({ ...form, nickname: e.target.value.toUpperCase() })}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: '#13161f',
                  border: '1px solid var(--line-hard)',
                  color: '#ffd400',
                  fontFamily: 'var(--font-ui)',
                  fontWeight: 800,
                  fontSize: 18,
                }}
              />
            </div>
            <div>
              <div className="pane-kicker">COUNTRY</div>
              <select
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                style={{
                  width: '100%',
                  padding: '11px 10px',
                  background: '#13161f',
                  border: '1px solid var(--line-hard)',
                  color: '#f5f5f2',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 16,
                }}
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="pane-kicker" style={{ marginBottom: 8 }}>
              WEIGHT DIVISION
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
              {WEIGHT_CLASSES.map((wc) => (
                <button
                  key={wc.id}
                  type="button"
                  onClick={() => setForm({ ...form, weightClass: wc.id })}
                  style={{
                    padding: '12px 14px',
                    textAlign: 'left',
                    background: form.weightClass === wc.id ? '#1f2535' : '#11141c',
                    border: `2px solid ${
                      form.weightClass === wc.id ? '#ffd400' : 'var(--line-dim)'
                    }`,
                  }}
                >
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 19 }}>
                    {wc.label}
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#c4cbd6' }}>
                    {wc.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="pane-kicker" style={{ marginBottom: 8 }}>
              PULLING ARCHETYPE
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
              {ARCHETYPES.map((ar) => (
                <button
                  key={ar.id}
                  type="button"
                  onClick={() => setForm({ ...form, archetype: ar.id })}
                  style={{
                    padding: '12px 14px',
                    textAlign: 'left',
                    background: form.archetype === ar.id ? '#1f2535' : '#11141c',
                    border: `2px solid ${
                      form.archetype === ar.id ? '#ffd400' : 'var(--line-dim)'
                    }`,
                  }}
                >
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 19 }}>
                    {ar.label}
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: '#c4cbd6' }}>
                    {ar.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT PANE: LIVE 3D CHARACTER PREVIEW & CUSTOMIZATION */}
      <div className="split-pane right">
        <div className="pane-header">
          <div>
            <div className="pane-kicker">DRAG TO ROTATE // SYNCED IN GYM &amp; ONLINE PVP</div>
            <div className="pane-title">LIVE 3D ARM WRESTLER</div>
          </div>
          <span className="stamp-tag green">{BUILD_PROFILES[app.build].label}</span>
        </div>

        <FighterPreview3D
          skinTone={form.skinTone}
          shirtColor={form.shirtColor}
          wristbandColor={form.wristbandColor}
          appearance={app}
        />

        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div className="pane-kicker" style={{ marginBottom: 8 }}>
              BODY BUILD &amp; LEVER PROFILE (LIVE 3D &amp; ONLINE PVP)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
              {BODY_BUILDS.map((bId) => {
                const prof = BUILD_PROFILES[bId];
                const active = app.build === bId;
                return (
                  <button
                    key={bId}
                    type="button"
                    onClick={() => updateApp({ build: bId })}
                    style={{
                      padding: '10px 12px',
                      textAlign: 'left',
                      background: active ? '#1f2535' : '#11141c',
                      border: `2px solid ${active ? '#ffd400' : 'var(--line-dim)'}`,
                    }}
                  >
                    <div style={{ fontFamily: 'var(--font-display)', fontSize: 17 }}>
                      {prof.label}
                    </div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: '#c4cbd6' }}>
                      {prof.traitDesc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <div className="pane-kicker" style={{ marginBottom: 6 }}>
                HAIR STYLE
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {HAIR_STYLES.map((hs) => (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={() => updateApp({ hairStyle: hs.id })}
                    style={{
                      padding: '6px 10px',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12,
                      background: app.hairStyle === hs.id ? '#ffd400' : '#11141c',
                      color: app.hairStyle === hs.id ? '#090b10' : '#e5e7eb',
                      border: '1px solid var(--line-hard)',
                      fontWeight: 700,
                    }}
                  >
                    {hs.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="pane-kicker" style={{ marginBottom: 6 }}>
                BEARD STYLE
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {BEARD_STYLES.map((bs) => (
                  <button
                    key={bs.id}
                    type="button"
                    onClick={() => updateApp({ beardStyle: bs.id })}
                    style={{
                      padding: '6px 10px',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12,
                      background: app.beardStyle === bs.id ? '#ffd400' : '#11141c',
                      color: app.beardStyle === bs.id ? '#090b10' : '#e5e7eb',
                      border: '1px solid var(--line-hard)',
                      fontWeight: 700,
                    }}
                  >
                    {bs.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <div className="pane-kicker" style={{ marginBottom: 6 }}>
                OUTFIT STYLE
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {OUTFIT_STYLES.map((os) => (
                  <button
                    key={os.id}
                    type="button"
                    onClick={() => updateApp({ outfit: os.id })}
                    style={{
                      padding: '6px 10px',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 12,
                      background: app.outfit === os.id ? '#ffd400' : '#11141c',
                      color: app.outfit === os.id ? '#090b10' : '#e5e7eb',
                      border: '1px solid var(--line-hard)',
                      fontWeight: 700,
                    }}
                  >
                    {os.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="pane-kicker" style={{ marginBottom: 6 }}>
                HAIR &amp; BEARD COLOR
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {HAIR_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => updateApp({ hairColor: hex })}
                    style={{
                      width: 34,
                      height: 34,
                      background: hex,
                      border:
                        app.hairColor === hex
                          ? '3px solid #ffd400'
                          : '2px solid var(--line-hard)',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="pane-kicker" style={{ marginBottom: 8 }}>
              SKIN TONE (LIVE 3D POV ARM)
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              {SKIN_TONES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setForm({ ...form, skinTone: hex })}
                  style={{
                    width: 48,
                    height: 48,
                    background: hex,
                    border:
                      form.skinTone === hex
                        ? '3px solid #ffd400'
                        : '2px solid var(--line-hard)',
                  }}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="pane-kicker" style={{ marginBottom: 8 }}>
              SINGLET / COMPRESSION SLEEVE
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              {SHIRT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setForm({ ...form, shirtColor: hex })}
                  style={{
                    width: 48,
                    height: 48,
                    background: hex,
                    border:
                      form.shirtColor === hex
                        ? '3px solid #ffd400'
                        : '2px solid var(--line-hard)',
                  }}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="pane-kicker" style={{ marginBottom: 8 }}>
              WRISTBAND COLOR
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              {WRISTBAND_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setForm({ ...form, wristbandColor: hex })}
                  style={{
                    width: 40,
                    height: 40,
                    background: hex,
                    border:
                      form.wristbandColor === hex
                        ? '3px solid #ffd400'
                        : '2px solid var(--line-hard)',
                  }}
                />
              ))}
            </div>
          </div>

          {/* Career Legacy Summary */}
          <div
            style={{
              padding: 16,
              background: '#0a0c10',
              border: '1px solid var(--line-hard)',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <div className="pane-kicker" style={{ marginBottom: 10 }}>
              FRANCHISE LEGACY
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 15 }}>
              <div>PRO RECORD: <strong style={{ color: '#ffd400' }}>{progress.wins}-{progress.losses}</strong></div>
              <div>PPV FANS: <strong style={{ color: '#00e676' }}>{progress.fans.toLocaleString()}</strong></div>
              <div>LEAGUE TIER: <strong>TIER {progress.tier}</strong></div>
              <div>TOURNAMENTS: <strong style={{ color: '#ffd400' }}>{progress.tournamentsWon} WON</strong></div>
            </div>
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 12, color: '#c4cbd6', marginBottom: 6 }}>CHAMPIONSHIP BELTS:</div>
              {progress.belts.length === 0 ? (
                <span className="stamp-tag">NO BELTS YET — WIN TIER CHAMPIONSHIP</span>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {progress.belts.map((b) => (
                    <span key={b} className="stamp-tag hazard">{b}</span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            className="btn-brutal"
            style={{ width: '100%', padding: '16px', fontSize: 22 }}
            onClick={handleSave}
          >
            SAVE ARM WRESTLER &amp; ENTER CAMP
          </button>
        </div>
      </div>
    </div>
  );
};
