import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/useAuth';
import { 
  Eye, 
  EyeOff, 
  AlertCircle, 
  CheckCircle2, 
  ArrowRight, 
  Lock, 
  Mail, 
  User, 
  Gamepad2, 
  Brain, 
  Trophy, 
  Users, 
  Zap, 
  Shield, 
  Info,
  X
} from 'lucide-react';
import api from '../lib/api';

// ─── Types ───────────────────────────────────────────────────────────────────
type PageMode = 'login' | 'register';
type RegisterType = 'student' | 'gm';

// ─── Error Formatting ────────────────────────────────────────────────────────
export function formatLoginErrorMessage(err: any): string {
  if (!err || !err.response) {
    return 'CONNECTION ERROR — Unable to reach the authentication server. Please check your network connection.';
  }

  const status: number = err.response.status;
  const serverError: string = err.response?.data?.error || '';
  const serverMsgLower = serverError.toLowerCase();

  if (serverMsgLower.includes('maintenance')) {
    return 'SYSTEM UNDER MAINTENANCE — Only administrators can log in.';
  }
  if (serverMsgLower.includes('blocked') || serverMsgLower.includes('suspended')) {
    return serverError;
  }
  if (status === 401) {
    return 'INVALID CREDENTIALS — Check your Operator ID and passphrase.';
  }
  if (status === 429) {
    return 'RATE LIMIT EXCEEDED — Too many login attempts. Please wait before retrying.';
  }
  if (status >= 500) {
    return 'SERVICE UNAVAILABLE — An internal server error occurred. Please try again later.';
  }
  return serverError.trim() ? serverError : 'AUTHORIZATION FAILED — Check your Operator ID and passphrase.';
}

export default function LoginPage() {
  const { user, login, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as any)?.from?.pathname;

  const [mode, setMode] = useState<PageMode>('login');
  const [registerType, setRegisterType] = useState<RegisterType>('student');

  // If already authenticated and verified by server, redirect to appropriate role workspace
  React.useEffect(() => {
    if (!isLoading && user) {
      // Determine if fromPath is a safe internal path
      const isSafeFromPath =
        typeof fromPath === 'string' &&
        fromPath.startsWith('/') &&
        !fromPath.startsWith('//') &&
        fromPath !== '/login' &&
        fromPath !== '/register';

      if (isSafeFromPath) {
        const isAdmin = user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';
        const isPlayer = user.role === 'PLAYER';

        if (fromPath.startsWith('/admin') && !isAdmin) {
          navigate(user.role === 'GAME_MASTER' ? '/gm' : '/terminal', { replace: true });
          return;
        }
        if ((fromPath.startsWith('/gm') || fromPath.startsWith('/clubs')) && isPlayer) {
          navigate('/terminal', { replace: true });
          return;
        }
        navigate(fromPath, { replace: true });
        return;
      }

      if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') {
        navigate('/admin', { replace: true });
      } else if (user.role === 'GAME_MASTER') {
        navigate('/gm', { replace: true });
      } else {
        navigate('/terminal', { replace: true });
      }
    }
  }, [user, isLoading, navigate, fromPath]);

  // ── Login state ────────────────────────────────────────────────────────────
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // ── Student registration state ─────────────────────────────────────────────
  const [studentForm, setStudentForm] = useState({
    name: '',
    username: '',
    usn: '',
    email: '',
    branch: 'CSE',
    section: 'A',
    password: '',
    confirmPassword: '',
  });

  // ── GM registration state ──────────────────────────────────────────────────
  const [gmForm, setGmForm] = useState({
    name: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: '',
  });

  // ── UI states ──────────────────────────────────────────────────────────────
  const [error, setError] = useState('');
  const [successNotice, setSuccessNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);

  function clearMessages() {
    setError('');
    setSuccessNotice('');
  }

  function switchMode(m: PageMode) {
    clearMessages();
    setShowPassword(false);
    setMode(m);
  }

  // ─── Handlers ──────────────────────────────────────────────────────────────
  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    clearMessages();

    if (!loginIdentifier.trim()) {
      setError('Operator ID is required.');
      return;
    }
    if (!loginPassword) {
      setError('Passphrase is required.');
      return;
    }

    setLoading(true);
    try {
      await login(loginIdentifier, loginPassword);

      const stored = localStorage.getItem('terminal_user');
      const u = stored ? JSON.parse(stored) : null;
      const role: string = u?.role ?? '';

      if (role === 'ADMIN' || role === 'SUPER_ADMIN') {
        navigate('/admin');
      } else if (role === 'GAME_MASTER') {
        navigate('/gm');
      } else {
        navigate('/terminal');
      }
    } catch (err: any) {
      setError(formatLoginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleStudentRegister(e: React.FormEvent) {
    e.preventDefault();
    clearMessages();

    if (!studentForm.name.trim() || !studentForm.usn.trim() || !studentForm.email.trim()) {
      setError('All fields are required.');
      return;
    }
    if (studentForm.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (studentForm.password !== studentForm.confirmPassword) {
      setError('Passphrases do not match.');
      return;
    }

    setLoading(true);
    try {
      const cleanUsername = studentForm.username.trim()
        ? studentForm.username.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '')
        : studentForm.name.trim().toLowerCase().split(' ')[0].replace(/[^a-z0-9_-]/g, '');

      await api.post('/auth/register', {
        name: studentForm.name.trim(),
        username: cleanUsername,
        usn: studentForm.usn.trim().toUpperCase(),
        email: studentForm.email.trim(),
        branch: studentForm.branch,
        section: studentForm.section,
        password: studentForm.password,
      });

      // Automatically sign in upon registration
      await login(studentForm.usn.trim().toUpperCase(), studentForm.password);
      navigate('/terminal');
    } catch (err: any) {
      const msg = err.response?.data?.error || 'Registration failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleGmRegister(e: React.FormEvent) {
    e.preventDefault();
    clearMessages();

    if (!gmForm.name.trim() || !gmForm.email.trim() || !gmForm.phoneNumber.trim()) {
      setError('All fields are required.');
      return;
    }
    if (gmForm.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (gmForm.password !== gmForm.confirmPassword) {
      setError('Passphrases do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/register-gm', {
        name: gmForm.name.trim(),
        email: gmForm.email.trim(),
        phoneNumber: gmForm.phoneNumber.trim(),
        password: gmForm.password,
      });

      setSuccessNotice(
        res.data.message || 'Game Master application submitted! Your account is pending Administrator approval.'
      );
      setGmForm({ name: '', email: '', phoneNumber: '', password: '', confirmPassword: '' });
      setMode('login');
    } catch (err: any) {
      const msg = err.response?.data?.error || 'Game Master registration failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }



  return (
    <div className="min-h-screen w-full bg-[#07090d] text-[#e6edf3] overflow-x-clip font-mono selection:bg-[#00ffcc] selection:text-[#050608] flex flex-col">
      {/* Top Navigation */}
      <header className="w-full border-b border-[#1b2432] bg-[#0a0d13] px-4 sm:px-8 h-14 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="flex items-center gap-2.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00ffcc]"
        >
          <span className="w-7 h-7 bg-[#00ffcc] text-[#050608] border border-black shadow-[2px_2px_0px_#000] flex items-center justify-center font-mono font-bold text-xs">
            &gt;_
          </span>
          <span className="text-base font-bold tracking-wider text-white uppercase">
            TERMINAL
          </span>
        </button>
        <div className="flex items-center gap-2 text-xs text-[#8b99aa]">
          <span className="w-2 h-2 rounded-full bg-[#00ffcc]" />
          <span>ARENA ONLINE</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-10 lg:py-16 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left: Game Arena Pitch */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-[#0d1118] border border-[#1e2a38] text-xs text-[#00ffcc]">
                <span>&gt;_</span>
                <span>COMPETITIVE CODING ARENA</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
                TERMINAL
              </h1>
              <p className="text-sm text-[#8b99aa] leading-relaxed max-w-md">
                Play live debugging duels, network routing battles, and squad mystery missions in real time.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 max-w-md text-xs">
              <div className="bg-[#0d1118] border border-[#1e2a38] p-3">
                <div className="flex items-center gap-2 text-[#00ffcc] font-semibold mb-1">
                  <Gamepad2 className="w-4 h-4 shrink-0" />
                  <span>PLAY MODES</span>
                </div>
                <p className="text-[#8b99aa] leading-snug">Bug Hunt, Witness, Logic Heist, Signal Router</p>
              </div>
              <div className="bg-[#0d1118] border border-[#1e2a38] p-3">
                <div className="flex items-center gap-2 text-[#fcee0a] font-semibold mb-1">
                  <Trophy className="w-4 h-4 shrink-0" />
                  <span>LIVE RANKINGS</span>
                </div>
                <p className="text-[#8b99aa] leading-snug">Real-time scoreboards, streaks, and squad play</p>
              </div>
            </div>
          </div>

          {/* Right: Terminal Auth Console */}
          <div className="lg:col-span-6 flex justify-center lg:justify-end">
            <div className="relative w-full max-w-[440px] bg-[#0d1118] border border-[#283446] shadow-[5px_5px_0px_#000] p-6 sm:p-7">
              <div className="absolute -top-px -left-px w-3 h-3 border-t-2 border-l-2 border-[#00ffcc] pointer-events-none" />
              <div className="absolute -bottom-px -right-px w-3 h-3 border-b-2 border-r-2 border-[#00ffcc] pointer-events-none" />

              {/* Mode Tabs */}
              <div className="grid grid-cols-2 gap-1 bg-[#07090d] p-1 border border-[#1e2a38]">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2 min-h-[40px] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-[#00ffcc] text-[#050608]'
                      : 'text-[#8b99aa] hover:text-white'
                  }`}
                >
                  LOGIN
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`py-2 min-h-[40px] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    mode === 'register'
                      ? 'bg-[#00ffcc] text-[#050608]'
                      : 'text-[#8b99aa] hover:text-white'
                  }`}
                >
                  REGISTER
                </button>
              </div>

              {/* Status Notice Alerts */}
              {error && (
                <div className="mt-4 p-3 bg-[#ff3366]/10 border border-[#ff3366]/40 text-[#ff8fa6] text-xs rounded-md flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#ff3366]" />
                  <div className="leading-relaxed">{error}</div>
                </div>
              )}
              {successNotice && (
                <div className="mt-4 p-3 bg-[#00ffcc]/10 border border-[#00ffcc]/40 text-[#00ffcc] text-xs rounded-md flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#00ffcc]" />
                  <div className="leading-relaxed">{successNotice}</div>
                </div>
              )}

              {/* LOGIN MODE */}
              {mode === 'login' && (
                <form onSubmit={handleLogin} className="mt-5 space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold text-white">
                      Sign in to your account
                    </h2>
                    <p className="text-xs text-[#8b99aa] mt-1">
                      Use your email, student USN, or username.
                    </p>
                  </div>

                  {/* Operator ID Field */}
                  <div className="space-y-1.5">
                    <label htmlFor="login-id" className="block text-xs font-medium text-[#cbd5e1]">
                      Email, USN, or username
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#6c7a8d]">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        id="login-id"
                        name="username"
                        type="text"
                        autoComplete="username"
                        value={loginIdentifier}
                        onChange={(e) => setLoginIdentifier(e.target.value)}
                        placeholder="you@campus.edu or 1MS21CS001"
                        required
                        className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white placeholder-[#5e6b7c] text-sm pl-10 pr-3 py-2.5 rounded-md transition-colors"
                      />
                    </div>
                  </div>

                  {/* Passphrase Field */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label htmlFor="login-pass" className="block text-xs font-medium text-[#cbd5e1]">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowForgotModal(true)}
                        className="text-xs text-[#8b99aa] hover:text-[#00ffcc] transition-colors cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#6c7a8d]">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        id="login-pass"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        required
                        className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white placeholder-[#5e6b7c] text-sm pl-10 pr-10 py-2.5 rounded-md transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#6c7a8d] hover:text-white transition-colors cursor-pointer"
                        tabIndex={-1}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Primary Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full mt-2 bg-[#00ffcc] hover:bg-[#20ffd4] active:translate-x-[1px] active:translate-y-[1px] text-[#050608] border border-black shadow-[3px_3px_0px_#000] font-bold text-xs uppercase tracking-wider py-3 px-4 flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <span>&gt; {loading ? 'AUTHENTICATING...' : 'ENTER ARENA'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}

              {/* REGISTER MODE */}
              {mode === 'register' && (
                <div className="mt-5 space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold text-white">
                      Create an account
                    </h2>
                    <p className="text-xs text-[#8b99aa] mt-1">
                      Choose your role to get started.
                    </p>
                  </div>

                  {/* Sub-Type Selector */}
                  <div className="grid grid-cols-2 gap-1 bg-[#0a0c10] p-1 border border-[#1d2430] rounded-md">
                    <button
                      type="button"
                      onClick={() => { clearMessages(); setRegisterType('student'); }}
                      className={`py-1.5 text-xs font-medium transition-colors rounded-sm cursor-pointer ${
                        registerType === 'student'
                          ? 'bg-[#00ffcc] text-[#050608] font-semibold'
                          : 'text-[#8b99aa] hover:text-white'
                      }`}
                    >
                      Student
                    </button>
                    <button
                      type="button"
                      onClick={() => { clearMessages(); setRegisterType('gm'); }}
                      className={`py-1.5 text-xs font-medium transition-colors rounded-sm cursor-pointer ${
                        registerType === 'gm'
                          ? 'bg-[#00ffcc] text-[#050608] font-semibold'
                          : 'text-[#8b99aa] hover:text-white'
                      }`}
                    >
                      Game Master
                    </button>
                  </div>

                  {/* Student Form */}
                  {registerType === 'student' && (
                    <form onSubmit={handleStudentRegister} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-[#cbd5e1]">Full name</label>
                          <input
                            type="text"
                            value={studentForm.name}
                            onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                            placeholder="Alex Chen"
                            required
                            className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white text-sm px-3 py-2 rounded-md"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-[#cbd5e1]">Username</label>
                          <input
                            type="text"
                            value={studentForm.username}
                            onChange={(e) => setStudentForm({ ...studentForm, username: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') })}
                            placeholder="alex"
                            className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white font-mono text-sm px-3 py-2 rounded-md lowercase"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-[#cbd5e1]">USN / Roll no</label>
                          <input
                            type="text"
                            value={studentForm.usn}
                            onChange={(e) => setStudentForm({ ...studentForm, usn: e.target.value.toUpperCase() })}
                            placeholder="1MS21CS001"
                            required
                            className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white font-mono text-sm px-3 py-2 rounded-md uppercase"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-[#cbd5e1]">Email</label>
                          <input
                            type="email"
                            value={studentForm.email}
                            onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                            placeholder="student@campus.edu"
                            required
                            className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white text-sm px-3 py-2 rounded-md"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-[#cbd5e1]">Branch</label>
                          <input
                            type="text"
                            value={studentForm.branch}
                            onChange={(e) => setStudentForm({ ...studentForm, branch: e.target.value })}
                            placeholder="CSE"
                            required
                            className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white text-sm px-3 py-2 rounded-md"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-[#cbd5e1]">Section</label>
                          <input
                            type="text"
                            value={studentForm.section}
                            onChange={(e) => setStudentForm({ ...studentForm, section: e.target.value })}
                            placeholder="A"
                            required
                            className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white text-sm px-3 py-2 rounded-md"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-[#cbd5e1]">Password</label>
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={studentForm.password}
                            onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })}
                            placeholder="Min 6 characters"
                            required
                            className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white text-sm px-3 py-2 rounded-md"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-[#cbd5e1]">Confirm password</label>
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={studentForm.confirmPassword}
                            onChange={(e) => setStudentForm({ ...studentForm, confirmPassword: e.target.value })}
                            placeholder="Repeat password"
                            required
                            className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white text-sm px-3 py-2 rounded-md"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full mt-2 bg-[#00ffcc] hover:bg-[#20ffd4] text-[#050608] font-semibold text-sm py-2.5 px-4 rounded-md flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <span>{loading ? 'Creating account...' : 'Create student account'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </form>
                  )}

                  {/* Game Master Form */}
                  {registerType === 'gm' && (
                    <form onSubmit={handleGmRegister} className="space-y-3">
                      <div className="p-3 bg-[#141922] border border-[#252e3d] text-[#8b99aa] text-xs rounded-md leading-relaxed flex items-start gap-2">
                        <Info className="w-4 h-4 text-[#00ffcc] shrink-0 mt-0.5" />
                        <span>Game Master accounts require administrator approval before hosting sessions.</span>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-medium text-[#cbd5e1]">Full name</label>
                        <input
                          type="text"
                          value={gmForm.name}
                          onChange={(e) => setGmForm({ ...gmForm, name: e.target.value })}
                          placeholder="Prof. or Event Lead"
                          required
                          className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white text-sm px-3 py-2 rounded-md"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-[#cbd5e1]">Email</label>
                          <input
                            type="email"
                            value={gmForm.email}
                            onChange={(e) => setGmForm({ ...gmForm, email: e.target.value })}
                            placeholder="lead@club.org"
                            required
                            className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white text-sm px-3 py-2 rounded-md"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-[#cbd5e1]">Phone number</label>
                          <input
                            type="tel"
                            value={gmForm.phoneNumber}
                            onChange={(e) => setGmForm({ ...gmForm, phoneNumber: e.target.value })}
                            placeholder="+91 98765 43210"
                            required
                            className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white text-sm px-3 py-2 rounded-md"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-[#cbd5e1]">Password</label>
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={gmForm.password}
                            onChange={(e) => setGmForm({ ...gmForm, password: e.target.value })}
                            placeholder="Min 6 characters"
                            required
                            className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white text-sm px-3 py-2 rounded-md"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="block text-xs font-medium text-[#cbd5e1]">Confirm password</label>
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={gmForm.confirmPassword}
                            onChange={(e) => setGmForm({ ...gmForm, confirmPassword: e.target.value })}
                            placeholder="Repeat password"
                            required
                            className="w-full bg-[#0a0c10] border border-[#252e3d] focus:border-[#00ffcc] focus:outline-hidden text-white text-sm px-3 py-2 rounded-md"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full mt-2 bg-[#00ffcc] hover:bg-[#20ffd4] text-[#050608] font-semibold text-sm py-2.5 px-4 rounded-md flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <span>{loading ? 'Submitting...' : 'Submit Game Master request'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#11151c] border border-[#252e3d] p-6 max-w-md w-full rounded-lg">
            <div className="flex items-center justify-between pb-3 border-b border-[#1d2430]">
              <span className="text-sm font-semibold text-white">
                Password recovery
              </span>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="text-[#8b99aa] hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs text-[#8b99aa] leading-relaxed">
              <p>
                Account passwords are managed by your campus and club administrators.
              </p>
              <div className="p-3 bg-[#0a0c10] border border-[#1d2430] rounded-md space-y-1">
                <div className="text-white font-medium">Students</div>
                <div>Contact your Club Lead or Event Coordinator to reset your password.</div>
              </div>
              <div className="p-3 bg-[#0a0c10] border border-[#1d2430] rounded-md space-y-1">
                <div className="text-white font-medium">Game Masters and Admins</div>
                <div>Contact the Root Administrator for a password reset.</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowForgotModal(false)}
              className="mt-5 w-full bg-[#00ffcc] hover:bg-[#20ffd4] text-[#050608] font-semibold text-sm py-2.5 rounded-md cursor-pointer transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
