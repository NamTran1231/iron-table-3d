import { FightContract, OpponentProfile } from '../types';

export interface LeagueTierInfo {
  tier: 1 | 2 | 3 | 4;
  name: string;
  shortName: string;
  beltName: string;
  description: string;
}

export const LEAGUE_TIERS: LeagueTierInfo[] = [
  {
    tier: 1,
    name: 'UNDERGROUND CLUB CIRCUIT',
    shortName: 'TIER 1 // CLUB',
    beltName: 'UNDERGROUND REGIONAL BELT',
    description:
      'Basement bars and iron garages. Raw brawlers, heavy hookers, and zero forgiveness.',
  },
  {
    tier: 2,
    name: 'PRO SUPERMATCH LEAGUE',
    shortName: 'TIER 2 // PRO',
    beltName: 'CONTINENTAL SUPERMATCH BELT',
    description:
      'Televised national tables featuring strap tacticians, King’s Movers, and elite pressers.',
  },
  {
    tier: 3,
    name: 'IRON TABLE WORLD PPV',
    shortName: 'TIER 3 // WORLD PPV',
    beltName: 'UNDISPUTED WORLD CHAMPIONSHIP BELT',
    description:
      'The biggest stage on earth. Best-of-5 PPV main events against living legends.',
  },
  {
    tier: 4,
    name: 'HALL OF LEGENDS // MYTHIC TIER',
    shortName: 'TIER 4 // MYTHIC',
    beltName: 'IMMORTAL IRON LEGACY BELT',
    description:
      'Post-championship 95–140 KG mythic monsters. Designed to punish overpowered stats with ruthless counters.',
  },
];

export const FULL_ROSTER: OpponentProfile[] = [
  // === TIER 1: UNDERGROUND CLUB CIRCUIT ===
  {
    id: 'brawler',
    name: 'Vinnie "The Slab" Cruz',
    nickname: 'The Slab',
    country: 'USA',
    tier: 1,
    style: 'Raw Side Pressure',
    bio: 'Tries to flash-pin everyone sideways right off the "Go". Stop his hit with a Top Roll or Hook and he gasses out fast.',
    rank: 12,
    bestOf: 3,
    rewardCash: 140,
    stats: { pronation: 20, cupping: 24, rising: 18, backPressure: 22, sidePressure: 30, press: 23 },
    loadout: ['sidePressureHit', 'deepHook', 'flopWristPress', 'postingTopRoll'],
    primaryMove: 'sidePressureHit',
    aiAggression: 0.85,
    aiCounterSkill: 0.25,
    skinTone: '#d49a73',
    shirtColor: '#991b1b',
    appearance: { build: 'stocky', hairStyle: 'buzz', hairColor: '#231c18', beardStyle: 'stubble', outfit: 'tankTop' },
  },
  {
    id: 'dockworker',
    name: 'Tomasz "Crowbar" Nowak',
    nickname: 'Crowbar',
    country: 'POL',
    tier: 1,
    style: 'Low-Hand Top Roll',
    bio: 'Steel-yard grip that dumps your riser early. Lock him in a Deep Hook before he peels your bottom fingers.',
    rank: 11,
    bestOf: 3,
    rewardCash: 180,
    stats: { pronation: 28, cupping: 25, rising: 24, backPressure: 28, sidePressure: 24, press: 22 },
    loadout: ['lowHandTopRoll', 'postingTopRoll', 'deepHook', 'sidePressureHit'],
    primaryMove: 'lowHandTopRoll',
    aiAggression: 0.68,
    aiCounterSkill: 0.35,
    skinTone: '#e5b89b',
    shirtColor: '#374151',
    appearance: { build: 'athletic', hairStyle: 'shortFade', hairColor: '#6b4f32', beardStyle: 'goatee', outfit: 'compressionTee' },
  },
  {
    id: 'iron-hook',
    name: 'Mikhail "Iron Cup" Volkov',
    nickname: 'Iron Cup',
    country: 'RUS',
    tier: 1,
    style: 'Deep Hook',
    bio: 'Thick wrists and relentless cupping. Attack his fingers with a Posting Top Roll before he drags you inside.',
    rank: 10,
    bestOf: 3,
    rewardCash: 240,
    stats: { pronation: 28, cupping: 38, rising: 26, backPressure: 34, sidePressure: 36, press: 28 },
    loadout: ['deepHook', 'sidePressureHit', 'flopWristPress', 'lowHandTopRoll'],
    primaryMove: 'deepHook',
    aiAggression: 0.72,
    aiCounterSkill: 0.44,
    skinTone: '#e6b89c',
    shirtColor: '#1e3a8a',
    appearance: { build: 'stocky', hairStyle: 'bald', hairColor: '#2a221d', beardStyle: 'fullBeard', outfit: 'compressionTee' },
  },
  {
    id: 'club-champ',
    name: 'Hector "El Toro" Morales',
    nickname: 'El Toro',
    country: 'MEX',
    tier: 1,
    isTierChampion: true,
    style: 'Explosive Hook & Press',
    bio: 'Reigning Underground Regional Champion. Hits hard in a Hook and transitions into a Flop Press if you stall him.',
    rank: 9,
    bestOf: 3,
    rewardCash: 340,
    stats: { pronation: 34, cupping: 40, rising: 32, backPressure: 38, sidePressure: 42, press: 38 },
    loadout: ['deepHook', 'flopWristPress', 'sidePressureHit', 'postingTopRoll'],
    primaryMove: 'deepHook',
    aiAggression: 0.78,
    aiCounterSkill: 0.52,
    skinTone: '#c6895e',
    shirtColor: '#7f1d1d',
    appearance: { build: 'stocky', hairStyle: 'mohawk', hairColor: '#121010', beardStyle: 'goatee', outfit: 'tankTop' },
  },

  // === TIER 2: PRO SUPERMATCH LEAGUE ===
  {
    id: 'viper',
    name: 'Devon "High-Hand" Vance',
    nickname: 'High-Hand',
    country: 'CAN',
    tier: 2,
    style: 'Posting Top Roll',
    bio: 'Climbs high over your knuckles and slips to the strap deliberately. Counter his riser with a Low-Hand Top Roll or Press.',
    rank: 8,
    bestOf: 3,
    rewardCash: 420,
    stats: { pronation: 48, cupping: 36, rising: 46, backPressure: 44, sidePressure: 34, press: 36 },
    loadout: ['postingTopRoll', 'lowHandTopRoll', 'kingsMove', 'flopWristPress'],
    primaryMove: 'postingTopRoll',
    aiAggression: 0.65,
    aiCounterSkill: 0.62,
    skinTone: '#e0ac84',
    shirtColor: '#14532d',
    appearance: { build: 'tallLanky', hairStyle: 'longShaggy', hairColor: '#5c4632', beardStyle: 'fullBeard', outfit: 'sleevelessHoodie' },
  },
  {
    id: 'samurai',
    name: 'Kenji "Razor" Takahashi',
    nickname: 'Razor',
    country: 'JPN',
    tier: 2,
    style: 'Speed Top Roll',
    bio: 'Lightning-fast Ready-Go reaction and surgical pronation. Survive his first hit and bleed his gas tank.',
    rank: 7,
    bestOf: 3,
    rewardCash: 480,
    stats: { pronation: 52, cupping: 40, rising: 50, backPressure: 48, sidePressure: 38, press: 40 },
    loadout: ['postingTopRoll', 'lowHandTopRoll', 'deepHook', 'flopWristPress'],
    primaryMove: 'postingTopRoll',
    aiAggression: 0.86,
    aiCounterSkill: 0.68,
    skinTone: '#e3ba97',
    shirtColor: '#111827',
    appearance: { build: 'lean', hairStyle: 'shortFade', hairColor: '#101014', beardStyle: 'none', outfit: 'compressionTee' },
  },
  {
    id: 'ghost',
    name: 'Todd "Under-Table" Briggs',
    nickname: 'Under-Table',
    country: 'USA',
    tier: 2,
    style: "King's Move",
    bio: 'Drops straight into an open-arm King’s Move to bleed your stamina dry. Switch to a Flop-Wrist Press to crush him.',
    rank: 6,
    bestOf: 5,
    rewardCash: 560,
    stats: { pronation: 56, cupping: 42, rising: 48, backPressure: 54, sidePressure: 40, press: 44 },
    loadout: ['kingsMove', 'postingTopRoll', 'flopWristPress', 'lowHandTopRoll'],
    primaryMove: 'kingsMove',
    aiAggression: 0.5,
    aiCounterSkill: 0.72,
    skinTone: '#c68c65',
    shirtColor: '#581c87',
    appearance: { build: 'stocky', hairStyle: 'bald', hairColor: '#7a726a', beardStyle: 'fullBeard', outfit: 'tankTop' },
  },
  {
    id: 'pro-champ',
    name: 'Alizhan "The Vice" Muratov',
    nickname: 'The Vice',
    country: 'KAZ',
    tier: 2,
    isTierChampion: true,
    style: 'Crushing Deep Hook',
    bio: 'Continental Supermatch Champion. Unmatched wrist flexion and explosive inside side-pressure.',
    rank: 5,
    bestOf: 5,
    rewardCash: 720,
    stats: { pronation: 54, cupping: 64, rising: 50, backPressure: 58, sidePressure: 60, press: 50 },
    loadout: ['deepHook', 'sidePressureHit', 'lowHandTopRoll', 'flopWristPress'],
    primaryMove: 'deepHook',
    aiAggression: 0.82,
    aiCounterSkill: 0.76,
    skinTone: '#d4a37d',
    shirtColor: '#0f766e',
    appearance: { build: 'lean', hairStyle: 'shortFade', hairColor: '#141212', beardStyle: 'stubble', outfit: 'compressionTee' },
  },

  // === TIER 3: IRON TABLE WORLD PPV ===
  {
    id: 'hammer',
    name: 'Jerry "The Anvil" Kowalski',
    nickname: 'The Anvil',
    country: 'USA',
    tier: 3,
    style: 'Flop-Wrist Press',
    bio: 'Lets his wrist fold back and drives 100% of his bodyweight behind his tricep. Trap him in a Deep Hook early.',
    rank: 4,
    bestOf: 5,
    rewardCash: 900,
    stats: { pronation: 54, cupping: 56, rising: 48, backPressure: 54, sidePressure: 64, press: 70 },
    loadout: ['flopWristPress', 'sidePressureHit', 'deepHook', 'lowHandTopRoll'],
    primaryMove: 'flopWristPress',
    aiAggression: 0.88,
    aiCounterSkill: 0.78,
    skinTone: '#dba986',
    shirtColor: '#7c2d12',
    appearance: { build: 'stocky', hairStyle: 'shortFade', hairColor: '#5c4b3c', beardStyle: 'stubble', outfit: 'compressionTee' },
  },
  {
    id: 'gladiator',
    name: 'Ermes "The Gladiator" Conti',
    nickname: 'The Gladiator',
    country: 'ITA',
    tier: 3,
    style: 'Back-Pressure Top Roll',
    bio: 'World-record back pressure and relentless high-hand climbing. Never lets you get comfortable in the center.',
    rank: 3,
    bestOf: 5,
    rewardCash: 1100,
    stats: { pronation: 68, cupping: 62, rising: 66, backPressure: 74, sidePressure: 60, press: 62 },
    loadout: ['postingTopRoll', 'flopWristPress', 'lowHandTopRoll', 'deepHook'],
    primaryMove: 'postingTopRoll',
    aiAggression: 0.8,
    aiCounterSkill: 0.84,
    skinTone: '#d9a47e',
    shirtColor: '#1d4ed8',
    appearance: { build: 'athletic', hairStyle: 'shortFade', hairColor: '#1f1814', beardStyle: 'fullBeard', outfit: 'compressionTee' },
  },
  {
    id: 'cyborg',
    name: 'Denis "The Cyborg" Orlov',
    nickname: 'The Cyborg',
    country: 'UKR',
    tier: 3,
    style: 'Open-Arm Iron Wall',
    bio: 'Unbreakable tendon lock and massive hand containment. Drags opponents into deep water rounds 4 and 5.',
    rank: 2,
    bestOf: 5,
    rewardCash: 1350,
    stats: { pronation: 72, cupping: 70, rising: 64, backPressure: 74, sidePressure: 66, press: 64 },
    loadout: ['kingsMove', 'deepHook', 'postingTopRoll', 'flopWristPress'],
    primaryMove: 'kingsMove',
    aiAggression: 0.65,
    aiCounterSkill: 0.86,
    skinTone: '#e0b79a',
    shirtColor: '#312e81',
    appearance: { build: 'hulk', hairStyle: 'buzz', hairColor: '#3d332a', beardStyle: 'stubble', outfit: 'tankTop' },
  },
  {
    id: 'titan',
    name: 'Levan "The Georgian Titan" G.',
    nickname: 'The Titan',
    country: 'GEO',
    tier: 3,
    isTierChampion: true,
    style: 'Adaptive World Champion',
    bio: 'Undisputed World Champion. Overwhelming pronation, cupping, and press. Switches moves mid-pull to counter your dial.',
    rank: 1,
    bestOf: 5,
    rewardCash: 2200,
    stats: { pronation: 78, cupping: 80, rising: 72, backPressure: 78, sidePressure: 76, press: 74 },
    loadout: ['postingTopRoll', 'deepHook', 'flopWristPress', 'lowHandTopRoll'],
    primaryMove: 'postingTopRoll',
    aiAggression: 0.84,
    aiCounterSkill: 0.92,
    skinTone: '#cfa07e',
    shirtColor: '#18181b',
    appearance: { build: 'hulk', hairStyle: 'shortFade', hairColor: '#121010', beardStyle: 'heavyHulkBeard', outfit: 'compressionTee' },
  },

  // === TIER 4: HALL OF LEGENDS // MYTHIC BOSSES (95 - 140 KG) ===
  {
    id: 'mythic-toddzilla',
    name: 'Todd "The Side-Roll Myth" H.',
    nickname: 'The Myth',
    country: 'USA',
    tier: 4,
    style: 'Mythic Shoulder Roll',
    bio: '95 KG mythic side-pressure specialist. Smashes straight sideways with Shoulder Roll even if you take his wrist.',
    rank: 0,
    bestOf: 5,
    rewardCash: 3200,
    stats: { pronation: 86, cupping: 92, rising: 84, backPressure: 90, sidePressure: 108, press: 98 },
    loadout: ['shoulderRoll', 'deepHook', 'flopWristPress', 'defensiveDrag'],
    primaryMove: 'shoulderRoll',
    aiAggression: 0.92,
    aiCounterSkill: 0.94,
    skinTone: '#e0b08b',
    shirtColor: '#7c2d12',
    appearance: { build: 'stocky', hairStyle: 'buzz', hairColor: '#8c8378', beardStyle: 'goatee', outfit: 'tankTop' },
  },
  {
    id: 'mythic-brzenk',
    name: 'John "The GOAT" B.',
    nickname: 'The GOAT',
    country: 'USA',
    tier: 4,
    style: 'Mythic Adaptive Master',
    bio: '115 KG legend with 96% counter IQ. Reads every dial switch, climbs your hand mid-pull, and punishes any mistake.',
    rank: 0,
    bestOf: 5,
    rewardCash: 4500,
    stats: { pronation: 116, cupping: 118, rising: 114, backPressure: 116, sidePressure: 112, press: 110 },
    loadout: ['postingTopRoll', 'deepHook', 'shoulderRoll', 'defensiveDrag'],
    primaryMove: 'postingTopRoll',
    aiAggression: 0.86,
    aiCounterSkill: 0.96,
    skinTone: '#d9a47e',
    shirtColor: '#1e3a8a',
    appearance: { build: 'athletic', hairStyle: 'shortFade', hairColor: '#6e655c', beardStyle: 'stubble', outfit: 'compressionTee' },
  },
  {
    id: 'mythic-colossus',
    name: 'Levan "UNSTOPPABLE 200KG" PRIME',
    nickname: 'THE COLOSSUS',
    country: 'GEO',
    tier: 4,
    isTierChampion: true,
    style: 'Mythic Overlord (140 KG)',
    bio: 'Peak prime superheavyweight monster. 135–142 KG across every vector — only mastery, counters, and perfect micro-movements survive.',
    rank: 0,
    bestOf: 5,
    rewardCash: 7500,
    stats: { pronation: 140, cupping: 142, rising: 132, backPressure: 138, sidePressure: 136, press: 135 },
    loadout: ['postingTopRoll', 'flopWristPress', 'shoulderRoll', 'deepHook'],
    primaryMove: 'postingTopRoll',
    aiAggression: 0.9,
    aiCounterSkill: 0.98,
    skinTone: '#c6895e',
    shirtColor: '#09090b',
    appearance: { build: 'hulk', hairStyle: 'shortFade', hairColor: '#0c0a0a', beardStyle: 'heavyHulkBeard', outfit: 'sleevelessHoodie' },
  },
];

export function generateContractOffers(
  tier: 1 | 2 | 3 | 4,
  defeatedIds: string[]
): FightContract[] {
  const tierRoster = FULL_ROSTER.filter((o) => o.tier === tier);
  const undefeated = tierRoster.filter((o) => !defeatedIds.includes(o.id));
  const nonChamps = tierRoster.filter((o) => !o.isTierChampion);
  const champ = tierRoster.find((o) => o.isTierChampion) ?? tierRoster[tierRoster.length - 1];

  const offers: FightContract[] = [];

  // Offer 1: Standard Contender (4-week full camp)
  const contender =
    undefeated.find((o) => !o.isTierChampion) ??
    nonChamps[Math.floor(Math.random() * nonChamps.length)];
  if (contender) {
    offers.push({
      id: `c-std-${contender.id}-${Date.now()}`,
      opponentId: contender.id,
      title: 'MAIN CARD CONTENDER BOUT',
      weeksLeft: 4,
      totalWeeks: 4,
      hype: 25,
      purseBonusPct: 0,
      isTitleFight: false,
      isShortNotice: false,
    });
  }

  // Offer 2: Short-Notice Rival (2-week camp, +45% Purse Bonus!)
  const rival =
    nonChamps.find((o) => o.id !== contender?.id) ?? contender;
  if (rival) {
    offers.push({
      id: `c-sn-${rival.id}-${Date.now()}`,
      opponentId: rival.id,
      title: 'SHORT-NOTICE PPV CO-MAIN (+45% PURSE)',
      weeksLeft: 2,
      totalWeeks: 2,
      hype: 45,
      purseBonusPct: 45,
      isTitleFight: false,
      isShortNotice: true,
    });
  }

  // Offer 3: Championship Title Bout (unlocked once you beat at least 2 tier contenders, or always shown as Title Shot!)
  const tierWins = nonChamps.filter((o) => defeatedIds.includes(o.id)).length;
  if (champ && (tierWins >= 2 || undefeated.length <= 1)) {
    offers.push({
      id: `c-title-${champ.id}-${Date.now()}`,
      opponentId: champ.id,
      title:
        tier === 3
          ? 'UNDISPUTED WORLD TITLE MAIN EVENT'
          : `TIER ${tier} CHAMPIONSHIP TITLE BOUT`,
      weeksLeft: 4,
      totalWeeks: 4,
      hype: 65,
      purseBonusPct: 75,
      isTitleFight: true,
      isShortNotice: false,
    });
  }

  return offers;
}
