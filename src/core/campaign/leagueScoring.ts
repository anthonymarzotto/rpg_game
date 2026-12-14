import {
  PYRAMID_TILES,
  PyramidBoardState,
  PyramidChallengeStarRank,
  getTileOwner,
  getTileStarRank
} from './pyramidBoard';
import type { CampaignState } from './types';

export const PLAYER_LEAGUE_ACCENT_HEX = '#d97706';
export const PLAYER_LEAGUE_LIGHT_HEX = '#fbbf24';

export interface CompanyClaimsWon {
  readonly star1: number;
  readonly star2: number;
  readonly star3: number;
  readonly totalLp: number;
}

export interface CompanyTerritoryCounts {
  readonly ownedTiles: number;
  readonly sanctuariesLocked: number;
}

export interface HeadToHeadPairRecord {
  readonly wins: number;
  readonly losses: number;
}

export type HeadToHeadLedger = Readonly<
  Record<string, Readonly<Record<string, HeadToHeadPairRecord>>>
>;

export type StandingsMovement = 'up' | 'down' | 'same';

export interface LeagueParticipant {
  readonly id: string;
  readonly name: string;
  readonly isPlayer?: boolean;
  readonly accentHex: string;
  readonly lightHex?: string;
  readonly leaguePoints: number;
  readonly victories: number;
  readonly defeats: number;
}

export interface LeagueStandingEntry {
  readonly rank: number;
  readonly previousRank: number | null;
  readonly rankDelta: number;
  readonly movement: StandingsMovement;
  readonly companyId: string;
  readonly companyName: string;
  readonly isPlayer: boolean;
  readonly accentHex: string;
  readonly lightHex: string;
  readonly leaguePoints: number;
  readonly victories: number;
  readonly defeats: number;
  readonly ownedTiles: number;
  readonly sanctuariesLocked: number;
  readonly claimsWon: CompanyClaimsWon;
  readonly h2hWinsTotal: number;
}

const ZERO_PAIR: HeadToHeadPairRecord = Object.freeze({ wins: 0, losses: 0 });

/**
 * Pure strictly additive Star-Rank League Points formula:
 * 1★ Kindled = 1 pt, 2★ Radiant = 2 pts, 3★ Ascendant = 3 pts.
 * Zero Face-Off bonus; losses award 0 pts and never deduct earned points.
 */
export function getStarRankLeaguePoints(starRank: PyramidChallengeStarRank): number {
  return starRank;
}

/**
 * Derives a company's total Claims Won breakdown (`1★`, `2★`, `3★`) directly from
 * the Living Pyramid board's canonical claim history.
 * Satisfies `1*star1 + 2*star2 + 3*star3 === totalLp`.
 */
export function computeCompanyClaimsWon(
  board: PyramidBoardState,
  companyId: string
): CompanyClaimsWon {
  let star1 = 0;
  let star2 = 0;
  let star3 = 0;

  for (const node of PYRAMID_TILES) {
    const tile = board.tiles[node.classId];
    if (!tile) continue;
    for (const claim of tile.claims) {
      if (claim.ownerId !== companyId) continue;
      if (claim.starRank === 1) star1 += 1;
      else if (claim.starRank === 2) star2 += 1;
      else if (claim.starRank === 3) star3 += 1;
    }
  }

  return {
    star1,
    star2,
    star3,
    totalLp: star1 * 1 + star2 * 2 + star3 * 3
  };
}

/**
 * Counts how many triangles a company currently controls on the Living Pyramid,
 * including how many are permanently locked 3★ Ascendant Sanctuaries.
 */
export function computeCompanyTerritoryCounts(
  board: PyramidBoardState,
  companyId: string
): CompanyTerritoryCounts {
  let ownedTiles = 0;
  let sanctuariesLocked = 0;

  for (const node of PYRAMID_TILES) {
    const tile = board.tiles[node.classId];
    if (!tile) continue;
    if (getTileOwner(tile) === companyId) {
      ownedTiles += 1;
      if (getTileStarRank(tile) >= 3) {
        sanctuariesLocked += 1;
      }
    }
  }

  return { ownedTiles, sanctuariesLocked };
}

/**
 * Creates an empty immutable Head-to-Head win/loss ledger.
 */
export function createEmptyHeadToHeadLedger(): HeadToHeadLedger {
  return {};
}

/**
 * Returns the Head-to-Head win/loss record for `companyId` against `opponentId`.
 */
export function getHeadToHeadRecord(
  ledger: HeadToHeadLedger,
  companyId: string,
  opponentId: string
): HeadToHeadPairRecord {
  return ledger[companyId]?.[opponentId] ?? ZERO_PAIR;
}

/**
 * Immutably records a Head-to-Head victory for `winnerId` over `loserId`,
 * updating both sides symmetrically (`winner` +1 win, `loser` +1 loss).
 */
export function recordHeadToHeadResult(
  ledger: HeadToHeadLedger,
  winnerId: string,
  loserId: string
): HeadToHeadLedger {
  if (!winnerId || !loserId || winnerId === loserId) {
    return ledger;
  }

  const winnerVsLoser = getHeadToHeadRecord(ledger, winnerId, loserId);
  const loserVsWinner = getHeadToHeadRecord(ledger, loserId, winnerId);

  return {
    ...ledger,
    [winnerId]: {
      ...(ledger[winnerId] ?? {}),
      [loserId]: {
        wins: winnerVsLoser.wins + 1,
        losses: winnerVsLoser.losses
      }
    },
    [loserId]: {
      ...(ledger[loserId] ?? {}),
      [winnerId]: {
        wins: loserVsWinner.wins,
        losses: loserVsWinner.losses + 1
      }
    }
  };
}

/**
 * Sums total Head-to-Head wins for `companyId` across all opponents (or a restricted subset).
 */
export function getTotalHeadToHeadWins(
  ledger: HeadToHeadLedger,
  companyId: string,
  opponentIds?: readonly string[]
): number {
  const row = ledger[companyId];
  if (!row) return 0;

  let total = 0;
  if (opponentIds) {
    for (const oppId of opponentIds) {
      if (oppId === companyId) continue;
      total += row[oppId]?.wins ?? 0;
    }
    return total;
  }

  for (const [oppId, rec] of Object.entries(row)) {
    if (oppId === companyId) continue;
    total += rec.wins;
  }
  return total;
}

/**
 * Extracts a compact `companyId -> 1-based rank` lookup from computed Standings
 * for computing next-round rank movement arrows (`▲ / ▼ / —`).
 */
export function extractStandingsRankMap(
  standings: readonly LeagueStandingEntry[]
): Readonly<Record<string, number>> {
  const ranks: Record<string, number> = {};
  for (const entry of standings) {
    ranks[entry.companyId] = entry.rank;
  }
  return ranks;
}

const STARLIGHT_LOT_SALT_PRIMARY = 0x53544152; // 'STAR'
const STARLIGHT_LOT_SALT_SECONDARY = 0x4c4f5432; // 'LOT2'

/**
 * Computes a deterministic 32-bit FNV-1a hash roll for the N-way Starlight Lot tiebreaker,
 * ensuring any 2-, 3-, or 4-way full tie resolves reproducibly without input-index bias.
 */
export function computeStarlightLotRoll(
  tiebreakSeed: number,
  companyId: string,
  salt = STARLIGHT_LOT_SALT_PRIMARY
): number {
  let hash = 0x811c9dc5;
  const mix = (value: number) => {
    hash ^= value >>> 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  };

  mix(salt);
  mix(Math.trunc(tiebreakSeed) >>> 0);
  for (let i = 0; i < companyId.length; i++) {
    mix(companyId.charCodeAt(i));
  }

  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;
  return hash >>> 0;
}

/**
 * Returns all companies in `standings` that tied `#1` across all 5 canonical scoring criteria
 * (League Points, tied-group H2H wins, total H2H wins, locked 3★ Sanctuaries, and owned tiles).
 * When length > 1, the `#1` crown was decided by the deterministic N-way Starlight Lot.
 */
export function getFirstPlaceLotContenders(
  standings: readonly LeagueStandingEntry[],
  h2hLedger: HeadToHeadLedger
): readonly LeagueStandingEntry[] {
  if (standings.length === 0) {
    return [];
  }

  const leader = standings[0];
  const lpTied = standings.filter((entry) => entry.leaguePoints === leader.leaguePoints);
  if (lpTied.length <= 1) {
    return [leader];
  }

  const tiedIds = lpTied.map((entry) => entry.companyId);
  const leaderTiedH2h = getTotalHeadToHeadWins(h2hLedger, leader.companyId, tiedIds);

  return lpTied.filter((entry) => {
    const entryTiedH2h = getTotalHeadToHeadWins(h2hLedger, entry.companyId, tiedIds);
    return (
      entryTiedH2h === leaderTiedH2h &&
      entry.h2hWinsTotal === leader.h2hWinsTotal &&
      entry.sanctuariesLocked === leader.sanctuariesLocked &&
      entry.ownedTiles === leader.ownedTiles
    );
  });
}

/**
 * Computes deterministic Territory League Standings sorted by:
 * 1. League Points descending
 * 2. Head-to-Head wins among the LP-tied subgroup descending
 * 3. Total Head-to-Head wins descending
 * 4. Permanently locked 3★ Ascendant Sanctuaries owned descending
 * 5. Currently owned tiles descending
 * 6. Deterministic N-way Starlight Lot roll (`tiebreakSeed` + `companyId`) descending
 *
 * When `previousRankByCompanyId` is provided, annotates each entry with
 * `previousRank`, `rankDelta` (`previousRank - rank`), and `movement` (`up` / `down` / `same`).
 */
export function computeLeagueStandings(
  participants: readonly LeagueParticipant[],
  board: PyramidBoardState,
  h2hLedger: HeadToHeadLedger,
  tiebreakSeed: number,
  previousRankByCompanyId?: Readonly<Record<string, number>>
): readonly LeagueStandingEntry[] {
  const lpGroups = new Map<number, string[]>();
  for (const p of participants) {
    const group = lpGroups.get(p.leaguePoints) ?? [];
    group.push(p.id);
    lpGroups.set(p.leaguePoints, group);
  }

  const enriched = participants.map((participant, originalIndex) => {
    const claimsWon = computeCompanyClaimsWon(board, participant.id);
    const { ownedTiles, sanctuariesLocked } = computeCompanyTerritoryCounts(board, participant.id);
    const tiedIds = lpGroups.get(participant.leaguePoints) ?? [participant.id];
    const tiedGroupH2hWins =
      tiedIds.length > 1
        ? getTotalHeadToHeadWins(h2hLedger, participant.id, tiedIds)
        : 0;
    const h2hWinsTotal = getTotalHeadToHeadWins(h2hLedger, participant.id);
    const lotRollPrimary = computeStarlightLotRoll(
      tiebreakSeed,
      participant.id,
      STARLIGHT_LOT_SALT_PRIMARY
    );
    const lotRollSecondary = computeStarlightLotRoll(
      tiebreakSeed,
      participant.id,
      STARLIGHT_LOT_SALT_SECONDARY
    );

    return {
      participant,
      originalIndex,
      claimsWon,
      ownedTiles,
      sanctuariesLocked,
      tiedGroupH2hWins,
      h2hWinsTotal,
      lotRollPrimary,
      lotRollSecondary
    };
  });

  enriched.sort((a, b) => {
    if (b.participant.leaguePoints !== a.participant.leaguePoints) {
      return b.participant.leaguePoints - a.participant.leaguePoints;
    }
    if (b.tiedGroupH2hWins !== a.tiedGroupH2hWins) {
      return b.tiedGroupH2hWins - a.tiedGroupH2hWins;
    }
    if (b.h2hWinsTotal !== a.h2hWinsTotal) {
      return b.h2hWinsTotal - a.h2hWinsTotal;
    }
    if (b.sanctuariesLocked !== a.sanctuariesLocked) {
      return b.sanctuariesLocked - a.sanctuariesLocked;
    }
    if (b.ownedTiles !== a.ownedTiles) {
      return b.ownedTiles - a.ownedTiles;
    }
    if (b.lotRollPrimary !== a.lotRollPrimary) {
      return b.lotRollPrimary - a.lotRollPrimary;
    }
    if (b.lotRollSecondary !== a.lotRollSecondary) {
      return b.lotRollSecondary - a.lotRollSecondary;
    }
    return a.originalIndex - b.originalIndex;
  });

  return enriched.map((item, idx) => {
    const rank = idx + 1;
    const prevRaw = previousRankByCompanyId?.[item.participant.id];
    const previousRank =
      typeof prevRaw === 'number' && Number.isFinite(prevRaw) ? prevRaw : null;
    const rankDelta = previousRank !== null ? previousRank - rank : 0;
    const movement: StandingsMovement =
      rankDelta > 0 ? 'up' : rankDelta < 0 ? 'down' : 'same';

    return {
      rank,
      previousRank,
      rankDelta,
      movement,
      companyId: item.participant.id,
      companyName: item.participant.name,
      isPlayer: Boolean(item.participant.isPlayer),
      accentHex: item.participant.accentHex,
      lightHex: item.participant.lightHex ?? item.participant.accentHex,
      leaguePoints: item.participant.leaguePoints,
      victories: item.participant.victories,
      defeats: item.participant.defeats,
      ownedTiles: item.ownedTiles,
      sanctuariesLocked: item.sanctuariesLocked,
      claimsWon: item.claimsWon,
      h2hWinsTotal: item.h2hWinsTotal
    };
  });
}

/**
 * Builds the 4 live Territory League participant entries (`'player'` + all active Rival Companies)
 * from a CampaignState.
 */
export function buildCampaignLeagueParticipants(
  state: CampaignState
): readonly LeagueParticipant[] {
  const playerName = state.name?.trim() ? state.name.trim() : 'Your Company';
  const playerParticipant: LeagueParticipant = {
    id: 'player',
    name: playerName,
    isPlayer: true,
    accentHex: PLAYER_LEAGUE_ACCENT_HEX,
    lightHex: PLAYER_LEAGUE_LIGHT_HEX,
    leaguePoints: state.leaguePoints,
    victories: state.history.victories,
    defeats: state.history.defeats
  };

  const rivalParticipants: LeagueParticipant[] = state.rivalCompanies.map((rival) => ({
    id: rival.id,
    name: rival.name,
    isPlayer: false,
    accentHex: rival.bannerColor.primaryHex,
    lightHex: rival.bannerColor.lightHex,
    leaguePoints: rival.leaguePoints,
    victories: rival.record.victories,
    defeats: rival.record.defeats
  }));

  return [playerParticipant, ...rivalParticipants];
}

/**
 * Computes live 4-company Territory League Standings for a CampaignState,
 * including tiebreakers, Claims Won, territory counts, and persisted rank movement arrows.
 */
export function computeCampaignStandings(
  state: CampaignState,
  previousRankOverride?: Readonly<Record<string, number>>
): readonly LeagueStandingEntry[] {
  return computeLeagueStandings(
    buildCampaignLeagueParticipants(state),
    state.pyramidBoard,
    state.h2hLedger,
    state.currentSeed,
    previousRankOverride ?? state.previousRankByCompanyId
  );
}
