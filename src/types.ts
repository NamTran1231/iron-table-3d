export type StatKey =
  | 'pronation'
  | 'cupping'
  | 'rising'
  | 'backPressure'
  | 'sidePressure'
  | 'press';

export type FighterStats = Record<StatKey, number>;

export type MoveId =
  | 'postingTopRoll'
  | 'lowHandTopRoll'
  | 'deepHook'
  | 'flopWristPress'
  | 'kingsMove'
  | 'sidePressureHit'
  | 'shoulderRoll'
  | 'defensiveDrag';

export type WeightClass = '75kg' | '95kg' | '115kg' | 'Open';

export type FighterArchetype =
  | 'topRoller'
  | 'hooker'
  | 'presser'
  | 'allRounder';

export type BodyBuild = 'lean' | 'tallLanky' | 'athletic' | 'stocky' | 'hulk';
export type HairStyle = 'shortFade' | 'buzz' | 'longShaggy' | 'mohawk' | 'bald';
export type BeardStyle = 'none' | 'stubble' | 'goatee' | 'fullBeard' | 'heavyHulkBeard';
export type OutfitStyle = 'compressionTee' | 'tankTop' | 'sleevelessHoodie';

export interface FighterAppearance {
  build: BodyBuild;
  hairStyle: HairStyle;
  hairColor: string;
  beardStyle: BeardStyle;
  outfit: OutfitStyle;
}

export interface FighterIdentity {
  name: string;
  nickname: string;
  country: string;
  weightClass: WeightClass;
  archetype: FighterArchetype;
  skinTone: string;
  shirtColor: string;
  wristbandColor: string;
  appearance?: FighterAppearance;
  created: boolean;
}

export interface MoveMasteryEntry {
  level: 1 | 2 | 3 | 4 | 5;
  xp: number; // 0..100 per level
}

export type MoveMasteryMap = Record<MoveId, MoveMasteryEntry>;

export interface FightContract {
  id: string;
  opponentId: string;
  title: string;
  weeksLeft: number;
  totalWeeks: number;
  hype: number; // 0..100 -> scales purse bonus
  purseBonusPct: number;
  isTitleFight: boolean;
  isShortNotice: boolean;
}

export interface ArmPosture {
  wristPronation: number;
  wristCup: number;
  shoulderOffset: number;
  elbowDrop: number;
  handRise: number;
}

export interface MoveDefinition {
  id: MoveId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  statWeights: Partial<Record<StatKey, number>>;
  counters: MoveId[];
  counteredBy: MoveId[];
  staminaDrain: number;
  foulRisk: number;
  slipFactor: number;
  strapBonus: number;
  defenseBonus: number;
  color: string;
  posture: ArmPosture;
}

export interface OpponentProfile {
  id: string;
  name: string;
  nickname: string;
  country: string;
  tier: 1 | 2 | 3 | 4;
  isTierChampion?: boolean;
  style: string;
  bio: string;
  rank: number;
  bestOf: 3 | 5;
  rewardCash: number;
  stats: FighterStats;
  loadout: [MoveId, MoveId, MoveId, MoveId];
  primaryMove: MoveId;
  aiAggression: number;
  aiCounterSkill: number;
  skinTone: string;
  shirtColor: string;
  appearance?: FighterAppearance;
}

export interface GymStation {
  id: string;
  stat: StatKey | 'recovery';
  name: string;
  equipment: string;
  description: string;
  powersMoves: MoveId[];
  energyCost: number;
  tendonStrain: number;
  baseGainKg: number;
  drillSpeed: number;
}

export interface PlayerProgress {
  name: string;
  fighter: FighterIdentity;
  stats: FighterStats;
  prHistory: Record<StatKey, number>;
  moveMastery: MoveMasteryMap;
  tier: 1 | 2 | 3 | 4;
  rankedElo?: number;
  belts: string[];
  titleDefenses: number;
  fans: number;
  fitness: number; // 0..100 Peak Fitness for Fight Night
  weeklyPoints: number; // 0..100 Camp Points per week
  activeContract: FightContract | null;
  tendonHealth: number;
  energy: number;
  day: number;
  cash: number;
  wins: number;
  losses: number;
  tournamentsWon: number;
  defeatedIds: string[];
  loadout: [MoveId, MoveId, MoveId, MoveId];
}

export type MatchMode = 'career' | 'versus' | 'tournament' | 'online';

export type MatchPhase =
  | 'setup'
  | 'ready'
  | 'go'
  | 'pulling'
  | 'roundEnd'
  | 'matchEnd';

export interface FighterLiveState {
  name: string;
  stats: FighterStats;
  loadout: [MoveId, MoveId, MoveId, MoveId];
  activeMove: MoveId;
  moveMastery?: MoveMasteryMap;
  stamina: number;
  maxStamina: number;
  foulMeter: number;
  fouls: number;
  surgeCooldown: number;
  surgeActive: number;
  climbCooldown?: number;
  slipCooldown?: number;
  commitCooldown?: number;
  commitActive?: number;
  pulling: boolean;
  currentForceKg: number;
  roundsWon: number;
  skinTone: string;
  shirtColor: string;
  wristbandColor?: string;
  appearance?: FighterAppearance;
}

export interface MatchTelemetry {
  peakForceP1: number;
  peakForceP2: number;
  surgesP1: number;
  surgesP2: number;
  wristAdvantageTicks: number;
  totalPullTicks: number;
  durationSec: number;
  movesUsed: Partial<Record<MoveId, number>>;
}

export interface MatchLiveState {
  mode: MatchMode;
  bestOf: 3 | 5;
  roundNumber: number;
  phase: MatchPhase;
  armAngle: number;
  armVelocity: number;
  wristControl: number;
  setupTimer: number;
  strapActive: boolean;
  slipMeter: number;
  readyTimer: number;
  bannerText: string;
  bannerSub: string;
  bannerTimer: number;
  counterStatus: 'p1' | 'p2' | 'neutral';
  p1: FighterLiveState;
  p2: FighterLiveState;
  winner: 'p1' | 'p2' | null;
  lastEvent: string;
  cameraShake: number;
  telemetry: MatchTelemetry;
}

export interface PostFightSummary {
  won: boolean;
  opponent: OpponentProfile;
  scoreText: string;
  telemetry: MatchTelemetry;
  basePurse: number;
  hypeBonus: number;
  fansDelta: number;
  beltAwarded?: string;
  moveXpGained: Partial<Record<MoveId, number>>;
}
