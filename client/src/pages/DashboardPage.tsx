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
            <h1 className="font-sans font-semibold text-2xl sm:text-3xl tracking-tight text-white">
              Select a club
            </h1>
            <p className="text-sm text-[#8b99aa] mt-1">
              Choose a club workspace to manage games and events.
            </p>
          </div>

          {(!clubs || clubs.length === 0) ? (
            <BrutalistPanel title="Notice">
              <div className="p-2">
                <p className="text-sm text-[var(--term-text-secondary)]">
                  Your account is not associated with any clubs yet. Contact an administrator.
                </p>
              </div>
            </BrutalistPanel>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              {clubs.map((club: any) => (
                <div
                  key={club.id}
                  onClick={() => navigate(`/clubs/${club.id}`)}
                  className="flex items-center justify-between p-5 rounded-lg border border-[#232a36] bg-[#11151c] hover:bg-[#141922] hover:border-[#3b475c] cursor-pointer transition-colors group"
                >
                  <div>
                    <h2 className="font-sans font-semibold text-lg text-white group-hover:text-[#00ffcc] transition-colors">{club.name}</h2>
                    <p className="text-xs text-[#8b99aa] mt-1">{club.focus || 'General'}</p>
                  </div>
                  <BrutalistButton variant="primary" className="px-4 py-2 text-xs">
                    Open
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
        <div className="mb-6">
          <h1 className="font-sans font-semibold text-2xl sm:text-3xl tracking-tight text-white">
            {currentClub?.name || 'Club'}
          </h1>
          <p className="text-xs text-[#8b99aa] mt-1">
            {currentClub?.focus || 'General'} · {((user as any)?.username || user?.name || user?.email || 'Admin')}
          </p>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="bg-[#11151c] border border-[#232a36] rounded-lg p-4">
            <div className="text-xs text-[#8b99aa] mb-1">Events</div>
            <div className="font-mono font-semibold text-2xl text-white tabular-nums">{events.length}</div>
          </div>
          <div className="bg-[#11151c] border border-[#232a36] rounded-lg p-4">
            <div className="text-xs text-[#8b99aa] mb-1">Published games</div>
            <div className="font-mono font-semibold text-2xl text-[#00ffcc] tabular-nums">{publishedGames.length}</div>
          </div>
          <div className="bg-[#11151c] border border-[#232a36] rounded-lg p-4">
            <div className="text-xs text-[#8b99aa] mb-1">Questions</div>
            <div className="font-mono font-semibold text-2xl text-white tabular-nums">{totalQuestions}</div>
          </div>
          <div className="bg-[#11151c] border border-[#232a36] rounded-lg p-4">
            <div className="text-xs text-[#8b99aa] mb-1">Total games</div>
            <div className="font-mono font-semibold text-2xl text-white tabular-nums">{games.length}</div>
          </div>
        </div>

        {/* Full-width Games Archive */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-[#1d2430] pb-2">
            <span className="text-sm font-semibold text-white">
              Games library
            </span>
            <span className="text-xs text-[#8b99aa] tabular-nums">
              {games.length} games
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
