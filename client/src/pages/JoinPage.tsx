import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Terminal, ArrowRight, Shield } from 'lucide-react';

export default function JoinPage() {
  const { sessionCode } = useParams<{ sessionCode?: string }>();
  const [roomCode, setRoomCode] = useState((sessionCode || '').toUpperCase());
  const navigate = useNavigate();

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = roomCode.trim().toUpperCase();
    if (clean) {
      navigate(`/play/${clean}`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[#07090d] text-[#e6edf3] font-mono">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-2.5 mb-8 justify-center">
          <div className="w-8 h-8 bg-[#00ffcc] border border-black shadow-[2px_2px_0px_#000] flex items-center justify-center">
            <Terminal size={16} className="text-[#050608]" />
          </div>
          <span className="font-bold text-xl tracking-wider text-white uppercase">TERMINAL</span>
        </div>

        <div className="relative bg-[#0d1118] border border-[#283446] shadow-[4px_4px_0px_#000] overflow-hidden">
          <div className="absolute -top-px -left-px w-3 h-3 border-t-2 border-l-2 border-[#00ffcc] pointer-events-none" />
          <div className="absolute -bottom-px -right-px w-3 h-3 border-b-2 border-r-2 border-[#00ffcc] pointer-events-none" />

          <div className="px-5 py-3 border-b border-[#1e2a38] flex items-center gap-2 bg-[#0a0d13]">
            <Shield size={14} className="text-[#00ffcc]" />
            <span className="text-xs text-white font-semibold uppercase tracking-wider">
              Join game room
            </span>
          </div>

          <form onSubmit={handleJoin} className="p-6 flex flex-col gap-5">
            <div>
              <label htmlFor="join-room-code" className="block text-xs font-semibold text-[#8b99aa] uppercase tracking-wider mb-2">
                &gt; Room code
              </label>
              <input
                id="join-room-code"
                type="text"
                value={roomCode}
                onChange={e => setRoomCode(e.target.value.toUpperCase())}
                placeholder="WITNZ"
                maxLength={8}
                required
                autoFocus
                className="w-full bg-[#07090d] border border-[#283446] focus:border-[#00ffcc] px-4 py-3 font-mono text-2xl sm:text-3xl tracking-widest text-center text-[#00ffcc] uppercase outline-none transition-colors min-h-[52px]"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] py-2.5 px-4 bg-[#00ffcc] hover:bg-[#20ffd4] active:translate-x-[1px] active:translate-y-[1px] text-[#050608] border border-black shadow-[3px_3px_0px_#000] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>&gt; Enter arena</span>
              <ArrowRight size={15} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
