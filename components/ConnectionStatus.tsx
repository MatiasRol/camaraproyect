// ============================================
// COMPONENTE: ConnectionStatus
// Muestra el estado de la conexión
// ============================================

import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { STATUS_COLORS, STATUS_MESSAGES } from '../services/constants';

interface ConnectionStatusProps {
  status: string;
  peerId: string | null;
  error: string | null;
  reconnectAttempt: number;
  style?: ViewStyle;
}

const ConnectionStatus: React.FC<ConnectionStatusProps> = ({ 
  status, 
  peerId, 
  error,
  reconnectAttempt,
  style 
}) => {
  const getStatusIcon = (): string => {
    switch (status) {
      case 'connected':
        return '✓';
      case 'connecting':
      case 'authenticating':
        return '◷';
      case 'error':
        return '✗';
      default:
        return '○';
    }
  };

  const getMessage = (): string => {
    if (error) {
      return error;
    }
    
    if (reconnectAttempt > 0) {
      return `Reconectando (intento ${reconnectAttempt})...`;
    }
    
    if (peerId) {
      return `Conectado a ${peerId}`;
    }
    
    return STATUS_MESSAGES[status] || 'Desconectado';
  };

  const color = error ? STATUS_COLORS.error : STATUS_COLORS[status];
  const isLoading = status === 'connecting' || status === 'authenticating' || reconnectAttempt > 0;

  return (
    <View style={[styles.container, { backgroundColor: color + '20' }, style]}>
      <View style={styles.content}>
        {isLoading ? (
          <ActivityIndicator size="small" color={color} style={styles.icon} />
        ) : (
          <View style={[styles.iconContainer, { backgroundColor: color }]}>
            <Text style={styles.iconText}>{getStatusIcon()}</Text>
          </View>
        )}
        
        <View style={styles.textContainer}>
          <Text style={[styles.message, { color: color }]}>
            {getMessage()}
          </Text>
          
          {peerId && (
            <Text style={styles.subtitle}>
              Transmitiendo en vivo
            </Text>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: 12,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  iconText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  textContainer: {
    flex: 1,
  },
  message: {
    fontSize: 16,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
});

export default ConnectionStatus;