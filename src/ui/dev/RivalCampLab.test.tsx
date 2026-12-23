// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, fireEvent, cleanup } from '@testing-library/react';
import {
  RivalCampLab,
  createInitialRivalCampLabState,
  stepRivalCampLabRounds,
  stepRivalLeagueSimRounds,
  updateRivalLabPersonality,
  updateRivalLabTuning
} from './RivalCampLab';

describe('RivalCampLab (Localhost Dev Workbench)', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders 3 drafted Rival Companies, tuning levers, Living Pyramid reach SVG, and decision log container', () => {
    const state = createInitialRivalCampLabState(2026);
    const { container } = render(<RivalCampLab />);
    const html = container.innerHTML;

    expect(html).toContain('data-testid="rival-camp-lab"');
    expect(html).toContain('data-testid="living-pyramid-svg"');
    expect(html).toContain('data-testid="rival-lab-levers"');
    expect(html).toContain('data-testid="rival-lab-unlocked-classes"');
    expect(html).toContain('data-testid="rival-lab-decision-log"');
    expect(html).toContain('Stage 1 · Budget 40');
    expect(html).toContain('0 Classes');

    for (const company of state.companies) {
      expect(html).toContain(`data-testid="rival-lab-tab-${company.id}"`);
      expect(html).toContain(company.name);
    }
  });

  it('steps +1 and +5 rounds cleanly, records camp logs, and renders custom Force/Finesse/Focus XP inputs', () => {
    let state = createInitialRivalCampLabState(4242);
    state = { ...state, xpMode: 'CUSTOM', customXp: { force: 15, finesse: 10, focus: 5 } };

    const { container, getByTestId } = render(<RivalCampLab />);
    fireEvent.click(getByTestId('rival-lab-xp-mode-custom'));
    const customHtml = container.innerHTML;
    expect(customHtml).toContain('data-testid="rival-lab-custom-xp-inputs"');
    expect(customHtml).toContain('Force');
    expect(customHtml).toContain('Finesse');
    expect(customHtml).toContain('Focus');

    const afterOne = stepRivalCampLabRounds(state, 1);
    expect(afterOne.stage).toBe(2);
    for (const company of afterOne.companies) {
      expect(afterOne.logsByCompanyId[company.id]).toHaveLength(1);
      const roundLog = afterOne.logsByCompanyId[company.id][0];
      expect(roundLog.stage).toBe(2);
      expect(roundLog.summary.deploymentBudget).toBe(80);
      expect(roundLog.summary.activeSquadThreat).toBeGreaterThanOrEqual(75);
      expect(roundLog.summary.activeSquadThreat).toBeLessThanOrEqual(80);
      expect(roundLog.lines.length).toBeGreaterThan(0);
    }

    const afterFiveMore = stepRivalCampLabRounds(afterOne, 5);
    expect(afterFiveMore.stage).toBe(7);
    const selected = afterFiveMore.companies[0];
    expect(afterFiveMore.logsByCompanyId[selected.id]).toHaveLength(6);

    fireEvent.click(getByTestId('rival-lab-step-1-btn'));
    fireEvent.click(getByTestId('rival-lab-step-5-btn'));
    const progressedHtml = container.innerHTML;
    expect(progressedHtml).toContain('Stage 7 · Budget 240');
    expect(progressedHtml).toContain('6 rounds recorded');
    expect(progressedHtml).toContain('Unlocked Classes (');
    expect(progressedHtml).not.toContain('None yet (Novice corners open)');
  });

  it('supports live personality and tuning lever overrides per company', () => {
    let state = createInitialRivalCampLabState(777);
    const targetId = state.companies[0].id;

    state = updateRivalLabPersonality(state, targetId, {
      rosterStyle: 'WIDE',
      disciplineLean: 'FOCUS'
    });
    expect(state.companies[0].personality).toEqual({
      rosterStyle: 'WIDE',
      disciplineLean: 'FOCUS'
    });

    state = updateRivalLabTuning(state, targetId, {
      coreFocusCount: 2,
      maxRosterCap: 6,
      constellationBias: 4.5,
      offNodeShardChance: 0.75
    });
    expect(state.tuningByCompanyId[targetId].coreFocusCount).toBe(2);
    expect(state.tuningByCompanyId[targetId].maxRosterCap).toBe(6);
    expect(state.tuningByCompanyId[targetId].constellationBias).toBe(4.5);
    expect(state.tuningByCompanyId[targetId].offNodeShardChance).toBe(0.75);

    const stepped = stepRivalCampLabRounds(state, 4, targetId);
    expect(stepped.companies[0].roster.length).toBeLessThanOrEqual(6);
    expect(stepped.logsByCompanyId[targetId]).toHaveLength(4);
    expect(stepped.logsByCompanyId[state.companies[1].id]).toHaveLength(0);
  });

  it('runs Live League Sim mode with real headless bouts, telemetry, Standings, H2H matrix, and live territory board', () => {
    const initial = createInitialRivalCampLabState(2026, 'LIVE_LEAGUE');
    expect(initial.pyramidBoard.rivalIntents).toHaveLength(3);

    const afterTwo = stepRivalLeagueSimRounds(initial, 2);
    expect(afterTwo.stage).toBe(3);
    expect(afterTwo.leagueTelemetry.totalBouts).toBeGreaterThanOrEqual(4);
    expect(afterTwo.boutHistory.length).toBe(afterTwo.leagueTelemetry.totalBouts);
    expect(afterTwo.previousRankByCompanyId).toBeDefined();

    // Every rival company should have run 2 rounds of AI Camp with real combat XP
    for (const company of afterTwo.companies) {
      expect(afterTwo.logsByCompanyId[company.id]).toHaveLength(2);
      expect(company.record.victories + company.record.defeats).toBe(2);
      expect(company.roster.every((u) => u.faction === undefined)).toBe(true);
    }

    const { container, getByTestId } = render(<RivalCampLab />);
    fireEvent.click(getByTestId('rival-lab-mode-league'));
    const html = container.innerHTML;
    expect(html).toContain('data-testid="rival-lab-mode-league"');
    expect(html).toContain('data-testid="rival-lab-league-section"');
    expect(html).toContain('data-testid="league-standings-panel"');
    expect(html).toContain('data-testid="league-standings-table"');
    expect(html).toContain('data-testid="league-h2h-matrix"');
    expect(html).toContain('data-testid="rival-lab-league-telemetry"');
    expect(html).toContain('data-testid="rival-lab-bout-log"');
    expect(html).toContain('Round 1 · Budget 40');
    expect(html).toContain('Bouts:');
  });
});
