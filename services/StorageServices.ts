// ============================================
// SERVICIO DE ALMACENAMIENTO
// Guarda configuración del usuario
// ============================================

import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS, CONFIG } from './constants';

interface LastConnectionData {
  targetESP32?: string;
  success?: boolean;
  timestamp?: number;
}

interface AppConfig {
  serverUrl: string;
  authToken: string;
  targetESP32: string;
}

class StorageService {
  async saveServerUrl(url: string): Promise<boolean> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.SERVER_URL, url);
      return true;
    } catch (error) {
      console.error('Error saving server URL:', error);
      return false;
    }
  }

  async saveAuthToken(token: string): Promise<boolean> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
      return true;
    } catch (error) {
      console.error('Error saving auth token:', error);
      return false;
    }
  }

  async saveTargetESP32(deviceId: string): Promise<boolean> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.TARGET_ESP32, deviceId);
      return true;
    } catch (error) {
      console.error('Error saving target ESP32:', error);
      return false;
    }
  }

  async saveLastConnection(data: LastConnectionData): Promise<boolean> {
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.LAST_CONNECTION, 
        JSON.stringify({
          ...data,
          timestamp: Date.now(),
        })
      );
      return true;
    } catch (error) {
      console.error('Error saving last connection:', error);
      return false;
    }
  }

  async getServerUrl(): Promise<string> {
    try {
      const url = await AsyncStorage.getItem(STORAGE_KEYS.SERVER_URL);
      return url || CONFIG.SERVER_URL;
    } catch (error) {
      console.error('Error getting server URL:', error);
      return CONFIG.SERVER_URL;
    }
  }

  async getAuthToken(): Promise<string> {
    try {
      const token = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
      return token || CONFIG.AUTH_TOKEN;
    } catch (error) {
      console.error('Error getting auth token:', error);
      return CONFIG.AUTH_TOKEN;
    }
  }

  async getTargetESP32(): Promise<string> {
    try {
      const deviceId = await AsyncStorage.getItem(STORAGE_KEYS.TARGET_ESP32);
      return deviceId || CONFIG.DEFAULT_TARGET_ESP32;
    } catch (error) {
      console.error('Error getting target ESP32:', error);
      return CONFIG.DEFAULT_TARGET_ESP32;
    }
  }

  async getLastConnection(): Promise<LastConnectionData | null> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEYS.LAST_CONNECTION);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error('Error getting last connection:', error);
      return null;
    }
  }

  async getConfig(): Promise<AppConfig> {
    const [serverUrl, authToken, targetESP32] = await Promise.all([
      this.getServerUrl(),
      this.getAuthToken(),
      this.getTargetESP32(),
    ]);

    return {
      serverUrl,
      authToken,
      targetESP32,
    };
  }

  async clearAll(): Promise<boolean> {
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.SERVER_URL,
        STORAGE_KEYS.AUTH_TOKEN,
        STORAGE_KEYS.TARGET_ESP32,
        STORAGE_KEYS.LAST_CONNECTION,
      ]);
      return true;
    } catch (error) {
      console.error('Error clearing storage:', error);
      return false;
    }
  }
}

export default new StorageService();