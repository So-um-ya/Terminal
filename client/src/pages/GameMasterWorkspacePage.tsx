import { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import api from '../lib/api';
import { AppShell } from '../components/shell';
import { GameLibrary } from '../components/library/GameLibrary';
import type { Game } from '../types';
import {
  Shield,
  Gamepad2,
  Calendar,
  Play,
  Users,
  Plus,
  LogOut,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Sliders,
  Tv,
  Presentation,
  Radio,
  Eye,
  Trash2,
  Lock,
  X,
} from 'lucide-react';


interface GmWorkspaceData {
  gm: {
    id: string;
    name: string;
    email: string;
    phone: string;
    approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
    role: string;
    mustChangePassword?: boolean;
  };
  mustChangePassword?: boolean;
  notice?: string;
  events: Array<{
    id: string;
    name: string;
    description: string;
    status: string;
    mode: string;
    gameCount: number;
    sessionCount: number;
    games: Array<{ name: string; template: string }>;
    createdAt: string;
  }>;
  games: Array<{
    id: string;
    name: string;
    template: string;
    status: string;
    challengeCount: number;
    sessionCount: number;
    createdAt: string;
  }>;
  sessions: Array<{
    id: string;
    roomCode: string;
    status: string;
    stageMode: string;
    eventId: string;
    eventName: string;
    gameName: string;
    gameTemplate: string;
    playerCount: number;
    submissionCount: number;
    createdAt: string;
    leaderboard: Array<{
      playerId: string;
      userId: string;
      name: string;
      usn: string;
      email: string;
      score: number;
      rank: number;
      status: string;
    }>;
  }>;
}

function MetricCard({
  label,
  value,
  accent,
  sub,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  accent: string;
  sub?: string;
  icon: React.ElementType;
}) {
  return (
    <div
      className="bg-[#0f1319] hover:bg-[#141b24] border border-[#2d3848] hover:border-[#48566a] p-3.5 sm:p-4 relative flex flex-col gap-1.5 sm:gap-2 shadow-[4px_4px_0px_#000] min-w-0 transition-colors"
      style={{ borderRadius: 0 }}>
      {/* accent bar */}
      <div className="absolute top-0 left-0 right-0 h-0.5" style={{ background: accent }} />
      <div className="flex items-center justify-between">
        <span className="text-[9px] sm:text-[10px] font-bold tracking-[0.2em] text-[#8b99aa] uppercase truncate">{label}</span>
        <Icon size={14} style={{ color: accent }} className="shrink-0" />
      </div>
      <div className="font-black text-[clamp(1.4rem,4.5vw,2rem)] font-mono truncate" style={{ color: accent }}>{value}</div>
      {sub && <div className="text-[8.5px] sm:text-[9px] text-[#5e6b7c] font-mono uppercase tracking-widest truncate">{sub}</div>}
    </div>
  );
}

export default function GameMasterWorkspacePage() {
  const { user, logout, updateUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<GmWorkspaceData | null>(null);
  const [fullGames, setFullGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'sessions' | 'events' | 'games' | 'students'>('sessions');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [tick, setTick] = useState(0);

  // Aggregate student roster across all GM sessions
  const allRosterStudents = useMemo(() => {
    if (!data?.sessions) return [];
    const map = new Map<string, any>();
    data.sessions.forEach(s => {
      (s.leaderboard || []).forEach(p => {
        if (!map.has(p.userId)) {
          map.set(p.userId, {
            ...p,
            sessionsCount: 1,
            totalScore: p.score || 0,
            recentSession: s.roomCode,
            recentGame: s.gameName
          });
        } else {
          const existing = map.get(p.userId)!;
          existing.sessionsCount += 1;
          existing.totalScore += (p.score || 0);
        }
      });
    });
    return Array.from(map.values());
  }, [data?.sessions]);

  // Filter roster by search query
  const filteredRosterStudents = useMemo(() => {
    if (!studentSearchQuery.trim()) return allRosterStudents;
    const q = studentSearchQuery.toLowerCase();
    return allRosterStudents.filter(s => 
      s.name?.toLowerCase().includes(q) || 
      s.usn?.toLowerCase().includes(q) || 
      s.email?.toLowerCase().includes(q)
    );
  }, [allRosterStudents, studentSearchQuery]);

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'sessions' || tab === 'events' || tab === 'games' || tab === 'students') {
      setActiveTab(tab as any);
    }
  }, [searchParams]);

  useEffect(() => {
    const iv = setInterval(() => setTick(t => (t + 1) % 1000), 600);
    return () => clearInterval(iv);
  }, []);

  // Delete Game state
  const [gameToDelete, setGameToDelete] = useState<{ id: string; name: string } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);

  // First-Login Password Change state
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  const loadWorkspace = async () => {
    try {
      const [res, gamesRes] = await Promise.all([
        api.get('/workspace/gm'),
        api.get('/games').catch(() => ({ data: { games: [] } })),
      ]);
      setData(res.data);
      if (gamesRes?.data?.games) {
        setFullGames(gamesRes.data.games);
      }
      if (res.data.sessions && res.data.sessions.length > 0 && !expandedSessionId) {
        setExpandedSessionId(res.data.sessions[0].id);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load Game Master workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.get('/workspace/gm'),
      api.get('/games').catch(() => ({ data: { games: [] } })),
    ])
      .then(([res, gamesRes]) => {
        if (!mounted) return;
        setData(res.data);
        if (gamesRes?.data?.games) {
          setFullGames(gamesRes.data.games);
        }
        if (res.data.sessions && res.data.sessions.length > 0 && !expandedSessionId) {
          setExpandedSessionId(res.data.sessions[0].id);
        }
      })
      .catch((err: any) => {
        if (!mounted) return;
        setError(err.response?.data?.error || 'Failed to load Game Master workspace.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => { mounted = false; };
  }, [expandedSessionId]);

  const handleLaunchSession = async (eventId: string) => {
    setActionLoading(true);
    try {
      const res = await api.post('/sessions', { eventId });
      navigate(`/sessions/${res.data.session.roomCode}/host`);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to initialize session');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');

    if (!pwCurrent) {
      setPwError('Current password is required.');
      return;
    }
    if (!pwNew || pwNew.length < 6) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (pwNew !== pwConfirm) {
      setPwError('New passwords do not match.');
      return;
    }
    if (pwNew === pwCurrent) {
      setPwError('New password must be different from current password.');
      return;
    }

    setPwLoading(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword: pwCurrent,
        newPassword: pwNew,
      });
      updateUser({ mustChangePassword: false });
      setPwSuccess('Password successfully updated! Unlocking Game Master workspace...');
      setPwCurrent('');
      setPwNew('');
      setPwConfirm('');
      setTimeout(() => {
        loadWorkspace();
      }, 800);
    } catch (err: any) {
      setPwError(err.response?.data?.error || 'Failed to update password.');
    } finally {
      setPwLoading(false);
    }
  };

  const handleDeleteGame = async (gameId: string) => {
    setDeleteLoading(true);
    setDeleteError(null);
    try {
      const res = await api.delete(`/games/${gameId}`);
      setData(prev => prev ? {
        ...prev,
        games: prev.games.filter(g => g.id !== gameId)
      } : null);
      setDeleteSuccess(res.data?.message || 'Game successfully deleted.');
      setGameToDelete(null);
      setTimeout(() => setDeleteSuccess(null), 5000);
    } catch (err: any) {
      setDeleteError(err.response?.data?.error || 'Failed to delete game.');
    } finally {
      setDeleteLoading(false);
    }
  };

  const isPending = data?.gm.approvalStatus === 'PENDING';
  const isApproved =
    data?.gm.approvalStatus === 'APPROVED' ||
    user?.role === 'ADMIN' ||
    user?.role === 'SUPER_ADMIN';

  const cursor = tick % 2 === 0 ? '█' : ' ';
  const activeSessions = data?.sessions.filter(s => s.status.includes('ACTIVE') || s.status === 'LOBBY') || [];

  return (
    <AppShell activeSessionCount={activeSessions.length}>
      <div className="w-full max-w-7xl mx-auto flex flex-col gap-6">

        {/* ── OPERATOR IDENTITY STRIP ─── */}
        <div
          className="bg-[#0f1319] border border-[#2d3848] shadow-[4px_4px_0px_#000] relative overflow-hidden"
          style={{ borderRadius: 0 }}>
          {/* Cyan top accent */}
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-[#00ffcc]" />
          {/* Corner accents */}
          <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#00ffcc] pointer-events-none" />
          <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-[#00ffcc] pointer-events-none" />

          <div className="p-5 flex flex-wrap items-center gap-5 justify-between">
            {/* GM Identity */}
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-[rgba(0,255,204,0.1)] border-2 border-[rgba(0,255,204,0.4)] flex items-center justify-center shadow-[2px_2px_0px_#000]" style={{ borderRadius: 0 }}>
                <Shield size={22} className="text-[#00ffcc]" />
              </div>
              <div>
                <div className="text-[10px] text-[#5e6b7c] tracking-[0.2em] uppercase mb-0.5">// OPERATOR TELEMETRY</div>
                <h1 className="font-black text-xl text-white" style={{ fontFamily: "'Orbitron', monospace" }}>
                  {data?.gm.name || user?.name || user?.username || 'GAME MASTER'}
                </h1>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`text-[10px] font-bold tracking-widest px-2 py-0.5 border flex items-center gap-1.5 ${
                    isApproved
                      ? 'border-[rgba(63,185,80,0.5)] text-[#3fb950] bg-[rgba(63,185,80,0.08)]'
                      : 'border-[rgba(252,206,10,0.5)] text-[#fcce0a] bg-[rgba(252,206,10,0.08)]'
                  }`} style={{ borderRadius: 0 }}>
                    <span className={`w-1.5 h-1.5 rounded-full ${isApproved ? 'bg-[#3fb950]' : 'bg-[#fcce0a] animate-pulse'}`} />
                    {data?.gm.approvalStatus || 'PENDING'}
                  </span>
                  <span className="text-[10px] text-[#5e6b7c] font-mono">GAME_MASTER@terminal</span>
                </div>
              </div>
            </div>

            {/* Identity metadata */}
            <div className="flex flex-wrap gap-3 text-xs">
              <div className="bg-[#0a0c10] border border-[#1a222e] p-3" style={{ borderRadius: 0 }}>
                <div className="text-[9px] text-[#5e6b7c] uppercase tracking-widest mb-1">EMAIL</div>
                <div className="text-white font-bold truncate max-w-[200px]">{data?.gm.email || user?.email || '—'}</div>
              </div>
              <div className="bg-[#0a0c10] border border-[#1a222e] p-3" style={{ borderRadius: 0 }}>
                <div className="text-[9px] text-[#5e6b7c] uppercase tracking-widest mb-1">PHONE</div>
                <div className="text-white font-bold">{data?.gm.phone || '—'}</div>
              </div>
              <div className="bg-[#0a0c10] border border-[#1a222e] p-3" style={{ borderRadius: 0 }}>
                <div className="text-[9px] text-[#5e6b7c] uppercase tracking-widest mb-1">AUTH STATUS</div>
                <div className={`font-bold flex items-center gap-1.5 ${isApproved ? 'text-[#3fb950]' : 'text-[#fcce0a]'}`}>
                  {isApproved ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                  <span className="text-[11px]">{isApproved ? 'FULL ACCESS GRANTED' : 'PENDING APPROVAL'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── ERROR STATE ─── */}
        {error && (
          <div className="bg-[rgba(255,51,102,0.08)] border-2 border-[#ff3366] p-4 flex items-center gap-3 shadow-[3px_3px_0px_#000]" style={{ borderRadius: 0 }}>
            <AlertCircle size={18} className="text-[#ff3366] shrink-0" />
            <span className="text-xs font-bold text-[#ff8099] uppercase">{error}</span>
            <button onClick={loadWorkspace} className="ml-auto text-[10px] font-bold text-[#ff3366] border border-[rgba(255,51,102,0.4)] px-2 py-1 hover:bg-[rgba(255,51,102,0.1)] transition-all" style={{ borderRadius: 0 }}>RETRY</button>
          </div>
        )}

        {/* ── PENDING NOTICE ─── */}
        {isPending && (
          <div className="bg-[rgba(252,206,10,0.06)] border-2 border-[#fcce0a] p-5 flex items-start gap-4 shadow-[4px_4px_0px_#000]" style={{ borderRadius: 0 }}>
            <div className="w-10 h-10 bg-[rgba(252,206,10,0.1)] border border-[rgba(252,206,10,0.4)] flex items-center justify-center shrink-0 mt-1" style={{ borderRadius: 0 }}>
              <AlertCircle size={20} className="text-[#fcce0a]" />
            </div>
            <div>
              <h3 className="font-black text-sm text-[#fcce0a] uppercase tracking-wider mb-2">
                ACCOUNT PENDING ROOT ADMINISTRATOR APPROVAL
              </h3>
              <p className="text-xs text-[#8b99aa] leading-relaxed max-w-2xl">
                Your Game Master registration has been submitted. For platform integrity, GMs must be approved
                by the Root Administrator before creating events, designing games, or hosting live sessions.
              </p>
              <div className="mt-3 px-3 py-2 bg-[#050608] border border-[rgba(252,206,10,0.3)] text-[10px] text-[#fcce0a] font-mono" style={{ borderRadius: 0 }}>
                STATUS: PENDING_APPROVAL • Controls unlock immediately upon root approval.
              </div>
            </div>
          </div>
        )}

        {/* ── METRICS STRIP (approved only) ─── */}
        {isApproved && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <MetricCard label="Total Sessions" value={data?.sessions.length ?? '—'} accent="#00ffcc" sub="all time" icon={Sliders} />
              <MetricCard label="Active Events" value={data?.events.length ?? '—'} accent="#a855f7" sub="published" icon={Calendar} />
              <MetricCard label="Game Modules" value={data?.games.length ?? '—'} accent="#fcce0a" sub="designed" icon={Gamepad2} />
              <MetricCard label="Live Now" value={activeSessions.length} accent="#ff007f" sub="in-progress" icon={Radio} />
            </div>

            {/* ── NAV TABS + QUICK ACTIONS ─── */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#1a222e] pb-0">
              {/* Tabs */}
              <div className="flex items-center gap-0" role="tablist" aria-label="Game Master Views">
                {([
                  { key: 'sessions', label: `SESSIONS (${data?.sessions.length || 0})`, icon: Sliders },
                  { key: 'events', label: `EVENTS (${data?.events.length || 0})`, icon: Calendar },
                  { key: 'games', label: `GAMES (${data?.games.length || 0})`, icon: Gamepad2 },
                  { key: 'students', label: `ROSTER (${allRosterStudents.length})`, icon: Users },
                ] as const).map(tab => (
                  <button
                    key={tab.key}
                    role="tab"
                    aria-selected={activeTab === tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`term-touch-target min-h-[44px] flex items-center gap-2 px-4 py-2.5 text-[10px] font-black tracking-widest border-t border-l border-r transition-all cursor-pointer term-focus-ring ${
                      activeTab === tab.key
                        ? 'bg-[#00ffcc] text-black border-[#00ffcc] shadow-[2px_0px_0px_#000,-1px_0px_0px_#000]'
                        : 'bg-[#0f1319] text-[#8b99aa] border-[#1a222e] hover:text-white hover:bg-[#161c24]'
                    }`}
                    style={{ borderRadius: 0, marginBottom: '-2px' }}>
                    <tab.icon size={12} />
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.key.toUpperCase()}</span>
                  </button>
                ))}
              </div>

              {/* Quick actions */}
              <div className="flex items-center gap-2 mb-1">
                <Link to="/clubs">
                  <button className="term-touch-target min-h-[44px] flex items-center gap-1.5 text-[10px] font-bold tracking-widest px-3.5 py-2 border border-[#2d3848] text-[#8b99aa] bg-[#0f1319] hover:text-white hover:border-[#48566a] transition-all term-focus-ring cursor-pointer" style={{ borderRadius: 0 }}>
                    <Users size={12} />
                    <span className="hidden sm:inline">CLUB PORTAL</span>
                  </button>
                </Link>
                <Link to="/games/new">
                  <button className="term-touch-target min-h-[44px] flex items-center gap-1.5 text-[10px] font-black tracking-widest px-3.5 py-2 border-2 border-black bg-[#00ffcc] text-black shadow-[2px_2px_0px_#000] hover:bg-[#00ffd5] active:translate-x-0.5 active:translate-y-0.5 transition-all term-focus-ring cursor-pointer" style={{ borderRadius: 0 }}>
                    <Plus size={12} />
                    <span>NEW GAME</span>
                  </button>
                </Link>
              </div>
            </div>

            {/* ── TAB: SESSIONS ─── */}
            {activeTab === 'sessions' && (
              <div className="flex flex-col gap-5">
                {(!data?.sessions || data.sessions.length === 0) ? (
                  <div className="bg-[#0f1319] border border-[#1a222e] p-12 text-center shadow-[4px_4px_0px_#000]" style={{ borderRadius: 0 }}>
                    <Sliders size={32} className="mx-auto text-[#3d4754] mb-4" />
                    <div className="text-sm font-black text-[#5e6b7c] uppercase mb-2">NO SESSIONS INITIALIZED</div>
                    <p className="text-xs text-[#3d4754]">Launch an event session to monitor participants and leaderboard rankings.</p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    {data.sessions.map(s => {
                      const isExpanded = expandedSessionId === s.id;
                      const isActive = s.status.includes('ACTIVE') || s.status === 'LOBBY';
                      return (
                        <div key={s.id} className={`bg-[#0f1319] border shadow-[4px_4px_0px_#000] relative overflow-hidden ${
                          isActive ? 'border-[rgba(0,255,204,0.5)]' : 'border-[#2d3848]'
                        }`} style={{ borderRadius: 0 }}>
                          {/* Active session top accent */}
                          {isActive && <div className="absolute top-0 left-0 right-0 h-0.5 bg-[#00ffcc]" />}

                          {/* Session Header */}
                          <div className="bg-[#161c24] border-b border-[#1a222e] px-4 py-2.5 flex flex-wrap items-center gap-3 justify-between">
                            <div className="flex items-center gap-3">
                              <span className="text-[#00ffcc] text-[10px] font-bold tracking-[0.2em]">// ROOM:{s.roomCode}</span>
                              <span className="font-black text-sm text-white">{s.eventName}</span>
                              <span className={`text-[9px] font-bold tracking-widest px-2 py-0.5 border flex items-center gap-1.5 ${
                                isActive
                                  ? 'border-[rgba(0,255,204,0.5)] text-[#00ffcc] bg-[rgba(0,255,204,0.06)]'
                                  : s.status === 'ENDED'
                                  ? 'border-[#2d3848] text-[#5e6b7c] bg-[#0a0c10]'
                                  : 'border-[rgba(252,206,10,0.5)] text-[#fcce0a] bg-[rgba(252,206,10,0.06)]'
                              }`} style={{ borderRadius: 0 }}>
                                {isActive && <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />}
                                {s.status}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <Link to={`/sessions/${s.roomCode}/host`}>
                                <button className="term-touch-target min-h-[38px] flex items-center gap-1.5 text-[10px] font-black px-3.5 py-1.5 bg-[#00ffcc] text-black border-2 border-black shadow-[2px_2px_0px_#000] hover:bg-[#00ffd5] transition-all term-focus-ring cursor-pointer" style={{ borderRadius: 0 }}>
                                  <Play size={11} fill="currentColor" />
                                  HOST
                                </button>
                              </Link>
                              <Link to={`/stage/${s.roomCode}`} target="_blank">
                                <button className="term-touch-target min-h-[38px] flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 border border-[#2d3848] text-[#8b99aa] bg-[#0f1319] hover:text-white hover:border-[#48566a] transition-all term-focus-ring cursor-pointer" style={{ borderRadius: 0 }}>
                                  <Tv size={11} />
                                  STAGE
                                </button>
                              </Link>
                              <Link to={`/presenter/${s.roomCode}`} target="_blank">
                                <button className="term-touch-target min-h-[38px] flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 border border-[#2d3848] text-[#8b99aa] bg-[#0f1319] hover:text-white hover:border-[#48566a] transition-all term-focus-ring cursor-pointer" style={{ borderRadius: 0 }}>
                                  <Presentation size={11} />
                                  PRESENTER
                                </button>
                              </Link>
                              <button
                                onClick={() => setExpandedSessionId(isExpanded ? null : s.id)}
                                aria-expanded={isExpanded}
                                className="term-touch-target min-h-[38px] flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 border border-[rgba(0,255,204,0.3)] text-[#00ffcc] bg-[rgba(0,255,204,0.05)] hover:bg-[rgba(0,255,204,0.1)] transition-all term-focus-ring cursor-pointer" style={{ borderRadius: 0 }}>
                                <Eye size={11} />
                                {isExpanded ? 'HIDE' : 'BOARD'}
                              </button>
                            </div>
                          </div>

                          {/* Session Metrics */}
                          <div className="px-4 py-3 flex flex-wrap items-center gap-5 text-xs border-b border-[#1a222e]">
                            <span className="text-[#5e6b7c]">GAME: <strong className="text-[#00ffcc]">{s.gameName}</strong></span>
                            <span className="text-[#5e6b7c]">TEMPLATE: <strong className="text-white">{s.gameTemplate}</strong></span>
                            <span className="text-[#5e6b7c]">PLAYERS: <strong className="text-[#3fb950]">{s.playerCount}</strong></span>
                            <span className="text-[#5e6b7c]">SUBMISSIONS: <strong className="text-[#fcce0a]">{s.submissionCount}</strong></span>
                          </div>

                          {/* Collapsible Leaderboard */}
                          {isExpanded && (
                            <div className="p-4 font-mono text-xs">
                              <div className="flex items-center gap-2 mb-3">
                                <Users size={12} className="text-[#00ffcc]" />
                                <span className="text-[10px] font-bold text-[#00ffcc] tracking-[0.2em] uppercase">
                                  PARTICIPANTS & SCORES ({s.leaderboard.length})
                                </span>
                              </div>
                              {s.leaderboard.length === 0 ? (
                                <div className="text-center py-6 text-[#3d4754] bg-[#0a0c10] border border-[#1a222e]" style={{ borderRadius: 0 }}>
                                  No students enrolled yet. Share Room Code{' '}
                                  <span className="text-[#00ffcc] font-bold">{s.roomCode}</span>
                                </div>
                              ) : (
                                <div className="overflow-x-auto border border-[#1a222e]" style={{ borderRadius: 0 }}>
                                  <table className="w-full text-left border-collapse">
                                    <thead>
                                      <tr className="bg-[#161c24] border-b border-[#1a222e] text-[9px] text-[#5e6b7c] uppercase tracking-widest">
                                        <th className="p-2.5 w-12 text-center">RANK</th>
                                        <th className="p-2.5">STUDENT</th>
                                        <th className="p-2.5">USN</th>
                                        <th className="p-2.5 hidden md:table-cell">EMAIL</th>
                                        <th className="p-2.5 text-right">SCORE</th>
                                        <th className="p-2.5 text-center">STATUS</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#1a222e] bg-[#0f1319]">
                                      {s.leaderboard.map(p => (
                                        <tr key={p.playerId} className="hover:bg-[#161c24] transition-colors">
                                          <td className="p-2.5 text-center font-black text-sm">
                                            {p.rank === 1 ? (
                                              <span className="text-[#fcce0a] font-black font-mono">#1</span>
                                            ) : p.rank === 2 ? (
                                              <span className="text-[#c0c0c0] font-black font-mono">#2</span>
                                            ) : p.rank === 3 ? (
                                              <span className="text-[#cd7f32] font-black font-mono">#3</span>
                                            ) : (
                                              <span className="text-[#5e6b7c] font-mono">#{p.rank}</span>
                                            )}
                                          </td>
                                          <td className="p-2.5 font-bold text-white">{p.name}</td>
                                          <td className="p-2.5 text-[#00ffcc] font-mono">{p.usn}</td>
                                          <td className="p-2.5 text-[#8b99aa] truncate max-w-[200px] hidden md:table-cell">{p.email}</td>
                                          <td className="p-2.5 text-right font-black text-[#3fb950]">{p.score} <span className="text-[#5e6b7c] font-normal text-[9px]">PTS</span></td>
                                          <td className="p-2.5 text-center">
                                            <span className={`text-[9px] font-bold tracking-widest px-2 py-0.5 border ${
                                              p.status === 'ACTIVE'
                                                ? 'border-[rgba(63,185,80,0.4)] text-[#3fb950] bg-[rgba(63,185,80,0.08)]'
                                                : 'border-[#1a222e] text-[#5e6b7c]'
                                            }`} style={{ borderRadius: 0 }}>
                                              {p.status}
                                            </span>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB: EVENTS ─── */}
            {activeTab === 'events' && (
              <div className="flex flex-col gap-4">
                {(!data?.events || data.events.length === 0) ? (
                  <div className="bg-[#0f1319] border border-[#1a222e] p-12 text-center shadow-[4px_4px_0px_#000]" style={{ borderRadius: 0 }}>
                    <Calendar size={32} className="mx-auto text-[#3d4754] mb-4" />
                    <div className="text-sm font-black text-[#5e6b7c] uppercase mb-2">NO EVENTS CREATED</div>
                    <p className="text-xs text-[#3d4754] mb-5">Create a tournament event to group challenges and launch live sessions.</p>
                    <Link to="/clubs">
                      <button className="text-[10px] font-black px-4 py-2.5 bg-[#00ffcc] text-black border-2 border-black shadow-[2px_2px_0px_#000] hover:bg-[#00ffd5] transition-all" style={{ borderRadius: 0 }}>
                        GO TO EVENT CREATOR
                      </button>
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {data.events.map(e => (
                      <div key={e.id} className="bg-[#0f1319] border border-[#2d3848] shadow-[4px_4px_0px_#000] relative flex flex-col" style={{ borderRadius: 0 }}>
                        {/* Mode tag top */}
                        <div className="bg-[#161c24] border-b border-[#1a222e] px-4 py-2 flex items-center justify-between">
                          <span className="text-[9px] text-[#5e6b7c] font-bold tracking-[0.2em] uppercase">// MODE:{e.mode}</span>
                          <span className={`text-[9px] font-bold tracking-widest px-2 py-0.5 border ${
                            e.status === 'PUBLISHED'
                              ? 'border-[rgba(63,185,80,0.4)] text-[#3fb950] bg-[rgba(63,185,80,0.08)]'
                              : 'border-[#1a222e] text-[#5e6b7c]'
                          }`} style={{ borderRadius: 0 }}>{e.status}</span>
                        </div>

                        <div className="p-4 flex-1">
                          <h3 className="font-black text-base text-white mb-2">{e.name}</h3>
                          <p className="text-xs text-[#8b99aa] line-clamp-2 mb-4">{e.description || 'No description provided.'}</p>
                          <div className="flex gap-4 text-xs text-[#5e6b7c]">
                            <span>Games: <strong className="text-[#00ffcc]">{e.gameCount}</strong></span>
                            <span>Sessions: <strong className="text-[#3fb950]">{e.sessionCount}</strong></span>
                          </div>
                        </div>

                        <div className="px-4 pb-4 pt-2 border-t border-[#1a222e] flex gap-2">
                          <button
                            onClick={() => handleLaunchSession(e.id)}
                            disabled={actionLoading || e.status !== 'PUBLISHED'}
                            className="flex-1 flex items-center justify-center gap-1.5 text-[10px] font-black px-3 py-2 bg-[#00ffcc] text-black border-2 border-black shadow-[2px_2px_0px_#000] hover:bg-[#00ffd5] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                            style={{ borderRadius: 0 }}>
                            <Play size={10} fill="currentColor" />
                            LAUNCH SESSION
                          </button>
                          <Link to={`/clubs/default/events/${e.id}/edit`}>
                            <button className="text-[10px] font-bold px-3 py-2 border border-[#2d3848] text-[#8b99aa] bg-[#161c24] hover:text-white hover:border-[#48566a] transition-all" style={{ borderRadius: 0 }}>
                              EDIT
                            </button>
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB: GAMES ─── */}
            {activeTab === 'games' && (
              <div className="flex flex-col gap-4">
                <GameLibrary
                  games={fullGames.length > 0 ? fullGames : (data?.games as any[] || [])}
                  isLoading={loading}
                  onRefresh={loadWorkspace}
                />
              </div>
            )}

            {/* ── TAB: STUDENTS (STUDENT ROSTER & AUTHORIZATION) ─── */}
            {activeTab === 'students' && (
              <div className="flex flex-col gap-4 font-mono">
                {/* Roster Controls & Search Header */}
                <div className="bg-[#0f1319] border border-[#1a222e] p-4 flex flex-wrap items-center justify-between gap-4 shadow-[3px_3px_0px_#000]" style={{ borderRadius: 0 }}>
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-[#00ffcc]/10 border border-[#00ffcc]/40 text-[#00ffcc]">
                      <Users size={20} />
                    </div>
                    <div>
                      <div className="text-sm font-black text-white uppercase tracking-wider">
                        STUDENT PARTICIPANT ROSTER & ACCESS CONTROL
                      </div>
                      <div className="text-[11px] text-[#8b99aa]">
                        Verify student credentials, track cumulative session scores, and grant game access.
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={studentSearchQuery}
                      onChange={(e) => setStudentSearchQuery(e.target.value)}
                      placeholder="Filter by Name, USN, or Email..."
                      className="px-3 py-2 bg-[#080b0f] border border-[#2d3848] text-xs text-white focus:outline-none focus:border-[#00ffcc] w-64"
                      style={{ borderRadius: 0 }}
                    />
                  </div>
                </div>

                {/* Roster Data Table */}
                {filteredRosterStudents.length === 0 ? (
                  <div className="bg-[#0f1319] border border-[#1a222e] p-12 text-center text-xs text-[#5e6b7c] shadow-[4px_4px_0px_#000]" style={{ borderRadius: 0 }}>
                    // NO STUDENT RECORDS FOUND
                  </div>
                ) : (
                  <div className="border border-[#1a222e] bg-[#0a0c10] overflow-x-auto shadow-[4px_4px_0px_#000]" style={{ borderRadius: 0 }}>
                    <table className="w-full text-left text-xs border-collapse font-mono">
                      <thead>
                        <tr className="bg-[#121822] text-[#8b99aa] border-b border-[#1b2432] uppercase text-[10px] tracking-wider">
                          <th className="p-3">Operative / Student</th>
                          <th className="p-3">USN / Identifier</th>
                          <th className="p-3">Email Address</th>
                          <th className="p-3 text-center">Sessions Joined</th>
                          <th className="p-3 text-right">Points Yield</th>
                          <th className="p-3 text-center">Authorization Status</th>
                          <th className="p-3 text-right">Session Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#16202c]">
                        {filteredRosterStudents.map((student, idx) => (
                          <tr key={student.userId || idx} className="hover:bg-[#0f151f] transition-colors">
                            <td className="p-3 font-bold text-white flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-[#00ffcc]" />
                              <span>{student.name}</span>
                            </td>
                            <td className="p-3 text-[#00ffcc] font-bold">{student.usn || 'N/A'}</td>
                            <td className="p-3 text-[#8b99aa]">{student.email}</td>
                            <td className="p-3 text-center text-zinc-300 font-bold">{student.sessionsCount || 1}</td>
                            <td className="p-3 text-right font-black text-[#00ffcc]">{student.totalScore || 0} PTS</td>
                            <td className="p-3 text-center">
                              <span className="px-2 py-0.5 text-[9px] font-black tracking-widest uppercase border bg-[#00ffcc]/10 text-[#00ffcc] border-[#00ffcc]/40">
                                AUTHORIZED
                              </span>
                            </td>
                            <td className="p-3 text-right">
                              {activeSessions.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(`${window.location.origin}/play/${activeSessions[0].roomCode}`);
                                    alert(`Direct player link copied for room ${activeSessions[0].roomCode}!`);
                                  }}
                                  className="px-2.5 py-1 text-[10px] font-black uppercase tracking-wider bg-[#162233] text-[#00ffcc] border border-[#00ffcc]/40 hover:bg-[#00ffcc] hover:text-black transition-all cursor-pointer"
                                  style={{ borderRadius: 0 }}
                                >
                                  INVITE // {activeSessions[0].roomCode}
                                </button>
                              ) : (
                                <span className="text-[10px] text-[#4a5568]">STANDBY</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* ── DELETE GAME CONFIRMATION MODAL ─── */}
      {gameToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs font-mono" role="dialog" aria-modal="true" aria-labelledby="delete-game-title">
          <div className="w-full max-w-md bg-[#0a0c10] border-2 border-[#f85149] shadow-[6px_6px_0px_#f85149] p-5 sm:p-6 flex flex-col gap-4 relative animate-in fade-in zoom-in-95 duration-150" style={{ borderRadius: 0 }}>
            <div className="flex items-center justify-between border-b border-[#2d3848] pb-3">
              <div className="flex items-center gap-2 text-[#f85149]">
                <AlertCircle size={18} />
                <span id="delete-game-title" className="text-xs font-black tracking-widest uppercase">// DANGER ZONE — CONFIRM DELETION</span>
              </div>
              <button
                onClick={() => { if (!deleteLoading) { setGameToDelete(null); setDeleteError(null); } }}
                disabled={deleteLoading}
                aria-label="Close dialog"
                className="term-touch-target min-w-[44px] min-h-[44px] text-[#5e6b7c] hover:text-white cursor-pointer disabled:opacity-40 term-focus-ring">
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-xs text-[#8b99aa]">You are about to permanently delete the game:</div>
              <div className="text-base font-black text-white p-2.5 bg-[#161c24] border border-[#2d3848] truncate">
                {gameToDelete.name}
              </div>
              <div className="text-[11px] text-[#f85149] leading-relaxed mt-1">
                This action is permanent and cannot be undone. All questions and game configurations will be permanently purged.
              </div>
              <div className="text-[10px] text-[#5e6b7c] mt-0.5">
                * Note: Only unplayed games with no recorded submissions, active sessions, or gameplay history may be deleted.
              </div>
            </div>

            {deleteError && (
              <div className="p-3 bg-red-950/70 border border-[#f85149] text-[#ff7b72] text-xs font-bold flex items-start gap-2">
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                <div className="break-words">{deleteError}</div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#1a222e]">
              <button
                type="button"
                onClick={() => { setGameToDelete(null); setDeleteError(null); }}
                disabled={deleteLoading}
                className="term-touch-target min-h-[44px] px-5 py-2 text-xs font-bold text-[#8b99aa] border border-[#2d3848] bg-[#161c24] hover:text-white hover:border-[#48566a] transition-all cursor-pointer disabled:opacity-40 term-focus-ring"
                style={{ borderRadius: 0 }}>
                CANCEL
              </button>
              <button
                type="button"
                onClick={() => handleDeleteGame(gameToDelete.id)}
                disabled={deleteLoading}
                className="term-touch-target min-h-[44px] px-5 py-2 text-xs font-black text-white bg-[#da3633] border-2 border-black shadow-[2px_2px_0px_#000] hover:bg-[#b62324] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 term-focus-ring"
                style={{ borderRadius: 0 }}>
                {deleteLoading ? (
                  <>
                    <RefreshCw size={12} className="animate-spin" />
                    <span>DELETING...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={12} />
                    <span>PERMANENTLY DELETE GAME</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── FIRST-LOGIN PASSWORD CHANGE MODAL ─── */}
      {(user?.mustChangePassword || data?.mustChangePassword) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md font-mono">
          <div className="w-full max-w-lg bg-[#0a0c10] border-2 border-[#00ffcc] shadow-[8px_8px_0px_#00ffcc] p-6 flex flex-col gap-5 relative animate-in fade-in zoom-in-95" style={{ borderRadius: 0 }}>
            {/* Header */}
            <div className="border-b border-[#1a222e] pb-3 flex items-center gap-3">
              <div className="w-8 h-8 bg-[#00ffcc] text-black font-black flex items-center justify-center shadow-[2px_2px_0px_#000]" style={{ borderRadius: 0 }}>
                <Lock size={16} />
              </div>
              <div>
                <div className="text-xs font-black text-[#00ffcc] tracking-widest uppercase">// SECURITY PROTOCOL: FIRST LOGIN</div>
                <div className="text-sm font-bold text-white">UPDATE TEMPORARY PASSWORD</div>
              </div>
            </div>

            <div className="text-xs text-[#8b99aa] leading-relaxed bg-[#0f1319] p-3 border border-[#2d3848]">
              A temporary initial password is currently active for this Game Master account.
              In accordance with TERMINAL security policy, you must configure a private password before accessing the Game Master workspace.
            </div>

            <form onSubmit={handlePasswordChange} className="flex flex-col gap-4">
              <div>
                <label className="text-[10px] font-bold text-[#5e6b7c] tracking-widest uppercase block mb-1.5">
                  Current Temporary Password:
                </label>
                <input
                  type="password"
                  value={pwCurrent}
                  onChange={(e) => setPwCurrent(e.target.value)}
                  required
                  placeholder="Enter temporary password"
                  className="w-full p-2.5 bg-[#0f1319] text-white border-2 border-[#2d3848] focus:border-[#00ffcc] outline-none text-xs font-mono"
                  style={{ borderRadius: 0 }}
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-[#5e6b7c] tracking-widest uppercase block mb-1.5">
                  New Secure Password (min 6 characters):
                </label>
                <input
                  type="password"
                  value={pwNew}
                  onChange={(e) => setPwNew(e.target.value)}
                  required
                  minLength={6}
                  placeholder="Enter new private password"
                  className="w-full p-2.5 bg-[#0f1319] text-white border-2 border-[#2d3848] focus:border-[#00ffcc] outline-none text-xs font-mono"
                  style={{ borderRadius: 0 }}
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-[#5e6b7c] tracking-widest uppercase block mb-1.5">
                  Confirm New Password:
                </label>
                <input
                  type="password"
                  value={pwConfirm}
                  onChange={(e) => setPwConfirm(e.target.value)}
                  required
                  minLength={6}
                  placeholder="Re-enter new private password"
                  className="w-full p-2.5 bg-[#0f1319] text-white border-2 border-[#2d3848] focus:border-[#00ffcc] outline-none text-xs font-mono"
                  style={{ borderRadius: 0 }}
                />
              </div>

              {pwError && (
                <div className="p-3 bg-red-950/70 border border-[#f85149] text-[#ff7b72] text-xs font-bold flex items-center gap-2">
                  <AlertCircle size={14} className="shrink-0" />
                  <span>{pwError}</span>
                </div>
              )}

              {pwSuccess && (
                <div className="p-3 bg-[rgba(63,185,80,0.15)] border border-[#3fb950] text-[#3fb950] text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 size={14} className="shrink-0" />
                  <span>{pwSuccess}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={pwLoading}
                className="w-full py-3 mt-1 bg-[#00ffcc] text-black font-black text-xs tracking-wider border-2 border-black shadow-[4px_4px_0px_#000] hover:bg-[#00ffd5] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                style={{ borderRadius: 0 }}>
                {pwLoading ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>UPDATING CREDENTIALS...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={14} />
                    <span>[ UPDATE PASSWORD & ACCESS WORKSPACE ]</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

    </AppShell>
  );
}
