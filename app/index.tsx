// ============================================
// PANTALLA PRINCIPAL
// Vista de streaming del ESP32-CAM
// ============================================

import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import ConnectionStatus from '../components/ConnectionStatus';
import VideoStream from '../components/VideoStream';
import useSocket from '../hooks/useSocket';
import useVideoStream from '../hooks/useVideoStream';

export default function HomeScreen() {
  const {
    status,
    error,
    peerId,
    isAuthenticated,
    isConnected,
    reconnectAttempt,
    connect,
    disconnect,
    reconnect,
    connectToESP32,
  } = useSocket();

  const {
    currentFrame,
    fps,
    latency,
    isReceiving,
    startReceiving,
    stopReceiving,
    getStats,
  } = useVideoStream();

  useEffect(() => {
    console.log('HomeScreen mounted');
    handleConnect();

    return () => {
      console.log('HomeScreen unmounting');
      stopReceiving();
      disconnect();
    };
  }, []);

  useEffect(() => {
    if (isConnected && !isReceiving) {
      console.log('Peer connected, starting to receive frames');
      startReceiving();
    } else if (!isConnected && isReceiving) {
      console.log('Peer disconnected, stopping frame reception');
      stopReceiving();
    }
  }, [isConnected, isReceiving]);

  const handleConnect = async () => {
    console.log('Connecting to server...');
    const success = await connect();
    
    if (success && isAuthenticated) {
      console.log('Connected, connecting to ESP32...');
      await connectToESP32();
    }
  };

  const handleDisconnect = () => {
    console.log('Disconnecting...');
    stopReceiving();
    disconnect();
  };

  const handleReconnect = async () => {
    console.log('Reconnecting...');
    stopReceiving();
    await reconnect();
    
    if (isAuthenticated) {
      await connectToESP32();
    }
  };

  const stats = getStats();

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
          <View style={styles.header}>
            <Text style={styles.title}>ESP32-CAM Viewer</Text>
            <Text style={styles.subtitle}>
              Streaming en tiempo real
            </Text>
          </View>

          <ConnectionStatus
            status={status}
            peerId={peerId}
            error={error}
            reconnectAttempt={reconnectAttempt}
          />

          <VideoStream
            frame={currentFrame}
            isReceiving={isReceiving}
            fps={fps}
            latency={latency}
            style={styles.videoContainer}
          />

          {isReceiving && (
            <View style={styles.statsCard}>
              <Text style={styles.statsTitle}>Estadísticas</Text>
              
              <View style={styles.statsGrid}>
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{stats.frameCount}</Text>
                  <Text style={styles.statLabel}>Frames</Text>
                </View>
                
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{stats.fps}</Text>
                  <Text style={styles.statLabel}>FPS</Text>
                </View>
                
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>{stats.latency}ms</Text>
                  <Text style={styles.statLabel}>Latencia</Text>
                </View>
                
                <View style={styles.statBox}>
                  <Text style={styles.statValue}>
                    {Math.round(stats.currentFrameSize / 1024)}KB
                  </Text>
                  <Text style={styles.statLabel}>Tamaño Frame</Text>
                </View>
              </View>
            </View>
          )}

          <View style={styles.controls}>
            {!isConnected ? (
              <TouchableOpacity 
                style={[styles.button, styles.primaryButton]}
                onPress={status === 'disconnected' ? handleConnect : handleReconnect}
              >
                <Text style={styles.buttonText}>
                  {status === 'disconnected' ? '🔌 Conectar' : '🔄 Reconectar'}
                </Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity 
                style={[styles.button, styles.dangerButton]}
                onPress={handleDisconnect}
              >
                <Text style={styles.buttonText}>
                  ⏹️ Desconectar
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.infoCard}>
            <Text style={styles.infoText}>
              💡 Asegúrate de que tu ESP32-CAM esté encendido y conectado al servidor.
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
  videoContainer: {
    marginVertical: 16,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  statsCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 16,
    marginVertical: 16,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  statBox: {
    width: '48%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#3B82F6',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  controls: {
    marginVertical: 16,
  },
  button: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    backgroundColor: '#3B82F6',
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
  },
  infoText: {
    color: '#9CA3AF',
    fontSize: 14,
    lineHeight: 20,
  },
});