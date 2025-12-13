// ============================================
// WEBRTC VIDEO VIEW
// Componente para mostrar el stream de video
// ============================================

import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { MediaStream, RTCView } from 'react-native-webrtc';

interface WebRTCVideoViewProps {
  stream: MediaStream | null;
  style?: ViewStyle;
}

export default function WebRTCVideoView({ stream, style }: WebRTCVideoViewProps) {
  if (!stream) {
    return (
      <View style={[styles.container, styles.placeholderContainer, style]}>
        <View style={styles.placeholder}>
          <Text style={styles.placeholderIcon}>📹</Text>
          <Text style={styles.placeholderText}>No hay stream de video</Text>
          <Text style={styles.placeholderSubtext}>
            Esperando conexión...
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <RTCView
        streamURL={stream.toURL()}
        style={styles.video}
        objectFit="cover"
        mirror={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    borderRadius: 12,
    overflow: 'hidden',
  },
  placeholderContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  placeholder: {
    alignItems: 'center',
  },
  placeholderIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  placeholderText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
  },
  placeholderSubtext: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  video: {
    width: '100%',
    height: '100%',
  },
});