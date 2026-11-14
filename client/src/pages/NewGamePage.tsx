import { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../lib/api';
import { DesignerLayout } from './DashboardPage';
import {
  HelpCircle,
  Zap,
  ArrowRight,
  Sparkles,
  Layers,
  Terminal,
  ExternalLink,
} from 'lucide-react';
import { TerminalInput, TerminalButton, TerminalBackButton } from '../components/ui';
import type { GameTemplate } from '../types';

interface CustomizableOption {
  id: 'QUIZ' | 'RAPID_FIRE';
  name: string;
  icon: React.ReactNode;
  description: string;
  color: string;
  badge: string;
  highlights: string[];
}

const CUSTOMIZABLE_TEMPLATES: CustomizableOption[] = [
  {
    id: 'QUIZ',
    name: 'Quiz',
    icon: <HelpCircle size={24} />,
    description: 'Classic tournament format with single-choice, multiple-choice, and True/False questions. Full visual editor for questions, timers, and scoring.',
    color: '#00ffcc',
    badge: 'CUSTOMIZABLE FORMAT',
    highlights: ['Single & Multiple Choice Questions', 'True / False Logic Checks', 'Custom Timers & Point Values', 'Optional Team Speed Bonuses'],
  },
  {
    id: 'RAPID_FIRE',
    name: 'Rapid Fire',
    icon: <Zap size={24} />,
    description: 'High-velocity tournament rounds with short countdown timers, rapid-fire answering, and streak bonuses designed for fast-paced elimination.',
    color: '#fcce0a',
    badge: 'CUSTOMIZABLE FORMAT',
    highlights: ['Rapid Question Cadence (5-15s)', 'Consecutive Streak Multipliers', 'Fast Elimination Rounds', 'Author Content in Dedicated Editor'],
  },
];

export default function NewGamePage() {
  const { clubId } = useParams<{ clubId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialTemplate = (searchParams.get('template') === 'RAPID_FIRE' ? 'RAPID_FIRE' : 'QUIZ') as 'QUIZ' | 'RAPID_FIRE';

  const [step, setStep] = useState<1 | 2>(1);
  const [template, setTemplate] = useState<'QUIZ' | 'RAPID_FIRE'>(initialTemplate);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    teamsEnabled: false,
    maxPlayers: 200,
  });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = searchParams.get('template');
    if (t === 'RAPID_FIRE' || t === 'QUIZ') {
      setTemplate(t);
    }
  }, [searchParams]);

  async function handleCreate() {
    if (!formData.name.trim()) {
      setError('Game name is required');
      return;
    }
    setCreating(true);
    setError('');
    try {
      const payload = clubId
        ? { ...formData, template, leaderboardVisibility: 'LIVE', speedBonus: template === 'RAPID_FIRE', clubId }
        : { ...formData, template, leaderboardVisibility: 'LIVE', speedBonus: template === 'RAPID_FIRE' };
      const res = await api.post('/games', payload);
      navigate(clubId ? `/clubs/${clubId}/games/${res.data.game.id}/edit` : `/games/${res.data.game.id}/edit`);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create game');
    } finally {
      setCreating(false);
    }
  }

  const backUrl = clubId ? `/clubs/${clubId}` : '/gm?tab=games';

  return (
    <DesignerLayout clubId={clubId}>
      <div style={{ maxWidth: 860, margin: '0 auto' }}>
        {/* Navigation Back Control */}
        <div className="mb-4">
          <TerminalBackButton
            to={backUrl}
            hasUnsavedChanges={Boolean(formData.name.trim() || formData.description.trim() || step === 2)}
            unsavedMessage="Discard game configuration and return to Game Master workspace?"
          />
        </div>

        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <div className="text-[10px] font-bold tracking-[0.3em] text-[#00ffcc] mb-1">
            // STEP {step} OF 2 — CATEGORY A: CONTENT AUTHORING
          </div>
          <h1 className="font-mono font-black text-[clamp(1.5rem,5vw,2rem)] uppercase tracking-tight text-white">
            AUTHOR NEW <span className="text-[#00ffcc]">CUSTOM GAME</span>
          </h1>
          <p className="font-mono text-xs text-[#8b99aa] mt-1">
            QUIZ AND RAPID FIRE ARE THE ONLY GAMES GAME MASTERS CREATE AND CONFIGURE.
          </p>
        </div>

        {/* Built-in Engine Notice Banner */}
        <div className="mb-6 p-4 bg-[#0a0d14] border-2 border-[#a855f7]/40 shadow-[4px_4px_0px_#000] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-mono">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-[#a855f7]/15 border border-[#a855f7]/40 text-[#a855f7] shrink-0 mt-0.5">
              <Terminal size={18} />
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-[#a855f7]">
                // LOOKING FOR BUILT-IN GAME ENGINES?
              </div>
              <p className="text-xs text-[#c9d1d9] leading-relaxed mt-0.5">
                The 8 built-in games (The Witness, Rogue Scanner, Signal Router, Silent Mission, Logic Heist, The Threshold, Bug Hunt, Data Hunt) are complete developer-built experiences and do not require authoring.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate(backUrl)}
            className="px-3 py-2 text-xs font-bold text-white bg-[#161c24] border border-[#a855f7]/60 hover:bg-[#a855f7]/20 transition-all shrink-0 cursor-pointer flex items-center gap-1.5"
            style={{ borderRadius: 0 }}
          >
            <span>HOST BUILT-IN ENGINES</span>
            <ExternalLink size={12} />
          </button>
        </div>

        <div className="border border-[#1a222e] bg-[#0c1017] relative shadow-[4px_4px_0px_#000]">
          <div className="absolute top-0 left-0 w-2 h-2 border-t-2 border-l-2 border-[#00ffcc]" />
          <div className="absolute bottom-0 right-0 w-2 h-2 border-b-2 border-r-2 border-[#00ffcc]" />

          {step === 1 && (
            <>
              <div className="px-5 py-3 border-b border-[#1a222e] flex items-center justify-between bg-[#080b0f]">
                <span className="text-[9px] font-bold tracking-[0.3em] text-[#00ffcc]">// CHOOSE_FORMAT</span>
                <span className="text-[9px] font-mono text-[#5e6b7c] tracking-wider">
                  2 AUTHORABLE FORMATS AVAILABLE
                </span>
              </div>
              <div className="p-5 sm:p-6 flex flex-col gap-5">
                <div>
                  <span className="text-[10px] font-mono font-bold tracking-[0.2em] text-[#00ffcc]">
                    // SELECT CUSTOMIZABLE TOURNAMENT FORMAT
                  </span>
                  <p className="font-mono text-xs text-[#8b99aa] mt-1">
                    Choose the gameplay format you want to author questions and scoring for:
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {CUSTOMIZABLE_TEMPLATES.map((t) => {
                    const isSelected = template === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTemplate(t.id)}
                        className={`p-5 text-left transition-all border-2 flex flex-col justify-between relative cursor-pointer ${
                          isSelected
                            ? 'border-[#00ffcc] bg-[#00ffcc]/10 shadow-[4px_4px_0px_#00ffcc]'
                            : 'border-[#1a222e] bg-[#080b0f] hover:border-[#2d3848]'
                        }`}
                        style={{ borderRadius: 0 }}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <div
                              className="p-2 border border-[#2d3848] bg-[#0c1017]"
                              style={{ color: t.color }}
                            >
                              {t.icon}
                            </div>
                            <span
                              className="px-2 py-0.5 text-[9px] font-black uppercase tracking-wider border"
                              style={{
                                borderColor: `${t.color}70`,
                                backgroundColor: `${t.color}15`,
                                color: t.color,
                              }}
                            >
                              {t.badge}
                            </span>
                          </div>

                          <h3 className="font-mono font-black text-base uppercase text-white tracking-wide">
                            {t.name}
                          </h3>
                          <p className="font-mono text-xs text-[#8b99aa] leading-relaxed mt-2 min-h-[44px]">
                            {t.description}
                          </p>

                          {/* Highlights */}
                          <div className="mt-4 pt-3 border-t border-[#1a222e] flex flex-col gap-1.5">
                            {t.highlights.map((h, i) => (
                              <div key={i} className="text-[10px] text-[#c9d1d9] flex items-center gap-1.5">
                                <span className="text-[#00ffcc]">›</span>
                                <span>{h}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="mt-5 pt-3 border-t border-[#1a222e] flex items-center justify-between">
                          <span className="text-[10px] text-[#5e6b7c] uppercase">STATUS</span>
                          <span className="text-xs font-black text-[#00ffcc] flex items-center gap-1">
                            {isSelected ? '[ SELECTED ]' : 'SELECT FORMAT'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 flex justify-end">
                  <TerminalButton
                    variant="primary"
                    onClick={() => setStep(2)}
                    className="flex items-center gap-2 px-6 py-2.5 text-xs font-black"
                  >
                    CONTINUE TO DETAILS <ArrowRight size={14} />
                  </TerminalButton>
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="px-5 py-3 border-b border-[#1a222e] flex items-center justify-between bg-[#080b0f]">
                <span className="text-[9px] font-bold tracking-[0.3em] text-[#00ffcc]">// MODULE_DETAILS</span>
                <span className="text-[9px] font-mono text-[#5e6b7c] tracking-wider uppercase">
                  FORMAT: {template}
                </span>
              </div>
              <div className="p-5 sm:p-6 flex flex-col gap-5">
                {error && (
                  <div className="p-3 bg-[#200a0e] border border-[#ff3366] text-[#ff3366] text-xs font-mono">
                    // ERROR: {error}
                  </div>
                )}

                <div>
                  <label className="font-mono text-xs font-bold text-[#8b99aa] uppercase block mb-1">
                    TOURNAMENT MODULE TITLE *
                  </label>
                  <TerminalInput
                    placeholder="e.g. Python Data Structures & Algorithmic Traps"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    autoFocus
                  />
                </div>

                <div>
                  <label className="font-mono text-xs font-bold text-[#8b99aa] uppercase block mb-1">
                    DESCRIPTION & INSTRUCTIONS
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Brief tournament synopsis and student instructions..."
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full p-2.5 font-mono text-xs bg-[#080b0f] text-white border-2 border-[#2d3848] focus:border-[#00ffcc] outline-none"
                    style={{ borderRadius: 0 }}
                  />
                </div>

                <div className="p-3.5 bg-[#080b0f] border border-[#1a222e]">
                  <label className="font-mono text-xs font-bold text-white flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.teamsEnabled}
                      onChange={(e) => setFormData({ ...formData, teamsEnabled: e.target.checked })}
                      className="accent-[#00ffcc] w-4 h-4 cursor-pointer"
                    />
                    <span>ENABLE SQUAD / TEAM COLLABORATION BY DEFAULT</span>
                  </label>
                  <p className="font-mono text-[10px] text-[#5e6b7c] mt-1 pl-6">
                    Students will be grouped into squads with collective scoring. You can also toggle this per-session when hosting.
                  </p>
                </div>

                <div className="pt-3 border-t border-[#1a222e] flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    disabled={creating}
                    className="px-4 py-2 text-xs font-bold text-[#8b99aa] hover:text-white border border-[#2d3848] transition-all cursor-pointer"
                    style={{ borderRadius: 0 }}
                  >
                    ← BACK TO FORMATS
                  </button>

                  <TerminalButton
                    variant="primary"
                    onClick={handleCreate}
                    disabled={creating || !formData.name.trim()}
                    className="flex items-center gap-2 px-6 py-2.5 text-xs font-black cursor-pointer"
                  >
                    {creating ? 'INITIALIZING MODULE...' : 'PROCEED TO QUESTION EDITOR →'}
                  </TerminalButton>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </DesignerLayout>
  );
}
