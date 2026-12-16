import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { alertsApi } from '../api/endpoints';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [unreadAlerts, setUnreadAlerts] = useState(0);

  const refreshUnreadAlerts = useCallback(async () => {
    if (!isAuthenticated) {
      setUnreadAlerts(0);
      return;
    }
    try {
      const res = await alertsApi.list({ isRead: 'false', limit: 1 });
      setUnreadAlerts(res.data.data.unreadCount || 0);
    } catch {
      // Ignore background fetch error
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshUnreadAlerts();
  }, [refreshUnreadAlerts]);

  useEffect(() => {
    if (!isAuthenticated || !token) {
      setSocket((prev) => {
        if (prev) prev.disconnect();
        return null;
      });
      setConnected(false);
      return undefined;
    }

    const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    const client = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    client.on('connect', () => setConnected(true));
    client.on('disconnect', () => setConnected(false));
    client.on('alert:new', ({ alert }) => {
      setUnreadAlerts((c) => c + 1);
      if (alert) {
        const toastType = alert.severity === 'critical' ? 'error' : alert.severity === 'info' ? 'info' : 'warning';
        showToast(alert.title, toastType);
      }
    });

    setSocket(client);
    return () => {
      client.disconnect();
    };
  }, [isAuthenticated, token, showToast]);

  const joinProject = useCallback(
    (projectId) => {
      if (socket && projectId) {
        socket.emit('project:join', { projectId });
      }
    },
    [socket]
  );

  const leaveProject = useCallback(
    (projectId) => {
      if (socket && projectId) {
        socket.emit('project:leave', { projectId });
      }
    },
    [socket]
  );

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        unreadAlerts,
        setUnreadAlerts,
        refreshUnreadAlerts,
        joinProject,
        leaveProject,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);
