// ============================================
// HOOK DE CONEXIÓN DE STREAM
// Integra WebSocket y WebRTC en un solo hook
// ============================================

import { useCallback, useEffect, useRef, useState } from 'react';
import { MediaStream as RNMediaStream } from 'react-native-webrtc';
import { WebRTCManager } from '../managers/WebRTCManager';
import { WebSocketManager } from '../managers/WebSocketManager';
import {
    CommandAction,
    CommandResponse,
    ConnectionState,
    Detection,
    DetectionsMessage,
    ErrorMessage,
    SystemStatus,
    SystemStatusMessage,
    WebRTCConnectionState,
    WebRTCSignalingMessage,
} from '../types/websocket.types';

interface UseStreamConnectionConfig {
  serverUrl: string;
  autoConnect?: boolean;
}

export const useStreamConnection = (config: UseStreamConnectionConfig) => {
  // Estados
  const [wsConnectionState, setWsConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [webrtcConnectionState, setWebrtcConnectionState] = useState<WebRTCConnectionState>(WebRTCConnectionState.NEW);
  const [remoteStream, setRemoteStream] = useState<RNMediaStream | null>(null);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Referencias a los managers
  const wsManager = useRef<WebSocketManager | null>(null);
  const webrtcManager = useRef<WebRTCManager | null>(null);

  // ===== INICIALIZACIÓN =====

  useEffect(() => {
    console.log('[useStreamConnection] Initializing...');

    // Crear WebSocket Manager
    wsManager.current = new WebSocketManager(
      {
        url: config.serverUrl,
        reconnectInterval: 3000,
        maxReconnectAttempts: 10,
        heartbeatInterval: 30000,
      },
      {
        onConnectionChange: (state: ConnectionState) => {
          console.log('[useStreamConnection] WS State:', state);
          setWsConnectionState(state);

          if (state === ConnectionState.ERROR) {
            setError('Error de conexión WebSocket');
          } else if (state === ConnectionState.CONNECTED) {
            setError(null);
          }
        },

        onSignaling: async (message: WebRTCSignalingMessage) => {
          console.log('[useStreamConnection] Received signaling:', message.signaling_type);
          
          if (!webrtcManager.current) {
            console.error('[useStreamConnection] WebRTC manager not initialized');
            return;
          }

          try {
            const response = await webrtcManager.current.handleSignaling(message);

            // Si es una respuesta (answer), enviarla de vuelta al servidor
            if (response) {
              wsManager.current?.send({
                type: 'signaling',
                signaling_type: 'answer',
                data: response,
              } as WebRTCSignalingMessage);
            }
          } catch (error) {
            console.error('[useStreamConnection] Signaling error:', error);
            setError('Error en señalización WebRTC');
          }
        },

        onDetections: (message: DetectionsMessage) => {
          console.log('[useStreamConnection] Detections:', message.detections.length);
          setDetections(message.detections);
        },

        onSystemStatus: (message: SystemStatusMessage) => {
          console.log('[useStreamConnection] System status:', message.status);
          setSystemStatus(message.status);
        },

        onError: (errorMessage: ErrorMessage) => {
          console.error('[useStreamConnection] Server error:', errorMessage);
          setError(errorMessage.message);
        },
      }
    );

    // Crear WebRTC Manager
    webrtcManager.current = new WebRTCManager(
      {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      },
      {
        onConnectionStateChange: (state: WebRTCConnectionState) => {
          console.log('[useStreamConnection] WebRTC State:', state);
          setWebrtcConnectionState(state);

          if (state === WebRTCConnectionState.FAILED) {
            setError('Conexión WebRTC fallida');
          }
        },

        onTrack: (stream: RNMediaStream) => {
          console.log('[useStreamConnection] Received remote stream');
          setRemoteStream(stream);
        },

        onConnectionLost: () => {
          console.warn('[useStreamConnection] WebRTC connection lost');
          setError('Conexión WebRTC perdida');
          setRemoteStream(null);
        },
      }
    );

    // Inicializar WebRTC
    webrtcManager.current.initialize().catch((error) => {
      console.error('[useStreamConnection] WebRTC initialization failed:', error);
      setError('Error al inicializar WebRTC');
    });

    // Auto-conectar si está habilitado
    if (config.autoConnect) {
      connect();
    }

    // Cleanup
    return () => {
      console.log('[useStreamConnection] Cleaning up...');
      disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.serverUrl]);

  // ===== MANEJAR ICE CANDIDATES LOCALES =====

  useEffect(() => {
    if (!webrtcManager.current) return;

    const pc = webrtcManager.current.getPeerConnection();
    if (!pc) return;

    // @ts-ignore
    pc.onicecandidate = (event: any) => {
      if (event.candidate) {
        console.log('[useStreamConnection] Sending local ICE candidate');
        wsManager.current?.send({
          type: 'signaling',
          signaling_type: 'ice-candidate',
          data: {
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid,
            sdpMLineIndex: event.candidate.sdpMLineIndex,
          },
        } as WebRTCSignalingMessage);
      }
    };
  }, [webrtcConnectionState]);

  // ===== FUNCIONES DE CONEXIÓN =====

  const connect = useCallback(async () => {
    console.log('[useStreamConnection] Connecting...');
    setError(null);

    try {
      // Conectar WebSocket
      await wsManager.current?.connect();

      // Esperar un momento para asegurar conexión estable
      await new Promise(resolve => setTimeout(resolve, 500));

      // Crear offer WebRTC y enviarlo al servidor
      if (webrtcManager.current) {
        const offer = await webrtcManager.current.createOffer();
        
        wsManager.current?.send({
          type: 'signaling',
          signaling_type: 'offer',
          data: offer,
        } as WebRTCSignalingMessage);
      }

      console.log('[useStreamConnection] Connection initiated');
    } catch (error) {
      console.error('[useStreamConnection] Connection failed:', error);
      setError('Error al conectar');
      throw error;
    }
  }, []);

  const disconnect = useCallback(() => {
    console.log('[useStreamConnection] Disconnecting...');
    
    wsManager.current?.disconnect();
    webrtcManager.current?.close();
    
    setRemoteStream(null);
    setDetections([]);
    setError(null);
  }, []);

  const reconnect = useCallback(async () => {
    console.log('[useStreamConnection] Reconnecting...');
    disconnect();
    
    // Esperar un momento antes de reconectar
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    await connect();
  }, [connect, disconnect]);

  // ===== FUNCIONES DE COMANDOS =====

  const sendCommand = useCallback(async (action: CommandAction, params?: Record<string, any>): Promise<CommandResponse> => {
    if (!wsManager.current?.isConnected()) {
      throw new Error('WebSocket no está conectado');
    }

    try {
      const response = await wsManager.current.sendCommand(action, params);
      console.log(`[useStreamConnection] Command ${action} response:`, response);
      return response;
    } catch (error) {
      console.error(`[useStreamConnection] Command ${action} failed:`, error);
      throw error;
    }
  }, []);

  const setQuality = useCallback(async (quality: number) => {
    return sendCommand('set_quality', { jpeg_quality: quality });
  }, [sendCommand]);

  const setResolution = useCallback(async (width: number, height: number) => {
    return sendCommand('set_resolution', { width, height });
  }, [sendCommand]);

  const setFPS = useCallback(async (fps: number) => {
    return sendCommand('set_fps', { fps });
  }, [sendCommand]);

  const move = useCallback(async (direction: string, speed?: number) => {
    return sendCommand('move', { direction, speed });
  }, [sendCommand]);

  const stop = useCallback(async () => {
    return sendCommand('stop');
  }, [sendCommand]);

  const getStatus = useCallback(async () => {
    return sendCommand('get_status');
  }, [sendCommand]);

  const enableDetections = useCallback(async () => {
    return sendCommand('enable_detections');
  }, [sendCommand]);

  const disableDetections = useCallback(async () => {
    return sendCommand('disable_detections');
  }, [sendCommand]);

  // ===== RETURN =====

  return {
    // Estados
    wsConnectionState,
    webrtcConnectionState,
    isConnected: wsConnectionState === ConnectionState.CONNECTED && webrtcConnectionState === WebRTCConnectionState.CONNECTED,
    isConnecting: wsConnectionState === ConnectionState.CONNECTING || webrtcConnectionState === WebRTCConnectionState.CONNECTING,
    remoteStream,
    detections,
    systemStatus,
    error,

    // Funciones de conexión
    connect,
    disconnect,
    reconnect,

    // Funciones de comandos
    sendCommand,
    setQuality,
    setResolution,
    setFPS,
    move,
    stop,
    getStatus,
    enableDetections,
    disableDetections,
  };
};