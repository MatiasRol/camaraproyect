// ============================================
// PANTALLA PRINCIPAL
// Vista de streaming con WebRTC + WebSocket
// ============================================

import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef } from 'react';
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import DetectionsOverlay from '../components/DetectionsOverlay';
import Joystick from '../components/Joystick';
import StreamControls from '../components/StreamControls';
import WebRTCVideoView from '../components/WebRTCVideoView';
import { useStreamConnection } from '../hooks/useStreamConnection';
import { useThrottle } from '../hooks/useThrottle';

export default function HomeScreen() {
  const {
    // Estados
    wsConnectionState,
    webrtcConnectionState,
    isConnected,
    isConnecting,
    remoteStream,
    detections,
    systemStatus,
    error,

    // Funciones de conexión
    connect,
    disconnect,
    reconnect,

    // Funciones de comandos
    move,
    stop,
    setQuality,
    setResolution,
    setFPS,
    enableDetections,
    disableDetections,
  } = useStreamConnection({
    serverUrl: 'ws://192.168.1.100:8765', // 🔧 CAMBIAR A TU IP
    autoConnect: false, // Conexión manual con botón
  });

  // Control de si está moviendo (para evitar spam de comandos)
  const isMoving = useRef(false);
  const lastDirection = useRef<string>('center');

  // Throttle para comandos de movimiento (máximo cada 100ms)
  const throttledMove = useThrottle(async (direction: string, speed: number) => {
    try {
      await move(direction, speed);
      console.log(`🎮 Move command: ${direction} at ${speed}%`);
    } catch (error) {
      console.error('Failed to send move command:', error);
    }
  }, 100);

  useEffect(() => {
    console.log('HomeScreen mounted');
    return () => {
      console.log('HomeScreen unmounting');
    };
  }, []);

  // ===== HANDLERS =====

  const handleConnect = async () => {
    try {
      await connect();
    } catch (error) {
      Alert.alert('Error', 'No se pudo conectar al servidor');
    }
  };

  const handleDisconnect = () => {
    disconnect();
  };

  const handleReconnect = async () => {
    try {
      await reconnect();
    } catch (error) {
      Alert.alert('Error', 'No se pudo reconectar al servidor');
    }
  };

  const handleToggleDetections = async () => {
    if (!isConnected) {
      Alert.alert('Error', 'No estás conectado');
      return;
    }

    try {
      if (systemStatus?.detections_enabled) {
        await disableDetections();
        Alert.alert('✅', 'Detecciones desactivadas');
      } else {
        await enableDetections();
        Alert.alert('✅', 'Detecciones activadas');
      }
    } catch (error) {
      Alert.alert('Error', 'No se pudo cambiar el estado de detecciones');
    }
  };

  // Wrappers para StreamControls (convertir Promise<CommandResponse> a Promise<void>)
  const handleQualityChange = async (quality: number): Promise<void> => {
    await setQuality(quality);
  };

  const handleResolutionChange = async (width: number, height: number): Promise<void> => {
    await setResolution(width, height);
  };

  const handleFPSChange = async (fps: number): Promise<void> => {
    await setFPS(fps);
  };

  // Handler para el movimiento del joystick
  const handleJoystickMove = async (data: { 
    direction: 'up' | 'down' | 'left' | 'right' | 'up-left' | 'up-right' | 'down-left' | 'down-right' | 'center'; 
    distance: number 
  }) => {
    // Solo enviar comandos si está conectado
    if (!isConnected) return;

    // Si es centro, detener
    if (data.direction === 'center') {
      if (isMoving.current) {
        isMoving.current = false;
        lastDirection.current = 'center';
        try {
          await stop();
          console.log('🛑 Stop command sent');
        } catch (error) {
          console.error('Failed to send stop command:', error);
        }
      }
      return;
    }

    // Actualizar estado
    lastDirection.current = data.direction;
    isMoving.current = true;

    // Calcular velocidad basada en la distancia (0-100)
    const speed = Math.round(data.distance * 100);
    
    // Usar throttled move para evitar spam
    throttledMove(data.direction, speed);
  };

  // Handler para cuando se suelta el joystick
  const handleJoystickStop = async () => {
    if (!isConnected) return;

    isMoving.current = false;
    lastDirection.current = 'center';

    try {
      await stop();
      console.log('🛑 Stop command sent (joystick released)');
    } catch (error) {
      console.error('Failed to send stop command:', error);
    }
  };

  // ===== RENDER =====

  const getConnectionStatusText = () => {
    if (isConnected) return '🟢 Conectado';
    if (isConnecting) return '🟡 Conectando...';
    if (wsConnectionState === 'reconnecting') return '🟡 Reconectando...';
    if (wsConnectionState === 'error') return '🔴 Error';
    return '⚪ Desconectado';
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      <LinearGradient
        colors={['#1F2937', '#111827']}
        style={styles.gradient}
      >
        <ScrollView 
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>ESP32-CAM Viewer</Text>
            <Text style={styles.subtitle}>
              WebRTC + WebSocket
            </Text>
          </View>

          {/* Estado de Conexión */}
          <View style={[
            styles.statusCard,
            isConnected && styles.statusCardConnected,
            wsConnectionState === 'error' && styles.statusCardError,
          ]}>
            <Text style={styles.statusText}>{getConnectionStatusText()}</Text>
            {error && (
              <Text style={styles.errorText}>{error}</Text>
            )}
            <View style={styles.statusDetails}>
              <Text style={styles.statusDetailText}>
                WebSocket: {wsConnectionState}
              </Text>
              <Text style={styles.statusDetailText}>
                WebRTC: {webrtcConnectionState}
              </Text>
            </View>
          </View>

          {/* Video Stream con Detecciones */}
          <View style={styles.videoContainer}>
            <WebRTCVideoView 
              stream={remoteStream}
              style={styles.video}
            />
            
            {/* Overlay de detecciones */}
            {isConnected && detections.length > 0 && (
              <DetectionsOverlay detections={detections} />
            )}

            {/* Indicador de stream activo */}
            {isConnected && remoteStream && (
              <View style={styles.liveIndicator}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>LIVE</Text>
              </View>
            )}
          </View>

          {/* Joystick Control */}
          <View style={styles.joystickCard}>
            <Text style={styles.joystickTitle}>Control de Movimiento</Text>
            <Text style={styles.joystickSubtitle}>
              {isConnected ? 'Arrastra para mover' : 'Conecta primero para controlar'}
            </Text>
            <View style={styles.joystickContainer}>
              <Joystick
                size={160}
                deadZone={0.15}
                onMove={handleJoystickMove}
                onStop={handleJoystickStop}
              />
            </View>
            {isMoving.current && (
              <Text style={styles.movingIndicator}>
                🎮 Moviendo: {lastDirection.current}
              </Text>
            )}
          </View>

          {/* Estado del Sistema */}
          {systemStatus && (
            <View style={styles.systemCard}>
              <Text style={styles.systemTitle}>Estado del Sistema</Text>
              
              <View style={styles.systemGrid}>
                <View style={styles.systemItem}>
                  <Text style={styles.systemLabel}>CPU</Text>
                  <Text style={styles.systemValue}>
                    {systemStatus.cpu_usage.toFixed(1)}%
                  </Text>
                </View>

                <View style={styles.systemItem}>
                  <Text style={styles.systemLabel}>Temp</Text>
                  <Text style={styles.systemValue}>
                    {systemStatus.cpu_temp.toFixed(1)}°C
                  </Text>
                </View>

                <View style={styles.systemItem}>
                  <Text style={styles.systemLabel}>Memoria</Text>
                  <Text style={styles.systemValue}>
                    {Math.round((systemStatus.memory_usage / systemStatus.memory_total) * 100)}%
                  </Text>
                </View>

                <View style={styles.systemItem}>
                  <Text style={styles.systemLabel}>Uptime</Text>
                  <Text style={styles.systemValue}>
                    {Math.floor(systemStatus.uptime / 3600)}h
                  </Text>
                </View>
              </View>

              <View style={styles.systemStatus}>
                <View style={[
                  styles.systemStatusDot,
                  systemStatus.stream_active && styles.systemStatusDotActive
                ]} />
                <Text style={styles.systemStatusText}>
                  Stream: {systemStatus.stream_active ? 'Activo' : 'Inactivo'}
                </Text>
              </View>

              <View style={styles.systemStatus}>
                <View style={[
                  styles.systemStatusDot,
                  systemStatus.detections_enabled && styles.systemStatusDotActive
                ]} />
                <Text style={styles.systemStatusText}>
                  Detecciones: {systemStatus.detections_enabled ? 'Activadas' : 'Desactivadas'}
                </Text>
              </View>
            </View>
          )}

          {/* Controles */}
          <View style={styles.controls}>
            {!isConnected ? (
              <TouchableOpacity 
                style={[styles.button, styles.primaryButton]}
                onPress={wsConnectionState === 'disconnected' ? handleConnect : handleReconnect}
                disabled={isConnecting}
              >
                <Text style={styles.buttonText}>
                  {isConnecting ? '⏳ Conectando...' : 
                   wsConnectionState === 'disconnected' ? '🔌 Conectar' : '🔄 Reconectar'}
                </Text>
              </TouchableOpacity>
            ) : (
              <>
                <StreamControls
                  isConnected={isConnected}
                  onQualityChange={handleQualityChange}
                  onResolutionChange={handleResolutionChange}
                  onFPSChange={handleFPSChange}
                />

                <TouchableOpacity 
                  style={[styles.button, styles.secondaryButton]}
                  onPress={handleToggleDetections}
                >
                  <Text style={styles.buttonText}>
                    {systemStatus?.detections_enabled ? '👁️ Desactivar Detecciones' : '🔍 Activar Detecciones'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.button, styles.dangerButton]}
                  onPress={handleDisconnect}
                >
                  <Text style={styles.buttonText}>
                    ⏹️ Desconectar
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Info */}
          <View style={styles.infoCard}>
            <Text style={styles.infoText}>
              💡 Configura la IP de tu Raspberry Pi en el código (serverUrl)
            </Text>
            <Text style={styles.infoText}>
              🎮 El joystick envía comandos de movimiento en tiempo real
            </Text>
            <Text style={styles.infoText}>
              🔍 Activa las detecciones para ver objetos identificados por la NPU
            </Text>
          </View>
        </ScrollView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111827',
  },
  gradient: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  header: {
    marginBottom: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#9CA3AF',
  },
  statusCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#6B7280',
  },
  statusCardConnected: {
    borderLeftColor: '#10B981',
  },
  statusCardError: {
    borderLeftColor: '#EF4444',
  },
  statusText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  errorText: {
    color: '#EF4444',
    fontSize: 14,
    marginTop: 4,
  },
  statusDetails: {
    gap: 4,
  },
  statusDetailText: {
    color: '#9CA3AF',
    fontSize: 13,
  },
  videoContainer: {
    marginVertical: 16,
    position: 'relative',
  },
  video: {
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  liveIndicator: {
    position: 'absolute',
    top: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  liveText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  joystickCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 20,
    marginVertical: 16,
    alignItems: 'center',
  },
  joystickTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  joystickSubtitle: {
    fontSize: 14,
    color: '#9CA3AF',
    marginBottom: 20,
  },
  joystickContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  movingIndicator: {
    marginTop: 16,
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '600',
  },
  systemCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 16,
    marginVertical: 16,
  },
  systemTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
  },
  systemGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  systemItem: {
    width: '48%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  systemLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    marginBottom: 4,
  },
  systemValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#3B82F6',
  },
  systemStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  systemStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#6B7280',
  },
  systemStatusDotActive: {
    backgroundColor: '#10B981',
  },
  systemStatusText: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  controls: {
    marginVertical: 16,
    gap: 12,
  },
  button: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
  },
  primaryButton: {
    backgroundColor: '#3B82F6',
  },
  secondaryButton: {
    backgroundColor: '#6B7280',
  },
  dangerButton: {
    backgroundColor: '#EF4444',
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  infoCard: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#3B82F6',
    gap: 8,
  },
  infoText: {
    color: '#9CA3AF',
    fontSize: 14,
    lineHeight: 20,
  },
});