import { useEffect } from 'react';
import { useNavigate, Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../features/auth/useAuth';
import api from '../lib/api';
import type { Game } from '../types';
import { Terminal, Plus, Play, Zap, LogOut, Code, User, Cpu } from 'lucide-react';
import { BrutalistPanel, BrutalistButton } from '../components/ui/Brutalist';
import { AppShell } from '../components/shell';
import { GameLibrary } from '../components/library/GameLibrary';

function DesignerLayout({ children, clubId, clubName }: { children: React.ReactNode, clubId?: string, clubName?: string }) {
  return (
    <AppShell clubId={clubId} clubName={clubName}>
      {children}
    </AppShell>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { clubId } = useParams<{ clubId: string }>();
  const navigate = useNavigate();

  const { data: clubs, isLoading: clubsLoading } = useQuery({
    queryKey: ['clubs'],
    queryFn: () => api.get('/clubs').then(r => r.data),
  });

  useEffect(() => {
    if (!clubId && clubs && clubs.length === 1) {
      navigate(`/clubs/${clubs[0].id}`);
    }
  }, [clubId, clubs, navigate]);

  const { data: gamesData, isLoading: gamesLoading, refetch: refetchGames } = useQuery({
    queryKey: ['games', clubId],
    queryFn: () => api.get(`/games?clubId=${clubId}`).then(r => r.data.games as Game[]),
    enabled: !!clubId,
  });

  const { data: eventsData, isLoading: _eventsLoading } = useQuery({
    queryKey: ['events', clubId],
    queryFn: () => api.get(`/events?clubId=${clubId}`).then(r => r.data),
    enabled: !!clubId,
  });

  if (clubsLoading) {
    return <DesignerLayout><div className="text-center font-mono text-[var(--term-text-secondary)] py-16">// LOADING CLUBS...</div></DesignerLayout>;
  }

  // Club selection page
  if (!clubId) {
    return (
      <DesignerLayout>
        <div style={{ maxWidth: 720, margin: '0 auto', marginTop: 32 }}>
          <div className="mb-8">
            <div className="text-[10px] font-bold tracking-[0.3em] text-[var(--term-cyan)] mb-1">// SYSTEM ACCESS</div>
            <h1 className="font-mono font-black text-3xl uppercase tracking-tight text-white">
              SELECT <span className="text-[var(--term-cyan)]">CLUB</span>
            </h1>
          </div>

          {(!clubs || clubs.length === 0) ? (
            <BrutalistPanel title="SYSTEM NOTICE">
              <div className="p-6">
                <p className="font-mono text-sm text-[var(--term-text-secondary)]">
                  // ACCOUNT NOT ASSOCIATED WITH ANY CLUBS — CONTACT ADMINISTRATOR
                </p>
              </div>
            </BrutalistPanel>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {clubs.map((club: any) => (
                <div
                  key={club.id}
                  onClick={() => navigate(`/clubs/${club.id}`)}
                  className="flex items-center justify-between p-5 border border-[var(--term-border-muted)] bg-[var(--term-bg-surface)] hover:bg-[var(--term-bg-elevated)] hover:border-[var(--term-cyan)] cursor-pointer transition-all group"
                >
                  <div>
                    <div className="text-[10px] font-bold tracking-widest text-[var(--term-text-muted)] mb-1">// CLUB NODE</div>
                    <h2 className="font-mono font-black text-xl uppercase tracking-tight text-white group-hover:text-[var(--term-cyan)] transition-colors">{club.name}</h2>
                    <p className="font-mono text-xs text-[var(--term-text-secondary)] mt-1">{club.focus || 'NO FOCUS DEFINED'}</p>
                  </div>
                  <BrutalistButton variant="primary" className="px-4 py-2 text-xs">
                    ENTER SYSTEM →
                  </BrutalistButton>
                </div>
              ))}
            </div>
          )}
        </div>
      </DesignerLayout>
    );
  }

  const currentClub = clubs?.find((c: any) => c.id === clubId);
  if (clubs && !currentClub) {
    return <DesignerLayout><div className="text-center font-mono text-[var(--term-red)] py-16">// CLUB ACCESS DENIED OR NOT FOUND</div></DesignerLayout>;
  }

  const games = gamesData || [];
  const events = eventsData || [];
  const publishedGames = games.filter(g => g.status === 'PUBLISHED');
  const totalQuestions = games.reduce((sum, g) => sum + ((g._count as any)?.challenges || 0), 0);

  return (
    <DesignerLayout clubId={clubId} clubName={currentClub?.name}>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>

        {/* Header */}
        <div className="mb-8">
          <div className="text-[10px] font-bold tracking-[0.3em] text-[var(--term-cyan)] mb-1">// CLUB CENTER</div>
          <h1 className="font-mono font-black text-3xl uppercase tracking-tight text-white">
            {currentClub?.name || 'CLUB'} <span className="text-[var(--term-cyan)]">COMMAND</span>
          </h1>
          <p className="font-mono text-xs text-[var(--term-text-secondary)] mt-1">
            FOCUS: {currentClub?.focus?.toUpperCase() || 'UNKNOWN'} // OPERATOR: {((user as any)?.username || user?.name || user?.email || 'ADMIN').toUpperCase()}
          </p>
        </div>

        {/* Telemetry Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="bg-[#0f1319] border border-[#2d3848] p-3 shadow-[2px_2px_0px_#000]">
            <div className="font-mono text-[9px] font-bold tracking-widest text-[var(--term-text-muted)] mb-0.5">TOTAL EVENTS</div>
            <div className="font-mono font-black text-2xl text-[var(--term-blue)]">{events.length}</div>
          </div>
          <div className="bg-[#0f1319] border border-[#2d3848] p-3 shadow-[2px_2px_0px_#000]">
            <div className="font-mono text-[9px] font-bold tracking-widest text-[var(--term-text-muted)] mb-0.5">PUBLISHED GAMES</div>
            <div className="font-mono font-black text-2xl text-[var(--term-cyan)]">{publishedGames.length}</div>
          </div>
          <div className="bg-[#0f1319] border border-[#2d3848] p-3 shadow-[2px_2px_0px_#000]">
            <div className="font-mono text-[9px] font-bold tracking-widest text-[var(--term-text-muted)] mb-0.5">TOTAL QUESTIONS</div>
            <div className="font-mono font-black text-2xl text-[var(--term-yellow)]">{totalQuestions}</div>
          </div>
          <div className="bg-[#0f1319] border border-[#2d3848] p-3 shadow-[2px_2px_0px_#000]">
            <div className="font-mono text-[9px] font-bold tracking-widest text-[var(--term-text-muted)] mb-0.5">REGISTERED SCENARIOS</div>
            <div className="font-mono font-black text-2xl text-white">{games.length}</div>
          </div>
        </div>

        {/* Full-width Games Archive */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between border-b-2 border-[#1a222e] pb-2">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-[#00ffcc]" />
              <span className="font-mono text-xs font-black text-white tracking-widest uppercase">
                GAMES ARCHIVE & ENGINE REGISTRY
              </span>
            </div>
            <span className="text-[10px] text-[#5e6b7c] font-mono">
              {games.length} REGISTERED SCENARIO(S)
            </span>
          </div>

          <GameLibrary
            games={games}
            clubId={clubId!}
            isLoading={gamesLoading}
            onRefresh={() => refetchGames()}
          />
        </div>
      </div>
    </DesignerLayout>
  );
}

function GameRow({ game, clubId }: { game: Game, clubId: string }) {
  const navigate = useNavigate();
  const questionCount = (game._count as any)?.challenges || 0;

  return (
    <div
      className="flex items-center justify-between p-3 border border-[var(--term-border-faint)] bg-[var(--term-bg-elevated)] hover:border-[var(--term-cyan)] hover:bg-[var(--term-bg-highlight)] transition-all cursor-pointer group"
      onClick={() => navigate(`/clubs/${clubId}/games/${game.id}/edit`)}
    >
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="font-mono font-bold text-sm uppercase text-white group-hover:text-[var(--term-cyan)] transition-colors">{game.name}</span>
          <span className={`text-[9px] px-1.5 py-0.5 font-bold font-mono border uppercase ${
            game.status === 'PUBLISHED'
              ? 'text-[var(--term-green)] border-[var(--term-green)]'
              : 'text-[var(--term-yellow)] border-[var(--term-yellow)]'
          }`}>
            {game.status}
          </span>
        </div>
        <div className="font-mono text-[10px] text-[var(--term-text-muted)] flex gap-4">
          <span className="flex items-center gap-1"><Zap size={9} /> {questionCount} Qs</span>
          <span className="flex items-center gap-1"><User size={9} /> MAX {game.maxPlayers}</span>
        </div>
      </div>
      <BrutalistButton onClick={(e) => { e.stopPropagation(); navigate(`/clubs/${clubId}/games/${game.id}/edit`); }} className="text-[9px] px-3 py-1.5">
        EDIT
      </BrutalistButton>
    </div>
  );
}

export { DesignerLayout };
