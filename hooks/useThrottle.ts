// ============================================
// USE THROTTLE HOOK
// Limita la frecuencia de ejecución de funciones
// ============================================
// UBICACIÓN: hooks/useThrottle.ts

import { useRef, useCallback } from 'react';

export function useThrottle<T extends (...args: any[]) => any>(
  callback: T,
  delay: number
): T {
  const lastRun = useRef<number>(Date.now());
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  return useCallback(
    ((...args: Parameters<T>) => {
      const now = Date.now();
      const timeSinceLastRun = now - lastRun.current;

      // Si ha pasado suficiente tiempo, ejecutar inmediatamente
      if (timeSinceLastRun >= delay) {
        lastRun.current = now;
        callback(...args);
      } else {
        // Si no, programar para ejecutar después
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }

        const remaining = delay - timeSinceLastRun;
        timeoutRef.current = setTimeout(() => {
          lastRun.current = Date.now();
          callback(...args);
          timeoutRef.current = null;
        }, remaining);
      }
    }) as T,
    [callback, delay]
  );
}