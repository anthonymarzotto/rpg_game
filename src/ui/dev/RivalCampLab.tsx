import { NOVICE_CLASS_ID } from '../../core/units/loadout';
import { useState, useMemo, useRef, useEffect } from 'react';
import {
  RivalCompany,
  RivalCampSummary,
  RivalCampTuning,
  RivalPersonality,
  RivalRosterStyle,
  DisciplineLean,
  ResolvedRivalCampTuning,
  RIVAL_ROSTER_STYLES,
  DISCIPLINE_LEANS,
  draftRivalCompanies,
  estimateStageHarvestXp,
  resolveRivalCampTuning,
  runRivalCampPhase
} from '../../core/campaign/rivalCompany';
import {
  PyramidBoardState,
  PyramidChallengeStarRank,
  createInitialPyramidBoard,
  getCompanyUnlockedClasses,
  getPyramidBoardStats,
  getReachableTriangles,
  getTileOwner,
  getTileStarRank
} from '../../core/campaign/pyramidBoard';
import {
  DEFAULT_CLASH_BIAS,
  planRivalRoundIntents
} from '../../core/campaign/rivalIntent';
import {
  HeadToHeadLedger,
  LeagueParticipant,
  computeLeagueStandings,
  createEmptyHeadToHeadLedger,
  extractStandingsRankMap
} from '../../core/campaign/leagueScoring';
import {
  OffscreenBoutOutcome,
  finalizeOffscreenRivalCampPhases,
  planOffscreenRivalBouts,
  resolveSingleOffscreenBout
} from '../../core/campaign/rivalBoutResolver';
import {
  computeSquadThreat,
  computeUnitThreat,
  getStageDeploymentBudget
} from '../../core/campaign/threatBudget';
import { InBattleXp } from '../../core/combat/types';
import { createRng } from '../../core/prng';
import { getShardById, WAYFARER_ATTUNEMENTS, WayfarerAttunementId } from '../../core/progression/harmonization';
import { CLASSES_BY_ID } from '../../data/classes';
import { getAbilityById, getClassPackage, getPassiveById } from '../../data/packages';
import { LivingPyramidSvg, PyramidLens } from '../pyramid/LivingPyramidSvg';
import { LeagueStandingsPanel } from '../camp/LeagueStandingsPanel';
import './RivalCampLab.css';

export type RivalLabMode = 'CAMP_ONLY' | 'LIVE_LEAGUE';

export type RivalLabXpMode = 'AUTO_WIN' | 'AUTO_DEFEAT' | 'CUSTOM';

export interface RivalLabCustomXp {
  readonly force: number;
  readonly finesse: number;
  readonly focus: number;
}

export interface RivalLabRoundLog {
  readonly stage: number;
  readonly xpUsed: InBattleXp;
  readonly lines: readonly string[];
  readonly summary: RivalCampSummary;
}

export interface GuardianStarWinRecord {
  readonly wins: number;
  readonly total: number;
}

export interface RivalLeagueTelemetry {
  readonly totalBouts: number;
  readonly totalElapsedMs: number;
  readonly maxBoutMs: number;
  readonly timeouts: number;
  readonly rivalVsRivalBouts: number;
  readonly guardianRecordByStar: Readonly<Record<PyramidChallengeStarRank, GuardianStarWinRecord>>;
}

export interface RivalCampLabState {
  readonly seed: number;
  readonly stage: number;
  readonly labMode: RivalLabMode;
  readonly xpMode: RivalLabXpMode;
  readonly customXp: RivalLabCustomXp;
  readonly clashBias: number;
  readonly companies: readonly RivalCompany[];
  readonly tuningByCompanyId: Readonly<Record<string, ResolvedRivalCampTuning>>;
  readonly selectedCompanyId: string;
  readonly logsByCompanyId: Readonly<Record<string, readonly RivalLabRoundLog[]>>;
  readonly pyramidBoard: PyramidBoardState;
  readonly h2hLedger: HeadToHeadLedger;
  readonly previousRankByCompanyId?: Readonly<Record<string, number>>;
  readonly boutHistory: readonly OffscreenBoutOutcome[];
  readonly leagueTelemetry: RivalLeagueTelemetry;
}

const EMPTY_TELEMETRY: RivalLeagueTelemetry = Object.freeze({
  totalBouts: 0,
  totalElapsedMs: 0,
  maxBoutMs: 0,
  timeouts: 0,
  rivalVsRivalBouts: 0,
  guardianRecordByStar: Object.freeze({
    1: Object.freeze({ wins: 0, total: 0 }),
    2: Object.freeze({ wins: 0, total: 0 }),
    3: Object.freeze({ wins: 0, total: 0 })
  })
});

export function buildLabLeagueParticipants(
  companies: readonly RivalCompany[]
): readonly LeagueParticipant[] {
  return companies.map((company) => ({
    id: company.id,
    name: company.name,
    isPlayer: false,
    accentHex: company.bannerColor.primaryHex,
    lightHex: company.bannerColor.lightHex,
    leaguePoints: company.leaguePoints,
    victories: company.record.victories,
    defeats: company.record.defeats
  }));
}

export function applyBoutOutcomeToTelemetry(
  telemetry: RivalLeagueTelemetry,
  outcome: OffscreenBoutOutcome
): RivalLeagueTelemetry {
  const isGuardianBout = outcome.kind === 'RIVAL_VS_GUARDIANS';
  const prevStar = telemetry.guardianRecordByStar[outcome.starRank];
  const nextGuardianByStar: Record<PyramidChallengeStarRank, GuardianStarWinRecord> = {
    1: telemetry.guardianRecordByStar[1],
    2: telemetry.guardianRecordByStar[2],
    3: telemetry.guardianRecordByStar[3]
  };

  if (isGuardianBout) {
    nextGuardianByStar[outcome.starRank] = {
      wins: prevStar.wins + (outcome.guardiansWon ? 0 : 1),
      total: prevStar.total + 1
    };
  }

  return {
    totalBouts: telemetry.totalBouts + 1,
    totalElapsedMs: telemetry.totalElapsedMs + outcome.elapsedMs,
    maxBoutMs: Math.max(telemetry.maxBoutMs, outcome.elapsedMs),
    timeouts: telemetry.timeouts + (outcome.timedOut ? 1 : 0),
    rivalVsRivalBouts: telemetry.rivalVsRivalBouts + (isGuardianBout ? 0 : 1),
    guardianRecordByStar: nextGuardianByStar
  };
}

export function createInitialRivalCampLabState(
  seed = 2026,
  labMode: RivalLabMode = 'CAMP_ONLY'
): RivalCampLabState {
  const safeSeed = Number.isFinite(seed) ? Math.trunc(seed) : 2026;
  const companies = draftRivalCompanies(safeSeed);
  const tuningByCompanyId: Record<string, ResolvedRivalCampTuning> = {};
  const logsByCompanyId: Record<string, readonly RivalLabRoundLog[]> = {};

  for (const company of companies) {
    tuningByCompanyId[company.id] = resolveRivalCampTuning(company.personality.rosterStyle);
    logsByCompanyId[company.id] = [];
  }

  const baseBoard = createInitialPyramidBoard();
  const initialIntents = planRivalRoundIntents(baseBoard, companies, 1, safeSeed + 101, {
    clashBias: DEFAULT_CLASH_BIAS
  });
  const pyramidBoard: PyramidBoardState = {
    ...baseBoard,
    rivalIntents: initialIntents
  };

  return {
    seed: safeSeed,
    stage: 1,
    labMode,
    xpMode: 'AUTO_WIN',
    customXp: { force: 12, finesse: 10, focus: 8 },
    clashBias: DEFAULT_CLASH_BIAS,
    companies,
    tuningByCompanyId,
    selectedCompanyId: companies[0]?.id ?? 'rival-1',
    logsByCompanyId,
    pyramidBoard,
    h2hLedger: createEmptyHeadToHeadLedger(),
    previousRankByCompanyId: undefined,
    boutHistory: [],
    leagueTelemetry: EMPTY_TELEMETRY
  };
}

export function updateRivalLabPersonality(
  state: RivalCampLabState,
  companyId: string,
  patch: Partial<RivalPersonality>
): RivalCampLabState {
  const companies = state.companies.map((company) => {
    if (company.id !== companyId) return company;
    return {
      ...company,
      personality: {
        ...company.personality,
        ...patch
      }
    };
  });

  const nextTuningById = { ...state.tuningByCompanyId };
  if (patch.rosterStyle) {
    const prev = state.tuningByCompanyId[companyId];
    nextTuningById[companyId] = resolveRivalCampTuning(patch.rosterStyle, {
      maxRosterCap: prev?.maxRosterCap
    });
  }

  return {
    ...state,
    companies,
    tuningByCompanyId: nextTuningById
  };
}

export function updateRivalLabTuning(
  state: RivalCampLabState,
  companyId: string,
  patch: Partial<RivalCampTuning>
): RivalCampLabState {
  const company = state.companies.find((c) => c.id === companyId);
  if (!company) return state;
  const prev =
    state.tuningByCompanyId[companyId] ?? resolveRivalCampTuning(company.personality.rosterStyle);
  const merged = resolveRivalCampTuning(company.personality.rosterStyle, {
    ...prev,
    ...patch
  });

  return {
    ...state,
    tuningByCompanyId: {
      ...state.tuningByCompanyId,
      [companyId]: merged
    }
  };
}

export function stepRivalCampLabRounds(
  state: RivalCampLabState,
  rounds: number,
  targetCompanyId?: string
): RivalCampLabState {
  const stepCount = Math.max(1, Math.floor(rounds));
  let currentStage = state.stage;
  let companies = [...state.companies];
  const logsByCompanyId: Record<string, readonly RivalLabRoundLog[]> = {
    ...state.logsByCompanyId
  };

  for (let step = 0; step < stepCount; step++) {
    const boutStage = currentStage;
    const nextStage = currentStage + 1;

    companies = companies.map((company, idx) => {
      if (targetCompanyId && company.id !== targetCompanyId) {
        return company;
      }

      const roundRng = createRng(state.seed + boutStage * 1009 + idx * 37 + step * 17);
      const xpUsed: InBattleXp =
        state.xpMode === 'CUSTOM'
          ? {
              fighter: Math.max(0, Math.floor(state.customXp.force)),
              rogue: Math.max(0, Math.floor(state.customXp.finesse)),
              mage: Math.max(0, Math.floor(state.customXp.focus))
            }
          : estimateStageHarvestXp(
              boutStage,
              company,
              state.xpMode === 'AUTO_DEFEAT' ? 'DEFEAT' : 'WIN',
              roundRng
            );

      const tuning = state.tuningByCompanyId[company.id];
      const result = runRivalCampPhase(company, {
        stage: nextStage,
        earnedPartyXp: xpUsed,
        rng: roundRng,
        tuning
      });

      const prevLogs = logsByCompanyId[company.id] ?? [];
      logsByCompanyId[company.id] = [
        {
          stage: nextStage,
          xpUsed,
          lines: result.campLog,
          summary: result.summary
        },
        ...prevLogs
      ].slice(0, 30);

      return result.company;
    });

    currentStage = nextStage;
  }

  return {
    ...state,
    stage: currentStage,
    companies,
    logsByCompanyId
  };
}

/**
 * Pure synchronous multi-round Live League Sim stepper: resolves every planned off-screen
 * Guardian & Rival-vs-Rival bout via headless tactical combat, feeds real combat XP into
 * AI Camp Phases for `stage + 1`, updates Standings rank history, and plans next-round intents.
 */
export function stepRivalLeagueSimRounds(
  state: RivalCampLabState,
  rounds: number,
  maxTurns?: number
): RivalCampLabState {
  const stepCount = Math.max(1, Math.floor(rounds));
  let curState = state;

  for (let step = 0; step < stepCount; step++) {
    const currentStandings = computeLeagueStandings(
      buildLabLeagueParticipants(curState.companies),
      curState.pyramidBoard,
      curState.h2hLedger,
      curState.seed + curState.stage * 101,
      curState.previousRankByCompanyId
    );
    const prevRankMap = extractStandingsRankMap(currentStandings);

    const descriptors = planOffscreenRivalBouts(curState.pyramidBoard, curState.companies);
    let board = curState.pyramidBoard;
    let companies = curState.companies;
    let h2hLedger = curState.h2hLedger;
    let telemetry = curState.leagueTelemetry;
    const roundOutcomes: OffscreenBoutOutcome[] = [];
    const earnedXpByRival: Record<string, InBattleXp> = {};
    const roundSeed = curState.seed + curState.stage * 101;

    for (const descriptor of descriptors) {
      const resolved = resolveSingleOffscreenBout({
        board,
        rivalCompanies: companies,
        h2hLedger,
        descriptor,
        stage: curState.stage,
        seed: roundSeed,
        maxTurns
      });
      board = resolved.board;
      companies = resolved.rivalCompanies;
      h2hLedger = resolved.h2hLedger;
      telemetry = applyBoutOutcomeToTelemetry(telemetry, resolved.outcome);
      roundOutcomes.push(resolved.outcome);
      for (const [rivalId, xp] of Object.entries(resolved.outcome.retainedXpByRivalId)) {
        earnedXpByRival[rivalId] = xp;
      }
    }

    const nextStage = curState.stage + 1;
    const camped = finalizeOffscreenRivalCampPhases(
      companies,
      nextStage,
      roundSeed,
      earnedXpByRival,
      curState.tuningByCompanyId
    );

    const nextLogsById: Record<string, readonly RivalLabRoundLog[]> = {
      ...curState.logsByCompanyId
    };
    for (const company of camped.rivalCompanies) {
      const campRes = camped.campResultsByRivalId[company.id];
      const xpUsed = earnedXpByRival[company.id] ?? { fighter: 0, rogue: 0, mage: 0 };
      const prevLogs = nextLogsById[company.id] ?? [];
      nextLogsById[company.id] = [
        {
          stage: nextStage,
          xpUsed,
          lines: campRes.campLog,
          summary: campRes.summary
        },
        ...prevLogs
      ].slice(0, 30);
    }

    const nextIntents = planRivalRoundIntents(
      board,
      camped.rivalCompanies,
      nextStage,
      curState.seed + nextStage * 101,
      { clashBias: curState.clashBias }
    );

    curState = {
      ...curState,
      stage: nextStage,
      companies: camped.rivalCompanies,
      logsByCompanyId: nextLogsById,
      pyramidBoard: {
        ...board,
        rivalIntents: nextIntents
      },
      h2hLedger,
      previousRankByCompanyId: prevRankMap,
      boutHistory: [...roundOutcomes.reverse(), ...curState.boutHistory].slice(0, 60),
      leagueTelemetry: telemetry
    };
  }

  return curState;
}

export interface RivalCampLabProps {
  readonly initialState?: RivalCampLabState;
}

const EMPTY_PYRAMID_BOARD = createInitialPyramidBoard();
const EMPTY_SET: ReadonlySet<string> = new Set<string>();

function formatWinRatePct(rec: GuardianStarWinRecord): string {
  if (rec.total === 0) return '—';
  return `${Math.round((rec.wins / rec.total) * 100)}%`;
}

export function RivalCampLab({ initialState }: RivalCampLabProps) {
  const [labState, setLabState] = useState<RivalCampLabState>(
    () => initialState ?? createInitialRivalCampLabState(2026)
  );
  const [seedInput, setSeedInput] = useState<string>(() => String(labState.seed));
  const [hoveredClassId, setHoveredClassId] = useState<string | null>(null);
  const [pinnedClassId, setPinnedClassId] = useState<string | null>(null);
  const [leagueBoardView, setLeagueBoardView] = useState<'territory' | 'selected'>('territory');
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simStatus, setSimStatus] = useState<string | null>(null);

  const labStateRef = useRef<RivalCampLabState>(labState);
  labStateRef.current = labState;
  const simRunIdRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      simRunIdRef.current += 1;
    };
  }, []);

  const isLeagueMode = labState.labMode === 'LIVE_LEAGUE';

  const selectedCompany =
    labState.companies.find((c) => c.id === labState.selectedCompanyId) ?? labState.companies[0];
  const selectedTuning =
    labState.tuningByCompanyId[selectedCompany.id] ??
    resolveRivalCampTuning(selectedCompany.personality.rosterStyle);
  const selectedLogs = labState.logsByCompanyId[selectedCompany.id] ?? [];

  const stageBudget = getStageDeploymentBudget(labState.stage);
  const activeIdSet = useMemo(
    () => new Set(selectedCompany.activeSquadIds),
    [selectedCompany.activeSquadIds]
  );
  const activeThreat = useMemo(
    () => computeSquadThreat(selectedCompany.roster.filter((u) => activeIdSet.has(u.id))),
    [selectedCompany.roster, activeIdSet]
  );

  const companyUnlockedIds = useMemo(
    () => getCompanyUnlockedClasses(selectedCompany.roster),
    [selectedCompany.roster]
  );
  const unlockedClassList = useMemo(() => {
    return Array.from(companyUnlockedIds)
      .map((id) => CLASSES_BY_ID[id])
      .filter((cls): cls is NonNullable<typeof cls> => Boolean(cls))
      .sort((a, b) => a.totalPoints - b.totalPoints || a.name.localeCompare(b.name));
  }, [companyUnlockedIds]);

  const activeBoard = isLeagueMode ? labState.pyramidBoard : EMPTY_PYRAMID_BOARD;
  const reachableIds = useMemo(
    () => new Set(getReachableTriangles(activeBoard, selectedCompany.roster, selectedCompany.id)),
    [activeBoard, selectedCompany.roster, selectedCompany.id]
  );
  const boardStats = useMemo(() => getPyramidBoardStats(activeBoard), [activeBoard]);

  const leagueStandings = useMemo(
    () =>
      computeLeagueStandings(
        buildLabLeagueParticipants(labState.companies),
        labState.pyramidBoard,
        labState.h2hLedger,
        labState.seed + labState.stage * 101,
        labState.previousRankByCompanyId
      ),
    [
      labState.companies,
      labState.pyramidBoard,
      labState.h2hLedger,
      labState.seed,
      labState.stage,
      labState.previousRankByCompanyId
    ]
  );

  const inspectedClassId = hoveredClassId ?? pinnedClassId;
  const inspectedClass = inspectedClassId ? CLASSES_BY_ID[inspectedClassId] : undefined;
  const inspectedTile = inspectedClassId ? activeBoard.tiles[inspectedClassId] : undefined;

  const sortedRoster = useMemo(() => {
    return [...selectedCompany.roster].sort((a, b) => {
      const aActive = activeIdSet.has(a.id) ? 0 : 1;
      const bActive = activeIdSet.has(b.id) ? 0 : 1;
      return (
        aActive - bActive ||
        b.progression.currentLevel - a.progression.currentLevel ||
        a.name.localeCompare(b.name)
      );
    });
  }, [selectedCompany.roster, activeIdSet]);

  const handleDraftWithSeed = (newSeed: number, modeOverride?: RivalLabMode) => {
    simRunIdRef.current += 1;
    setIsSimulating(false);
    setSimStatus(null);
    const fresh = createInitialRivalCampLabState(newSeed, modeOverride ?? labState.labMode);
    setSeedInput(String(fresh.seed));
    setLabState(fresh);
    setHoveredClassId(null);
    setPinnedClassId(null);
  };

  const handleRandomDraft = () => {
    const nextSeed = Math.floor(Math.random() * 900_000) + 1000;
    handleDraftWithSeed(nextSeed);
  };

  const handleSwitchMode = (nextMode: RivalLabMode) => {
    if (nextMode === labState.labMode) return;
    simRunIdRef.current += 1;
    setIsSimulating(false);
    setSimStatus(null);
    setLabState((prev) => ({
      ...prev,
      labMode: nextMode
    }));
  };

  const handleClashBiasChange = (nextBias: number) => {
    setLabState((prev) => {
      const replannedIntents = planRivalRoundIntents(
        prev.pyramidBoard,
        prev.companies,
        prev.stage,
        prev.seed + prev.stage * 101,
        { clashBias: nextBias }
      );
      return {
        ...prev,
        clashBias: nextBias,
        pyramidBoard: {
          ...prev.pyramidBoard,
          rivalIntents: replannedIntents
        }
      };
    });
  };

  const handleStepLeagueRoundsAsync = async (rounds: number) => {
    if (isSimulating) return;
    const runId = ++simRunIdRef.current;
    setIsSimulating(true);

    try {
      let curState = labStateRef.current;
      const totalRounds = Math.max(1, Math.floor(rounds));

      for (let r = 0; r < totalRounds; r++) {
        if (simRunIdRef.current !== runId) return;

        const currentStandings = computeLeagueStandings(
          buildLabLeagueParticipants(curState.companies),
          curState.pyramidBoard,
          curState.h2hLedger,
          curState.seed + curState.stage * 101,
          curState.previousRankByCompanyId
        );
        const prevRankMap = extractStandingsRankMap(currentStandings);
        const descriptors = planOffscreenRivalBouts(curState.pyramidBoard, curState.companies);
        const rivalsById = new Map(curState.companies.map((c) => [c.id, c]));

        let board = curState.pyramidBoard;
        let companies = curState.companies;
        let h2hLedger = curState.h2hLedger;
        let telemetry = curState.leagueTelemetry;
        const roundOutcomes: OffscreenBoutOutcome[] = [];
        const earnedXpByRival: Record<string, InBattleXp> = {};
        const roundSeed = curState.seed + curState.stage * 101;

        for (let bIdx = 0; bIdx < descriptors.length; bIdx++) {
          if (simRunIdRef.current !== runId) return;
          const descriptor = descriptors[bIdx];
          const className = CLASSES_BY_ID[descriptor.triangleId]?.name ?? descriptor.triangleId;
          const matchupLabel =
            descriptor.kind === 'RIVAL_VS_RIVAL'
              ? `${rivalsById.get(descriptor.rivalAId)?.name ?? descriptor.rivalAId} vs. ${
                  rivalsById.get(descriptor.rivalBId)?.name ?? descriptor.rivalBId
                }`
              : `${rivalsById.get(descriptor.rivalId)?.name ?? descriptor.rivalId} vs. Guardians`;

          setSimStatus(
            `Round ${curState.stage} (${bIdx + 1}/${descriptors.length}): ${matchupLabel} on ${className} (${descriptor.starRank}★)...`
          );
          await new Promise<void>((resolve) => setTimeout(resolve, 0));
          if (simRunIdRef.current !== runId) return;

          const resolved = resolveSingleOffscreenBout({
            board,
            rivalCompanies: companies,
            h2hLedger,
            descriptor,
            stage: curState.stage,
            seed: roundSeed
          });
          board = resolved.board;
          companies = resolved.rivalCompanies;
          h2hLedger = resolved.h2hLedger;
          telemetry = applyBoutOutcomeToTelemetry(telemetry, resolved.outcome);
          roundOutcomes.push(resolved.outcome);
          for (const [rivalId, xp] of Object.entries(resolved.outcome.retainedXpByRivalId)) {
            earnedXpByRival[rivalId] = xp;
          }
        }

        const nextStage = curState.stage + 1;
        const camped = finalizeOffscreenRivalCampPhases(
          companies,
          nextStage,
          roundSeed,
          earnedXpByRival,
          curState.tuningByCompanyId
        );

        const nextLogsById: Record<string, readonly RivalLabRoundLog[]> = {
          ...curState.logsByCompanyId
        };
        for (const company of camped.rivalCompanies) {
          const campRes = camped.campResultsByRivalId[company.id];
          const xpUsed = earnedXpByRival[company.id] ?? { fighter: 0, rogue: 0, mage: 0 };
          const prevLogs = nextLogsById[company.id] ?? [];
          nextLogsById[company.id] = [
            {
              stage: nextStage,
              xpUsed,
              lines: campRes.campLog,
              summary: campRes.summary
            },
            ...prevLogs
          ].slice(0, 30);
        }

        const nextIntents = planRivalRoundIntents(
          board,
          camped.rivalCompanies,
          nextStage,
          curState.seed + nextStage * 101,
          { clashBias: curState.clashBias }
        );

        curState = {
          ...curState,
          stage: nextStage,
          companies: camped.rivalCompanies,
          logsByCompanyId: nextLogsById,
          pyramidBoard: {
            ...board,
            rivalIntents: nextIntents
          },
          h2hLedger,
          previousRankByCompanyId: prevRankMap,
          boutHistory: [...roundOutcomes.reverse(), ...curState.boutHistory].slice(0, 60),
          leagueTelemetry: telemetry
        };
        setLabState(curState);
      }
    } finally {
      if (simRunIdRef.current === runId) {
        setIsSimulating(false);
        setSimStatus(null);
      }
    }
  };

  const avgBoutMs =
    labState.leagueTelemetry.totalBouts > 0
      ? Math.round(labState.leagueTelemetry.totalElapsedMs / labState.leagueTelemetry.totalBouts)
      : 0;
  const maxBoutMs = Math.round(labState.leagueTelemetry.maxBoutMs);

  const svgActiveLens: PyramidLens = isLeagueMode
    ? leagueBoardView === 'territory'
      ? 'territory'
      : selectedCompany.id
    : 'territory';

  return (
    <div className="rival-lab" data-testid="rival-camp-lab">
      {/* Top Simulation Control Bar */}
      <header className="rival-lab-toolbar">
        <div className="rival-lab-toolbar-group">
          <div className="rival-lab-xp-modes" role="group" aria-label="Rival Camp Lab Mode">
            <button
              type="button"
              className={`rival-lab-pill-btn ${!isLeagueMode ? 'active' : ''}`}
              onClick={() => handleSwitchMode('CAMP_ONLY')}
              data-testid="rival-lab-mode-camp"
            >
              Camp-Only
            </button>
            <button
              type="button"
              className={`rival-lab-pill-btn ${isLeagueMode ? 'active' : ''}`}
              onClick={() => handleSwitchMode('LIVE_LEAGUE')}
              data-testid="rival-lab-mode-league"
            >
              Live League Sim
            </button>
          </div>

          <label className="rival-lab-field">
            <span>Seed</span>
            <input
              type="number"
              className="rival-lab-input rival-lab-input--seed font-mono"
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value)}
              data-testid="rival-lab-seed-input"
            />
          </label>
          <button
            type="button"
            className="rival-lab-btn"
            onClick={() => handleDraftWithSeed(Number.parseInt(seedInput, 10) || 2026)}
            data-testid="rival-lab-apply-seed-btn"
          >
            Reset Stage 1
          </button>
          <button
            type="button"
            className="rival-lab-btn"
            onClick={handleRandomDraft}
            data-testid="rival-lab-draft-fresh-btn"
          >
            Draft Fresh 3
          </button>
        </div>

        <div className="rival-lab-toolbar-group">
          <span className="rival-lab-stage-pill font-mono" data-testid="rival-lab-stage-badge">
            {isLeagueMode ? 'Round' : 'Stage'} {labState.stage} · Budget {stageBudget}
          </span>

          {!isLeagueMode ? (
            <>
              <div className="rival-lab-xp-modes" role="group" aria-label="Harvest XP Preset">
                {(
                  [
                    { id: 'AUTO_WIN', label: 'Auto Win (100%)' },
                    { id: 'AUTO_DEFEAT', label: 'Auto Defeat (50%)' },
                    { id: 'CUSTOM', label: 'Custom XP' }
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    className={`rival-lab-pill-btn ${labState.xpMode === mode.id ? 'active' : ''}`}
                    onClick={() => setLabState((prev) => ({ ...prev, xpMode: mode.id }))}
                    data-testid={`rival-lab-xp-mode-${mode.id.toLowerCase()}`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              {labState.xpMode === 'CUSTOM' && (
                <div className="rival-lab-custom-xp" data-testid="rival-lab-custom-xp-inputs">
                  {(
                    [
                      { key: 'force', label: 'Force' },
                      { key: 'finesse', label: 'Finesse' },
                      { key: 'focus', label: 'Focus' }
                    ] as const
                  ).map(({ key, label }) => (
                    <label key={key} className="rival-lab-field rival-lab-field--compact">
                      <span>{label}</span>
                      <input
                        type="number"
                        min={0}
                        max={200}
                        className="rival-lab-input rival-lab-input--num font-mono"
                        value={labState.customXp[key]}
                        onChange={(e) => {
                          const val = Math.max(0, Number.parseInt(e.target.value, 10) || 0);
                          setLabState((prev) => ({
                            ...prev,
                            customXp: { ...prev.customXp, [key]: val }
                          }));
                        }}
                        data-testid={`rival-lab-custom-xp-${key}`}
                      />
                    </label>
                  ))}
                </div>
              )}
            </>
          ) : (
            <label className="rival-lab-field rival-lab-field--compact">
              <span>Clash Bias</span>
              <input
                type="number"
                step={0.5}
                min={-3}
                max={4}
                className="rival-lab-input rival-lab-input--num font-mono"
                value={labState.clashBias}
                onChange={(e) => handleClashBiasChange(Number.parseFloat(e.target.value) || 0)}
                data-testid="rival-lab-clash-bias-input"
              />
            </label>
          )}
        </div>

        <div className="rival-lab-toolbar-group">
          <button
            type="button"
            className="rival-lab-btn rival-lab-btn--primary"
            disabled={isSimulating}
            onClick={() => {
              if (isLeagueMode) {
                void handleStepLeagueRoundsAsync(1);
              } else {
                setLabState((prev) => stepRivalCampLabRounds(prev, 1));
              }
            }}
            data-testid="rival-lab-step-1-btn"
          >
            {isSimulating ? 'Simulating...' : '+1 Round'}
          </button>
          <button
            type="button"
            className="rival-lab-btn rival-lab-btn--primary"
            disabled={isSimulating}
            onClick={() => {
              if (isLeagueMode) {
                void handleStepLeagueRoundsAsync(5);
              } else {
                setLabState((prev) => stepRivalCampLabRounds(prev, 5));
              }
            }}
            data-testid="rival-lab-step-5-btn"
          >
            +5 Rounds
          </button>
          {!isLeagueMode && (
            <button
              type="button"
              className="rival-lab-btn"
              onClick={() =>
                setLabState((prev) => stepRivalCampLabRounds(prev, 1, selectedCompany.id))
              }
              data-testid="rival-lab-step-selected-btn"
            >
              Step Selected
            </button>
          )}
        </div>
      </header>

      {/* Live League Sim Standings + Telemetry Strip */}
      {isLeagueMode && (
        <div className="rival-lab-league-header" data-testid="rival-lab-league-section">
          {simStatus && (
            <div className="rival-lab-sim-progress font-mono" data-testid="rival-lab-sim-progress">
              ✦ {simStatus}
            </div>
          )}

          <LeagueStandingsPanel
            standings={leagueStandings}
            h2hLedger={labState.h2hLedger}
            round={labState.stage}
            defaultExpanded
            selectedCompanyId={selectedCompany.id}
            onSelectCompany={(companyId) =>
              setLabState((prev) => ({ ...prev, selectedCompanyId: companyId }))
            }
          />

          <div
            className="rival-lab-telemetry-strip font-mono"
            data-testid="rival-lab-league-telemetry"
          >
            <span>Bouts: {labState.leagueTelemetry.totalBouts}</span>
            <span>Avg: {avgBoutMs} ms</span>
            <span>Max: {maxBoutMs} ms</span>
            <span>Timeouts: {labState.leagueTelemetry.timeouts}</span>
            <span>RvR Clashes: {labState.leagueTelemetry.rivalVsRivalBouts}</span>
            <span>
              Guardians W/T — 1★: {labState.leagueTelemetry.guardianRecordByStar[1].wins}/
              {labState.leagueTelemetry.guardianRecordByStar[1].total} (
              {formatWinRatePct(labState.leagueTelemetry.guardianRecordByStar[1])}) · 2★:{' '}
              {labState.leagueTelemetry.guardianRecordByStar[2].wins}/
              {labState.leagueTelemetry.guardianRecordByStar[2].total} (
              {formatWinRatePct(labState.leagueTelemetry.guardianRecordByStar[2])}) · 3★:{' '}
              {labState.leagueTelemetry.guardianRecordByStar[3].wins}/
              {labState.leagueTelemetry.guardianRecordByStar[3].total} (
              {formatWinRatePct(labState.leagueTelemetry.guardianRecordByStar[3])})
            </span>
          </div>
        </div>
      )}

      {/* 3 Drafted Rival Company Tabs */}
      <nav className="rival-lab-tabs" aria-label="Drafted Rival Companies">
        {labState.companies.map((company) => {
          const isSelected = company.id === selectedCompany.id;
          const activeSet = new Set(company.activeSquadIds);
          const threat = computeSquadThreat(company.roster.filter((u) => activeSet.has(u.id)));
          const maxLv = company.roster.reduce(
            (m, u) => Math.max(m, u.progression.currentLevel),
            0
          );
          const unlockedCount = getCompanyUnlockedClasses(company.roster).size;

          return (
            <button
              key={company.id}
              type="button"
              className={`rival-lab-tab ${isSelected ? 'active' : ''}`}
              style={{ borderColor: isSelected ? company.bannerColor.primaryHex : undefined }}
              onClick={() => setLabState((prev) => ({ ...prev, selectedCompanyId: company.id }))}
              data-testid={`rival-lab-tab-${company.id}`}
            >
              <span
                className="rival-lab-color-dot"
                style={{ backgroundColor: company.bannerColor.primaryHex }}
              />
              <div className="rival-lab-tab-info">
                <strong>{company.name}</strong>
                <span className="rival-lab-tab-meta font-mono">
                  {company.personality.rosterStyle} · {company.personality.disciplineLean} · Active{' '}
                  {company.activeSquadIds.length}/{company.roster.length} ({threat}/{stageBudget}) ·
                  Max Lv.{maxLv} · {unlockedCount} Classes
                  {isLeagueMode ? ` · ${company.leaguePoints} LP` : ''}
                </span>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Main Split Workspace */}
      <div className="rival-lab-body">
        {/* Left: Levers + Full Roster Inspector */}
        <section className="rival-lab-panel rival-lab-roster-panel">
          <div className="rival-lab-panel-header">
            <h2 style={{ color: selectedCompany.bannerColor.lightHex }}>
              {selectedCompany.name}
            </h2>
            <span className="font-mono rival-lab-readiness-summary">
              Readiness: {activeThreat} / {stageBudget} ({selectedCompany.activeSquadIds.length}{' '}
              active / {selectedCompany.roster.length} roster)
            </span>
          </div>

          {/* Personality & Tuning Levers */}
          <div className="rival-lab-levers" data-testid="rival-lab-levers">
            <label className="rival-lab-field">
              <span>Roster Style</span>
              <select
                className="rival-lab-select"
                value={selectedCompany.personality.rosterStyle}
                onChange={(e) =>
                  setLabState((prev) =>
                    updateRivalLabPersonality(prev, selectedCompany.id, {
                      rosterStyle: e.target.value as RivalRosterStyle
                    })
                  )
                }
                data-testid="rival-lab-style-select"
              >
                {RIVAL_ROSTER_STYLES.map((style) => (
                  <option key={style} value={style}>
                    {style}
                  </option>
                ))}
              </select>
            </label>

            <label className="rival-lab-field">
              <span>Discipline Lean</span>
              <select
                className="rival-lab-select"
                value={selectedCompany.personality.disciplineLean}
                onChange={(e) =>
                  setLabState((prev) =>
                    updateRivalLabPersonality(prev, selectedCompany.id, {
                      disciplineLean: e.target.value as DisciplineLean
                    })
                  )
                }
                data-testid="rival-lab-lean-select"
              >
                {DISCIPLINE_LEANS.map((lean) => (
                  <option key={lean} value={lean}>
                    {lean}
                  </option>
                ))}
              </select>
            </label>

            <label className="rival-lab-field">
              <span>Core Focus ({selectedTuning.coreFocusCount})</span>
              <input
                type="number"
                min={1}
                max={12}
                className="rival-lab-input rival-lab-input--num font-mono"
                value={selectedTuning.coreFocusCount}
                onChange={(e) =>
                  setLabState((prev) =>
                    updateRivalLabTuning(prev, selectedCompany.id, {
                      coreFocusCount: Number.parseInt(e.target.value, 10) || 1
                    })
                  )
                }
                data-testid="rival-lab-core-focus-input"
              />
            </label>

            <label className="rival-lab-field">
              <span>Max Roster Cap</span>
              <input
                type="number"
                min={4}
                max={24}
                className="rival-lab-input rival-lab-input--num font-mono"
                value={selectedTuning.maxRosterCap}
                onChange={(e) =>
                  setLabState((prev) =>
                    updateRivalLabTuning(prev, selectedCompany.id, {
                      maxRosterCap: Number.parseInt(e.target.value, 10) || 4
                    })
                  )
                }
                data-testid="rival-lab-max-roster-input"
              />
            </label>

            <label className="rival-lab-field">
              <span>Constellation Bias</span>
              <input
                type="number"
                step={0.5}
                min={0}
                max={10}
                className="rival-lab-input rival-lab-input--num font-mono"
                value={selectedTuning.constellationBias}
                onChange={(e) =>
                  setLabState((prev) =>
                    updateRivalLabTuning(prev, selectedCompany.id, {
                      constellationBias: Number.parseFloat(e.target.value) || 0
                    })
                  )
                }
                data-testid="rival-lab-constellation-bias-input"
              />
            </label>

            <label className="rival-lab-field">
              <span>Lean Weight</span>
              <input
                type="number"
                step={0.5}
                min={0}
                max={10}
                className="rival-lab-input rival-lab-input--num font-mono"
                value={selectedTuning.disciplineLeanWeight}
                onChange={(e) =>
                  setLabState((prev) =>
                    updateRivalLabTuning(prev, selectedCompany.id, {
                      disciplineLeanWeight: Number.parseFloat(e.target.value) || 0
                    })
                  )
                }
                data-testid="rival-lab-lean-weight-input"
              />
            </label>

            <label className="rival-lab-field">
              <span>Off-Node Shard %</span>
              <input
                type="number"
                min={0}
                max={100}
                className="rival-lab-input rival-lab-input--num font-mono"
                value={Math.round(selectedTuning.offNodeShardChance * 100)}
                onChange={(e) =>
                  setLabState((prev) =>
                    updateRivalLabTuning(prev, selectedCompany.id, {
                      offNodeShardChance: (Number.parseInt(e.target.value, 10) || 0) / 100
                    })
                  )
                }
                data-testid="rival-lab-shard-chance-input"
              />
            </label>
          </div>

          {/* Unlocked Classes Summary */}
          <div className="rival-lab-unlocked-summary" data-testid="rival-lab-unlocked-classes">
            <span className="rival-lab-detail-label">
              Unlocked Classes ({unlockedClassList.length}):
            </span>
            {unlockedClassList.length === 0 ? (
              <span className="rival-lab-unlocked-empty">None yet (Novice corners open)</span>
            ) : (
              <div className="rival-lab-unlocked-chips">
                {unlockedClassList.map((cls) => (
                  <button
                    key={cls.id}
                    type="button"
                    className={`rival-lab-class-chip ${pinnedClassId === cls.id ? 'pinned' : ''} ${
                      !getClassPackage(cls.id) ? 'unauthored' : ''
                    }`}
                    onMouseEnter={() => setHoveredClassId(cls.id)}
                    onMouseLeave={() => setHoveredClassId(null)}
                    onClick={() => setPinnedClassId((prev) => (prev === cls.id ? null : cls.id))}
                    title={`${cls.name} (Tier ${cls.totalPoints}: Fo ${cls.requirements.fighter} / Fi ${cls.requirements.rogue} / Fc ${cls.requirements.mage})`}
                  >
                    {cls.name} <span className="font-mono">T{cls.totalPoints}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Unit Roster List */}
          <div className="rival-lab-roster-list" data-testid="rival-lab-roster-list">
            {sortedRoster.map((unit) => {
              const isActive = activeIdSet.has(unit.id);
              const threat = computeUnitThreat(unit);
              const activeClassName =
                unit.loadout.activeClassId === NOVICE_CLASS_ID
                  ? 'Novice'
                  : CLASSES_BY_ID[unit.loadout.activeClassId]?.name ?? unit.loadout.activeClassId;
              const hasUnauthoredUnlock = unit.progression.constellation.some(
                (cid) => !getClassPackage(cid)
              );
              const wildcards = unit.loadout.wildcardAbilityIds.map(
                (id) => getAbilityById(id)?.name ?? id
              );
              const passives = unit.loadout.wildcardPassiveIds.map(
                (id) => getPassiveById(id)?.name ?? id
              );
              const attunements = (unit.progression.earnedAttunements ?? []).map(
                (id) => WAYFARER_ATTUNEMENTS[id as WayfarerAttunementId]?.name ?? id
              );
              const socketEntries = Object.entries(unit.loadout.slotAugments ?? {}).flatMap(
                ([slot, ids]) =>
                  ids.map((sid) => `S${slot}: ${getShardById(sid)?.name ?? sid}`)
              );
              const xp = unit.progression.accumulatedXp ?? { fighter: 0, rogue: 0, mage: 0 };

              return (
                <article
                  key={unit.id}
                  className={`rival-lab-unit-card ${isActive ? 'is-active' : 'is-bench'}`}
                  data-testid={`rival-lab-unit-${unit.id}`}
                >
                  <div className="rival-lab-unit-head">
                    <span className={`rival-lab-status-tag ${isActive ? 'active' : 'bench'}`}>
                      {isActive ? 'ACTIVE' : 'BENCH'}
                    </span>
                    <strong>{unit.name}</strong>
                    <span className="font-mono rival-lab-unit-lv">
                      Lv.{unit.progression.currentLevel} · {threat} pts
                    </span>
                    <span className="font-mono rival-lab-unit-attrs">
                      Fo {unit.baseAttributes.force} / Fi {unit.baseAttributes.finesse} / Fc{' '}
                      {unit.baseAttributes.focus}
                    </span>
                  </div>

                  <div className="rival-lab-unit-details">
                    <div>
                      <span className="rival-lab-detail-label">Equipped:</span>{' '}
                      <strong>{activeClassName}</strong>
                      {hasUnauthoredUnlock && (
                        <span className="rival-lab-fallback-pill">T5–9 Authored Fallback</span>
                      )}
                      <span className="rival-lab-detail-sep">·</span>
                      <span className="rival-lab-detail-label">HP</span>{' '}
                      {unit.effectiveVitals.maxHp}
                      <span className="rival-lab-detail-sep">·</span>
                      <span className="rival-lab-detail-label">Unspent XP:</span>{' '}
                      <span className="font-mono">
                        {xp.fighter}F / {xp.rogue}Fi / {xp.mage}Fc
                      </span>
                    </div>

                    {unit.progression.constellation.length > 0 && (
                      <div>
                        <span className="rival-lab-detail-label">Constellation:</span>{' '}
                        {unit.progression.constellation
                          .map((cid) => CLASSES_BY_ID[cid]?.name ?? cid)
                          .join(' -> ')}
                      </div>
                    )}

                    {(wildcards.length > 0 || passives.length > 0) && (
                      <div>
                        <span className="rival-lab-detail-label">Wildcards:</span>{' '}
                        {wildcards.join(', ') || 'None'}
                        {passives.length > 0 && ` | Passive: ${passives.join(', ')}`}
                      </div>
                    )}

                    {(attunements.length > 0 || socketEntries.length > 0) && (
                      <div>
                        {attunements.length > 0 && (
                          <>
                            <span className="rival-lab-detail-label">Attunements:</span>{' '}
                            {attunements.join(', ')}
                          </>
                        )}
                        {attunements.length > 0 && socketEntries.length > 0 && ' | '}
                        {socketEntries.length > 0 && (
                          <>
                            <span className="rival-lab-detail-label">Shards:</span>{' '}
                            {socketEntries.join(', ')}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Right: Living Pyramid + Bout Log / Camp Decision Log */}
        <section className="rival-lab-panel rival-lab-right-panel">
          <div className="rival-lab-pyramid-box">
            <div className="rival-lab-panel-header">
              <h3>{isLeagueMode ? 'Live Territory Pyramid' : 'Living Pyramid Reach'}</h3>
              <div className="rival-lab-pyramid-controls">
                {isLeagueMode && (
                  <div className="rival-lab-xp-modes" role="group" aria-label="League Board Lens">
                    <button
                      type="button"
                      className={`rival-lab-pill-btn ${
                        leagueBoardView === 'territory' ? 'active' : ''
                      }`}
                      onClick={() => setLeagueBoardView('territory')}
                    >
                      Territory
                    </button>
                    <button
                      type="button"
                      className={`rival-lab-pill-btn ${
                        leagueBoardView === 'selected' ? 'active' : ''
                      }`}
                      onClick={() => setLeagueBoardView('selected')}
                    >
                      Selected Reach
                    </button>
                  </div>
                )}
                <span className="font-mono rival-lab-reach-meta">
                  {isLeagueMode
                    ? `Kindled: ${boardStats.kindledCount}/100 · 3★ Locked: ${boardStats.lockedCount}/100`
                    : `Unlocked: ${companyUnlockedIds.size} · Reachable: ${reachableIds.size} / 100`}
                </span>
              </div>
            </div>
            <div className="rival-lab-pyramid-svg-wrap">
              <LivingPyramidSvg
                board={activeBoard}
                companyUnlockedIds={isLeagueMode ? EMPTY_SET : companyUnlockedIds}
                reachableIds={isLeagueMode ? EMPTY_SET : reachableIds}
                rivalCompanies={isLeagueMode ? labState.companies : undefined}
                activeLens={svgActiveLens}
                activeRivalUnlockedIds={isLeagueMode ? companyUnlockedIds : undefined}
                activeRivalReachableIds={isLeagueMode ? reachableIds : undefined}
                hoveredClassId={hoveredClassId}
                pinnedClassId={pinnedClassId}
                onHoverTile={setHoveredClassId}
                onPinTile={(cid) => setPinnedClassId((prev) => (prev === cid ? null : cid))}
              />
            </div>
            {inspectedClass && (
              <div className="rival-lab-inspected-tile font-mono">
                {inspectedClass.name} (Tier {inspectedClass.totalPoints}: Fo{' '}
                {inspectedClass.requirements.fighter} / Fi {inspectedClass.requirements.rogue} / Fc{' '}
                {inspectedClass.requirements.mage}) —{' '}
                {isLeagueMode && inspectedTile
                  ? `${getTileStarRank(inspectedTile)}★ · Owner: ${
                      labState.companies.find((c) => c.id === getTileOwner(inspectedTile))?.name ??
                      'Dormant'
                    }`
                  : companyUnlockedIds.has(inspectedClass.id)
                  ? 'Unlocked'
                  : reachableIds.has(inspectedClass.id)
                  ? 'Reachable'
                  : 'Beyond Reach'}
              </div>
            )}
          </div>

          {isLeagueMode && (
            <div className="rival-lab-bout-log-box" data-testid="rival-lab-bout-log">
              <div className="rival-lab-panel-header">
                <h3>Headless League Bout Log</h3>
                <span className="font-mono rival-lab-reach-meta">
                  {labState.boutHistory.length} bouts shown
                </span>
              </div>
              <div className="rival-lab-log-scroll font-mono">
                {labState.boutHistory.length === 0 ? (
                  <p className="rival-lab-log-empty">
                    Click &ldquo;+1 Round&rdquo; or &ldquo;+5 Rounds&rdquo; to simulate live
                    headless tactical bouts across all 3 Rival Companies.
                  </p>
                ) : (
                  labState.boutHistory.map((bout, idx) => {
                    const tileName = CLASSES_BY_ID[bout.triangleId]?.name ?? bout.triangleId;
                    const matchup =
                      bout.kind === 'RIVAL_VS_RIVAL'
                        ? `${bout.rivalAName} vs. ${bout.rivalBName}`
                        : `${bout.rivalAName} vs. Guardians`;
                    return (
                      <div
                        key={`${bout.round}-${bout.triangleId}-${idx}`}
                        className={`rival-lab-bout-row ${
                          bout.guardiansWon ? 'is-guardian-win' : 'is-rival-win'
                        }`}
                      >
                        <div className="rival-lab-bout-row-head">
                          <strong>
                            R{bout.round} · {tileName} ({bout.starRank}★)
                          </strong>
                          <span>
                            {bout.turns}t{bout.timedOut ? ' (cap)' : ''} ·{' '}
                            {Math.round(bout.elapsedMs)} ms
                          </span>
                        </div>
                        <div className="rival-lab-bout-row-body">
                          <span>{matchup}</span>
                          <span>
                            → <strong>{bout.winnerName}</strong>
                            {bout.lpAwarded > 0 ? ` (+${bout.lpAwarded} LP)` : ' (0 LP)'}
                            {bout.lockedSanctuary ? ' · 3★ LOCKED' : ''}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          <div className="rival-lab-log-box" data-testid="rival-lab-decision-log">
            <div className="rival-lab-panel-header">
              <h3>AI Camp Decision Log</h3>
              <span className="font-mono rival-lab-reach-meta">
                {selectedLogs.length} rounds recorded
              </span>
            </div>
            <div className="rival-lab-log-scroll font-mono">
              {selectedLogs.length === 0 ? (
                <p className="rival-lab-log-empty">
                  Click &ldquo;+1 Round&rdquo; or &ldquo;+5 Rounds&rdquo; to simulate AI Camp
                  progression and inspect XP dumps, ascensions, off-node picks, recruits, and
                  loadouts.
                </p>
              ) : (
                selectedLogs.map((entry, idx) => (
                  <div key={`${entry.stage}-${idx}`} className="rival-lab-log-round">
                    <div className="rival-lab-log-round-head">
                      <strong>Prep for Stage {entry.stage}</strong>
                      <span>
                        XP: {entry.xpUsed.fighter}F / {entry.xpUsed.rogue}Fi / {entry.xpUsed.mage}Fc
                        · Ascensions: {entry.summary.ascensions} · Recruits:{' '}
                        {entry.summary.recruitsAdded}
                      </span>
                    </div>
                    <ul>
                      {entry.lines.map((line, lIdx) => (
                        <li key={lIdx}>{line}</li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
