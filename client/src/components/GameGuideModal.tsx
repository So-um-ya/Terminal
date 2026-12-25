import React, { useEffect } from 'react';
import { X, Target, MousePointerClick, Trophy, Users } from 'lucide-react';

interface GameGuide {
  title: string;
  tag: string;
  objective: string;
  action: string;
  win: string;
  squadTip: string;
}

const GAME_GUIDES: Record<string, GameGuide> = {
  RAPID_FIRE: {
    title: 'RAPID FIRE',
    tag: 'SPEED ARENA',
    objective: 'Answer fast-paced rounds before the timer hits zero.',
    action: 'Tap or click your answer and hit SUBMIT immediately.',
    win: 'Chain correct answers to build your streak multiplier (x2, x3, x5).',
    squadTip: 'Call out answers in Team Chat so your whole squad clears the round.',
  },
  QUIZ: {
    title: 'QUIZ',
    tag: 'TRIVIA',
    objective: 'Read each prompt carefully and pick the right answer(s).',
    action: 'Select your option(s) and lock in before time runs out.',
    win: 'Accuracy plus fast lock-ins drive the highest score.',
    squadTip: 'Double-check tricky options in Team Chat before submitting.',
  },
  THE_WITNESS: {
    title: 'THE WITNESS',
    tag: 'FORENSICS',
    objective: 'Uncover contradictions across suspect statements and case clues.',
    action: 'Inspect clues, flag statements that lie, then submit your Accusation Dossier.',
    win: 'Crack the culprit, motive, and evidence with fewest wrong guesses.',
    squadTip: 'Split suspects across teammates and compare notes in Team Chat.',
  },
  BUG_HUNT: {
    title: 'BUG HUNT',
    tag: 'DEBUGGER',
    objective: 'Find and patch the broken logic rule causing the incident.',
    action: '1. Reproduce the fault in Test Console. 2. Inspect Rules. 3. Patch operator/threshold. 4. Verify tests.',
    win: 'Hit 4/4 passing regression tests — reproducing first gives a +10% bonus.',
    squadTip: 'One player tests edge cases while another edits the patch.',
  },
  ROGUE_SCANNER: {
    title: 'ROGUE SCANNER',
    tag: 'CYBERSECURITY',
    objective: 'Isolate the rogue beacon hidden inside the telemetry stream.',
    action: 'Spend Probe Tokens to inspect events, trace anomalies, or decrypt hints.',
    win: 'Accuse the true rogue host while saving Probe Tokens for precision bonus.',
    squadTip: 'Divide event IDs among teammates before committing your accusation.',
  },
  SIGNAL_ROUTER: {
    title: 'SIGNAL ROUTER',
    tag: 'NETWORKS',
    objective: 'Route the signal from TX to RX without overloading any node.',
    action: 'Click nodes to build a valid path and check cumulative latency and loss.',
    win: 'Deliver the packet under the deadline with zero buffer overflow.',
    squadTip: 'Compare alternate hops to avoid congested copper paths.',
  },
  SILENT_MISSION: {
    title: 'SILENT MISSION',
    tag: 'TACTICAL',
    objective: 'Build an ordered action plan that clears prerequisites within battery limits.',
    action: 'Queue actions in logical order, watch the battery bar, then execute.',
    win: 'Complete the mission with every prerequisite met and battery to spare.',
    squadTip: 'Have one teammate verify prerequisites before executing.',
  },
  LOGIC_HEIST: {
    title: 'LOGIC HEIST',
    tag: 'CODE LOGIC',
    objective: 'Transform the initial state into the exact target vault state.',
    action: 'Assemble instruction blocks in order and run a dry-run trace to verify.',
    win: 'Match the target state in the fewest blocks and fastest time.',
    squadTip: 'Trace the register values step by step together in Team Chat.',
  },
  THE_THRESHOLD: {
    title: 'THE THRESHOLD',
    tag: 'AI & DATA',
    objective: 'Tune the decision threshold to balance False Positives and False Negatives.',
    action: 'Drag the threshold slider and watch the confusion matrix update live.',
    win: 'Stay strictly inside the safety budget ceiling for peak score.',
    squadTip: 'Watch the False Negative penalty first before optimizing accuracy.',
  },
  DATA_HUNT: {
    title: 'DATA HUNT',
    tag: 'INVESTIGATION',
    objective: 'Filter the dataset and logs to uncover each step of the story chain.',
    action: 'Search, inspect telemetry rows, and submit the exact clue value.',
    win: 'Clear every chain step quickly to unlock the full investigation.',
    squadTip: 'Share discovered IDs and timestamps immediately in Team Chat.',
  },
};

const DEFAULT_GUIDE: GameGuide = {
  title: 'GAME GUIDE',
  tag: 'TERMINAL',
  objective: 'Read the challenge prompt and follow the on-screen controls.',
  action: 'Interact with the challenge canvas and submit before the timer ends.',
  win: 'Score points for accuracy, speed, and clean execution.',
  squadTip: 'Coordinate with teammates using Team Chat on the right panel.',
};

interface GameGuideModalProps {
  template?: string;
  isOpen: boolean;
  onClose: () => void;
  isTeamsMode?: boolean;
}

export const GameGuideModal: React.FC<GameGuideModalProps> = ({
  template,
  isOpen,
  onClose,
  isTeamsMode = false,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const key = (template || '').toUpperCase();
  const guide = GAME_GUIDES[key] || DEFAULT_GUIDE;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 font-mono"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-guide-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-[#0d1118] border border-[#283446] shadow-[5px_5px_0px_#000] p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute -top-px -left-px w-3 h-3 border-t-2 border-l-2 border-[#00ffcc] pointer-events-none" />
        <div className="absolute -bottom-px -right-px w-3 h-3 border-b-2 border-r-2 border-[#00ffcc] pointer-events-none" />

        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#1e2a38]">
          <div>
            <div className="text-[10px] text-[#00ffcc] font-bold tracking-widest uppercase">
              &gt; {guide.tag}
            </div>
            <h2 id="game-guide-title" className="text-lg font-bold text-white uppercase tracking-wide mt-0.5">
              {guide.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="p-1 text-[#8b99aa] hover:text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <div className="flex items-start gap-2.5 bg-[#07090d] border border-[#1e2a38] p-3">
            <Target size={15} className="text-[#00ffcc] shrink-0 mt-0.5" />
            <div>
              <div className="text-white font-semibold uppercase mb-0.5">Objective</div>
              <div className="text-[#8b99aa] leading-relaxed">{guide.objective}</div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-[#07090d] border border-[#1e2a38] p-3">
            <MousePointerClick size={15} className="text-[#fcee0a] shrink-0 mt-0.5" />
            <div>
              <div className="text-white font-semibold uppercase mb-0.5">How to play</div>
              <div className="text-[#8b99aa] leading-relaxed">{guide.action}</div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-[#07090d] border border-[#1e2a38] p-3">
            <Trophy size={15} className="text-[#3fb950] shrink-0 mt-0.5" />
            <div>
              <div className="text-white font-semibold uppercase mb-0.5">How to win</div>
              <div className="text-[#8b99aa] leading-relaxed">{guide.win}</div>
            </div>
          </div>

          {isTeamsMode && (
            <div className="flex items-start gap-2.5 bg-[#07090d] border border-[#00ffcc]/30 p-3">
              <Users size={15} className="text-[#00ffcc] shrink-0 mt-0.5" />
              <div>
                <div className="text-[#00ffcc] font-semibold uppercase mb-0.5">Squad tip</div>
                <div className="text-[#cbd5e1] leading-relaxed">{guide.squadTip}</div>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full mt-5 py-2.5 bg-[#00ffcc] hover:bg-[#20ffd4] text-[#050608] border border-black shadow-[3px_3px_0px_#000] font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
        >
          &gt; GOT IT
        </button>
      </div>
    </div>
  );
};
