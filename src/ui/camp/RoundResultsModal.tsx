import { useEffect, useMemo, useRef, useState } from 'react';
import { CampaignState } from '../../core/campaign/types';
import { PyramidBoardState } from '../../core/campaign/pyramidBoard';
import { RivalCompany } from '../../core/campaign/rivalCompany';
import {
  HeadToHeadLedger,
  computeCampaignStandings
} from '../../core/campaign/leagueScoring';
import {
  OffscreenBoutDescriptor,
  OffscreenBoutOutcome,
  resolveSingleOffscreenBout
} from '../../core/campaign/rivalBoutResolver';
import {
  PendingRoundResolution,
  finalizeCampaignRound
} from '../../core/campaign/transitions';
import { InBattleXp } from '../../core/combat/types';
import { CLASSES_BY_ID } from '../../data/classes';
import { formatChallengeStarRankLabel } from './LivingPyramidView';
import { formatMovementDelta } from './LeagueStandingsPanel';
import './RoundResultsModal.css';

export const ROUND_RESULTS_INITIAL_DELAY_MS = 1500;
export const ROUND_RESULTS_STEP_DELAY_MS = 1000;

export interface RoundResultsStepperState {
  readonly pending: PendingRoundResolution;
  readonly resolvedCount: number;
  readonly board: PyramidBoardState;
  readonly rivalCompanies: readonly RivalCompany[];
  readonly h2hLedger: HeadToHeadLedger;
  readonly earnedXpByRivalId: Readonly<Record<string, InBattleXp>>;
  readonly outcomes: readonly OffscreenBoutOutcome[];
  readonly finalizedCampaign: CampaignState | null;
}

/**
 * Initializes the frame-stepped Round Results state machine.
 * If no off-screen rival bouts are scheduled, finalizes immediately.
 */
export function createRoundResultsStepperState(
  pending: PendingRoundResolution
): RoundResultsStepperState {
  if (pending.offscreenDescriptors.length === 0) {
    const finalizedCampaign = finalizeCampaignRound(
      pending,
      pending.board,
      pending.rivalCompanies,
      pending.h2hLedger,
      pending.earnedXpByRivalId
    );
    return {
      pending,
      resolvedCount: 0,
      board: finalizedCampaign.pyramidBoard,
      rivalCompanies: finalizedCampaign.rivalCompanies,
      h2hLedger: finalizedCampaign.h2hLedger,
      earnedXpByRivalId: pending.earnedXpByRivalId,
      outcomes: [],
      finalizedCampaign
    };
  }

  return {
    pending,
    resolvedCount: 0,
    board: pending.board,
    rivalCompanies: pending.rivalCompanies,
    h2hLedger: pending.h2hLedger,
    earnedXpByRivalId: pending.earnedXpByRivalId,
    outcomes: [],
    finalizedCampaign: null
  };
}

/**
 * Advances the stepper by exactly 1 off-screen rival bout, finalizing the round
 * automatically once the final descriptor resolves.
 */
export function stepNextOffscreenBout(
  stepper: RoundResultsStepperState,
  options?: { readonly maxTurns?: number }
): RoundResultsStepperState {
  if (stepper.finalizedCampaign) {
    return stepper;
  }

  const descriptors = stepper.pending.offscreenDescriptors;
  if (stepper.resolvedCount >= descriptors.length) {
    const finalizedCampaign = finalizeCampaignRound(
      stepper.pending,
      stepper.board,
      stepper.rivalCompanies,
      stepper.h2hLedger,
      stepper.earnedXpByRivalId
    );
    return {
      ...stepper,
      board: finalizedCampaign.pyramidBoard,
      rivalCompanies: finalizedCampaign.rivalCompanies,
      h2hLedger: finalizedCampaign.h2hLedger,
      finalizedCampaign
    };
  }

  const descriptor = descriptors[stepper.resolvedCount];
  const stepResult = resolveSingleOffscreenBout({
    board: stepper.board,
    rivalCompanies: stepper.rivalCompanies,
    h2hLedger: stepper.h2hLedger,
    descriptor,
    stage: stepper.pending.round,
    seed: stepper.pending.roundSeed,
    maxTurns: options?.maxTurns
  });

  const nextEarnedXp: Record<string, InBattleXp> = {
    ...stepper.earnedXpByRivalId,
    ...stepResult.outcome.retainedXpByRivalId
  };
  const nextOutcomes = [...stepper.outcomes, stepResult.outcome];
  const nextResolvedCount = stepper.resolvedCount + 1;

  if (nextResolvedCount >= descriptors.length) {
    const finalizedCampaign = finalizeCampaignRound(
      stepper.pending,
      stepResult.board,
      stepResult.rivalCompanies,
      stepResult.h2hLedger,
      nextEarnedXp
    );
    return {
      pending: stepper.pending,
      resolvedCount: nextResolvedCount,
      board: finalizedCampaign.pyramidBoard,
      rivalCompanies: finalizedCampaign.rivalCompanies,
      h2hLedger: finalizedCampaign.h2hLedger,
      earnedXpByRivalId: nextEarnedXp,
      outcomes: nextOutcomes,
      finalizedCampaign
    };
  }

  return {
    pending: stepper.pending,
    resolvedCount: nextResolvedCount,
    board: stepResult.board,
    rivalCompanies: stepResult.rivalCompanies,
    h2hLedger: stepResult.h2hLedger,
    earnedXpByRivalId: nextEarnedXp,
    outcomes: nextOutcomes,
    finalizedCampaign: null
  };
}

/**
 * Synchronously resolves all remaining off-screen bouts and finalizes the round
 * (used by the instant-reveal skip control).
 */
export function revealAllRoundResults(
  stepper: RoundResultsStepperState,
  options?: { readonly maxTurns?: number }
): RoundResultsStepperState {
  let current = stepper;
  while (!current.finalizedCampaign) {
    const next = stepNextOffscreenBout(current, options);
    if (next === current) break;
    current = next;
  }
  return current;
}

function formatDescriptorTitle(
  descriptor: OffscreenBoutDescriptor,
  rivalsById: ReadonlyMap<string, RivalCompany>
): string {
  if (descriptor.kind === 'RIVAL_VS_RIVAL') {
    const nameA = rivalsById.get(descriptor.rivalAId)?.name ?? descriptor.rivalAId;
    const nameB = rivalsById.get(descriptor.rivalBId)?.name ?? descriptor.rivalBId;
    return `${nameA} vs. ${nameB}`;
  }
  const name = rivalsById.get(descriptor.rivalId)?.name ?? descriptor.rivalId;
  return `${name} vs. Trial Guardians`;
}

export interface RoundResultsModalProps {
  readonly pending: PendingRoundResolution;
  readonly onResolved: (finalizedCampaign: CampaignState) => void;
  readonly onContinue: () => void;
  readonly isAutoSaved?: boolean;
  readonly initialDelayMs?: number;
  readonly stepDelayMs?: number;
  readonly initialStepperState?: RoundResultsStepperState;
}

export function RoundResultsModal({
  pending,
  onResolved,
  onContinue,
  isAutoSaved = false,
  initialDelayMs = ROUND_RESULTS_INITIAL_DELAY_MS,
  stepDelayMs = ROUND_RESULTS_STEP_DELAY_MS,
  initialStepperState
}: RoundResultsModalProps) {
  const [stepper, setStepper] = useState<RoundResultsStepperState>(
    () => initialStepperState ?? createRoundResultsStepperState(pending)
  );
  const resolvedNotifiedRef = useRef<boolean>(false);

  const rivalsById = useMemo(
    () => new Map(pending.rivalCompanies.map((r) => [r.id, r])),
    [pending.rivalCompanies]
  );

  // Wait `initialDelayMs` (1.5s) on first entry so the player can read the dialog,
  // then resolve 1 off-screen rival bout every `stepDelayMs` (1s) until finalized.
  useEffect(() => {
    if (stepper.finalizedCampaign) {
      return;
    }

    const delayMs = stepper.resolvedCount === 0 ? initialDelayMs : stepDelayMs;
    const timer = setTimeout(() => {
      setStepper((prev) => stepNextOffscreenBout(prev));
    }, delayMs);

    return () => {
      clearTimeout(timer);
    };
  }, [stepper.resolvedCount, stepper.finalizedCampaign, initialDelayMs, stepDelayMs]);

  // Notify parent exactly once when the round finishes so App can commit state and auto-save
  useEffect(() => {
    if (stepper.finalizedCampaign && !resolvedNotifiedRef.current) {
      resolvedNotifiedRef.current = true;
      onResolved(stepper.finalizedCampaign);
    }
  }, [stepper.finalizedCampaign, onResolved]);

  const recap = pending.playerBoutRecap;
  const playerTriangleName = recap.triangleId
    ? CLASSES_BY_ID[recap.triangleId]?.name ?? recap.triangleId
    : 'Unknown Ground';
  const totalOffscreen = pending.offscreenDescriptors.length;
  const isComplete = Boolean(stepper.finalizedCampaign);

  const standings = useMemo(
    () => (stepper.finalizedCampaign ? computeCampaignStandings(stepper.finalizedCampaign) : null),
    [stepper.finalizedCampaign]
  );

  const conjunctionResult = stepper.finalizedCampaign?.conjunctionResult ?? null;
  const championStanding = useMemo(() => {
    if (!conjunctionResult || !standings) return null;
    return (
      standings.find((entry) => entry.companyId === conjunctionResult.winnerCompanyId) ??
      standings[0] ??
      null
    );
  }, [conjunctionResult, standings]);

  const previousOwnerName = useMemo(() => {
    if (!recap.flippedPreviousOwnerId) return null;
    if (recap.flippedPreviousOwnerId === 'player') {
      return pending.baseCampaign.name || 'Your Company';
    }
    return rivalsById.get(recap.flippedPreviousOwnerId)?.name ?? recap.flippedPreviousOwnerId;
  }, [recap.flippedPreviousOwnerId, pending.baseCampaign.name, rivalsById]);

  return (
    <div className="round-results-overlay" data-testid="round-results-modal">
      <div
        className="round-results-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={`Round ${pending.round} Results`}
      >
        <header className="rr-header">
          <div className="rr-header-titles">
            <span className="rr-kicker font-mono">
              {conjunctionResult
                ? `Conjunction Complete · Final Round ${pending.round}`
                : `Shared Round Clock · Round ${pending.round} → Round ${pending.nextRound}`}
            </span>
            <h2 className="rr-title font-display">Round {pending.round} Results</h2>
          </div>
          <span
            className={`rr-status-pill font-mono ${
              conjunctionResult ? 'is-concluded' : isComplete ? 'is-complete' : 'is-stepping'
            }`}
            data-testid="rr-status-pill"
          >
            {conjunctionResult
              ? '✦ Conjunction Concluded'
              : isComplete
              ? '✦ Round Complete'
              : `Simulating Rival Bouts (${stepper.outcomes.length}/${totalOffscreen})...`}
          </span>
        </header>

        {/* Player Bout Outcome Card */}
        <section
          className={`rr-player-card ${recap.outcome === 'VICTORY' ? 'is-victory' : 'is-defeat'}`}
          data-testid="round-results-player-bout"
        >
          <div className="rr-section-label font-mono">Your Bout</div>
          <div className="rr-player-main">
            <span
              className={`rr-outcome-badge font-mono ${
                recap.outcome === 'VICTORY' ? 'rr-badge--win' : 'rr-badge--loss'
              }`}
            >
              {recap.outcome === 'VICTORY' ? 'TRIUMPH' : 'YIELD'}
            </span>
            <div className="rr-player-summary">
              <div className="rr-player-headline font-ui">
                <strong>{playerTriangleName}</strong>
                {recap.starRank && (
                  <span className="rr-star-tag font-mono">
                    {formatChallengeStarRankLabel(recap.starRank)}
                  </span>
                )}
                {recap.isFaceOff && recap.rivalName && (
                  <span className="rr-faceoff-tag font-mono">
                    ⚔ Face-Off vs. {recap.rivalName}
                  </span>
                )}
              </div>
              <div className="rr-player-sub font-mono">
                {recap.outcome === 'VICTORY' ? (
                  <>
                    <span className="rr-lp-gain">+{recap.playerLpAwarded} LP</span>
                    {previousOwnerName && <span> · Flipped from {previousOwnerName}</span>}
                    {recap.isFaceOff && <span> · H2H Win</span>}
                    {recap.lockedSanctuary && (
                      <span className="rr-sanctuary-tag"> · ✦ 3★ Sanctuary Locked</span>
                    )}
                  </>
                ) : recap.isFaceOff && recap.rivalName ? (
                  <>
                    <span className="rr-lp-zero">0 LP</span>
                    <span>
                      {' '}
                      · {recap.rivalName} claimed +{recap.rivalLpAwarded} LP &amp; H2H Win
                    </span>
                    {recap.lockedSanctuary && (
                      <span className="rr-sanctuary-tag"> · ✦ 3★ Sanctuary Locked</span>
                    )}
                  </>
                ) : (
                  <>
                    <span className="rr-lp-zero">0 LP</span>
                    <span> · Trial Guardians held · 50% Harvest XP retained</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Off-Screen Rival Bouts Ticker */}
        <section className="rr-bouts-section" data-testid="round-results-rival-bouts">
          <div className="rr-section-label font-mono">
            Rival Company Bouts ({stepper.outcomes.length}/{totalOffscreen})
          </div>

          {totalOffscreen === 0 ? (
            <div className="rr-empty-note font-ui">No off-screen rival bouts this round.</div>
          ) : (
            <ul className="rr-bout-list">
              {pending.offscreenDescriptors.map((descriptor, idx) => {
                const outcome = stepper.outcomes[idx];
                const groundName =
                  CLASSES_BY_ID[descriptor.triangleId]?.name ?? descriptor.triangleId;
                const status = outcome
                  ? 'resolved'
                  : idx === stepper.outcomes.length
                  ? 'simulating'
                  : 'queued';

                return (
                  <li
                    key={`${descriptor.kind}-${descriptor.triangleId}-${idx}`}
                    className={`rr-bout-row rr-bout-row--${status}`}
                    data-testid={`round-results-bout-${idx}`}
                    data-status={status}
                  >
                    <div className="rr-bout-left">
                      <span className="rr-bout-icon" aria-hidden="true">
                        {descriptor.kind === 'RIVAL_VS_RIVAL' ? '⚔' : '⚑'}
                      </span>
                      <div className="rr-bout-info">
                        <div className="rr-bout-matchup font-ui">
                          {formatDescriptorTitle(descriptor, rivalsById)}
                        </div>
                        <div className="rr-bout-ground font-mono">
                          {groundName} · {descriptor.starRank}★
                        </div>
                      </div>
                    </div>

                    <div className="rr-bout-right font-mono">
                      {outcome ? (
                        <>
                          <span
                            className={`rr-bout-winner ${
                              outcome.guardiansWon ? 'is-guardian' : 'is-rival'
                            }`}
                          >
                            {outcome.winnerName} wins
                          </span>
                          <span className="rr-bout-meta">
                            {outcome.lpAwarded > 0 ? `+${outcome.lpAwarded} LP` : '0 LP'}
                            {outcome.lockedSanctuary ? ' · ✦ 3★ Locked' : ''}
                            {` · ${outcome.turns}t`}
                          </span>
                        </>
                      ) : status === 'simulating' ? (
                        <span className="rr-bout-pending">Simulating...</span>
                      ) : (
                        <span className="rr-bout-queued">Queued</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Conjunction Concluded Callout */}
        {conjunctionResult && championStanding && (
          <section
            className="rr-conjunction-banner"
            data-testid="round-results-conjunction-banner"
          >
            <div className="rr-conjunction-kicker font-mono">
              {conjunctionResult.reason === 'BOARD_EXHAUSTED'
                ? '✦ All 100 Sanctuaries Locked · Conjunction Concluded'
                : '✦ Conjunction Decree Fulfilled'}
            </div>
            <div className="rr-conjunction-headline font-ui">
              <span
                className="ls-color-dot"
                style={{ backgroundColor: championStanding.accentHex }}
              />
              <strong>{championStanding.companyName}</strong> claims the Falling Star&apos;s Favor
              with <span className="font-mono">{championStanding.leaguePoints} LP</span>!
              {conjunctionResult.decidedByLot && (
                <span className="rr-lot-note font-mono"> · Decided by Starlight Lot</span>
              )}
            </div>
          </section>
        )}

        {/* Updated 4-Company Standings Snapshot */}
        {standings && (
          <section className="rr-standings-section" data-testid="round-results-standings">
            <div className="rr-section-label font-mono">
              {conjunctionResult
                ? `Final Territory League Standings · Round ${pending.round}`
                : `Territory League Standings · Entering Round ${pending.nextRound}`}
            </div>
            <table className="rr-standings-table font-mono">
              <thead>
                <tr>
                  <th>Pos</th>
                  <th>Move</th>
                  <th className="rr-col-company">Company</th>
                  <th>LP</th>
                  <th>W-L</th>
                  <th>Tiles</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((entry) => (
                  <tr
                    key={entry.companyId}
                    className={entry.isPlayer ? 'rr-row--player' : ''}
                    data-testid={`rr-standing-row-${entry.companyId}`}
                  >
                    <td>#{entry.rank}</td>
                    <td className={`ls-move ls-move--${entry.movement}`}>
                      {formatMovementDelta(entry)}
                    </td>
                    <td className="rr-col-company font-ui">
                      <span className="rr-company-label">
                        <span
                          className="ls-color-dot"
                          style={{ backgroundColor: entry.accentHex }}
                        />
                        <span>{entry.companyName}</span>
                      </span>
                    </td>
                    <td className="rr-cell-lp">{entry.leaguePoints}</td>
                    <td>
                      {entry.victories}-{entry.defeats}
                    </td>
                    <td>{entry.ownedTiles}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Footer Controls */}
        <footer className="rr-footer">
          <div className="rr-footer-left font-mono">
            {isComplete && isAutoSaved && (
              <span className="rr-autosave-note" data-testid="rr-autosave-note">
                ✦ Progress auto-saved
              </span>
            )}
          </div>
          <div className="rr-footer-actions">
            {!isComplete && (
              <button
                type="button"
                className="rr-skip-btn font-mono"
                onClick={() => setStepper((prev) => revealAllRoundResults(prev))}
                data-testid="round-results-skip-btn"
              >
                Reveal All ⏭
              </button>
            )}
            <button
              type="button"
              className="rr-continue-btn font-ui"
              disabled={!isComplete}
              onClick={onContinue}
              data-testid="round-results-continue-btn"
            >
              {conjunctionResult
                ? 'View Conjunction Finale →'
                : isComplete
                ? `Continue to Round ${pending.nextRound} →`
                : 'Resolving Round...'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
