// ============================================
// SERVICIO DE SOCKET.IO
// Maneja toda la comunicación con el servidor
// ============================================

import { io, Socket } from 'socket.io-client';
import { CONNECTION_STATUS, SOCKET_CONFIG } from './constants';

type EventCallback = (data: any) => void;

class SocketService {
  private socket: Socket | null = null;
  private listeners: Map<string, EventCallback[]> = new Map();
  private status: string = CONNECTION_STATUS.DISCONNECTED;
  private reconnectAttempts: number = 0;

  // ────────────────────────────────────────
  // CONECTAR AL SERVIDOR
  // ────────────────────────────────────────

  connect(serverUrl: string): Socket {
    if (this.socket?.connected) {
      console.log('Already connected');
      return this.socket;
    }

    console.log('Connecting to:', serverUrl);
    this.updateStatus(CONNECTION_STATUS.CONNECTING);

    this.socket = io(serverUrl, SOCKET_CONFIG);
    this.setupEventListeners();
    this.socket.connect();

    return this.socket;
  }

  // ────────────────────────────────────────
  // CONFIGURAR EVENT LISTENERS
  // ────────────────────────────────────────

  private setupEventListeners(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('Socket connected:', this.socket?.id);
      this.updateStatus(CONNECTION_STATUS.AUTHENTICATING);
      this.reconnectAttempts = 0;
      this.emit('connection', { connected: true });
    });

    this.socket.on('registered', (data: any) => {
      console.log('Registered:', data);
      this.updateStatus(CONNECTION_STATUS.AUTHENTICATED);
      this.emit('registered', data);
    });

    this.socket.on('peer-connected', (data: any) => {
      console.log('Peer connected:', data);
      this.updateStatus(CONNECTION_STATUS.CONNECTED);
      this.emit('peer-connected', data);
    });

    this.socket.on('peer-disconnected', (data: any) => {
      console.log('Peer disconnected:', data);
      this.updateStatus(CONNECTION_STATUS.AUTHENTICATED);
      this.emit('peer-disconnected', data);
    });

    this.socket.on('frame', (data: any) => {
      this.emit('frame', data);
    });

    this.socket.on('error', (error: any) => {
      console.error('Socket error:', error);
      this.updateStatus(CONNECTION_STATUS.ERROR);
      this.emit('error', error);
    });

    this.socket.on('disconnect', (reason: string) => {
      console.log('Socket disconnected:', reason);
      this.updateStatus(CONNECTION_STATUS.DISCONNECTED);
      this.emit('connection', { connected: false, reason });
    });

    this.socket.io.on('reconnect_attempt', (attemptNumber: number) => {
      console.log('Reconnect attempt:', attemptNumber);
      this.reconnectAttempts = attemptNumber;
      this.emit('reconnecting', { attempt: attemptNumber });
    });

    this.socket.io.on('reconnect', (attemptNumber: number) => {
      console.log('Reconnected after', attemptNumber, 'attempts');
      this.reconnectAttempts = 0;
      this.emit('reconnected', { attempts: attemptNumber });
    });

    this.socket.io.on('reconnect_failed', () => {
      console.error('Reconnection failed');
      this.updateStatus(CONNECTION_STATUS.ERROR);
      this.emit('reconnect-failed', {});
    });
  }

  // ────────────────────────────────────────
  // REGISTRAR DISPOSITIVO
  // ────────────────────────────────────────

  register(token: string, deviceType: string = 'mobile-app'): boolean {
    if (!this.socket?.connected) {
      console.error('Socket not connected');
      return false;
    }

    console.log('Registering with token:', token);
    this.socket.emit('register', { token, deviceType });
    return true;
  }

  // ────────────────────────────────────────
  // CONECTAR A ESP32
  // ────────────────────────────────────────

  connectToESP32(targetId: string): boolean {
    if (!this.socket?.connected) {
      console.error('Socket not connected');
      return false;
    }

    console.log('Connecting to ESP32:', targetId);
    this.socket.emit('connect-to', { targetId });
    return true;
  }

  // ────────────────────────────────────────
  // CONTROL DE STREAMING
  // ────────────────────────────────────────

  startStream(): boolean {
    if (!this.socket?.connected) return false;
    this.socket.emit('start-stream');
    return true;
  }

  stopStream(): boolean {
    if (!this.socket?.connected) return false;
    this.socket.emit('stop-stream');
    return true;
  }

  // ────────────────────────────────────────
  // DESCONECTAR
  // ────────────────────────────────────────

  disconnect(): void {
    if (this.socket) {
      console.log('Disconnecting socket');
      this.socket.disconnect();
      this.socket = null;
      this.updateStatus(CONNECTION_STATUS.DISCONNECTED);
    }
  }

  // ────────────────────────────────────────
  // ESTADO DE CONEXIÓN
  // ────────────────────────────────────────

  isConnected(): boolean {
    return !!(this.socket?.connected);
  }

  getStatus(): string {
    return this.status;
  }

  private updateStatus(newStatus: string): void {
    const oldStatus = this.status;
    this.status = newStatus;
    
    if (oldStatus !== newStatus) {
      console.log('Status changed:', oldStatus, '->', newStatus);
      this.emit('status-changed', { 
        oldStatus, 
        newStatus,
        timestamp: Date.now() 
      });
    }
  }

  // ────────────────────────────────────────
  // SISTEMA DE EVENTOS (PUB/SUB)
  // ────────────────────────────────────────

  on(event: string, callback: EventCallback): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);

    return () => this.off(event, callback);
  }

  off(event: string, callback: EventCallback): void {
    if (!this.listeners.has(event)) return;
    
    const callbacks = this.listeners.get(event)!;
    const index = callbacks.indexOf(callback);
    
    if (index > -1) {
      callbacks.splice(index, 1);
    }
  }

  private emit(event: string, data: any): void {
    if (!this.listeners.has(event)) return;
    
    const callbacks = this.listeners.get(event)!;
    callbacks.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error(`Error in listener for ${event}:`, error);
      }
    });
  }

  removeAllListeners(event?: string): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }

  // ────────────────────────────────────────
  // OBTENER DISPOSITIVOS DISPONIBLES
  // ────────────────────────────────────────

  async getAvailableDevices(serverUrl: string): Promise<any[]> {
    try {
      const response = await fetch(`${serverUrl}/api/devices/available`);
      const data = await response.json();
      return data.devices || [];
    } catch (error) {
      console.error('Error fetching available devices:', error);
      return [];
    }
  }

  // ────────────────────────────────────────
  // OBTENER ESTADÍSTICAS DEL SERVIDOR
  // ────────────────────────────────────────

  async getServerStats(serverUrl: string): Promise<any> {
    try {
      const response = await fetch(`${serverUrl}/api/stats`);
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error fetching server stats:', error);
      return null;
    }
  }
}

export default new SocketService();