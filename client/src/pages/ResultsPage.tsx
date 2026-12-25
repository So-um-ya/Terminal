import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

import type { LeaderboardEntry } from '../types';
import api from '../lib/api';
import { Trophy, Home, RotateCcw, Terminal, Medal } from 'lucide-react';

export default function ResultsPage() {
  const { sessionCode } = useParams<{ sessionCode: string }>();
  const navigate = useNavigate();
  const code = sessionCode?.toUpperCase() || '';
  const player = JSON.parse(localStorage.getItem('terminal_player') || 'null');

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/sessions/${code}/leaderboard`)
      .then(res => setLeaderboard(res.data.leaderboard || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [code]);

  const myEntry = leaderboard.find(e => e.id === player?.id);

  const rankColors = [
    'var(--term-yellow)',   // Gold
    '#9CA3AF',              // Silver
    '#B45309',              // Bronze
  ];

  return (
    <div className="min-h-screen bg-[#07090d] font-mono p-4 pb-16 text-[#e6edf3]">
      <div className="max-w-lg mx-auto pt-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-3 text-[#8b99aa]">
            <Terminal size={14} className="text-[#00ffcc]" />
            <span className="text-xs font-bold uppercase tracking-wider">TERMINAL</span>
          </div>
          <div className="flex items-center justify-center gap-2.5 mb-2">
            <Trophy size={24} className="text-[#fcee0a] shrink-0" />
            <h1 className="font-bold text-2xl sm:text-3xl tracking-tight text-white uppercase">
              Final Results
            </h1>
          </div>
          <p className="text-[#8b99aa] text-xs">
            ROOM {code}
          </p>
        </div>

        {/* My Result */}
        {myEntry && (
          <div className="relative mb-6 bg-[#0d1118] border border-[#00ffcc]/50 shadow-[4px_4px_0px_#000] p-5">
            <div className="absolute -top-px -left-px w-3 h-3 border-t-2 border-l-2 border-[#00ffcc]" />
            <div className="text-xs text-[#00ffcc] uppercase tracking-wider mb-2 font-semibold">
              &gt; Your score
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-white font-bold text-base truncate">{player?.displayName || player?.username}</p>
                <p className="text-[#8b99aa] text-xs tabular-nums mt-0.5">RANK #{myEntry.rank}</p>
              </div>
              <div className="text-right shrink-0">
                <div className="font-bold text-3xl text-[#00ffcc] tabular-nums">{myEntry.score}</div>
                <div className="text-xs text-[#6c7a8d]">PTS</div>
              </div>
            </div>
          </div>
        )}

        {/* Top 3 Podium */}
        {!loading && leaderboard.length >= 2 && (
          <div className="grid grid-cols-3 gap-2.5 mb-6 items-end">
            {[
              { idx: 1, label: '#2', height: 'pt-4 pb-3', border: 'border-[#c0c0c0]/40', color: '#c0c0c0' },
              { idx: 0, label: '#1', height: 'pt-5 pb-4', border: 'border-[#fcee0a]/70', color: '#fcee0a' },
              { idx: 2, label: '#3', height: 'pt-3 pb-3', border: 'border-[#cd7f32]/40', color: '#cd7f32' },
            ].map(({ idx, label, height, border, color }) => {
              const entry = leaderboard[idx];
              if (!entry) return <div key={label} />;
              const isMe = entry.id === player?.id;
              return (
                <div
                  key={entry.id}
                  className={`bg-[#0d1118] border ${border} shadow-[3px_3px_0px_#000] px-2.5 ${height} text-center min-w-0`}
                >
                  <div className="text-xs font-bold tabular-nums mb-1" style={{ color }}>
                    {label}
                  </div>
                  <div className={`text-xs font-semibold truncate ${isMe ? 'text-[#00ffcc]' : 'text-white'}`}>
                    {entry.displayName || entry.name}
                  </div>
                  <div className="text-sm font-bold tabular-nums mt-1" style={{ color }}>
                    {entry.score}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Leaderboard */}
        <div className="bg-[#0d1118] border border-[#283446] shadow-[4px_4px_0px_#000] mb-6 overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1e2a38] bg-[#0a0d13] flex items-center gap-2">
            <Medal size={14} className="text-[#fcee0a]" />
            <span className="text-xs font-bold uppercase tracking-wider text-white">
              Leaderboard
            </span>
          </div>

          {loading ? (
            <div className="p-4 space-y-2">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="h-11 bg-[#141922]" />
              ))}
            </div>
          ) : (
            <div className="divide-y divide-[#1e2a38]">
              {leaderboard.slice(0, 10).map((entry, i) => {
                const isMe = entry.id === player?.id;
                const rankColor = i < 3 ? rankColors[i] : 'var(--term-text-muted)';
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center gap-3 px-4 py-3 transition-colors ${
                      isMe ? 'bg-[#00ffcc]/8' : 'hover:bg-[#141922]'
                    }`}
                  >
                    <span
                      className="font-bold text-xs w-7 shrink-0 text-center tabular-nums"
                      style={{ color: rankColor }}
                    >
                      #{i + 1}
                    </span>
                    <span className={`flex-1 text-sm font-semibold truncate ${isMe ? 'text-[#00ffcc]' : 'text-[#e6edf3]'}`}>
                      {entry.displayName || entry.name}
                      {isMe && <span className="text-xs ml-1.5 text-[#8b99aa] font-normal">(you)</span>}
                    </span>
                    <span className="font-bold text-sm shrink-0 tabular-nums" style={{ color: rankColor }}>
                      {entry.score} <span className="text-xs font-normal text-[#6c7a8d]">pts</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => navigate('/join')}
            className="flex-1 min-h-[44px] py-2.5 px-4 bg-[#00ffcc] hover:bg-[#20ffd4] text-[#050608] border border-black shadow-[3px_3px_0px_#000] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw size={14} /> Play again
          </button>
          <button
            onClick={() => { localStorage.removeItem('terminal_player'); navigate('/'); }}
            className="flex-1 min-h-[44px] py-2.5 px-4 bg-[#0d1118] border border-[#283446] text-[#cbd5e1] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 hover:border-[#00ffcc] hover:text-white transition-colors cursor-pointer"
          >
            <Home size={14} /> Exit
          </button>
        </div>
      </div>
    </div>
  );
}
