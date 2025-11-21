// ============================================
// HOOK: useVideoStream (COMPLETO Y ACTUALIZADO)
// Maneja recepción y display de frames
// ============================================

import { useCallback, useEffect, useRef, useState } from 'react';
import SocketService from '../services/SocketService';
import { VIDEO_CONFIG } from '../services/constants';

export default function useVideoStream() {
  const [currentFrame, setCurrentFrame] = useState<string | null>(null);
  const [frameCount, setFrameCount] = useState<number>(0);
  const [fps, setFps] = useState<number>(0);
  const [latency, setLatency] = useState<number>(0);
  const [isReceiving, setIsReceiving] = useState<boolean>(false);

  const frameBufferRef = useRef<string[]>([]);
  const lastFrameTimeRef = useRef<number>(Date.now());
  const fpsCounterRef = useRef<{ count: number; lastReset: number }>({ count: 0, lastReset: Date.now() });
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef<boolean>(true);

  // ────────────────────────────────────────
  // CONVERTIR ARRAYBUFFER A BASE64
  // ────────────────────────────────────────

  const arrayBufferToBase64 = useCallback((buffer: ArrayBuffer): string | null => {
    try {
      const bytes = new Uint8Array(buffer);
      let binary = '';
      
      // CORREGIDO: Procesar byte por byte para evitar stack overflow
      const chunkSize = 8192;
      
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
        
        // Procesar cada byte individualmente
        for (let j = 0; j < chunk.length; j++) {
          binary += String.fromCharCode(chunk[j]);
        }
      }
      
      const base64 = btoa(binary);
      return `data:image/jpeg;base64,${base64}`;
    } catch (error) {
      console.error('Error converting to base64:', error);
      return null;
    }
  }, []);

  // ────────────────────────────────────────
  // PROCESAR FRAME RECIBIDO (ACTUALIZADO)
  // ────────────────────────────────────────

  const processFrame = useCallback((frameData: string | ArrayBuffer | { data: string; size?: number; timestamp?: number }): void => {
    if (!mountedRef.current) return;
    
    const now = Date.now();
    
    // Calcular latencia
    const timeSinceLastFrame = now - lastFrameTimeRef.current;
    lastFrameTimeRef.current = now;
    
    if (mountedRef.current) {
      setLatency(timeSinceLastFrame);
    }

    // NUEVO: Manejar diferentes formatos de frame
    let base64Frame: string | null = null;
    
    if (typeof frameData === 'string') {
      // El ESP32 ya envía el string base64 completo
      base64Frame = frameData;
    } else if (typeof frameData === 'object' && frameData !== null && 'data' in frameData) {
      // El ESP32 envía: {data: "data:image/jpeg;base64,...", size: 1234, timestamp: ...}
      base64Frame = frameData.data;
    } else if (frameData instanceof ArrayBuffer) {
      // Formato antiguo (mantener compatibilidad)
      base64Frame = arrayBufferToBase64(frameData);
    } else {
      console.warn('Unknown frame format:', typeof frameData);
      return;
    }

    if (!base64Frame) {
      console.warn('Failed to process frame');
      return;
    }

    // Limpiar memoria antes de agregar nuevo frame
    if (frameBufferRef.current.length >= VIDEO_CONFIG.BUFFER_SIZE) {
      frameBufferRef.current.shift();
    }

    // Agregar al buffer
    frameBufferRef.current.push(base64Frame);

    // Mostrar frame más reciente
    if (mountedRef.current) {
      setCurrentFrame(base64Frame);
      setFrameCount(prev => prev + 1);
      setIsReceiving(true);
    }

    // Calcular FPS
    fpsCounterRef.current.count++;
    const timeSinceReset = now - fpsCounterRef.current.lastReset;
    
    if (timeSinceReset >= 1000) {
      const calculatedFps = Math.round(
        (fpsCounterRef.current.count / timeSinceReset) * 1000
      );
      
      if (mountedRef.current) {
        setFps(calculatedFps);
      }
      
      fpsCounterRef.current = { count: 0, lastReset: now };
    }
  }, [arrayBufferToBase64]);

  // ────────────────────────────────────────
  // DETECTAR TIMEOUT DE FRAMES
  // ────────────────────────────────────────

  useEffect(() => {
    const interval = setInterval(() => {
      if (!mountedRef.current) return;
      
      const now = Date.now();
      const timeSinceLastFrame = now - lastFrameTimeRef.current;
      
      if (timeSinceLastFrame > VIDEO_CONFIG.FRAME_TIMEOUT) {
        if (isReceiving) {
          console.warn('Frame timeout detected');
          if (mountedRef.current) {
            setIsReceiving(false);
            setFps(0);
          }
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isReceiving]);

  // ────────────────────────────────────────
  // SUSCRIBIRSE A FRAMES
  // ────────────────────────────────────────

  const startReceiving = useCallback(() => {
    if (unsubscribeRef.current) {
      console.warn('Already receiving frames');
      return;
    }

    console.log('Starting to receive frames');
    
    // Resetear contadores
    if (mountedRef.current) {
      setFrameCount(0);
      setFps(0);
      setLatency(0);
    }
    
    lastFrameTimeRef.current = Date.now();
    fpsCounterRef.current = { count: 0, lastReset: Date.now() };
    frameBufferRef.current = [];

    // Suscribirse a frames
    unsubscribeRef.current = SocketService.on('frame', processFrame);
    
    if (mountedRef.current) {
      setIsReceiving(true);
    }
  }, [processFrame]);

  // ────────────────────────────────────────
  // DEJAR DE RECIBIR FRAMES
  // ────────────────────────────────────────

  const stopReceiving = useCallback(() => {
    console.log('Stopping frame reception');
    
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }
    
    // Limpiar buffer explícitamente
    frameBufferRef.current = [];
    
    if (mountedRef.current) {
      setIsReceiving(false);
      setCurrentFrame(null);
      setFps(0);
    }
  }, []);

  // ────────────────────────────────────────
  // LIMPIAR FRAMES
  // ────────────────────────────────────────

  const clearFrames = useCallback(() => {
    console.log('Clearing frames');
    frameBufferRef.current = [];
    
    if (mountedRef.current) {
      setCurrentFrame(null);
      setFrameCount(0);
      setFps(0);
      setLatency(0);
    }
  }, []);

  // ────────────────────────────────────────
  // OBTENER FRAME ESPECÍFICO DEL BUFFER
  // ────────────────────────────────────────

  const getFrameFromBuffer = useCallback((index: number): string | null => {
    const buffer = frameBufferRef.current;
    if (index < 0 || index >= buffer.length) {
      return null;
    }
    return buffer[index];
  }, []);

  // ────────────────────────────────────────
  // ESTADÍSTICAS
  // ────────────────────────────────────────

  const getStats = useCallback(() => {
    const buffer = frameBufferRef.current;
    const frame = currentFrame;
    
    return {
      frameCount,
      fps,
      latency,
      isReceiving,
      bufferSize: buffer.length,
      currentFrameSize: frame ? frame.length : 0,
    };
  }, [frameCount, fps, latency, isReceiving, currentFrame]);

  // ────────────────────────────────────────
  // CLEANUP AL DESMONTAR
  // ────────────────────────────────────────

  useEffect(() => {
    return () => {
      console.log('useVideoStream cleanup');
      mountedRef.current = false;
      stopReceiving();
      frameBufferRef.current = [];
    };
  }, [stopReceiving]);

  // ────────────────────────────────────────
  // RETURN
  // ────────────────────────────────────────

  return {
    // Estado
    currentFrame,
    frameCount,
    fps,
    latency,
    isReceiving,
    bufferSize: frameBufferRef.current.length,

    // Acciones
    startReceiving,
    stopReceiving,
    clearFrames,

    // Utilidades
    getFrameFromBuffer,
    getStats,
  };
}