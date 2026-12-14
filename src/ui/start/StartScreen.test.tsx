import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StartScreen } from './StartScreen';
import { SaveSlotDrawer } from './SaveSlotDrawer';
import { SlotSummary } from '../../core/storage/types';
import packageJson from '../../../package.json';

describe('StartScreen Component', () => {
  it('renders start screen with title, Start New Company CTA, and version', () => {
    const onNewGame = vi.fn();
    const html = renderToStaticMarkup(<StartScreen onNewGame={onNewGame} />);

    expect(html).toContain('ASTRAL TACTICS');
    expect(html).toContain('data-testid="start-cosmic-sprite"');
    expect(html).toContain('Start New Company');
    expect(html).toContain('📖 Astral Codex');
    expect(html).toContain('data-testid="start-codex-btn"');
    expect(html).not.toContain('data-testid="astral-codex-overlay"');
    expect(html).toContain(`v${packageJson.version}`);
    expect(html).toContain('data-testid="start-version-btn"');
  });

  it('renders continue button as disabled when canContinue is false', () => {
    const onNewGame = vi.fn();
    const html = renderToStaticMarkup(
      <StartScreen onNewGame={onNewGame} canContinue={false} />
    );

    expect(html).toContain('disabled=""');
  });

  it('renders continue button as enabled without disabled attribute when canContinue is true', () => {
    const onNewGame = vi.fn();
    const html = renderToStaticMarkup(
      <StartScreen onNewGame={onNewGame} canContinue={true} />
    );

    expect(html).not.toContain('disabled=""');
  });

  it('disables Start New Company button when isFull is true and shows warning', () => {
    const onNewGame = vi.fn();
    const html = renderToStaticMarkup(
      <StartScreen onNewGame={onNewGame} isFull={true} />
    );

    expect(html).toContain('All 3 Company Ledgers Full');
    expect(html).toContain('disabled=""');
  });

  it('renders archives button and enables resume when slot summaries contain a saved run', () => {
    const mockSlots: SlotSummary[] = [
      {
        slotId: 'slot-1',
        label: 'Expedition Slot 1',
        isEmpty: false,
        isCorrupted: false,
        campaignName: 'Test Expedition',
        stage: 2
      },
      {
        slotId: 'slot-2',
        label: 'Expedition Slot 2',
        isEmpty: true
      },
      {
        slotId: 'slot-3',
        label: 'Expedition Slot 3',
        isEmpty: true
      }
    ];

    const html = renderToStaticMarkup(
      <StartScreen onNewGame={vi.fn()} slotSummaries={mockSlots} />
    );

    expect(html).toContain('Company Chronicles &amp; Slots');
    // Continue button should not be disabled because slot 1 is occupied
    const resumeBtnMatch = html.match(/data-testid="start-continue-btn"[^>]*>/);
    expect(resumeBtnMatch?.[0]).not.toContain('disabled=""');
  });

  it('renders Concluded badges and View Finale button in SaveSlotDrawer for concluded slots', () => {
    const mockSlots: SlotSummary[] = [
      {
        slotId: 'slot-1',
        label: 'Company Slot 1',
        isEmpty: false,
        isCorrupted: false,
        campaignName: 'Golden Hearth',
        stage: 27,
        rosterCount: 8,
        victories: 21,
        defeats: 6,
        isConcluded: true,
        isPlayerWinner: true,
        winnerName: 'Golden Hearth'
      },
      {
        slotId: 'slot-2',
        label: 'Company Slot 2',
        isEmpty: false,
        isCorrupted: false,
        campaignName: 'Night Watch',
        stage: 30,
        rosterCount: 7,
        victories: 16,
        defeats: 14,
        isConcluded: true,
        isPlayerWinner: false,
        winnerName: 'Tidewater Guild'
      },
      {
        slotId: 'slot-3',
        label: 'Company Slot 3',
        isEmpty: true
      }
    ];

    const html = renderToStaticMarkup(
      <SaveSlotDrawer
        isOpen
        slotSummaries={mockSlots}
        onClose={vi.fn()}
        onResumeSlot={vi.fn()}
        onDeleteSlot={vi.fn()}
        onExportSlot={vi.fn()}
        onImportJson={vi.fn()}
      />
    );

    expect(html).toContain('data-testid="slot-concluded-badge-slot-1"');
    expect(html).toContain('Concluded · Champion');
    expect(html).toContain('data-testid="slot-concluded-badge-slot-2"');
    expect(html).toContain('Concluded · Won by Tidewater Guild');
    expect(html).toContain('✦ View Finale');
  });
});
