import React, { createContext, useContext, useEffect, useState } from 'react';
import io from 'socket.io-client';
import { WS_URL } from '../services/api';

const SocketContext = createContext();

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    console.warn('useSocket doit être utilisé dans SocketProvider');
    return { socket: null, isConnected: false };
  }
  return context;
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [token, setToken] = useState(() => localStorage.getItem('token'));

  useEffect(() => {
    const refreshToken = () => setToken(localStorage.getItem('token'));
    window.addEventListener('auth-state-changed', refreshToken);
    window.addEventListener('storage', refreshToken);
    return () => {
      window.removeEventListener('auth-state-changed', refreshToken);
      window.removeEventListener('storage', refreshToken);
    };
  }, []);

  useEffect(() => {
    if (!token) {
      setSocket(null);
      setIsConnected(false);
      return undefined;
    }

    const newSocket = io(WS_URL, {
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    newSocket.on('connect', () => setIsConnected(true));
    newSocket.on('disconnect', () => setIsConnected(false));
    newSocket.on('connect_error', (error) => {
      console.error('Erreur de connexion Socket.io:', error.message);
      setIsConnected(false);
    });
    setSocket(newSocket);

    return () => {
      newSocket.close();
      setIsConnected(false);
    };
  }, [token]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
};

export default SocketContext;
