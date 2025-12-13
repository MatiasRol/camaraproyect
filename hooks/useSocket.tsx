// ============================================
// HOOK: useSocket
// Maneja conexión Socket.IO en React
// ============================================

import { useCallback, useEffect, useRef, useState } from 'react';
import SocketService from '../services/SocketService';
import StorageService from '../services/StorageServices';
import { CONNECTION_STATUS } from '../services/constants';

export default function useSocket() {
  const [status, setStatus] = useState(CONNECTION_STATUS.DISCONNECTED);
  const [error, setError] = useState<string | null>(null);
  const [peerId, setPeerId] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  
  const cleanupRef = useRef<(() => void)[]>([]);

  const connect = useCallback(async (): Promise<boolean> => {
    try {
      const config = await StorageService.getConfig();
      
      console.log('Connecting with config:', {
        serverUrl: config.serverUrl,
        hasToken: !!config.authToken,
      });

      SocketService.connect(config.serverUrl);

      const connectionPromise = new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Connection timeout'));
        }, 10000);

        const unsubscribe = SocketService.on('connection', ({ connected }) => {
          clearTimeout(timeout);
          if (connected) {
            resolve();
          } else {
            reject(new Error('Connection failed'));
          }
          unsubscribe();
        });
      });

      await connectionPromise;
      SocketService.register(config.authToken);

      return true;
    } catch (err) {
      console.error('Connection error:', err);
      setError(err instanceof Error ? err.message : 'Connection error');
      return false;
    }
  }, []);

  const connectToESP32 = useCallback(async (targetId?: string): Promise<boolean> => {
    try {
      if (!isAuthenticated) {
        throw new Error('Not authenticated');
      }

      const esp32Id = targetId || await StorageService.getTargetESP32();
      
      console.log('Connecting to ESP32:', esp32Id);
      SocketService.connectToESP32(esp32Id);

      await StorageService.saveLastConnection({
        targetESP32: esp32Id,
        success: true,
      });

      return true;
    } catch (err) {
      console.error('Error connecting to ESP32:', err);
      setError(err instanceof Error ? err.message : 'ESP32 connection error');
      return false;
    }
  }, [isAuthenticated]);

  const disconnect = useCallback(() => {
    console.log('Disconnecting...');
    SocketService.disconnect();
    setPeerId(null);
    setIsAuthenticated(false);
    setError(null);
  }, []);

  const reconnect = useCallback(async (): Promise<boolean> => {
    disconnect();
    await new Promise(resolve => setTimeout(resolve, 1000));
    return await connect();
  }, [connect, disconnect]);

  useEffect(() => {
    const unsubStatus = SocketService.on('status-changed', ({ newStatus }) => {
      setStatus(newStatus);
    });

    const unsubRegistered = SocketService.on('registered', ({ deviceId }) => {
      console.log('Registered as:', deviceId);
      setIsAuthenticated(true);
      setError(null);
    });

    const unsubPeerConnected = SocketService.on('peer-connected', ({ peerId: id }) => {
      console.log('Peer connected:', id);
      setPeerId(id);
      setError(null);
    });

    const unsubPeerDisconnected = SocketService.on('peer-disconnected', () => {
      console.log('Peer disconnected');
      setPeerId(null);
    });

    const unsubError = SocketService.on('error', ({ message }) => {
      console.error('Socket error:', message);
      setError(message);
    });

    const unsubReconnecting = SocketService.on('reconnecting', ({ attempt }) => {
      console.log('Reconnecting, attempt:', attempt);
      setReconnectAttempt(attempt);
    });

    const unsubReconnected = SocketService.on('reconnected', () => {
      console.log('Reconnected successfully');
      setReconnectAttempt(0);
      setError(null);
    });

    const unsubReconnectFailed = SocketService.on('reconnect-failed', () => {
      console.error('Reconnection failed');
      setError('Failed to reconnect. Please try again.');
    });

    cleanupRef.current = [
      unsubStatus,
      unsubRegistered,
      unsubPeerConnected,
      unsubPeerDisconnected,
      unsubError,
      unsubReconnecting,
      unsubReconnected,
      unsubReconnectFailed,
    ];

    return () => {
      cleanupRef.current.forEach(unsub => unsub());
      cleanupRef.current = [];
    };
  }, []);

  useEffect(() => {
    return () => {
      console.log('useSocket cleanup');
      disconnect();
    };
  }, [disconnect]);

  return {
    status,
    error,
    peerId,
    isAuthenticated,
    isConnected: status === CONNECTION_STATUS.CONNECTED,
    reconnectAttempt,
    connect,
    disconnect,
    reconnect,
    connectToESP32,
    clearError: () => setError(null),
  };
}