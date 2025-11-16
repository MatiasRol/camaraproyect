// ============================================
// HOOK: useVideoStream
// Maneja recepción y display de frames
// ============================================

import { useCallback, useEffect, useRef, useState } from 'react';
import SocketService from '../services/SocketService';
import { VIDEO_CONFIG } from '../services/constants';

interface VideoStats {
  frameCount: number;
  fps: number;
  latency: number;
  isReceiving: boolean;
  bufferSize: number;
  currentFrameSize: number;
}

export default function useVideoStream() {
  const [currentFrame, setCurrentFrame] = useState<string | null>(null);
  const [frameCount, setFrameCount] = useState(0);
  const [fps, setFps] = useState(0);
  const [latency, setLatency] = useState(0);
  const [isReceiving, setIsReceiving] = useState(false);

  const frameBufferRef = useRef<string[]>([]);
  const lastFrameTimeRef = useRef(Date.now());
  const fpsCounterRef = useRef({ count: 0, lastReset: Date.now() });
  const unsubscribeRef = useRef<(() => void) | null>(null);

  const arrayBufferToBase64 = useCallback((buffer: ArrayBuffer): string | null => {
    try {
      const bytes = new Uint8Array(buffer);
      let binary = '';
      const chunkSize = 32768;
      
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
        binary += String.fromCharCode(...Array.from(chunk));
      }
      
      const base64 = btoa(binary);
      return `data:image/jpeg;base64,${base64}`;
    } catch (error) {
      console.error('Error converting to base64:', error);
      return null;
    }
  }, []);

  const processFrame = useCallback((frameData: ArrayBuffer) => {
    const now = Date.now();
    const timeSinceLastFrame = now - lastFrameTimeRef.current;
    lastFrameTimeRef.current = now;
    setLatency(timeSinceLastFrame);

    const base64Frame = arrayBufferToBase64(frameData);
    
    if (!base64Frame) {
      console.warn('Failed to process frame');
      return;
    }

    frameBufferRef.current.push(base64Frame);
    
    if (frameBufferRef.current.length > VIDEO_CONFIG.BUFFER_SIZE) {
      frameBufferRef.current.shift();
    }

    setCurrentFrame(base64Frame);
    setFrameCount(prev => prev + 1);
    setIsReceiving(true);

    fpsCounterRef.current.count++;
    const timeSinceReset = now - fpsCounterRef.current.lastReset;
    
    if (timeSinceReset >= 1000) {
      const calculatedFps = Math.round(
        (fpsCounterRef.current.count / timeSinceReset) * 1000
      );
      setFps(calculatedFps);
      fpsCounterRef.current = { count: 0, lastReset: now };
    }
  }, [arrayBufferToBase64]);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const timeSinceLastFrame = now - lastFrameTimeRef.current;
      
      if (timeSinceLastFrame > VIDEO_CONFIG.FRAME_TIMEOUT) {
        if (isReceiving) {
          console.warn('Frame timeout detected');
          setIsReceiving(false);
          setFps(0);
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isReceiving]);

  const startReceiving = useCallback(() => {
    if (unsubscribeRef.current) {
      console.warn('Already receiving frames');
      return;
    }

    console.log('Starting to receive frames');
    
    setFrameCount(0);
    setFps(0);
    setLatency(0);
    lastFrameTimeRef.current = Date.now();
    fpsCounterRef.current = { count: 0, lastReset: Date.now() };
    frameBufferRef.current = [];

    unsubscribeRef.current = SocketService.on('frame', processFrame);
    setIsReceiving(true);
  }, [processFrame]);

  const stopReceiving = useCallback(() => {
    console.log('Stopping frame reception');
    
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }
    
    setIsReceiving(false);
    setCurrentFrame(null);
    setFps(0);
    frameBufferRef.current = [];
  }, []);

  const clearFrames = useCallback(() => {
    console.log('Clearing frames');
    setCurrentFrame(null);
    setFrameCount(0);
    setFps(0);
    setLatency(0);
    frameBufferRef.current = [];
  }, []);

  const getFrameFromBuffer = useCallback((index: number): string | null => {
    if (index < 0 || index >= frameBufferRef.current.length) {
      return null;
    }
    return frameBufferRef.current[index];
  }, []);

  const getStats = useCallback((): VideoStats => {
    return {
      frameCount,
      fps,
      latency,
      isReceiving,
      bufferSize: frameBufferRef.current.length,
      currentFrameSize: currentFrame ? currentFrame.length : 0,
    };
  }, [frameCount, fps, latency, isReceiving, currentFrame]);

  useEffect(() => {
    return () => {
      console.log('useVideoStream cleanup');
      stopReceiving();
    };
  }, [stopReceiving]);

  return {
    currentFrame,
    frameCount,
    fps,
    latency,
    isReceiving,
    bufferSize: frameBufferRef.current.length,
    startReceiving,
    stopReceiving,
    clearFrames,
    getFrameFromBuffer,
    getStats,
  };
}