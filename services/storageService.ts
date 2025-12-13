// ============================================
// STORAGE SERVICE
// Persistencia de configuración del usuario
// ============================================
// UBICACIÓN: services/storageService.ts

import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  STREAM_CONFIG: '@stream_config',
  SERVER_URL: '@server_url',
};

export interface StreamConfig {
  quality: number;
  resolutionIndex: number;
  fps: number;
}

export const storageService = {
  // ===== CONFIGURACIÓN DEL STREAM =====

  async saveStreamConfig(config: StreamConfig): Promise<void> {
    try {
      await AsyncStorage.setItem(KEYS.STREAM_CONFIG, JSON.stringify(config));
      console.log('💾 Stream config saved:', config);
    } catch (error) {
      console.error('Failed to save stream config:', error);
    }
  },

  async loadStreamConfig(): Promise<StreamConfig | null> {
    try {
      const data = await AsyncStorage.getItem(KEYS.STREAM_CONFIG);
      if (data) {
        const config = JSON.parse(data);
        console.log('📂 Stream config loaded:', config);
        return config;
      }
      return null;
    } catch (error) {
      console.error('Failed to load stream config:', error);
      return null;
    }
  },

  // ===== URL DEL SERVIDOR =====

  async saveServerUrl(url: string): Promise<void> {
    try {
      await AsyncStorage.setItem(KEYS.SERVER_URL, url);
      console.log('💾 Server URL saved:', url);
    } catch (error) {
      console.error('Failed to save server URL:', error);
    }
  },

  async loadServerUrl(): Promise<string | null> {
    try {
      const url = await AsyncStorage.getItem(KEYS.SERVER_URL);
      if (url) {
        console.log('📂 Server URL loaded:', url);
        return url;
      }
      return null;
    } catch (error) {
      console.error('Failed to load server URL:', error);
      return null;
    }
  },

  // ===== LIMPIAR TODO =====

  async clearAll(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([KEYS.STREAM_CONFIG, KEYS.SERVER_URL]);
      console.log('🗑️ All storage cleared');
    } catch (error) {
      console.error('Failed to clear storage:', error);
    }
  },
};