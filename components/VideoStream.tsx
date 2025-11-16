// ============================================
// COMPONENTE: VideoStream
// Muestra el stream de video del ESP32
// ============================================

import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View, ViewStyle } from 'react-native';

interface VideoStreamProps {
  frame: string | null;
  isReceiving: boolean;
  fps: number;
  latency: number;
  style?: ViewStyle;
}

const VideoStream: React.FC<VideoStreamProps> = ({ 
  frame, 
  isReceiving, 
  fps, 
  latency,
  style 
}) => {
  return (
    <View style={[styles.container, style]}>
      {frame ? (
        <>
          <Image
            source={{ uri: frame }}
            style={styles.video}
            resizeMode="contain"
          />
          
          <View style={styles.statsOverlay}>
            <View style={styles.statItem}>
              <View style={[
                styles.indicator,
                { backgroundColor: isReceiving ? '#10B981' : '#EF4444' }
              ]} />
              <Text style={styles.statText}>
                {isReceiving ? 'LIVE' : 'PAUSED'}
              </Text>
            </View>
            
            <View style={styles.statItem}>
              <Text style={styles.statText}>FPS: {fps}</Text>
            </View>
            
            <View style={styles.statItem}>
              <Text style={styles.statText}>{latency}ms</Text>
            </View>
          </View>
        </>
      ) : (
        <View style={styles.placeholder}>
          {isReceiving ? (
            <>
              <ActivityIndicator size="large" color="#3B82F6" />
              <Text style={styles.placeholderText}>
                Esperando video...
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.placeholderIcon}>📹</Text>
              <Text style={styles.placeholderText}>
                No hay transmisión activa
              </Text>
              <Text style={styles.placeholderSubtext}>
                Conecta a un ESP32-CAM para ver el video
              </Text>
            </>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: '#000',
    borderRadius: 12,
    overflow: 'hidden',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  statsOverlay: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  placeholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  placeholderIcon: {
    fontSize: 64,
    marginBottom: 16,
  },
  placeholderText: {
    color: '#9CA3AF',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 12,
    textAlign: 'center',
  },
  placeholderSubtext: {
    color: '#6B7280',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
});

export default VideoStream;