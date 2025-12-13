// ============================================
// STREAM CONTROLS
// Panel de configuración de calidad del stream
// ============================================

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Alert,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { storageService, StreamConfig } from '../services/storageService';

interface StreamControlsProps {
  isConnected: boolean;
  onQualityChange: (quality: number) => Promise<void>;
  onResolutionChange: (width: number, height: number) => Promise<void>;
  onFPSChange: (fps: number) => Promise<void>;
}

type Resolution = {
  label: string;
  width: number;
  height: number;
};

const RESOLUTIONS: Resolution[] = [
  { label: '160x120 (QQVGA)', width: 160, height: 120 },
  { label: '176x144 (QCIF)', width: 176, height: 144 },
  { label: '240x176 (HQVGA)', width: 240, height: 176 },
  { label: '320x240 (QVGA)', width: 320, height: 240 },
  { label: '400x296 (CIF)', width: 400, height: 296 },
  { label: '640x480 (VGA)', width: 640, height: 480 },
  { label: '800x600 (SVGA)', width: 800, height: 600 },
  { label: '1024x768 (XGA)', width: 1024, height: 768 },
  { label: '1280x1024 (SXGA)', width: 1280, height: 1024 },
  { label: '1600x1200 (UXGA)', width: 1600, height: 1200 },
];

const FPS_OPTIONS = [5, 10, 15, 20, 25, 30];

export default function StreamControls({
  isConnected,
  onQualityChange,
  onResolutionChange,
  onFPSChange,
}: StreamControlsProps) {
  const [modalVisible, setModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  // Estados locales para los controles
  const [quality, setQuality] = useState(75); // 0-100
  const [selectedResolution, setSelectedResolution] = useState(5); // Index en RESOLUTIONS
  const [selectedFPS, setSelectedFPS] = useState(15);

  // ===== CARGAR CONFIGURACIÓN GUARDADA =====

  useEffect(() => {
    loadSavedConfig();
  }, []);

  const loadSavedConfig = async () => {
    const config = await storageService.loadStreamConfig();
    if (config) {
      setQuality(config.quality);
      setSelectedResolution(config.resolutionIndex);
      setSelectedFPS(config.fps);
      console.log('✅ Loaded saved stream config');
    }
  };

  const saveConfig = async () => {
    const config: StreamConfig = {
      quality,
      resolutionIndex: selectedResolution,
      fps: selectedFPS,
    };
    await storageService.saveStreamConfig(config);
  };

  // ===== HANDLERS =====

  const handleQualityChange = async (value: number) => {
    setQuality(value);
  };

  const handleQualityComplete = async (value: number) => {
    if (!isConnected) return;

    setLoading(true);
    try {
      await onQualityChange(Math.round(value));
      await saveConfig(); // Guardar cambio
      console.log('✅ Quality changed to:', Math.round(value));
    } catch (error) {
      Alert.alert('Error', 'No se pudo cambiar la calidad');
      console.error('Failed to change quality:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleResolutionSelect = async (index: number) => {
    if (!isConnected) return;

    setSelectedResolution(index);
    setLoading(true);

    try {
      const res = RESOLUTIONS[index];
      await onResolutionChange(res.width, res.height);
      await saveConfig(); // Guardar cambio
      console.log('✅ Resolution changed to:', res.label);
      Alert.alert('✅', `Resolución cambiada a ${res.label}`);
    } catch (error) {
      Alert.alert('Error', 'No se pudo cambiar la resolución');
      console.error('Failed to change resolution:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFPSSelect = async (fps: number) => {
    if (!isConnected) return;

    setSelectedFPS(fps);
    setLoading(true);

    try {
      await onFPSChange(fps);
      await saveConfig(); // Guardar cambio
      console.log('✅ FPS changed to:', fps);
      Alert.alert('✅', `FPS cambiado a ${fps}`);
    } catch (error) {
      Alert.alert('Error', 'No se pudo cambiar el FPS');
      console.error('Failed to change FPS:', error);
    } finally {
      setLoading(false);
    }
  };

  // ===== RENDER =====

  return (
    <>
      {/* Botón para abrir el modal */}
      <TouchableOpacity
        style={[styles.triggerButton, !isConnected && styles.triggerButtonDisabled]}
        onPress={() => setModalVisible(true)}
        disabled={!isConnected}
      >
        <Text style={styles.triggerButtonText}>
          ⚙️ Configuración del Stream
        </Text>
      </TouchableOpacity>

      {/* Modal con controles */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Configuración del Stream</Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.closeButtonText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Calidad JPEG */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Calidad JPEG</Text>
              <Text style={styles.sectionSubtitle}>
                Mayor calidad = más datos = más latencia
              </Text>
              
              <View style={styles.sliderContainer}>
                <Text style={styles.sliderLabel}>Baja</Text>
                <Slider
                  style={styles.slider}
                  minimumValue={10}
                  maximumValue={100}
                  step={5}
                  value={quality}
                  onValueChange={handleQualityChange}
                  onSlidingComplete={handleQualityComplete}
                  minimumTrackTintColor="#3B82F6"
                  maximumTrackTintColor="#4B5563"
                  thumbTintColor="#3B82F6"
                  disabled={!isConnected || loading}
                />
                <Text style={styles.sliderLabel}>Alta</Text>
              </View>
              
              <Text style={styles.valueDisplay}>
                Calidad: {Math.round(quality)}%
              </Text>
            </View>

            {/* Resolución */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Resolución</Text>
              <Text style={styles.sectionSubtitle}>
                Mayor resolución = más calidad de imagen
              </Text>

              <View style={styles.optionsGrid}>
                {RESOLUTIONS.map((res, index) => (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.optionButton,
                      selectedResolution === index && styles.optionButtonSelected,
                      (!isConnected || loading) && styles.optionButtonDisabled,
                    ]}
                    onPress={() => handleResolutionSelect(index)}
                    disabled={!isConnected || loading}
                  >
                    <Text style={[
                      styles.optionButtonText,
                      selectedResolution === index && styles.optionButtonTextSelected,
                    ]}>
                      {res.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* FPS */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>FPS (Frames por Segundo)</Text>
              <Text style={styles.sectionSubtitle}>
                Más FPS = movimiento más fluido
              </Text>

              <View style={styles.fpsGrid}>
                {FPS_OPTIONS.map((fps) => (
                  <TouchableOpacity
                    key={fps}
                    style={[
                      styles.fpsButton,
                      selectedFPS === fps && styles.fpsButtonSelected,
                      (!isConnected || loading) && styles.fpsButtonDisabled,
                    ]}
                    onPress={() => handleFPSSelect(fps)}
                    disabled={!isConnected || loading}
                  >
                    <Text style={[
                      styles.fpsButtonText,
                      selectedFPS === fps && styles.fpsButtonTextSelected,
                    ]}>
                      {fps}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Info */}
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>
                💡 Los cambios se aplican inmediatamente
              </Text>
              <Text style={styles.infoText}>
                ⚠️ Configuraciones muy altas pueden causar lag
              </Text>
            </View>

            {/* Botón cerrar */}
            <TouchableOpacity
              style={styles.doneButton}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.doneButtonText}>Listo</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  triggerButton: {
    backgroundColor: '#3B82F6',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
  },
  triggerButtonDisabled: {
    backgroundColor: '#4B5563',
    opacity: 0.5,
  },
  triggerButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1F2937',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#9CA3AF',
    marginBottom: 16,
  },
  sliderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  slider: {
    flex: 1,
    height: 40,
  },
  sliderLabel: {
    fontSize: 12,
    color: '#9CA3AF',
    width: 40,
  },
  valueDisplay: {
    fontSize: 16,
    fontWeight: '600',
    color: '#3B82F6',
    textAlign: 'center',
    marginTop: 8,
  },
  optionsGrid: {
    gap: 8,
  },
  optionButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionButtonSelected: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    borderColor: '#3B82F6',
  },
  optionButtonDisabled: {
    opacity: 0.5,
  },
  optionButtonText: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '500',
  },
  optionButtonTextSelected: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  fpsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  fpsButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'transparent',
    minWidth: 70,
    alignItems: 'center',
  },
  fpsButtonSelected: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    borderColor: '#3B82F6',
  },
  fpsButtonDisabled: {
    opacity: 0.5,
  },
  fpsButtonText: {
    color: '#9CA3AF',
    fontSize: 16,
    fontWeight: '500',
  },
  fpsButtonTextSelected: {
    color: '#3B82F6',
    fontWeight: '700',
  },
  infoBox: {
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    gap: 4,
  },
  infoText: {
    color: '#9CA3AF',
    fontSize: 13,
  },
  doneButton: {
    backgroundColor: '#3B82F6',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  doneButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
});