import { io, Socket } from 'socket.io-client';

/**
 * Resolves the Socket.IO server URL:
 * Prioritizes VITE_SOCKET_URL, falls back to VITE_API_URL (with trailing slash and /api stripped),
 * and defaults to local dev server (http://localhost:3001).
 */
export function resolveSocketUrl(rawSocketUrl?: string, rawApiUrl?: string): string {
  const chosen = (rawSocketUrl && rawSocketUrl.trim()) || (rawApiUrl && rawApiUrl.trim()) || 'http://localhost:3001';
  return chosen.replace(/\/+$/, '').replace(/\/api$/, '');
}

export const SOCKET_URL = resolveSocketUrl(import.meta.env.VITE_SOCKET_URL, import.meta.env.VITE_API_URL);

let socket: Socket | null = null;

export function getSocket(): Socket {
  const token = (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('terminal_token') : null)
    || (typeof localStorage !== 'undefined' ? localStorage.getItem('terminal_token') || localStorage.getItem('token') : null);
  if (!socket || !socket.connected) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      transports: ['websocket', 'polling'],
      auth: { token },
    });
  } else if (socket.auth && (socket.auth as any).token !== token) {
    (socket.auth as any).token = token;
  }
  return socket;
}

export function connectSocket(): Socket {
  const s = getSocket();
  if (!s.connected) s.connect();
  return s;
}

export function disconnectSocket(): void {
  if (socket?.connected) {
    socket.disconnect();
  }
  socket = null;
}

export default getSocket;
