import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { HexGridSvg } from './HexGridSvg';
import { createRadialArena } from '../../core/grid/templates';
import { TerrainBiome } from '../../core/grid/terrain';
import { getFallbackSurfaceColors } from './terrainTextures';
import { createRecruit } from '../../core/units/unitFactory';
import { createCombatState } from '../../core/combat/resolver';
import { HexCoord } from '../../core/grid/hex';

describe('HexGridSvg 2.5D Elevation & Tactical Rendering', () => {
  function setupTestState(elevations: Record<string, number> = {}) {
    const arena = createRadialArena(3);
    for (const [key, elev] of Object.entries(elevations)) {
      const [q, r] = key.split(',').map(Number);
      const tile = arena.getTile({ q, r });
      if (tile) {
        arena.setTile({ ...tile, elevation: elev });
      }
    }

    const player = createRecruit('p1', 'Alden', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Goblin', { faction: 'ENEMY' });
    arena.setUnitPosition('p1', { q: -1, r: 0 });
    arena.setUnitPosition('e1', { q: 1, r: 0 });

    const state = createCombatState(arena, [player, enemy], 'p1');
    return { arena, state, player, enemy };
  }

  it('renders dynamic viewBox that includes elevation headroom', () => {
    const { state } = setupTestState({ '0,-2': 2 });
    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('viewBox="');
    expect(html).toContain('arena-hex-svg');
  });

  it('renders extruded prism side walls with pointer-events-none for elevated tiles', () => {
    const { state } = setupTestState({ '0,0': 2 });
    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    // Prism walls container with pointer-events-none
    expect(html).toContain('class="prism-walls pointer-events-none"');
    // Directional rock-strata cliff fills (headless solid fallback colors) and overhang lip
    const fallback = getFallbackSurfaceColors('grass', 2);
    expect(html).toContain(`fill="${fallback.wallSw}"`);
    expect(html).toContain(`fill="${fallback.wallSe}"`);
    expect(html).toContain('class="cliff-overhang-lip"');
    expect(html).toContain(`fill="${fallback.lip}"`);
  });

  it('renders elevation contour badges on elevated tiles', () => {
    const { state } = setupTestState({ '0,0': 1, '1,0': 2 });
    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('elevation-badge');
    expect(html).toContain('+1');
    expect(html).toContain('+2');
  });

  it('renders Fall Hazard warning badge on hovered reachable tile when move inflicts fall damage', () => {
    const { state } = setupTestState();
    const destination: HexCoord = { q: 0, r: 1 };
    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[destination]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={destination}
        floatingTexts={[]}
        targetPreview={null}
        movePreview={{
          destination,
          cost: 2,
          fallDamage: 8,
          path: [{ q: -1, r: 0 }, destination]
        }}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('fall-hazard-badge');
    expect(html).toContain('⚠️ Fall Hazard: -8 HP');
  });

  it('renders lifted path hexes, stepping stone lips, and step number badges when movePreview has a multi-step path', () => {
    const { state } = setupTestState();
    const destination: HexCoord = { q: 1, r: 0 };
    const intermediate: HexCoord = { q: 0, r: 0 };
    const origin: HexCoord = { q: -1, r: 0 };
    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[destination]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={destination}
        floatingTexts={[]}
        targetPreview={null}
        movePreview={{
          destination,
          cost: 2,
          fallDamage: 0,
          path: [origin, intermediate, destination]
        }}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('path-step-tile');
    expect(html).toContain('stepping-stone-lip');
    expect(html).toContain('lifted-tile-cap');
    expect(html).toContain('path-step-badge');
    expect(html).toContain('path-step-safe');
    expect(html).toContain('path-step-destination');
    expect(html).toContain('data-testid="path-step-badge-1"');
    expect(html).toContain('data-testid="path-step-badge-2"');
    expect(html).toContain('path-dest-ring');
  });

  it('renders path-step-hazard badge and hazard warning when a step plunges down a cliff (dh <= -2)', () => {
    // origin at (-1, 0) h=2, destination at (0, 0) h=0 -> dh = -2 (cliff drop)
    const { state } = setupTestState({ '-1,0': 2, '0,0': 0 });
    const origin: HexCoord = { q: -1, r: 0 };
    const destination: HexCoord = { q: 0, r: 0 };
    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[destination]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={destination}
        floatingTexts={[]}
        targetPreview={null}
        movePreview={{
          destination,
          cost: 1,
          fallDamage: 8,
          path: [origin, destination]
        }}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('path-step-hazard');
    expect(html).toContain('⚠️1');
    expect(html).toContain('fall-hazard-badge');
  });

  it('does not render path-step badges or stepping stone lips when movePreview is null or has fewer than 2 coordinates', () => {
    const { state } = setupTestState();
    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        movePreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).not.toContain('path-step-badge');
    expect(html).not.toContain('stepping-stone-lip');
    expect(html).not.toContain('path-step-tile');
  });

  it('applies see-through cutaway transparency to foreground tiles occluding hovered tile', () => {
    // Hovered tile at (0, -1) with h=0
    // Foreground tile at (0, 0) with h=2 (south of hovered tile)
    const { state } = setupTestState({ '0,0': 2, '0,-1': 0 });
    const hovered: HexCoord = { q: 0, r: -1 };
    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={hovered}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('cutaway-translucent');
    expect(html).toContain('opacity:0.35');
  });

  it('applies high-visibility occlusion glow filter to units positioned behind cliffs', () => {
    // Enemy at (1, 0) with h=0, tile directly south at (0, 1) has h=2
    const { state } = setupTestState({ '0,1': 2 });
    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    // Occlusion glow filter for enemy
    expect(html).toContain('url(#standee-occlusion-glow-enemy)');
  });

  it('renders ruins stone icon, pixel standee image, and label badge on obstacle tiles', () => {
    const arena = createRadialArena(3);
    const tile = arena.getTile({ q: 0, r: 1 });
    if (tile) {
      arena.setTile({ ...tile, isWalkable: false, label: 'RUINS' });
    }
    const player = createRecruit('p1', 'Alden', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Goblin', { faction: 'ENEMY' });
    arena.setUnitPosition('p1', { q: -1, r: 0 });
    arena.setUnitPosition('e1', { q: 1, r: 0 });
    const state = createCombatState(arena, [player, enemy], 'p1');

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('obstacle-ruins-glyph');
    expect(html).toContain('>RUINS<');
    expect(html).not.toContain('>BLOCK<');
    // Renders pixel standee image tag with 68x68 dimensions and drop-shadow filter
    expect(html).toMatch(/<image[^>]+href="[^"]*assets\/objects\/ruins\/rotations\/[a-z-]+\.png"[^>]+width="68"[^>]+height="68"/);
    expect(html).toContain('class="pixel-art"');
    expect(html).toContain('filter="url(#standee-drop-shadow)"');
  });

  it('translates ruins standee image vertically on elevated obstacle tiles', () => {
    const arena = createRadialArena(3);
    const flatTile = arena.getTile({ q: 0, r: 1 });
    const elevatedTile = arena.getTile({ q: 1, r: 1 });
    if (flatTile) {
      arena.setTile({ ...flatTile, elevation: 0, isWalkable: false, label: 'RUINS' });
    }
    if (elevatedTile) {
      arena.setTile({ ...elevatedTile, elevation: 2, isWalkable: false, label: 'RUINS' });
    }
    const player = createRecruit('p1', 'Alden', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Goblin', { faction: 'ENEMY' });
    arena.setUnitPosition('p1', { q: -1, r: 0 });
    arena.setUnitPosition('e1', { q: 1, r: 0 });
    const state = createCombatState(arena, [player, enemy], 'p1');

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    // Matches image tags across both obstacle tiles
    const imageMatches = [...html.matchAll(/<image[^>]+y="(-?\d+)"[^>]+width="68"/g)];
    expect(imageMatches.length).toBeGreaterThanOrEqual(2);
    const yValues = imageMatches.map((m) => parseInt(m[1], 10));
    // The elevated tile (elevation 2 -> offset -28px) has a lower screen Y coordinate
    expect(Math.min(...yValues)).toBeLessThan(Math.max(...yValues));
  });

  it('falls back to vector pillars when obstacle has no pixel assets available', () => {
    const arena = createRadialArena(3);
    const tile = arena.getTile({ q: 0, r: 1 });
    if (tile) {
      arena.setTile({ ...tile, isWalkable: false, label: 'CRYSTAL_BARRIER' });
    }
    const player = createRecruit('p1', 'Alden', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Goblin', { faction: 'ENEMY' });
    arena.setUnitPosition('p1', { q: -1, r: 0 });
    arena.setUnitPosition('e1', { q: 1, r: 0 });
    const state = createCombatState(arena, [player, enemy], 'p1');

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('obstacle-ruins-glyph');
    expect(html).toContain('>CRYSTAL_BARRIER<');
    // Vector fallback pillars present
    expect(html).toContain('<line');
  });

  it('renders 6-direction facing compass ring when facingCompassCoord matches active unit', () => {
    const { state } = setupTestState();
    // In setupTestState, 'p1' is at (-1, 0) and is activeUnitId
    const onSelectFacing = vi.fn();

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        facingCompassCoord={{ q: -1, r: 0 }}
        onSelectFacing={onSelectFacing}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    // Compass ring and 6 chevrons are rendered in top-level overlay
    expect(html).toContain('data-testid="facing-compass-overlay"');
    expect(html).toContain('data-testid="facing-compass-ring"');
    expect(html).toContain('compass-orbit-track');
    expect(html).toContain('data-testid="facing-chevron-0"');
    expect(html).toContain('data-testid="facing-chevron-1"');
    expect(html).toContain('data-testid="facing-chevron-2"');
    expect(html).toContain('data-testid="facing-chevron-3"');
    expect(html).toContain('data-testid="facing-chevron-4"');
    expect(html).toContain('data-testid="facing-chevron-5"');

    // Unit initially faces EAST (0), so chevron 0 is active
    expect(html).toContain('facing-chevron-group active" data-testid="facing-chevron-0"');
    // Other chevrons are inactive
    expect(html).toContain('facing-chevron-group inactive" data-testid="facing-chevron-1"');
  });

  it('does not render facing compass ring when facingCompassCoord is null or differs from active unit', () => {
    const { state } = setupTestState();

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        facingCompassCoord={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).not.toContain('data-testid="facing-compass-ring"');
  });

  it('renders astral hover halo and bright white name when highlightedUnitId matches', () => {
    const { state } = setupTestState();

    // Highlight player 'p1'
    const playerHtml = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        highlightedUnitId="p1"
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(playerHtml).toContain('data-testid="unit-hover-halo-p1"');
    expect(playerHtml).toContain('stroke="#38bdf8"');
    expect(playerHtml).toContain('unit-highlighted');
    expect(playerHtml).toContain('fill="#ffffff"');

    // Highlight enemy 'e1'
    const enemyHtml = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        highlightedUnitId="e1"
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(enemyHtml).toContain('data-testid="unit-hover-halo-e1"');
    expect(enemyHtml).toContain('stroke="#f87171"');
    expect(enemyHtml).toContain('unit-highlighted');
  });

  it('does not render astral hover halo when highlightedUnitId is null', () => {
    const { state } = setupTestState();

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        highlightedUnitId={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).not.toContain('unit-hover-halo');
    expect(html).not.toContain('unit-highlighted');
  });

  it('renders primary first name for player units and full title for enemy units on standee plates', () => {
    const arena = createRadialArena(3);
    const player = createRecruit('p1', 'Alden Dawnseeker', { faction: 'PLAYER' });
    const enemy = createRecruit('e1', 'Ash Novice', { faction: 'ENEMY' });
    arena.setUnitPosition('p1', { q: -1, r: 0 });
    arena.setUnitPosition('e1', { q: 1, r: 0 });
    const state = createCombatState(arena, [player, enemy], 'p1');

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    // Player renders first name only
    expect(html).toContain('>Alden<');
    expect(html).not.toContain('>Alden Dawnseeker<');

    // Enemy renders full title
    expect(html).toContain('>Ash Novice<');
  });

  it('omits legacy unit-pinned-ring selection brackets after replacing pinned cards with the read-only drawer (UX.31)', () => {
    const { state } = setupTestState();
    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).not.toContain('unit-pinned-ring');
  });

  it('renders interactive standee status bubble with rich condition tooltip text', () => {
    const { state } = setupTestState();
    const enemyCu = state.units.get('e1')!;
    enemyCu.activeConditions = [
      {
        type: 'CHALLENGED',
        durationTurns: 2,
        sourceUnitId: 'p1'
      }
    ];

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('standee-status-bubble');
    expect(html).toContain('data-testid="standee-status-bubble-e1"');
    expect(html).toContain('standee-tooltip-popup');
    expect(html).toContain('condition-rich-tooltip');
    expect(html).toContain('CHALLENGED');
    expect(html).toContain('2 turns remaining');
    expect(html).toContain('Source: Alden');
    expect(html).toContain('Must attack Alden');
  });

  it('renders Coiled Apex dragon icon and tooltip inside standee status bubble when virtualElevation > 0 (B.18)', () => {
    const { state } = setupTestState();
    const p1Cu = state.units.get('p1')!;
    p1Cu.virtualElevation = 1;

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="standee-status-bubble-p1"');
    expect(html).toContain('🐉');
    expect(html).toContain('Coiled Apex');
    expect(html).toContain('Grants +1 Virtual Height');
  });

  it('renders Zeroed In telescope icon and rich calibration tooltip inside standee status bubble when zeroedInStacks > 0', () => {
    const { state } = setupTestState();
    const p1Cu = state.units.get('p1')!;
    p1Cu.zeroedInStacks = 2;

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="standee-status-bubble-p1"');
    expect(html).toContain('🔭');
    expect(html).toContain('Zeroed In');
    expect(html).toContain('2/3 stacks (clears on move)');
    expect(html).toContain('Grants +2 Range on ranged abilities, +2 Attack Roll, and -2 Evasion');
  });

  it('renders canonical standee status bubble icons and debuff borders for MORTAL_EBB, CHARMED, BLINDED, and HENOSIS', () => {
    const cases: Array<{
      type: 'MORTAL_EBB' | 'CHARMED' | 'BLINDED' | 'HENOSIS';
      expectedIcon: string;
      expectedStroke: string;
    }> = [
      { type: 'MORTAL_EBB', expectedIcon: '🕯️', expectedStroke: '#f87171' },
      { type: 'CHARMED', expectedIcon: '💘', expectedStroke: '#f87171' },
      { type: 'BLINDED', expectedIcon: '🕶️', expectedStroke: '#f87171' },
      { type: 'HENOSIS', expectedIcon: '✨', expectedStroke: '#fbbf24' }
    ];

    for (const { type, expectedIcon, expectedStroke } of cases) {
      const { state } = setupTestState();
      const p1Cu = state.units.get('p1')!;
      p1Cu.activeConditions = [{ type, durationTurns: 1, sourceUnitId: 'e1' }];

      const html = renderToStaticMarkup(
        <HexGridSvg
          state={state}
          reachableCoords={[]}
          abilityRangeCoords={[]}
          candidateTargetCoords={[]}
          hoveredCoord={null}
          floatingTexts={[]}
          targetPreview={null}
          onTileClick={vi.fn()}
          onTileHover={vi.fn()}
        />
      );

      const bubbleMatch = html.match(/data-testid="standee-status-bubble-p1"[\s\S]*?<\/g>/);
      expect(bubbleMatch).not.toBeNull();
      const bubbleHtml = bubbleMatch![0];
      expect(bubbleHtml).toContain(`stroke="${expectedStroke}"`);
      expect(bubbleHtml).toContain(`>${expectedIcon}<`);
    }
  });

  it('renders floating combat text with high-contrast stroke outline and elevated anchor', () => {
    const { state } = setupTestState();
    const floaters = [
      {
        id: 'ft-1',
        text: 'CRITICAL! -8',
        type: 'crit' as const,
        coord: { q: 0, r: 0 },
        tier: 'impact' as const
      }
    ];

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={floaters}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('CRITICAL! -8');
    expect(html).toContain('paint-order="stroke fill"');
    expect(html).toContain('stroke="rgba(0, 0, 0, 0.85)"');
    expect(html).toContain('stroke-width="3.5"');
    expect(html).toContain('font-size="26"');
    expect(html).toContain('font-weight="900"');
    // Elevated anchor y - 36 (for tile {0,0} with elevation 0, y is 0 - 36 = -36)
    expect(html).toContain('y="-36"');
  });

  it('displaces concurrent floaters on the same hex with dynamic vertical stacking', () => {
    const { state } = setupTestState();
    const floaters = [
      {
        id: 'ft-1',
        text: 'CRITICAL! -8',
        type: 'crit' as const,
        coord: { q: 0, r: 0 },
        tier: 'impact' as const
      },
      {
        id: 'ft-2',
        text: '+1 FORCE XP',
        type: 'xp' as const,
        coord: { q: 0, r: 0 },
        tier: 'utility' as const
      }
    ];

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={floaters}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('CRITICAL! -8');
    expect(html).toContain('+1 FORCE XP');
    // First floater at y - 36 = -36
    expect(html).toContain('y="-36"');
    // Second stacked floater at y - 36 - 18 = -54
    expect(html).toContain('y="-54"');
    // Tiered sizing: crit is 26px, xp is 16px
    expect(html).toContain('font-size="26"');
    expect(html).toContain('font-size="16"');
  });

  it('renders standard tier floaters at 21px font size', () => {
    const { state } = setupTestState();
    const floaters = [
      {
        id: 'ft-1',
        text: '-4',
        type: 'damage' as const,
        coord: { q: 0, r: 0 },
        tier: 'standard' as const
      }
    ];

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={floaters}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('-4');
    expect(html).toContain('font-size="21"');
    expect(html).toContain('font-weight="800"');
  });

  it('renders static unit-active-halo on the active actor pedestal without animated ripple', () => {
    const { state } = setupTestState();
    // In setupTestState, 'p1' is at (-1, 0) and is activeUnitId

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="unit-active-halo-p1"');
    expect(html).toContain('unit-active-halo');
    expect(html).not.toContain('unit-beacon-pulse');
  });

  it('shifts viewBox when panOffset is provided at zoomed levels', () => {
    const { state } = setupTestState();

    const htmlBase = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        zoom={1.5}
        panOffset={{ x: 0, y: 0 }}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    const htmlPanned = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        zoom={1.5}
        panOffset={{ x: 40, y: -30 }}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    const viewBoxBaseMatch = htmlBase.match(/viewBox="([^"]+)"/);
    const viewBoxPannedMatch = htmlPanned.match(/viewBox="([^"]+)"/);

    expect(viewBoxBaseMatch).not.toBeNull();
    expect(viewBoxPannedMatch).not.toBeNull();

    const [bx, by] = viewBoxBaseMatch![1].split(' ').map(Number);
    const [px, py] = viewBoxPannedMatch![1].split(' ').map(Number);

    expect(px).toBe(bx + 40);
    expect(py).toBe(by - 30);
  });

  it('renders Shrapnel Rubble and incoming Siege Barrage hex overlays with tooltips', () => {
    const { state } = setupTestState();
    state.hexHazards = [
      {
        id: 'rubble-1',
        type: 'SHRAPNEL_RUBBLE',
        sourceUnitId: 'hero',
        sourceFaction: 'PLAYER',
        hexCoords: [{ q: 1, r: 0 }],
        durationTurns: 2,
        extraMoveCost: 2
      }
    ];
    state.pendingBombardments = [
      {
        id: 'bombard-1',
        sourceUnitId: 'hero',
        sourceUnitName: 'Ballistician',
        sourceFaction: 'PLAYER',
        abilityId: 'siege_barrage',
        abilityName: 'Siege Barrage',
        centerCoord: { q: 1, r: 0 },
        hexCoords: [{ q: 1, r: 0 }, { q: 2, r: 0 }],
        damageProfile: { count: 2, sides: 8, modifierAttribute: 'force' },
        attackModifierAttribute: 'finesse',
        snapshotFinesse: 3,
        snapshotForce: 1,
        snapshotFocus: 0,
        snapshotZeroedInStacks: 1
      }
    ];

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="hex-rubble-1-0"');
    expect(html).toContain('Shrapnel Rubble (+2 MP to enter, 2 turns remaining)');
    expect(html).toContain('+2 MP');
    expect(html).toContain('data-testid="hex-bombardment-1-0"');
    expect(html).toContain('data-testid="hex-bombardment-2-0"');
    expect(html).toContain('Incoming Siege Barrage (Ballistician)');
  });

  it('renders deployment zone tile highlighting and selected deployment unit ring (UX.5)', () => {
    const { state } = setupTestState();
    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={{ q: -2, r: 0 }}
        deploymentZoneCoords={[{ q: -1, r: 0 }, { q: -2, r: 0 }]}
        selectedDeploymentUnitId="p1"
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('deployment-zone-tile');
    expect(html).toContain('data-testid="deployment-hex--1-0"');
    expect(html).toContain('data-testid="deployment-hex--2-0"');
    expect(html).toContain('unit-deployment-selected-ring');
    expect(html).toContain('data-testid="unit-deployment-selected-ring-p1"');
  });

  it('hides hostile ENEMY STEALTH units on HexGridSvg while keeping PLAYER STEALTH units visible (B.4)', () => {
    const { state } = setupTestState();
    state.units.get('p1')!.activeConditions.push({ type: 'STEALTH', durationTurns: 2, sourceUnitId: 'p1' });
    state.units.get('e1')!.activeConditions.push({ type: 'STEALTH', durationTurns: 2, sourceUnitId: 'e1' });

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="unit-group-p1"');
    expect(html).not.toContain('data-testid="unit-group-e1"');
    expect(html).not.toContain('Bandit');
  });

  it('renders a single non-filtered active-actor-halo-layer that moves cleanly across turns and hides for stealthed enemies (B.3, B.4)', () => {
    const { state } = setupTestState();

    // Turn 1: p1 active
    const html1 = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );
    expect(html1).toContain('data-testid="active-actor-halo-layer"');
    expect(html1).toContain('data-testid="unit-active-halo-p1"');
    expect(html1).not.toContain('data-testid="unit-active-halo-e1"');
    // Active halo must NOT attach SVG filter="url(#tile-glow-amber)" (prevents Blink filter ghosting)
    const haloLayerMatch = html1.match(/data-testid="active-actor-halo-layer"[\s\S]*?<\/g>/);
    expect(haloLayerMatch?.[0]).not.toContain('filter="url(#tile-glow-amber)"');

    // Turn 2: e1 active and visible -> only e1 has active halo
    state.activeUnitId = 'e1';
    const html2 = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );
    expect(html2).toContain('data-testid="unit-active-halo-e1"');
    expect(html2).not.toContain('data-testid="unit-active-halo-p1"');

    // If e1 enters STEALTH while active -> active halo suppressed on battlefield
    state.units.get('e1')!.activeConditions.push({ type: 'STEALTH', durationTurns: 2, sourceUnitId: 'e1' });
    const html3 = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );
    expect(html3).not.toContain('data-testid="active-actor-halo-layer"');
    expect(html3).not.toContain('unit-active-halo');
  });

  it('renders distinct +0/+1/+2 elevation tier surfaces across all 4 biomes with light-biome coordinate contrast', () => {
    const cases: Array<{ biome: TerrainBiome; surface: 'grass' | 'rock' | 'desert' | 'ice'; light: boolean }> = [
      { biome: 'meadow', surface: 'grass', light: false },
      { biome: 'volcanic', surface: 'rock', light: false },
      { biome: 'desert', surface: 'desert', light: true },
      { biome: 'glacier', surface: 'ice', light: true }
    ];

    for (const { biome, surface, light } of cases) {
      const arena = createRadialArena(2, 0, biome);
      arena.setTile({ ...arena.getTile({ q: 0, r: 0 })!, elevation: 0 });
      arena.setTile({ ...arena.getTile({ q: 1, r: 0 })!, elevation: 1 });
      arena.setTile({ ...arena.getTile({ q: 0, r: -1 })!, elevation: 2 });
      const player = createRecruit('p1', 'Alden', { faction: 'PLAYER' });
      arena.setUnitPosition('p1', { q: -1, r: 0 });
      const state = createCombatState(arena, [player], 'p1');

      const html = renderToStaticMarkup(
        <HexGridSvg
          state={state}
          reachableCoords={[]}
          abilityRangeCoords={[]}
          candidateTargetCoords={[]}
          hoveredCoord={null}
          floatingTexts={[]}
          targetPreview={null}
          onTileClick={vi.fn()}
          onTileHover={vi.fn()}
        />
      );

      expect(html).toContain(`data-biome="${biome}"`);
      expect(html).toContain(`data-terrain="${surface}"`);
      expect(html).toContain('data-elevation-tier="0"');
      expect(html).toContain('data-elevation-tier="1"');
      expect(html).toContain('data-elevation-tier="2"');
      expect(html).toContain(`fill="${getFallbackSurfaceColors(surface, 0).top}"`);
      expect(html).toContain(`fill="${getFallbackSurfaceColors(surface, 1).top}"`);
      expect(html).toContain(`fill="${getFallbackSurfaceColors(surface, 2).top}"`);

      if (light) {
        expect(html).toContain('fill="rgba(15, 23, 42, 0.55)"');
      } else {
        expect(html).toContain('fill="rgba(255, 255, 255, 0.28)"');
      }
    }
  });

  it('preserves underlying biome terrain beneath obstacle standees and suppresses micro-props on obstacles and path steps', () => {
    const arena = createRadialArena(2, 0, 'volcanic');
    const obstacleCoord: HexCoord = { q: 0, r: 0 };
    const pathCoord: HexCoord = { q: 1, r: 0 };
    arena.setTile({ coord: obstacleCoord, elevation: 1, isWalkable: false, label: 'RUINS' });

    const player = createRecruit('p1', 'Alden', { faction: 'PLAYER' });
    arena.setUnitPosition('p1', { q: -1, r: 0 });
    const state = createCombatState(arena, [player], 'p1');

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[pathCoord]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={pathCoord}
        floatingTexts={[]}
        targetPreview={null}
        movePreview={{
          destination: pathCoord,
          path: [{ q: -1, r: 0 }, pathCoord],
          cost: 1,
          fallDamage: 0
        }}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    // Obstacle tile renders volcanic rock elevation-1 surface beneath the ruins glyph
    expect(html).toContain('obstacle-ruins-glyph');
    expect(html).toContain(`fill="${getFallbackSurfaceColors('rock', 1).top}"`);
    // Tactical overlay polygon is layered ON TOP of base terrain polygon rather than replacing it
    expect(html).toContain('class="hex-terrain-base"');
    expect(html).toContain('class="pointer-events-none hex-tactical-overlay"');

    // Verify path-step tile group has no hex-micro-props inside it
    const pathTileMatch = html.match(/<g class="hex-tile-group path-step-tile[\s\S]*?<\/g><\/g>/);
    expect(pathTileMatch).not.toBeNull();
    expect(pathTileMatch![0]).not.toContain('hex-micro-props');
  });

  it('keeps terrain micro-props stable when combat dice state.seed changes between Deployment and Begin Bout', () => {
    const { state } = setupTestState({ '0,0': 1 });
    const deployState = { ...state, seed: 1 };
    const liveBoutState = { ...state, seed: 1733112233445 };

    const htmlDeploy = renderToStaticMarkup(
      <HexGridSvg
        state={deployState}
        terrainSeed={4242}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    const htmlBout = renderToStaticMarkup(
      <HexGridSvg
        state={liveBoutState}
        terrainSeed={4242}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    const extractProps = (svg: string) => svg.match(/<g class="pointer-events-none hex-micro-props">[\s\S]*?<\/g>/g) ?? [];
    expect(extractProps(htmlDeploy).length).toBeGreaterThan(0);
    expect(extractProps(htmlBout)).toEqual(extractProps(htmlDeploy));
  });

  it('renders Fluid Arsenal icon and cycle tooltip inside standee status bubble when abilityCycleIds is non-empty', async () => {
    const { FLUID_ARSENAL } = await import('../../data/packages/weaponMaster');
    const { state } = setupTestState();
    const p1Cu = state.units.get('p1')!;
    (p1Cu as { passives: typeof p1Cu.passives }).passives = [FLUID_ARSENAL];
    p1Cu.abilityCycleIds = ['bill_hook_and_cleave', 'feinting_dirk'];

    const html = renderToStaticMarkup(
      <HexGridSvg
        state={state}
        reachableCoords={[]}
        abilityRangeCoords={[]}
        candidateTargetCoords={[]}
        hoveredCoord={null}
        floatingTexts={[]}
        targetPreview={null}
        onTileClick={vi.fn()}
        onTileHover={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="standee-status-bubble-p1"');
    expect(html).toContain('⚔️');
    expect(html).toContain('Fluid Arsenal (2/3)');
    expect(html).toContain('<span class="rich-tooltip-duration">Persistent</span>');
    expect(html).toContain('class="rich-tooltip-detail"');
    expect(html).toContain('Bill-Hook &amp; Cleave, Feinting Dirk');
    expect(html).toContain('triggers Tempo Surge');
  });
});



