import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { connectSocket } from '../lib/socket';
import type { SessionStatePayload, Team } from '../types';
import { Users, Radio, UserCircle, Wifi, WifiOff, Shield, ChevronRight } from 'lucide-react';
import api from '../lib/api';


export default function LobbyPage() {
  const { sessionCode } = useParams<{ sessionCode: string }>();
  const navigate = useNavigate();
  const [state, setState] = useState<SessionStatePayload | null>(null);
  const [players, setPlayers] = useState<Array<{ id: string; displayName: string; teamId?: string }>>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [connected, setConnected] = useState(false);
  const [playerCount, setPlayerCount] = useState(0);
  const [broadcasts, setBroadcasts] = useState<Array<{ message: string; id: string }>>([]);
  const [tick, setTick] = useState(0);
  const socketRef = useRef<ReturnType<typeof connectSocket> | null>(null);

  const user = (() => {
    try {
      const raw = (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('terminal_user') : null)
        || (typeof localStorage !== 'undefined' ? localStorage.getItem('terminal_user') : null);
      return JSON.parse(raw || 'null');
    } catch {
      return null;
    }
  })();
  const [player] = useState(() => {
    try {
      const raw = (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('terminal_player') : null)
        || (typeof localStorage !== 'undefined' ? localStorage.getItem('terminal_player') : null);
      return JSON.parse(raw || 'null') || user;
    } catch {
      return user;
    }
  });
  const code = sessionCode?.toUpperCase() || '';

  // Blinking cursor tick
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 600);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!player) { navigate('/login'); return; }

    let socketSetup = false;

    const socket = connectSocket();
    socketRef.current = socket;

    const setupSocketListeners = () => {
      if (socketSetup) return;
      socketSetup = true;

      socket.on('connect', () => {
        setConnected(true);
        socket.emit('player:join', { roomCode: code });
      });
      socket.on('disconnect', () => setConnected(false));

      // If already connected when we get here, join immediately
      if (socket.connected) {
        setConnected(true);
        socket.emit('player:join', { roomCode: code });
      }
    };

    // Register in DB first, then set up socket — mirrors BattleLobby flow
    api.post('/sessions/join', { roomCode: code })
      .then(() => {
        setupSocketListeners();
      })
      .catch((err: any) => {
        const msg = err?.response?.data?.error || 'Failed to join session.';
        // Still attempt socket setup so the page isn't completely dead,
        // but the player:join socket event will produce a server-side error.
        console.error('[LobbyPage] /sessions/join failed:', msg);
        setupSocketListeners();
      });

    const onStateUpdate = (data: SessionStatePayload) => {
      setState(data);
      setPlayerCount(data.playerCount);
      const status = data.session?.status;
      if (status && status !== 'LOBBY' && status !== 'STARTING') {
        navigate(`/play/${code}`);
      }
    };

    socket.on('session:state', onStateUpdate);
    socket.on('session_state_update', onStateUpdate);

    socket.on('player:joined', (data: { player: any; playerCount: number; teamCount: number }) => {
      setPlayers(p => {
        if (p.find(x => x.id === data.player.id)) return p;
        return [...p, data.player];
      });
      setPlayerCount(data.playerCount);
    });

    socket.on('player:left', (data: { playerId: string }) => {
      setPlayers(p => p.filter(x => x.id !== data.playerId));
      setPlayerCount(c => Math.max(0, c - 1));
    });

    socket.on('player:removed', (data: { message?: string; playerId?: string }) => {
      if (data.message) { alert(data.message); navigate('/join'); }
    });

    socket.on('game:started', () => navigate(`/play/${code}`));
    socket.on('challenge:started', () => navigate(`/play/${code}`));

    socket.on('broadcast:created', (data: { id: string; message: string }) => {
      setBroadcasts(b => [data, ...b].slice(0, 5));
    });

    socket.on('team:created', (team: Team) => {
      setTeams(t => [...t, team]);
    });

    // Initial state load — uses the same SessionStatePayload shape as socket updates
    api.get(`/sessions/${code}`).then(res => {
      onStateUpdate(res.data as SessionStatePayload);
    }).catch(() => {/* session may 404 if code is wrong; socket will handle it */});

    return () => {
      socket.off('connect'); socket.off('disconnect');
      socket.off('session:state'); socket.off('session_state_update');
      socket.off('player:joined'); socket.off('player:left');
      socket.off('player:removed'); socket.off('game:started');
      socket.off('challenge:started');
      socket.off('broadcast:created'); socket.off('team:created');
    };
  }, [code, navigate, player]);

  const gameName = state?.game.name || '...';
  const teamsEnabled = state?.game.teamsEnabled;
  const playerTeam = teams.find(t => t.id === player?.teamId);
  const cursor = tick % 2 === 0 ? '█' : ' ';

  return (
    <div className="min-h-screen bg-[#0a0c10] text-[#e6edf3] font-sans flex flex-col">
      {/* Top Navbar */}
      <nav className="w-full bg-[#0d1016] border-b border-[#1d2430] px-4 sm:px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-[#141922] border border-[#252e3d] flex items-center justify-center">
            <span className="text-[#00ffcc] font-semibold text-xs font-mono">&gt;_</span>
          </div>
          <span className="text-white font-semibold tracking-tight text-sm font-mono">Terminal</span>
          <span className="text-[#6c7a8d] text-xs hidden sm:inline">Lobby</span>
        </div>

        <div className="flex items-center gap-2.5">
          <div className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md border ${
            connected
              ? 'border-[#3fb950]/40 text-[#3fb950] bg-[#3fb950]/10'
              : 'border-[#fcee0a]/40 text-[#fcee0a] bg-[#fcee0a]/10'
          }`}>
            {connected ? <Wifi size={12} /> : <WifiOff size={12} />}
            <span>{connected ? 'Online' : 'Reconnecting'}</span>
          </div>

          <div className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md border border-[#252e3d] bg-[#141922]">
            <span className="text-[#8b99aa]">Room</span>
            <span className="text-[#00ffcc] font-mono font-semibold tabular-nums">{code}</span>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="flex-1 w-full max-w-3xl mx-auto px-4 py-8 flex flex-col gap-5">

        {/* Broadcasts */}
        {broadcasts.length > 0 && (
          <div className="space-y-2">
            {broadcasts.map(b => (
              <div key={b.id} className="bg-[#fcee0a]/10 border border-[#fcee0a]/40 rounded-lg p-3.5 flex items-start gap-3">
                <Radio size={15} className="text-[#fcee0a] shrink-0 mt-0.5" />
                <p className="text-[#e6edf3] font-medium text-sm">{b.message}</p>
              </div>
            ))}
          </div>
        )}

        {/* Main Lobby Panel */}
        <div className="bg-[#11151c] border border-[#232a36] rounded-lg p-6 sm:p-8 text-center">
          <div className="text-xs text-[#8b99aa] mb-1">Session</div>
          <h1 className="font-semibold text-2xl sm:text-3xl tracking-tight text-white mb-6 break-words">
            {gameName}
          </h1>

          {/* Room code display */}
          <div className="inline-flex flex-col items-center gap-1.5 mb-6">
            <span className="text-xs text-[#8b99aa]">Room code</span>
            <div className="bg-[#0a0c10] border border-[#252e3d] rounded-md px-6 py-3">
              <span className="font-mono font-semibold text-3xl text-[#00ffcc] tracking-[0.25em] tabular-nums">{code}</span>
            </div>
          </div>

          {/* Player count metric */}
          <div className="flex items-center justify-center gap-3 mb-6 bg-[#0a0c10] border border-[#1d2430] rounded-md px-5 py-2.5 mx-auto w-fit">
            <Users size={16} className="text-[#8b99aa]" />
            <span className="font-mono font-semibold text-2xl text-white tabular-nums">{playerCount}</span>
            <span className="text-xs text-[#8b99aa]">players joined</span>
          </div>

          {/* Player identity card */}
          <div className="bg-[#0a0c10] border border-[#1d2430] rounded-md p-3.5 mb-5 text-left flex items-center gap-3 mx-auto max-w-sm">
            <div className="w-9 h-9 rounded-md bg-[#141922] border border-[#252e3d] flex items-center justify-center shrink-0">
              <UserCircle size={18} className="text-[#00ffcc]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-mono font-medium text-sm text-white truncate">
                {player?.displayName}
              </p>
              {teamsEnabled ? (
                playerTeam ? (
                  <p className="text-xs mt-0.5 text-[#8b99aa]">
                    Squad: <strong style={{ color: playerTeam.color }}>{playerTeam.name}</strong>
                  </p>
                ) : (
                  <p className="text-xs text-[#8b99aa] mt-0.5">Waiting for squad assignment</p>
                )
              ) : (
                <p className="text-xs text-[#8b99aa] mt-0.5">Solo mode</p>
              )}
            </div>
            <span className="text-xs text-[#3fb950] font-medium shrink-0">Ready</span>
          </div>

          {/* Waiting signal */}
          <div className="flex items-center justify-center gap-2 text-[#8b99aa] text-xs">
            <span>Waiting for host to start</span>
            <span className="text-[#00ffcc] font-mono w-3 text-left">{cursor}</span>
          </div>
        </div>

        {/* Connected Players Grid */}
        {players.length > 0 && (
          <div className="bg-[#11151c] border border-[#232a36] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#1d2430] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield size={13} className="text-[#8b99aa]" />
                <span className="text-xs font-medium text-[#cbd5e1]">Connected players</span>
              </div>
              <span className="text-xs font-mono text-[#3fb950] tabular-nums">{players.length} online</span>
            </div>
            <div className="p-4">
              <div className="flex flex-wrap gap-2">
                {players.slice(0, 32).map(p => (
                  <div
                    key={p.id}
                    className={`px-2.5 py-1 text-xs rounded-md border flex items-center gap-1.5 ${
                      p.id === player?.id
                        ? 'border-[#00ffcc]/50 text-[#00ffcc] bg-[#00ffcc]/8'
                        : 'border-[#232a36] text-[#8b99aa] bg-[#0a0c10]'
                    }`}
                  >
                    <span className="font-mono">{p.displayName}</span>
                    {p.id === player?.id && <span className="text-[11px] opacity-75">(you)</span>}
                  </div>
                ))}
                {playerCount > 32 && (
                  <div className="px-2.5 py-1 text-xs text-[#6c7a8d] border border-[#232a36] rounded-md">
                    +{playerCount - 32} more
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
