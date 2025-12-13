// ============================================
// WEBRTC MANAGER
// Maneja conexión WebRTC para recepción de video
// ============================================

import { RTCPeerConnection, RTCSessionDescription, RTCIceCandidate, MediaStream } from 'react-native-webrtc';
import {
  WebRTCConnectionState,
  WebRTCConfig,
  WebRTCCallbacks,
  WebRTCSignalingMessage,
} from '../types/websocket.types';

export class WebRTCManager {
  private peerConnection: RTCPeerConnection | null = null;
  private config: WebRTCConfig;
  private callbacks: WebRTCCallbacks;
  
  private connectionState: WebRTCConnectionState = WebRTCConnectionState.NEW;
  private remoteStream: MediaStream | null = null;
  
  // Queue para ICE candidates que llegaron antes del remote description
  private iceCandidateQueue: RTCIceCandidate[] = [];
  private hasRemoteDescription: boolean = false;

  constructor(config: WebRTCConfig = {}, callbacks: WebRTCCallbacks = {}) {
    this.config = {
      iceServers: config.iceServers ?? [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ],
    };
    this.callbacks = callbacks;
  }

  // ===== INICIALIZACIÓN =====

  public async initialize(): Promise<void> {
    console.log('[WebRTC] Initializing...');

    try {
      // Crear peer connection
      this.peerConnection = new RTCPeerConnection({
        iceServers: this.config.iceServers,
      });

      // Configurar event listeners
      this.setupPeerConnectionListeners();

      console.log('[WebRTC] Initialized successfully');
    } catch (error) {
      console.error('[WebRTC] Initialization failed:', error);
      throw error;
    }
  }

  private setupPeerConnectionListeners(): void {
    if (!this.peerConnection) return;

    // @ts-ignore - react-native-webrtc tiene tipados incompletos
    this.peerConnection.onconnectionstatechange = () => {
      const state = this.peerConnection?.connectionState;
      console.log('[WebRTC] Connection state:', state);
      
      switch (state) {
        case 'connected':
          this.updateConnectionState(WebRTCConnectionState.CONNECTED);
          break;
        case 'disconnected':
          this.updateConnectionState(WebRTCConnectionState.DISCONNECTED);
          this.callbacks.onConnectionLost?.();
          break;
        case 'failed':
          this.updateConnectionState(WebRTCConnectionState.FAILED);
          this.callbacks.onConnectionLost?.();
          break;
        case 'closed':
          this.updateConnectionState(WebRTCConnectionState.CLOSED);
          break;
        case 'connecting':
          this.updateConnectionState(WebRTCConnectionState.CONNECTING);
          break;
        case 'new':
          this.updateConnectionState(WebRTCConnectionState.NEW);
          break;
      }
    };

    // ICE connection state
    // @ts-ignore - react-native-webrtc tiene tipados incompletos
    this.peerConnection.oniceconnectionstatechange = () => {
      const state = this.peerConnection?.iceConnectionState;
      console.log('[WebRTC] ICE connection state:', state);
      
      // Mapear estados de ICE a nuestros estados
      switch (state) {
        case 'connected':
        case 'completed':
          this.updateConnectionState(WebRTCConnectionState.CONNECTED);
          break;
        case 'disconnected':
          this.updateConnectionState(WebRTCConnectionState.DISCONNECTED);
          break;
        case 'failed':
          this.updateConnectionState(WebRTCConnectionState.FAILED);
          this.callbacks.onConnectionLost?.();
          break;
        case 'closed':
          this.updateConnectionState(WebRTCConnectionState.CLOSED);
          break;
        case 'checking':
          this.updateConnectionState(WebRTCConnectionState.CONNECTING);
          break;
      }
    };

    // ICE gathering state
    // @ts-ignore - react-native-webrtc tiene tipados incompletos
    this.peerConnection.onicegatheringstatechange = () => {
      const state = this.peerConnection?.iceGatheringState;
      console.log('[WebRTC] ICE gathering state:', state);
    };

    // ICE candidate recibido (enviar al servidor via WebSocket)
    // @ts-ignore - react-native-webrtc tiene tipados incompletos
    this.peerConnection.onicecandidate = (event: any) => {
      if (event.candidate) {
        console.log('[WebRTC] Local ICE candidate:', event.candidate);
        // Este callback debe enviar el candidate al servidor via WebSocket
        // Se implementará en el hook que use este manager
      }
    };

    // Track recibido (video stream)
    // @ts-ignore - react-native-webrtc tiene tipados incompletos
    this.peerConnection.ontrack = (event: any) => {
      console.log('[WebRTC] Received remote track:', event.track.kind);
      
      if (event.streams && event.streams[0]) {
        this.remoteStream = event.streams[0];
        this.callbacks.onTrack?.(event.streams[0]);
      }
    };
  }

  // ===== MANEJO DE SEÑALIZACIÓN =====

  public async handleSignaling(message: WebRTCSignalingMessage): Promise<any> {
    console.log('[WebRTC] Handling signaling:', message.signaling_type);

    try {
      switch (message.signaling_type) {
        case 'offer':
          return await this.handleOffer(message.data);
        
        case 'answer':
          return await this.handleAnswer(message.data);
        
        case 'ice-candidate':
          return await this.handleIceCandidate(message.data);
        
        default:
          console.warn('[WebRTC] Unknown signaling type:', message.signaling_type);
      }
    } catch (error) {
      console.error('[WebRTC] Signaling error:', error);
      throw error;
    }
  }

  private async handleOffer(data: any): Promise<any> {
    if (!this.peerConnection) {
      throw new Error('Peer connection not initialized');
    }

    console.log('[WebRTC] Setting remote description (offer)');
    const offer = new RTCSessionDescription({
      type: 'offer',
      sdp: data.sdp,
    });

    await this.peerConnection.setRemoteDescription(offer);
    this.hasRemoteDescription = true;

    // Procesar ICE candidates en cola
    await this.processIceCandidateQueue();

    // Crear answer
    console.log('[WebRTC] Creating answer');
    const answer = await this.peerConnection.createAnswer();
    await this.peerConnection.setLocalDescription(answer);

    console.log('[WebRTC] Answer created');
    
    // Retornar answer para enviar al servidor
    return {
      type: 'answer',
      sdp: answer.sdp,
    };
  }

  private async handleAnswer(data: any): Promise<void> {
    if (!this.peerConnection) {
      throw new Error('Peer connection not initialized');
    }

    console.log('[WebRTC] Setting remote description (answer)');
    const answer = new RTCSessionDescription({
      type: 'answer',
      sdp: data.sdp,
    });

    await this.peerConnection.setRemoteDescription(answer);
    this.hasRemoteDescription = true;

    // Procesar ICE candidates en cola
    await this.processIceCandidateQueue();
  }

  private async handleIceCandidate(data: any): Promise<void> {
    if (!this.peerConnection) {
      throw new Error('Peer connection not initialized');
    }

    const candidate = new RTCIceCandidate({
      candidate: data.candidate,
      sdpMid: data.sdpMid,
      sdpMLineIndex: data.sdpMLineIndex,
    });

    // Si aún no tenemos remote description, encolar
    if (!this.hasRemoteDescription) {
      console.log('[WebRTC] Queuing ICE candidate (no remote description yet)');
      this.iceCandidateQueue.push(candidate);
      return;
    }

    // Agregar candidate inmediatamente
    console.log('[WebRTC] Adding ICE candidate');
    await this.peerConnection.addIceCandidate(candidate);
  }

  private async processIceCandidateQueue(): Promise<void> {
    if (this.iceCandidateQueue.length === 0) return;

    console.log(`[WebRTC] Processing ${this.iceCandidateQueue.length} queued ICE candidates`);

    for (const candidate of this.iceCandidateQueue) {
      try {
        await this.peerConnection?.addIceCandidate(candidate);
      } catch (error) {
        console.error('[WebRTC] Failed to add queued ICE candidate:', error);
      }
    }

    this.iceCandidateQueue = [];
  }

  // ===== CREAR OFFER (para iniciar conexión desde el cliente) =====

  public async createOffer(): Promise<any> {
    if (!this.peerConnection) {
      throw new Error('Peer connection not initialized');
    }

    console.log('[WebRTC] Creating offer');
    const offer = await this.peerConnection.createOffer({
      offerToReceiveVideo: true,
      offerToReceiveAudio: false, // Cambiar a true si quieres audio
    });

    await this.peerConnection.setLocalDescription(offer);

    console.log('[WebRTC] Offer created');
    
    return {
      type: 'offer',
      sdp: offer.sdp,
    };
  }

  // ===== LIMPIEZA =====

  public close(): void {
    console.log('[WebRTC] Closing connection');

    if (this.remoteStream) {
      this.remoteStream.getTracks().forEach(track => track.stop());
      this.remoteStream = null;
    }

    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }

    this.hasRemoteDescription = false;
    this.iceCandidateQueue = [];
    this.updateConnectionState(WebRTCConnectionState.CLOSED);
  }

  // ===== UTILIDADES =====

  private updateConnectionState(state: WebRTCConnectionState): void {
    if (this.connectionState === state) return;
    
    this.connectionState = state;
    console.log(`[WebRTC] State changed: ${state}`);
    this.callbacks.onConnectionStateChange?.(state);
  }

  // ===== GETTERS =====

  public getConnectionState(): WebRTCConnectionState {
    return this.connectionState;
  }

  public isConnected(): boolean {
    return this.connectionState === WebRTCConnectionState.CONNECTED;
  }

  public getRemoteStream(): MediaStream | null {
    return this.remoteStream;
  }

  public getPeerConnection(): RTCPeerConnection | null {
    return this.peerConnection;
  }
}