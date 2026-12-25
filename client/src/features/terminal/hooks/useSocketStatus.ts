import { useState, useEffect } from 'react';
import { connectSocket, getSocket } from '../../../lib/socket';

export type ConnectionStatus = 'online' | 'offline' | 'reconnecting' | 'degraded';

export function useSocketStatus(): ConnectionStatus {
  const [status, setStatus] = useState<ConnectionStatus>(() => {
    try {
      const s = getSocket();
      return s.connected ? 'online' : 'reconnecting';
    } catch {
      return 'offline';
    }
  });

  useEffect(() => {
    let socket: ReturnType<typeof getSocket>;
    try {
      socket = connectSocket();
      if (socket.connected) {
        setStatus('online');
      }
    } catch {
      return;
    }

    const onConnect = () => setStatus('online');
    const onDisconnect = () => setStatus('offline');
    const onReconnecting = () => setStatus('reconnecting');
    const onReconnectFailed = () => setStatus('offline');
    const onReconnect = () => setStatus('online');

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect_attempt', onReconnecting);
    socket.io.on('reconnect_failed', onReconnectFailed);
    socket.io.on('reconnect', onReconnect);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect_attempt', onReconnecting);
      socket.io.off('reconnect_failed', onReconnectFailed);
      socket.io.off('reconnect', onReconnect);
    };
  }, []);

  return status;
}
