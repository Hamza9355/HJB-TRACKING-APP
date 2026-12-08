import React, { createContext, useContext, useEffect, useState } from 'react';
import io from 'socket.io-client';
import toast from 'react-hot-toast';

const AlertContext = createContext();

/**
 * AlertProvider - Fournisseur d'alertes temps réel avec Socket.io
 */
export const AlertProvider = ({ children }) => {
  const [alerts, setAlerts] = useState([]);
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000';

  useEffect(() => {
    // Connecter WebSocket
    const newSocket = io(SOCKET_URL);

    newSocket.on('connect', () => {
      console.log('✅ Connecté aux alertes temps réel');
      setConnected(true);
    });

    // Écouter les nouvelles alertes
    newSocket.on('new_alert', (alert) => {
      console.log('🔔 Nouvelle alerte:', alert);
      setAlerts(prev => [alert, ...prev]);

      // Notification toast selon sévérité
      const icon = alert.sévérité === 'critique' ? '🚨' :
                   alert.sévérité === 'élevée' ? '⚠️' : 'ℹ️';

      if (alert.sévérité === 'critique') {
        toast.error(`${icon} ${alert.titre}`);
      } else if (alert.sévérité === 'élevée') {
        toast((`${icon} ${alert.titre}`), { icon: '⚠️' });
      } else {
        toast.success((`${icon} ${alert.titre}`));
      }
    });

    // Alerte vitesse
    newSocket.on('speed_alert', (data) => {
      toast.error(`⚠️ Dépassement vitesse: ${data.vitesse}km/h (limite: ${data.limite})`);
    });

    // Alerte géofencing
    newSocket.on('geofence_alert', (data) => {
      toast(`🚨 ${data.vehicleId} hors zone autorisée!`);
    });

    // Alerte maintenance
    newSocket.on('maintenance_alert', (data) => {
      toast(`🔧 Maintenance requise: ${data.description}`);
    });

    newSocket.on('disconnect', () => {
      console.log('❌ Déconnecté des alertes');
      setConnected(false);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, []);

  const sendAlert = (alertData) => {
    if (socket && connected) {
      socket.emit('send_alert', alertData);
    }
  };

  const clearAlerts = () => {
    setAlerts([]);
  };

  const value = {
    alerts,
    socket,
    connected,
    sendAlert,
    clearAlerts
  };

  return (
    <AlertContext.Provider value={value}>
      {children}
    </AlertContext.Provider>
  );
};

// Hook pour utiliser les alertes
export const useAlerts = () => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error('useAlerts doit être utilisé avec AlertProvider');
  }
  return context;
};

export default AlertContext;
