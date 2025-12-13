import React, { useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';

interface JoystickProps {
  onMove?: (data: { 
    direction: 'up' | 'down' | 'left' | 'right' | 'up-left' | 'up-right' | 'down-left' | 'down-right' | 'center'; 
    distance: number 
  }) => void;
  onStop?: () => void;
  size?: number;
  deadZone?: number;
}

// Componente de flechita
const Arrow = ({ direction, active }: { direction: string; active: boolean }) => {
  const getRotation = () => {
    switch (direction) {
      case 'up': return '180deg';
      case 'up-right': return '225deg';
      case 'right': return '270deg';
      case 'down-right': return '315deg';
      case 'down': return '0deg';
      case 'down-left': return '45deg';
      case 'left': return '90deg';
      case 'up-left': return '135deg';
      default: return '0deg';
    }
  };

  const getPosition = () => {
    const distance = 55;
    const diagonal = distance * 0.707;
    switch (direction) {
      case 'up': return { top: 8, left: '50%', marginLeft: -8 };
      case 'up-right': return { top: 8 + (distance - diagonal), right: 8 + (distance - diagonal) };
      case 'right': return { top: '50%', right: 8, marginTop: -8 };
      case 'down-right': return { bottom: 8 + (distance - diagonal), right: 8 + (distance - diagonal) };
      case 'down': return { bottom: 8, left: '50%', marginLeft: -8 };
      case 'down-left': return { bottom: 8 + (distance - diagonal), left: 8 + (distance - diagonal) };
      case 'left': return { top: '50%', left: 8, marginTop: -8 };
      case 'up-left': return { top: 8 + (distance - diagonal), left: 8 + (distance - diagonal) };
      default: return { top: 0, left: 0 };
    }
  };

  return (
    <View style={[arrowStyles.container, getPosition() as any]}>
      <View style={[
        arrowStyles.arrow,
        { transform: [{ rotate: getRotation() }] },
      ]}>
        <View style={arrowStyles.arrowHead}>
          <View style={[arrowStyles.arrowSide, arrowStyles.arrowLeft, active && arrowStyles.activeArrowSide]} />
          <View style={[arrowStyles.arrowSide, arrowStyles.arrowRight, active && arrowStyles.activeArrowSide]} />
        </View>
      </View>
    </View>
  );
};

export default function Joystick({ 
  onMove, 
  onStop, 
  size = 140,
  deadZone = 0.15 
}: JoystickProps) {
  const pan = useRef(new Animated.ValueXY()).current;
  const [currentDirection, setCurrentDirection] = useState<string>('center');
  const maxDistance = size / 2 - 25;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      
      onPanResponderMove: (_, gesture) => {
        const { dx, dy } = gesture;
        
        const distance = Math.sqrt(dx * dx + dy * dy);
        const normalizedDistance = Math.min(distance / maxDistance, 1);
        
        if (normalizedDistance < deadZone) {
          pan.setValue({ x: 0, y: 0 });
          const direction = 'center';
          setCurrentDirection(direction);
          if (onMove) {
            onMove({ direction, distance: 0 });
          }
          return;
        }
        
        let angle = Math.atan2(dy, dx) * (180 / Math.PI);
        if (angle < 0) angle += 360;
        
        let direction: 'up' | 'down' | 'left' | 'right' | 'up-left' | 'up-right' | 'down-left' | 'down-right' | 'center';
        let snapX = 0;
        let snapY = 0;
        
        const clampedDistance = Math.min(distance, maxDistance);
        
        if (angle >= 337.5 || angle < 22.5) {
          direction = 'right';
          snapX = clampedDistance;
          snapY = 0;
        } else if (angle >= 22.5 && angle < 67.5) {
          direction = 'down-right';
          snapX = clampedDistance * 0.707;
          snapY = clampedDistance * 0.707;
        } else if (angle >= 67.5 && angle < 112.5) {
          direction = 'down';
          snapX = 0;
          snapY = clampedDistance;
        } else if (angle >= 112.5 && angle < 157.5) {
          direction = 'down-left';
          snapX = -clampedDistance * 0.707;
          snapY = clampedDistance * 0.707;
        } else if (angle >= 157.5 && angle < 202.5) {
          direction = 'left';
          snapX = -clampedDistance;
          snapY = 0;
        } else if (angle >= 202.5 && angle < 247.5) {
          direction = 'up-left';
          snapX = -clampedDistance * 0.707;
          snapY = -clampedDistance * 0.707;
        } else if (angle >= 247.5 && angle < 292.5) {
          direction = 'up';
          snapX = 0;
          snapY = -clampedDistance;
        } else {
          direction = 'up-right';
          snapX = clampedDistance * 0.707;
          snapY = -clampedDistance * 0.707;
        }
        
        Animated.spring(pan, {
          toValue: { x: snapX, y: snapY },
          useNativeDriver: false,
          friction: 10,
          tension: 100,
        }).start();
        
        setCurrentDirection(direction);
        
        if (onMove) {
          onMove({
            direction,
            distance: normalizedDistance,
          });
        }
      },
      
      onPanResponderRelease: () => {
        Animated.spring(pan, {
          toValue: { x: 0, y: 0 },
          useNativeDriver: false,
          friction: 7,
          tension: 40,
        }).start();

        setCurrentDirection('center');
        
        if (onStop) {
          onStop();
        }
      },
    })
  ).current;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Base del joystick */}
      <View style={[styles.base, { width: size, height: size, borderRadius: size / 2 }]}>
        {/* Flechitas direccionales */}
        <View style={styles.arrowsContainer}>
          <Arrow direction="up" active={currentDirection === 'up'} />
          <Arrow direction="up-right" active={currentDirection === 'up-right'} />
          <Arrow direction="right" active={currentDirection === 'right'} />
          <Arrow direction="down-right" active={currentDirection === 'down-right'} />
          <Arrow direction="down" active={currentDirection === 'down'} />
          <Arrow direction="down-left" active={currentDirection === 'down-left'} />
          <Arrow direction="left" active={currentDirection === 'left'} />
          <Arrow direction="up-left" active={currentDirection === 'up-left'} />
        </View>
        
        {/* Círculo central */}
        <View style={styles.centerCircle} />
      </View>

      {/* Stick movible */}
      <Animated.View
        style={[
          styles.stick,
          {
            transform: [{ translateX: pan.x }, { translateY: pan.y }],
          },
        ]}
        {...panResponder.panHandlers}
      >
        <View style={styles.stickInner} />
      </Animated.View>
    </View>
  );
}

const arrowStyles = StyleSheet.create({
  container: {
    position: 'absolute',
  },
  arrow: {
    alignItems: 'center',
  },
  arrowHead: {
    width: 16,
    height: 12,
    position: 'relative',
  },
  arrowSide: {
    position: 'absolute',
    width: 3,
    height: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: 1.5,
  },
  activeArrowSide: {
    backgroundColor: 'rgba(109, 166, 185, 1)',
    width: 3.5,
    shadowColor: '#6DA6B9',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
  },
  arrowLeft: {
    left: 1,
    transform: [{ rotate: '-45deg' }],
  },
  arrowRight: {
    right: 1,
    transform: [{ rotate: '45deg' }],
  },
});

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  base: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  arrowsContainer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  centerCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  stick: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(109, 166, 185, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 5,
  },
  stickInner: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
  },
});