// ============================================
// CONSTANTES DE CONFIGURACIÓN
// ============================================

// CAMBIAR ESTOS VALORES CON TUS DATOS REALES
export const CONFIG = {
  // CAMBIAR: Tu URL de Railway
  SERVER_URL: 'http://tu-proyecto.up.railway.app',  // ← Sin HTTPS
  
  AUTH_TOKEN: 'app_def456uvw',
  DEVICE_ID: 'APP_USER_001',
  DEVICE_TYPE: 'mobile-app',
  DEFAULT_TARGET_ESP32: 'ESP32_CAM_001',
};
// Configuración de Socket.IO
export const SOCKET_CONFIG = {
  transports: ['websocket', 'polling'],
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  timeout: 20000,
  autoConnect: false,
};

// Estados de conexión
export const CONNECTION_STATUS = {
  DISCONNECTED: 'disconnected',
  CONNECTING: 'connecting',
  AUTHENTICATING: 'authenticating',
  AUTHENTICATED: 'authenticated',
  CONNECTED: 'connected',
  ERROR: 'error',
};

// Tipo para los estados de conexión
export type ConnectionStatusType = typeof CONNECTION_STATUS[keyof typeof CONNECTION_STATUS];

// Colores por estado
export const STATUS_COLORS: Record<string, string> = {
  [CONNECTION_STATUS.DISCONNECTED]: '#6B7280',
  [CONNECTION_STATUS.CONNECTING]: '#F59E0B',
  [CONNECTION_STATUS.AUTHENTICATING]: '#3B82F6',
  [CONNECTION_STATUS.AUTHENTICATED]: '#10B981',
  [CONNECTION_STATUS.CONNECTED]: '#10B981',
  [CONNECTION_STATUS.ERROR]: '#EF4444',
};

// Mensajes de estado
export const STATUS_MESSAGES: Record<string, string> = {
  [CONNECTION_STATUS.DISCONNECTED]: 'Desconectado',
  [CONNECTION_STATUS.CONNECTING]: 'Conectando...',
  [CONNECTION_STATUS.AUTHENTICATING]: 'Autenticando...',
  [CONNECTION_STATUS.AUTHENTICATED]: 'Autenticado',
  [CONNECTION_STATUS.CONNECTED]: 'Transmitiendo',
  [CONNECTION_STATUS.ERROR]: 'Error de conexión',
};

// Configuración de video
export const VIDEO_CONFIG = {
  BUFFER_SIZE: 3,
  MAX_FPS: 15,
  FRAME_TIMEOUT: 5000,
};

// Storage keys
export const STORAGE_KEYS = {
  SERVER_URL: '@esp32_server_url',
  AUTH_TOKEN: '@esp32_auth_token',
  TARGET_ESP32: '@esp32_target_id',
  LAST_CONNECTION: '@esp32_last_connection',
};