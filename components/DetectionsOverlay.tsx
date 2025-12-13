// ============================================
// DETECTIONS OVERLAY
// Muestra las detecciones de la NPU sobre el video
// ============================================

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Detection } from '../types/websocket.types';

interface DetectionsOverlayProps {
  detections: Detection[];
}

export default function DetectionsOverlay({ detections }: DetectionsOverlayProps) {
  if (detections.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerText}>
          🔍 Detectado: {detections.length} objeto{detections.length !== 1 ? 's' : ''}
        </Text>
      </View>

      <View style={styles.detectionsList}>
        {detections.slice(0, 5).map((detection, index) => (
          <View key={index} style={styles.detectionItem}>
            <View style={styles.detectionBadge}>
              <Text style={styles.detectionClass}>
                {detection.class_name}
              </Text>
              <Text style={styles.detectionConfidence}>
                {Math.round(detection.confidence * 100)}%
              </Text>
            </View>
          </View>
        ))}
      </View>

      {detections.length > 5 && (
        <Text style={styles.moreText}>
          +{detections.length - 5} más
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    borderRadius: 12,
    padding: 12,
    backdropFilter: 'blur(10px)',
  },
  header: {
    marginBottom: 8,
  },
  headerText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  detectionsList: {
    gap: 6,
  },
  detectionItem: {
    flexDirection: 'row',
  },
  detectionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.3)',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 8,
  },
  detectionClass: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '500',
  },
  detectionConfidence: {
    color: '#60A5FA',
    fontSize: 12,
    fontWeight: '600',
  },
  moreText: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center',
  },
});