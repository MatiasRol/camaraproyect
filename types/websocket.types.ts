// ============================================
// TIPOS DE DATOS DEL SISTEMA
// Definiciones TypeScript para WebSocket y WebRTC
// ============================================
// UBICACIÓN: types/websocket.types.ts

import { MediaStream } from 'react-native-webrtc';

// ===== TIPOS DE MENSAJES WEBSOCKET =====

export type MessageType = 
  | 'signaling'        // Señalización WebRTC (SDP, ICE)
  | 'command'          // Comandos al servidor
  | 'command_response' // Respuestas a comandos
  | 'detections'       // Detecciones NPU
  | 'system_status'    // Estado del sistema
  | 'error'            // Errores del servidor
  | 'ping'             // Heartbeat
  | 'pong';            // Respuesta heartbeat

export interface BaseMessage {
  type: MessageType;
  timestamp?: number;
}

// ===== SEÑALIZACIÓN WEBRTC =====

export type SignalingType = 'offer' | 'answer' | 'ice-candidate';

export interface WebRTCSignalingMessage extends BaseMessage {
  type: 'signaling';
  signaling_type: SignalingType;
  data: {
    sdp?: string;
    type?: 'offer' | 'answer';
    candidate?: string;
    sdpMid?: string | null;
    sdpMLineIndex?: number | null;
  };
}

// ===== COMANDOS =====

export type CommandAction = 
  | 'set_quality'      // Cambiar calidad JPEG
  | 'set_resolution'   // Cambiar resolución
  | 'set_fps'          // Cambiar FPS
  | 'move'             // Mover robot/cámara
  | 'stop'             // Detener movimiento
  | 'get_status'       // Solicitar estado
  | 'restart_stream'   // Reiniciar stream
  | 'enable_detections' // Activar detecciones NPU
  | 'disable_detections'; // Desactivar detecciones NPU

export interface CommandMessage extends BaseMessage {
  type: 'command';
  action: CommandAction;
  params?: Record<string, any>;
  request_id?: string; // Para rastrear respuestas
}

export interface CommandResponse extends BaseMessage {
  type: 'command_response';
  request_id?: string;
  success: boolean;
  action: CommandAction;
  data?: any;
  error?: string;
}

// ===== DETECCIONES NPU =====

export interface Detection {
  class_id: number;
  class_name: string;
  confidence: number;
  bbox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface DetectionsMessage extends BaseMessage {
  type: 'detections';
  detections: Detection[];
  frame_id?: number;
  inference_time?: number; // ms
}

// ===== ESTADO DEL SISTEMA =====

export interface SystemStatus {
  cpu_usage: number;      // 0-100
  cpu_temp: number;       // Celsius
  memory_usage: number;   // MB
  memory_total: number;   // MB
  network_rx: number;     // KB/s
  network_tx: number;     // KB/s
  uptime: number;         // segundos
  stream_active: boolean;
  detections_enabled: boolean;
}

export interface SystemStatusMessage extends BaseMessage {
  type: 'system_status';
  status: SystemStatus;
}

// ===== ERRORES =====

export interface ErrorMessage extends BaseMessage {
  type: 'error';
  code: string;
  message: string;
  details?: any;
}

// ===== HEARTBEAT =====

export interface PingMessage extends BaseMessage {
  type: 'ping';
}

export interface PongMessage extends BaseMessage {
  type: 'pong';
}

// ===== UNION TYPE PARA TODOS LOS MENSAJES =====

export type WebSocketMessage = 
  | WebRTCSignalingMessage
  | CommandMessage
  | CommandResponse
  | DetectionsMessage
  | SystemStatusMessage
  | ErrorMessage
  | PingMessage
  | PongMessage;

// ===== ESTADOS DE CONEXIÓN =====

export enum ConnectionState {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  RECONNECTING = 'reconnecting',
  ERROR = 'error',
}

export enum WebRTCConnectionState {
  NEW = 'new',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  DISCONNECTED = 'disconnected',
  FAILED = 'failed',
  CLOSED = 'closed',
}

// ===== CONFIGURACIÓN =====

export interface WebSocketConfig {
  url: string;
  reconnectInterval?: number;    // ms (default: 3000)
  maxReconnectAttempts?: number; // (default: 10)
  heartbeatInterval?: number;    // ms (default: 30000)
  responseTimeout?: number;      // ms (default: 5000)
}

export interface WebRTCConfig {
  iceServers?: RTCIceServer[];
}

// ===== CALLBACKS Y EVENTOS =====

export interface WebSocketCallbacks {
  onConnectionChange?: (state: ConnectionState) => void;
  onSignaling?: (message: WebRTCSignalingMessage) => void;
  onCommandResponse?: (response: CommandResponse) => void;
  onDetections?: (detections: DetectionsMessage) => void;
  onSystemStatus?: (status: SystemStatusMessage) => void;
  onError?: (error: ErrorMessage) => void;
}

export interface WebRTCCallbacks {
  onConnectionStateChange?: (state: WebRTCConnectionState) => void;
  onTrack?: (stream: MediaStream) => void;
  onConnectionLost?: () => void;
}