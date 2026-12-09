import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  RivalCampLab,
  createInitialRivalCampLabState,
  stepRivalCampLabRounds,
  updateRivalLabPersonality,
  updateRivalLabTuning
} from './RivalCampLab';

describe('RivalCampLab (Localhost Dev Workbench)', () => {
  it('renders 3 drafted Rival Companies, tuning levers, Living Pyramid reach SVG, and decision log container', () => {
    const state = createInitialRivalCampLabState(2026);
    const html = renderToStaticMarkup(<RivalCampLab initialState={state} />);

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

    const customHtml = renderToStaticMarkup(<RivalCampLab initialState={state} />);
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

    const progressedHtml = renderToStaticMarkup(<RivalCampLab initialState={afterFiveMore} />);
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
});
