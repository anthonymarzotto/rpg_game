// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import { createCampaign } from '../../core/campaign/campaignFactory';
import {
  beginCampaignRoundResolution,
  stagePyramidTriangle
} from '../../core/campaign/transitions';
import {
  ROUND_RESULTS_INITIAL_DELAY_MS,
  ROUND_RESULTS_STEP_DELAY_MS,
  RoundResultsModal,
  createRoundResultsStepperState,
  revealAllRoundResults,
  stepNextOffscreenBout
} from './RoundResultsModal';

describe('RoundResultsModal & Frame-Stepped Resolution Controller', () => {
  afterEach(() => {
    cleanup();
  });

  it('defaults to 1500ms initial delay + 1000ms per-bout cadence and steps through each off-screen bout before finalizing Round N+1', () => {
    expect(ROUND_RESULTS_INITIAL_DELAY_MS).toBe(1500);
    expect(ROUND_RESULTS_STEP_DELAY_MS).toBe(1000);

    const base = createCampaign({ seed: 501, name: 'Silver Lantern' });
    const [rival1, rival2, rival3] = base.rivalCompanies;
    const withIntents = {
      ...base,
      pyramidBoard: {
        ...base.pyramidBoard,
        rivalIntents: [
          { rivalId: rival1.id, triangleId: 'warrior' },
          { rivalId: rival2.id, triangleId: 'thief' },
          { rivalId: rival3.id, triangleId: 'wizard' }
        ]
      }
    };

    // Stage warrior -> live Face-Off vs rival1; leaves 2 off-screen bouts (rival2 on thief, rival3 on wizard)
    const staged = stagePyramidTriangle(withIntents, 'warrior');
    const pending = beginCampaignRoundResolution(staged, {
      encounterId: staged.currentEncounter!.id,
      encounterName: staged.currentEncounter!.name,
      outcome: 'VICTORY',
      unitXpGains: {},
      rivalEnemyXp: { fighter: 6, rogue: 0, mage: 0 }
    });

    expect(pending.offscreenDescriptors).toHaveLength(2);

    const step0 = createRoundResultsStepperState(pending);
    expect(step0.resolvedCount).toBe(0);
    expect(step0.outcomes).toHaveLength(0);
    expect(step0.finalizedCampaign).toBeNull();

    // Render mid-stepping state: shows Simulating, Queued, Reveal All, and disabled Continue
    const onResolved = vi.fn();
    const { container, getByTestId } = render(
      <RoundResultsModal
        pending={pending}
        onResolved={onResolved}
        onContinue={vi.fn()}
        isAutoSaved
      />
    );
    const htmlStepping = container.innerHTML;
    expect(htmlStepping).toContain('Round 1 Results');
    expect(htmlStepping).toContain('Round 1 → Round 2');
    expect(htmlStepping).toContain('Simulating Rival Bouts (0/2)...');
    expect(htmlStepping).toContain('data-testid="round-results-bout-0" data-status="simulating"');
    expect(htmlStepping).toContain('data-testid="round-results-bout-1" data-status="queued"');
    expect(htmlStepping).toContain('data-testid="round-results-skip-btn"');
    expect(htmlStepping).not.toContain('data-testid="round-results-standings"');

    // Step 1 resolves bout 0 only
    const step1 = stepNextOffscreenBout(step0);
    expect(step1.resolvedCount).toBe(1);
    expect(step1.outcomes).toHaveLength(1);
    expect(step1.finalizedCampaign).toBeNull();

    // Step 2 resolves bout 1 and immediately finalizes Round 2
    const step2 = stepNextOffscreenBout(step1);
    expect(step2.resolvedCount).toBe(2);
    expect(step2.outcomes).toHaveLength(2);
    expect(step2.finalizedCampaign).not.toBeNull();
    expect(step2.finalizedCampaign!.stage).toBe(2);

    // Clicking Reveal All resolves remaining bouts and displays completed state
    fireEvent.click(getByTestId('round-results-skip-btn'));
    const htmlDone = container.innerHTML;
    expect(htmlDone).toContain('Round Complete');
    expect(htmlDone).toContain('data-testid="round-results-bout-0" data-status="resolved"');
    expect(htmlDone).toContain('data-testid="round-results-bout-1" data-status="resolved"');
    expect(htmlDone).toContain('data-testid="round-results-standings"');
    expect(htmlDone).toContain('data-testid="rr-standing-row-player"');
    expect(htmlDone).toContain('data-testid="rr-autosave-note"');
    expect(htmlDone).toContain('Continue to Round 2');
    expect(htmlDone).not.toContain('data-testid="round-results-skip-btn"');
    expect(onResolved).toHaveBeenCalledTimes(1);
  });

  it('supports instant-reveal skipping all remaining off-screen bouts deterministically', () => {
    const base = createCampaign({ seed: 502, name: 'Dawn Watch' });
    const staged = stagePyramidTriangle(
      { ...base, pyramidBoard: { ...base.pyramidBoard, rivalIntents: [
        { rivalId: base.rivalCompanies[0].id, triangleId: 'thief' },
        { rivalId: base.rivalCompanies[1].id, triangleId: 'wizard' },
        { rivalId: base.rivalCompanies[2].id, triangleId: 'wizard' }
      ] } },
      'warrior'
    );
    const pending = beginCampaignRoundResolution(staged, {
      encounterId: staged.currentEncounter!.id,
      encounterName: staged.currentEncounter!.name,
      outcome: 'DEFEAT',
      unitXpGains: {}
    });

    const initial = createRoundResultsStepperState(pending);
    const revealed = revealAllRoundResults(initial);

    expect(revealed.finalizedCampaign).not.toBeNull();
    expect(revealed.finalizedCampaign!.stage).toBe(2);
    expect(revealed.outcomes).toHaveLength(pending.offscreenDescriptors.length);

    // Verify Face-Off defeat summary renders rival claim details
    const faceOffBase = stagePyramidTriangle(
      {
        ...base,
        pyramidBoard: {
          ...base.pyramidBoard,
          rivalIntents: [{ rivalId: base.rivalCompanies[0].id, triangleId: 'warrior' }]
        }
      },
      'warrior'
    );
    const faceOffPending = beginCampaignRoundResolution(faceOffBase, {
      encounterId: faceOffBase.currentEncounter!.id,
      encounterName: faceOffBase.currentEncounter!.name,
      outcome: 'DEFEAT',
      unitXpGains: {},
      rivalEnemyXp: { fighter: 6, rogue: 0, mage: 0 }
    });
    // Zero remaining off-screen bouts -> immediately finalized on createRoundResultsStepperState
    const immediate = createRoundResultsStepperState(faceOffPending);
    expect(immediate.finalizedCampaign).not.toBeNull();

    const { container } = render(
      <RoundResultsModal
        pending={faceOffPending}
        onResolved={vi.fn()}
        onContinue={vi.fn()}
      />
    );
    const htmlFaceOffDefeat = container.innerHTML;
    expect(htmlFaceOffDefeat).toContain('YIELD');
    expect(htmlFaceOffDefeat).toContain(base.rivalCompanies[0].name);
    expect(htmlFaceOffDefeat).toContain('claimed +1 LP');
  });

  it('displays Conjunction Concluded callout and View Conjunction Finale CTA on a concluding round', () => {
    const base = createCampaign({
      seed: 606,
      name: 'Starbound Accord',
      conjunctionDecree: { type: 'LP_TARGET', targetLp: 45 }
    });
    const ready = stagePyramidTriangle(
      {
        ...base,
        stage: 28,
        leaguePoints: 44,
        pyramidBoard: {
          ...base.pyramidBoard,
          rivalIntents: []
        }
      },
      'warrior'
    );

    const pending = beginCampaignRoundResolution(ready, {
      encounterId: ready.currentEncounter!.id,
      encounterName: ready.currentEncounter!.name,
      outcome: 'VICTORY',
      unitXpGains: {}
    });

    const immediate = createRoundResultsStepperState(pending);
    expect(immediate.finalizedCampaign?.conjunctionResult).toBeDefined();
    expect(immediate.finalizedCampaign?.stage).toBe(28);

    const { container } = render(
      <RoundResultsModal
        pending={pending}
        onResolved={vi.fn()}
        onContinue={vi.fn()}
        isAutoSaved
      />
    );
    const htmlFinale = container.innerHTML;

    expect(htmlFinale).toContain('Conjunction Concluded');
    expect(htmlFinale).toContain('data-testid="round-results-conjunction-banner"');
    expect(htmlFinale).toContain('Conjunction Decree Fulfilled');
    expect(htmlFinale).toContain('Starbound Accord');
    expect(htmlFinale).toContain('View Conjunction Finale');
    expect(htmlFinale).not.toContain('Continue to Round 29');
  });
});
