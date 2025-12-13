// ============================================
// WEBSOCKET MANAGER
// Maneja la conexión WebSocket unificada
// Señalización WebRTC + Comandos + Detecciones + Estado
// ============================================
// UBICACIÓN: managers/WebSocketManager.ts

import {
    WebSocketConfig,
    WebSocketCallbacks,
    WebSocketMessage,
    ConnectionState,
    CommandAction,
    CommandResponse,
    CommandMessage,
  } from '../types/websocket.types';
  
  export class WebSocketManager {
    private ws: WebSocket | null = null;
    private config: WebSocketConfig;
    private callbacks: WebSocketCallbacks;
  
    private connectionState: ConnectionState = ConnectionState.DISCONNECTED;
    private reconnectAttempts: number = 0;
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  
    // Cola de mensajes para enviar cuando se reconecte
    private messageQueue: WebSocketMessage[] = [];
  
    // Manejo de respuestas a comandos
    private pendingCommands: Map<string, {
      resolve: (response: CommandResponse) => void;
      reject: (error: Error) => void;
      timeout: ReturnType<typeof setTimeout>;
    }> = new Map();
  
    constructor(config: WebSocketConfig, callbacks: WebSocketCallbacks = {}) {
      this.config = {
        url: config.url,
        reconnectInterval: config.reconnectInterval ?? 3000,
        maxReconnectAttempts: config.maxReconnectAttempts ?? 10,
        heartbeatInterval: config.heartbeatInterval ?? 30000,
        responseTimeout: config.responseTimeout ?? 5000,
      };
      this.callbacks = callbacks;
    }
  
    // ===== CONEXIÓN =====
  
    public async connect(): Promise<void> {
      if (this.ws?.readyState === WebSocket.OPEN) {
        console.log('[WebSocket] Already connected');
        return;
      }
  
      console.log(`[WebSocket] Connecting to ${this.config.url}...`);
      this.updateConnectionState(ConnectionState.CONNECTING);
  
      return new Promise((resolve, reject) => {
        try {
          this.ws = new WebSocket(this.config.url);
  
          this.ws.onopen = () => {
            console.log('[WebSocket] Connected');
            this.updateConnectionState(ConnectionState.CONNECTED);
            this.reconnectAttempts = 0;
            
            // Procesar cola de mensajes pendientes
            this.processMessageQueue();
            
            // Iniciar heartbeat
            this.startHeartbeat();
            
            resolve();
          };
  
          this.ws.onmessage = (event) => {
            this.handleMessage(event.data);
          };
  
          this.ws.onerror = (error) => {
            console.error('[WebSocket] Error:', error);
            this.updateConnectionState(ConnectionState.ERROR);
            reject(error);
          };
  
          this.ws.onclose = (event) => {
            console.log('[WebSocket] Closed:', event.code, event.reason);
            this.handleDisconnect();
          };
        } catch (error) {
          console.error('[WebSocket] Connection failed:', error);
          this.updateConnectionState(ConnectionState.ERROR);
          reject(error);
        }
      });
    }
  
    public disconnect(): void {
      console.log('[WebSocket] Disconnecting...');
      
      // Limpiar timers
      this.stopHeartbeat();
      if (this.reconnectTimer) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = null;
      }
  
      // Rechazar comandos pendientes
      this.pendingCommands.forEach(({ reject, timeout }) => {
        clearTimeout(timeout);
        reject(new Error('WebSocket disconnected'));
      });
      this.pendingCommands.clear();
  
      // Cerrar conexión
      if (this.ws) {
        this.ws.close(1000, 'Client disconnect');
        this.ws = null;
      }
  
      this.updateConnectionState(ConnectionState.DISCONNECTED);
    }
  
    private handleDisconnect(): void {
      this.stopHeartbeat();
  
      if (this.connectionState !== ConnectionState.DISCONNECTED) {
        this.updateConnectionState(ConnectionState.DISCONNECTED);
        this.attemptReconnect();
      }
    }
  
    private attemptReconnect(): void {
      if (this.reconnectAttempts >= (this.config.maxReconnectAttempts ?? 10)) {
        console.log('[WebSocket] Max reconnection attempts reached');
        this.updateConnectionState(ConnectionState.ERROR);
        return;
      }
  
      this.reconnectAttempts++;
      this.updateConnectionState(ConnectionState.RECONNECTING);
  
      const delay = this.config.reconnectInterval ?? 3000;
      console.log(`[WebSocket] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})...`);
  
      this.reconnectTimer = setTimeout(() => {
        this.connect().catch((error) => {
          console.error('[WebSocket] Reconnection failed:', error);
        });
      }, delay);
    }
  
    // ===== MANEJO DE MENSAJES =====
  
    private handleMessage(data: string): void {
      try {
        const message: WebSocketMessage = JSON.parse(data);
        
        console.log('[WebSocket] Received:', message.type);
  
        switch (message.type) {
          case 'signaling':
            this.callbacks.onSignaling?.(message);
            break;
  
          case 'command_response':
            this.handleCommandResponse(message);
            break;
  
          case 'detections':
            this.callbacks.onDetections?.(message);
            break;
  
          case 'system_status':
            this.callbacks.onSystemStatus?.(message);
            break;
  
          case 'error':
            console.error('[WebSocket] Server error:', message.message);
            this.callbacks.onError?.(message);
            break;
  
          case 'pong':
            // Respuesta a heartbeat
            console.log('[WebSocket] Pong received');
            break;
  
          default:
            console.warn('[WebSocket] Unknown message type:', message);
        }
      } catch (error) {
        console.error('[WebSocket] Failed to parse message:', error);
      }
    }
  
    private handleCommandResponse(response: CommandResponse): void {
      const requestId = response.request_id;
      
      if (!requestId) {
        console.warn('[WebSocket] Command response without request_id');
        this.callbacks.onCommandResponse?.(response);
        return;
      }
  
      const pending = this.pendingCommands.get(requestId);
      if (!pending) {
        console.warn('[WebSocket] Received response for unknown request:', requestId);
        return;
      }
  
      // Limpiar timeout y resolver/rechazar promise
      clearTimeout(pending.timeout);
      this.pendingCommands.delete(requestId);
  
      if (response.success) {
        pending.resolve(response);
      } else {
        pending.reject(new Error(response.error ?? 'Command failed'));
      }
  
      // También notificar via callback
      this.callbacks.onCommandResponse?.(response);
    }
  
    // ===== ENVÍO DE MENSAJES =====
  
    public send(message: Omit<WebSocketMessage, 'timestamp'>): void {
      const fullMessage: WebSocketMessage = {
        ...message,
        timestamp: Date.now(),
      } as WebSocketMessage;
  
      if (this.ws?.readyState !== WebSocket.OPEN) {
        console.warn('[WebSocket] Not connected, queuing message');
        this.messageQueue.push(fullMessage);
        return;
      }
  
      try {
        this.ws.send(JSON.stringify(fullMessage));
        console.log('[WebSocket] Sent:', message.type);
      } catch (error) {
        console.error('[WebSocket] Failed to send message:', error);
        this.messageQueue.push(fullMessage);
      }
    }
  
    public async sendCommand(
      action: CommandAction,
      params?: Record<string, any>
    ): Promise<CommandResponse> {
      const requestId = this.generateRequestId();
  
      const message: CommandMessage = {
        type: 'command',
        action,
        params,
        request_id: requestId,
        timestamp: Date.now(),
      };
  
      return new Promise((resolve, reject) => {
        // Configurar timeout
        const timeout = setTimeout(() => {
          this.pendingCommands.delete(requestId);
          reject(new Error(`Command timeout: ${action}`));
        }, this.config.responseTimeout ?? 5000);
  
        // Registrar comando pendiente
        this.pendingCommands.set(requestId, {
          resolve,
          reject,
          timeout,
        });
  
        // Enviar comando
        this.send(message);
      });
    }
  
    private processMessageQueue(): void {
      if (this.messageQueue.length === 0) return;
  
      console.log(`[WebSocket] Processing ${this.messageQueue.length} queued messages`);
  
      while (this.messageQueue.length > 0) {
        const message = this.messageQueue.shift();
        if (message) {
          this.send(message);
        }
      }
    }
  
    // ===== HEARTBEAT =====
  
    private startHeartbeat(): void {
      this.stopHeartbeat();
  
      const interval = this.config.heartbeatInterval ?? 30000;
      
      this.heartbeatTimer = setInterval(() => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.send({ type: 'ping' });
        }
      }, interval);
    }
  
    private stopHeartbeat(): void {
      if (this.heartbeatTimer) {
        clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
    }
  
    // ===== UTILIDADES =====
  
    private updateConnectionState(state: ConnectionState): void {
      if (this.connectionState === state) return;
      
      this.connectionState = state;
      console.log(`[WebSocket] State changed: ${state}`);
      this.callbacks.onConnectionChange?.(state);
    }
  
    private generateRequestId(): string {
      return `cmd_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
  
    // ===== GETTERS =====
  
    public getConnectionState(): ConnectionState {
      return this.connectionState;
    }
  
    public isConnected(): boolean {
      return this.ws?.readyState === WebSocket.OPEN;
    }
  
    public getReconnectAttempts(): number {
      return this.reconnectAttempts;
    }
  }