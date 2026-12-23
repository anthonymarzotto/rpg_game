import { Unit } from '../types/unit';
import { EncounterDefinition } from '../combat/encounter';
import type { PyramidBoardState } from './pyramidBoard';
import type { RivalCompany } from './rivalCompany';
import type { HeadToHeadLedger } from './leagueScoring';
import type { ConjunctionDecree, ConjunctionResult } from './conjunction';

/**
 * Historical record of an individual combat encounter completed in the campaign.
 */
export interface CampaignHistoryRecord {
  readonly stage: number;
  readonly outcome: 'VICTORY' | 'DEFEAT';
  readonly encounterId: string;
  readonly encounterName: string;
  readonly timestamp: number;
}

/**
 * Aggregated statistics and historical battle outcomes for the campaign run.
 */
export interface CampaignHistory {
  readonly victories: number;
  readonly defeats: number;
  readonly records: readonly CampaignHistoryRecord[];
}

/**
 * Complete immutable campaign state representing persistent heroes,
 * current stage progression, active battle squad, and current pending encounter.
 */
export interface CampaignState {
  /** Unique campaign run identifier */
  readonly id: string;
  /** Display name for the campaign run */
  readonly name: string;
  /** Creation timestamp (epoch ms) */
  readonly createdAt: number;
  /** Last modified timestamp (epoch ms) */
  readonly updatedAt: number;
  /** Current campaign stage index (1-based) */
  readonly stage: number;
  /** Full player roster of owned units */
  readonly roster: readonly Unit[];
  /** IDs of units designated for combat deployment */
  readonly activeSquadIds: readonly string[];
  /** Aggregated victory/defeat record */
  readonly history: CampaignHistory;
  /** Pre-generated encounter for the current stage */
  readonly currentEncounter?: EncounterDefinition;
  /** Active random seed for the current stage encounter */
  readonly currentSeed: number;
  /** 100-triangle Living Pyramid board progress and staged triangle selection */
  readonly pyramidBoard: PyramidBoardState;
  /** Persistent free-roaming AI Rival Companies drafted for this Conjunction */
  readonly rivalCompanies: readonly RivalCompany[];
  /** Player company's strictly additive Territory League Points */
  readonly leaguePoints: number;
  /** Symmetric Head-to-Head win/loss ledger across all 4 companies */
  readonly h2hLedger: HeadToHeadLedger;
  /** Prior-round 1-based standings rank lookup used for ▲ / ▼ / — movement arrows */
  readonly previousRankByCompanyId?: Readonly<Record<string, number>>;
  /** Active Conjunction Decree defining this run's closure condition */
  readonly conjunctionDecree: ConjunctionDecree;
  /** Canonical Conjunction closure record populated once the Conjunction concludes */
  readonly conjunctionResult?: ConjunctionResult;
}

/**
 * Optional overrides for creating a new campaign.
 */
export interface CreateCampaignOptions {
  readonly id?: string;
  readonly name?: string;
  readonly seed?: number;
  readonly rng?: () => number;
  readonly initialSquadSize?: number;
  readonly conjunctionDecree?: ConjunctionDecree;
}
