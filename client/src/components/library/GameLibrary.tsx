import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Gamepad2,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Layers,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Cpu,
  Search,
  Filter,
} from 'lucide-react';
import {
  GameCard,
  GameListRow,
  GamePreviewModal,
  ConfirmDialog,
  SearchInput,
  FilterBar,
  EmptyState,
} from '../ui';
import { BrutalistButton } from '../ui/Brutalist';
import { CustomizableGameCard } from './CustomizableGameCard';
import { BuiltinEngineCard } from './BuiltinEngineCard';
import { BuiltinRulesModal, type BuiltinGameDefinition } from './BuiltinRulesModal';
import { SessionLaunchModal } from './SessionLaunchModal';
import api from '../../lib/api';
import type { Game } from '../../types';

// Default static fallback definitions for built-in engines
const DEFAULT_BUILTIN_ENGINES: BuiltinGameDefinition[] = [
  {
    template: 'THE_WITNESS',
    title: 'THE WITNESS',
    subtitle: 'Forensic Murder Mystery & Black-Box Deduction',
    category: 'FORENSICS',
    accentColor: '#a855f7',
    shortDescription: 'Investigate a complex conspiracy across suspects, timelines, contradictions, and black-box interrogations.',
    rules: '1. Examine suspect dossiers and reconstruct timeline chronologies.\n2. Probe the black-box gateway vector to identify contradictory statements.\n3. Execute chain-reaction evidence linking without alerting suspects.\n4. Formulate and submit a final flawless accusation to resolve the investigation.',
    playerMode: 'SOLO / SQUAD (UP TO 4)',
    duration: '15-20 MIN',
    status: 'PLAYABLE',
    scoringDetails: {
      basePoints: '150 PTS',
      bonuses: '+50 ACCUSATION ACCURACY',
      penalties: '-30 FALSE ACCUSATION',
    },
  },
  {
    template: 'ROGUE_SCANNER',
    title: 'ROGUE SCANNER',
    subtitle: 'Cybersecurity Telemetry Anomaly Forensics',
    category: 'CYBERSECURITY',
    accentColor: '#10b981',
    shortDescription: 'Investigate cluster telemetry logs to identify periodic automated beacons and covert data egress channels.',
    rules: '1. Inspect 22 chronological telemetry events across compute and storage nodes.\n2. Profile HTTPS, GCS, GRPC, and WEBSOCKET baselines to identify cadence anomalies.\n3. Avoid benign operational false positives (e.g. backup daemons, GPU warmups).\n4. Pinpoint the rogue beacon within the allocated action budget.',
    playerMode: 'SOLO / SQUAD (UP TO 4)',
    duration: '10-15 MIN',
    status: 'PLAYABLE',
    scoringDetails: {
      basePoints: '100 PTS',
      bonuses: '+30 CORROBORATING EVIDENCE',
      penalties: '-25 FALSE POSITIVE',
    },
  },
  {
    template: 'SIGNAL_ROUTER',
    title: 'SIGNAL ROUTER',
    subtitle: 'Network Graph Flow & Congestion Optimization',
    category: 'NETWORKS',
    accentColor: '#06b6d4',
    shortDescription: 'Dynamic routing simulation solving packet congestion, latency constraints, and link capacity failures.',
    rules: '1. Trace source-to-destination packet flows across dynamic graph topologies.\n2. Allocate bandwidth without exceeding bottleneck link capacities.\n3. Reroute in-flight packets when simulated network faults sever primary channels.\n4. Minimize total network transit latency across all delivered payloads.',
    playerMode: 'SOLO / SQUAD (UP TO 4)',
    duration: '10-15 MIN',
    status: 'PLAYABLE',
    scoringDetails: {
      basePoints: '100 PTS',
      bonuses: '+40 ZERO-DROP ROUTING',
      penalties: '-20 CAPACITY OVERFLOW',
    },
  },
  {
    template: 'SILENT_MISSION',
    title: 'SILENT MISSION',
    subtitle: 'Autonomous Tactical Mission Planning',
    category: 'TACTICAL',
    accentColor: '#f97316',
    shortDescription: 'Plan and execute covert missions under strict battery limits, step constraints, and causal node dependencies.',
    rules: '1. Formulate sequential execution plans adhering to battery budgets.\n2. Satisfy causal environmental constraints before accessing secure sectors.\n3. Trigger magnetic docking protocols to complete extraction objectives.\n4. Return safely before battery depletion to secure maximum mission rewards.',
    playerMode: 'SOLO / SQUAD (UP TO 4)',
    duration: '10-15 MIN',
    status: 'PLAYABLE',
    scoringDetails: {
      basePoints: '120 PTS',
      bonuses: '+40 REMAINING BATTERY RESERVE',
      penalties: '-50 OUT-OF-ENERGY FAILURE',
    },
  },
  {
    template: 'LOGIC_HEIST',
    title: 'LOGIC HEIST',
    subtitle: 'Visual Logic Construction & Algorithm Sequencing',
    category: 'LOGIC',
    accentColor: '#3b82f6',
    shortDescription: 'Construct algorithmic logic gates, sequence condition blocks, and navigate state transitions to crack security vaults.',
    rules: '1. Assemble visual code blocks to compute target cryptographic invariants.\n2. Sequence condition branches and loop counters to bypass firewall checks.\n3. Prevent infinite recursion and state corruption within logic gates.\n4. Execute and verify tests against the vault security perimeter.',
    playerMode: 'SOLO / SQUAD (UP TO 4)',
    duration: '10-15 MIN',
    status: 'PLAYABLE',
    scoringDetails: {
      basePoints: '100 PTS',
      bonuses: '+30 MINIMAL BLOCK USAGE',
      penalties: '-15 LOGIC FAULT',
    },
  },
  {
    template: 'THE_THRESHOLD',
    title: 'THE THRESHOLD',
    subtitle: 'Continuous Decision & ROC Matrix Calibration',
    category: 'AI & DATA',
    accentColor: '#ec4899',
    shortDescription: 'Fine-tune decision classification thresholds, balance precision vs recall, and mitigate distribution drift.',
    rules: '1. Inspect signal and noise distributions across continuous decision axes.\n2. Adjust decision cutoff thresholds to optimize the ROC confusion matrix.\n3. Balance business cost trade-offs between false alarms and missed detections.\n4. Recalibrate parameters when adversarial distribution drift occurs.',
    playerMode: 'SOLO / SQUAD (UP TO 4)',
    duration: '10-15 MIN',
    status: 'PLAYABLE',
    scoringDetails: {
      basePoints: '100 PTS',
      bonuses: '+50 OPTIMAL F1 CALIBRATION',
      penalties: '-20 HIGH FALSE ALARM RATE',
    },
  },
  {
    template: 'BUG_HUNT',
    title: 'BUG HUNT',
    subtitle: 'Dead Code: Failure Diagnosis & Bug Patching',
    category: 'CODE AUDIT',
    accentColor: '#eab308',
    shortDescription: 'Analyze malfunctioning software components, examine failing test assertions, and submit surgical bug fixes.',
    rules: '1. Inspect real broken source modules and failing unit test assertions.\n2. Diagnose off-by-one errors, state mutation leaks, or null dereferences.\n3. Apply surgical patches without introducing collateral regressions.\n4. Confirm all test assertions turn green on the remote evaluation runner.',
    playerMode: 'SOLO / SQUAD (UP TO 4)',
    duration: '10-15 MIN',
    status: 'PLAYABLE',
    scoringDetails: {
      basePoints: '100 PTS',
      bonuses: '+40 FIRST-PASS PASSING PATCH',
      penalties: '-20 FAILING REGRESSION',
    },
  },
  {
    template: 'DATA_HUNT',
    title: 'DATA HUNT',
    subtitle: 'Story Investigation & Telemetry Exploration',
    category: 'DATA SCIENCE',
    accentColor: '#8b5cf6',
    shortDescription: 'Explore relational datasets, query hidden evidence, and uncover critical conclusions through data filtration.',
    rules: '1. Navigate multi-table schema records, indexes, and relationship keys.\n2. Filter datasets to discover anomalies and correlate disparate evidence items.\n3. Formulate targeted SQL-style query criteria to verify hypothesis trails.\n4. Synthesize final investigation answers supported by relational proof.',
    playerMode: 'SOLO / SQUAD (UP TO 4)',
    duration: '10-15 MIN',
    status: 'PLAYABLE',
    scoringDetails: {
      basePoints: '100 PTS',
      bonuses: '+30 EVIDENCE SYNTHESIS',
      penalties: '-15 INVALID QUERY FILTER',
    },
  },
];

interface GameLibraryProps {
  games: Game[];
  clubId?: string;
  isLoading?: boolean;
  onRefresh?: () => void;
  showCreateButton?: boolean;
}

export const GameLibrary: React.FC<GameLibraryProps> = ({
  games,
  clubId,
  isLoading = false,
  onRefresh,
}) => {
  const navigate = useNavigate();

  // Dynamic built-in engines list with real DB record IDs
  const [builtinEngines, setBuiltinEngines] = useState<BuiltinGameDefinition[]>(DEFAULT_BUILTIN_ENGINES);

  // Fetch real gameId mapping for built-in engines from backend
  useEffect(() => {
    let isMounted = true;
    api
      .get('/games/builtin')
      .then((res) => {
        if (isMounted && res.data?.builtinGames) {
          setBuiltinEngines(res.data.builtinGames);
        }
      })
      .catch(() => {
        // Fallback: match from existing games prop if available
        if (isMounted && games.length > 0) {
          setBuiltinEngines((prev) =>
            prev.map((def) => {
              const match = games.find((g) => g.template === def.template && g.status === 'PUBLISHED');
              return match ? { ...def, gameId: match.id, recordName: match.name } : def;
            })
          );
        }
      });
    return () => {
      isMounted = false;
    };
  }, [games]);

  // Modals for Built-in Games
  const [selectedRulesGame, setSelectedRulesGame] = useState<BuiltinGameDefinition | null>(null);
  const [sessionSetupGame, setSessionSetupGame] = useState<BuiltinGameDefinition | null>(null);

  // Authored Custom Games (Quiz & Rapid Fire)
  const authoredGames = useMemo(() => {
    return games.filter((g) => g.template === 'QUIZ' || g.template === 'RAPID_FIRE');
  }, [games]);

  const quizCount = useMemo(
    () => authoredGames.filter((g) => g.template === 'QUIZ').length,
    [authoredGames]
  );
  const rapidCount = useMemo(
    () => authoredGames.filter((g) => g.template === 'RAPID_FIRE').length,
    [authoredGames]
  );

  // Filter & Search states for Authored Games
  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedTemplateFilter, setSelectedTemplateFilter] = useState<'ALL' | 'QUIZ' | 'RAPID_FIRE'>('ALL');
  const [sortBy, setSortBy] = useState<string>('UPDATED_DESC');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showAuthoredSection, setShowAuthoredSection] = useState(true);

  // Modal states for Authored Games
  const [previewGame, setPreviewGame] = useState<Game | null>(null);
  const [gameToDelete, setGameToDelete] = useState<Game | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Filtered Authored Games
  const filteredAuthoredGames = useMemo(() => {
    let result = [...authoredGames];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      result = result.filter(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          (g.description && g.description.toLowerCase().includes(q))
      );
    }

    if (selectedStatus !== 'ALL') {
      result = result.filter((g) => g.status === selectedStatus);
    }

    if (selectedTemplateFilter !== 'ALL') {
      result = result.filter((g) => g.template === selectedTemplateFilter);
    }

    result.sort((a, b) => {
      if (sortBy === 'NAME_ASC') return a.name.localeCompare(b.name);
      if (sortBy === 'NAME_DESC') return b.name.localeCompare(a.name);
      if (sortBy === 'CHALLENGES_DESC') {
        const aCount = (a._count as any)?.challenges ?? a.challenges?.length ?? 0;
        const bCount = (b._count as any)?.challenges ?? b.challenges?.length ?? 0;
        return bCount - aCount;
      }
      if (sortBy === 'CREATED_DESC') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return result;
  }, [authoredGames, search, selectedStatus, selectedTemplateFilter, sortBy]);

  // Handlers
  const handleCreate = (template: 'QUIZ' | 'RAPID_FIRE') => {
    const url = clubId
      ? `/clubs/${clubId}/games/new?template=${template}`
      : `/games/new?template=${template}`;
    navigate(url);
  };

  const handleDuplicate = async (game: Game) => {
    try {
      await api.post(`/games/${game.id}/duplicate`);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to duplicate game.');
    }
  };

  const handleDelete = async () => {
    if (!gameToDelete) return;
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      await api.delete(`/games/${gameToDelete.id}`);
      setGameToDelete(null);
      if (onRefresh) onRefresh();
    } catch (err: any) {
      setDeleteError(err.response?.data?.error || 'Failed to delete game.');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 font-mono">
      {/* ========================================================================= */}
      {/* SECTION A — CATEGORY A: GAME MASTER CONFIGURABLE GAMES                    */}
      {/* ========================================================================= */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b-2 border-[#1a222e] pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 bg-[#00ffcc]" style={{ borderRadius: 0 }} />
              <h2 className="text-sm font-black text-white tracking-widest uppercase">
                CATEGORY A — GAME MASTER CONFIGURABLE
              </h2>
            </div>
            <p className="text-[11px] text-[#8b99aa] mt-0.5">
              These are the only games you author. Full visual control over questions, choices, timers, and scoring rules.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {onRefresh && (
              <button
                onClick={onRefresh}
                disabled={isLoading}
                className="p-1.5 bg-[#0f1319] border border-[#2d3848] text-[#8b99aa] hover:text-[#00ffcc] hover:border-[#00ffcc] transition-colors cursor-pointer disabled:opacity-50"
                title="Refresh Archives"
                aria-label="Refresh Archives"
                style={{ borderRadius: 0 }}
              >
                <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card 1: QUIZ */}
          <CustomizableGameCard
            template="QUIZ"
            title="QUIZ ENGINE"
            description="Classic tournament format with single-choice, multiple-choice, and True/False questions. Configurable timers, point values, and team speed bonuses."
            accentColor="#00ffcc"
            authoredCount={quizCount}
            onCreate={() => handleCreate('QUIZ')}
            onViewExisting={() => {
              setSelectedTemplateFilter(selectedTemplateFilter === 'QUIZ' ? 'ALL' : 'QUIZ');
              setShowAuthoredSection(true);
            }}
            isExistingActive={selectedTemplateFilter === 'QUIZ'}
          />

          {/* Card 2: RAPID FIRE */}
          <CustomizableGameCard
            template="RAPID_FIRE"
            title="RAPID FIRE ENGINE"
            description="High-velocity tournament rounds with short countdown timers, rapid-fire answering, and streak bonuses designed for fast-paced elimination."
            accentColor="#fcce0a"
            authoredCount={rapidCount}
            onCreate={() => handleCreate('RAPID_FIRE')}
            onViewExisting={() => {
              setSelectedTemplateFilter(selectedTemplateFilter === 'RAPID_FIRE' ? 'ALL' : 'RAPID_FIRE');
              setShowAuthoredSection(true);
            }}
            isExistingActive={selectedTemplateFilter === 'RAPID_FIRE'}
          />
        </div>
      </section>

      {/* ========================================================================= */}
      {/* SECTION B — CATEGORY B: BUILT-IN DEVELOPER-BUILT EXPERIENCES               */}
      {/* ========================================================================= */}
      <section className="flex flex-col gap-3">
        <div className="border-b-2 border-[#1a222e] pb-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-[#a855f7]" style={{ borderRadius: 0 }} />
            <h2 className="text-sm font-black text-white tracking-widest uppercase">
              CATEGORY B — BUILT-IN GAME EXPERIENCES
            </h2>
            <span className="px-2 py-0.5 text-[9px] font-black uppercase tracking-wider bg-[#a855f7]/15 border border-[#a855f7]/40 text-[#a855f7]">
              DEVELOPER-BUILT
            </span>
          </div>
          <p className="text-[11px] text-[#8b99aa] mt-0.5">
            Complete predefined tournament experiences maintained directly in the codebase. Select a game, inspect its rules, and launch live sessions directly.
          </p>
        </div>

        {/* 8 Built-in Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {builtinEngines.map((engine) => (
            <BuiltinEngineCard
              key={engine.template}
              game={engine}
              onViewRules={setSelectedRulesGame}
              onHost={setSessionSetupGame}
            />
          ))}
        </div>
      </section>

      {/* ========================================================================= */}
      {/* SECTION C — AUTHORED CUSTOM GAMES REPOSITORY (QUIZ & RAPID FIRE ONLY)     */}
      {/* ========================================================================= */}
      <section className="flex flex-col gap-3 pt-2">
        <div className="flex items-center justify-between border-b-2 border-[#1a222e] pb-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAuthoredSection(!showAuthoredSection)}
              className="flex items-center gap-2 text-white hover:text-[#00ffcc] cursor-pointer"
            >
              {showAuthoredSection ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              <span className="text-sm font-black tracking-widest uppercase">
                AUTHORED TOURNAMENT VAULT
              </span>
            </button>
            <span className="px-2 py-0.5 text-[9px] font-black uppercase tracking-wider bg-[#161c24] border border-[#2d3848] text-[#8b99aa]">
              {authoredGames.length} CUSTOM MODULES
            </span>
          </div>

          <div className="flex items-center gap-2">
            {selectedTemplateFilter !== 'ALL' && (
              <button
                onClick={() => setSelectedTemplateFilter('ALL')}
                className="text-[10px] text-[#fcce0a] hover:underline cursor-pointer uppercase"
              >
                [ RESET FILTER: {selectedTemplateFilter} ]
              </button>
            )}
          </div>
        </div>

        {showAuthoredSection && (
          <div className="flex flex-col gap-4 animate-in fade-in duration-150">
            {/* Search and Filters Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  placeholder="SEARCH AUTHORED QUIZ OR RAPID FIRE MODULES..."
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedTemplateFilter('ALL')}
                  className={`px-3 py-1.5 text-xs font-bold border transition-all cursor-pointer ${
                    selectedTemplateFilter === 'ALL'
                      ? 'border-[#00ffcc] bg-[#00ffcc]/15 text-[#00ffcc]'
                      : 'border-[#2d3848] bg-[#080b0f] text-[#8b99aa] hover:text-white'
                  }`}
                  style={{ borderRadius: 0 }}
                >
                  ALL ({authoredGames.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTemplateFilter('QUIZ')}
                  className={`px-3 py-1.5 text-xs font-bold border transition-all cursor-pointer ${
                    selectedTemplateFilter === 'QUIZ'
                      ? 'border-[#00ffcc] bg-[#00ffcc]/15 text-[#00ffcc]'
                      : 'border-[#2d3848] bg-[#080b0f] text-[#8b99aa] hover:text-white'
                  }`}
                  style={{ borderRadius: 0 }}
                >
                  QUIZ ({quizCount})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTemplateFilter('RAPID_FIRE')}
                  className={`px-3 py-1.5 text-xs font-bold border transition-all cursor-pointer ${
                    selectedTemplateFilter === 'RAPID_FIRE'
                      ? 'border-[#fcce0a] bg-[#fcce0a]/15 text-[#fcce0a]'
                      : 'border-[#2d3848] bg-[#080b0f] text-[#8b99aa] hover:text-white'
                  }`}
                  style={{ borderRadius: 0 }}
                >
                  RAPID FIRE ({rapidCount})
                </button>
              </div>
            </div>

            {/* View Mode & Sorter */}
            <FilterBar
              categories={[
                { id: 'ALL', label: 'ALL CUSTOM FORMATS', count: authoredGames.length, color: '#00ffcc' },
                { id: 'QUIZ', label: 'QUIZ', count: quizCount, color: '#00ffcc' },
                { id: 'RAPID_FIRE', label: 'RAPID FIRE', count: rapidCount, color: '#fcce0a' },
              ]}
              selectedCategory={selectedTemplateFilter}
              onSelectCategory={(c) => setSelectedTemplateFilter(c as any)}
              statuses={[
                { id: 'ALL', label: 'ALL', count: authoredGames.length },
                { id: 'PUBLISHED', label: 'PUBLISHED', count: authoredGames.filter((g) => g.status === 'PUBLISHED').length },
                { id: 'DRAFT', label: 'DRAFT', count: authoredGames.filter((g) => g.status === 'DRAFT').length },
              ]}
              selectedStatus={selectedStatus}
              onSelectStatus={setSelectedStatus}
              viewMode={viewMode}
              onToggleViewMode={setViewMode}
              sortBy={sortBy}
              onSortChange={setSortBy}
              sortOptions={[
                { id: 'UPDATED_DESC', label: 'RECENTLY UPDATED' },
                { id: 'NAME_ASC', label: 'NAME [ A - Z ]' },
                { id: 'NAME_DESC', label: 'NAME [ Z - A ]' },
                { id: 'CHALLENGES_DESC', label: 'MOST QUESTIONS' },
                { id: 'CREATED_DESC', label: 'CREATION DATE' },
              ]}
            />

            {/* List / Grid Content */}
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-60 bg-[#0a0c10] border-2 border-[#1a222e] animate-pulse p-5 flex flex-col justify-between"
                    style={{ borderRadius: 0 }}
                  >
                    <div className="space-y-3">
                      <div className="h-4 bg-[#161c24] w-1/3" />
                      <div className="h-6 bg-[#161c24] w-3/4" />
                      <div className="h-10 bg-[#161c24] w-full" />
                    </div>
                    <div className="h-8 bg-[#161c24] w-full" />
                  </div>
                ))}
              </div>
            ) : filteredAuthoredGames.length === 0 ? (
              <EmptyState
                title={search ? '// NO MATCHING CUSTOM MODULES' : '// NO CUSTOM MODULES AUTHORED'}
                description={
                  search || selectedStatus !== 'ALL' || selectedTemplateFilter !== 'ALL'
                    ? 'No authored games match your filter criteria. Reset filters to see all custom modules.'
                    : 'You have not authored any Quiz or Rapid Fire games yet. Click Create Game above to author your first custom tournament.'
                }
                actionLabel={
                  search || selectedStatus !== 'ALL' || selectedTemplateFilter !== 'ALL'
                    ? 'RESET FILTERS'
                    : 'CREATE NEW QUIZ'
                }
                onAction={() => {
                  if (search || selectedStatus !== 'ALL' || selectedTemplateFilter !== 'ALL') {
                    setSearch('');
                    setSelectedStatus('ALL');
                    setSelectedTemplateFilter('ALL');
                  } else {
                    handleCreate('QUIZ');
                  }
                }}
              />
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredAuthoredGames.map((game) => (
                  <GameCard
                    key={game.id}
                    game={game}
                    clubId={clubId}
                    onPreview={setPreviewGame}
                    onDuplicate={handleDuplicate}
                    onDelete={setGameToDelete}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {filteredAuthoredGames.map((game) => (
                  <GameListRow
                    key={game.id}
                    game={game}
                    clubId={clubId}
                    onPreview={setPreviewGame}
                    onDuplicate={handleDuplicate}
                    onDelete={setGameToDelete}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ========================================================================= */}
      {/* MODALS                                                                    */}
      {/* ========================================================================= */}

      {/* 1. Built-in Rules Modal */}
      <BuiltinRulesModal
        game={selectedRulesGame}
        isOpen={!!selectedRulesGame}
        onClose={() => setSelectedRulesGame(null)}
        onHost={(g) => {
          setSelectedRulesGame(null);
          setSessionSetupGame(g);
        }}
      />

      {/* 2. Session Launch Modal for Built-in Games */}
      <SessionLaunchModal
        game={sessionSetupGame}
        isOpen={!!sessionSetupGame}
        onClose={() => setSessionSetupGame(null)}
        clubId={clubId}
      />

      {/* 3. Preview Modal for Custom Authored Games */}
      <GamePreviewModal
        game={previewGame}
        isOpen={!!previewGame}
        onClose={() => setPreviewGame(null)}
        onEdit={(g) => {
          setPreviewGame(null);
          navigate(clubId ? `/clubs/${clubId}/games/${g.id}/edit` : `/games/${g.id}/edit`);
        }}
        onHost={(g) => {
          setPreviewGame(null);
          if (clubId) navigate(`/clubs/${clubId}/games/${g.id}/host`);
          else navigate(`/games/${g.id}/host`);
        }}
      />

      {/* 4. Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!gameToDelete}
        onClose={() => {
          setGameToDelete(null);
          setDeleteError(null);
        }}
        onConfirm={handleDelete}
        title="PURGE CUSTOM TOURNAMENT MODULE"
        description={`Are you sure you want to permanently delete custom module '${gameToDelete?.name}'? This action cannot be undone.`}
        confirmLabel="PERMANENTLY DELETE"
        variant="danger"
        isLoading={deleteLoading}
      />
    </div>
  );
};
