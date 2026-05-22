import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants/colors';

type NotificationType = 'success' | 'error' | 'info' | 'warning';

interface Notification {
  id: string;
  message: string;
  type: NotificationType;
}

interface NotificationContextType {
  showNotification: (message: string, type?: NotificationType) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [notification, setNotification] = useState<Notification | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-100)).current;
  const insets = useSafeAreaInsets();

  const showNotification = useCallback((message: string, type: NotificationType = 'info') => {
    const id = Math.random().toString(36).substring(7);
    setNotification({ id, message, type });

    // Animate in
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.spring(translateY, { toValue: insets.top + 10, useNativeDriver: true, tension: 50, friction: 8 }),
    ]).start();

    // Auto hide after 3s
    setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 300, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: -100, duration: 300, useNativeDriver: true }),
      ]).start(() => setNotification(null));
    }, 3000);
  }, [insets.top, opacity, translateY]);

  return (
    <NotificationContext.Provider value={{ showNotification }}>
      {children}
      {notification && (
        <Animated.View
          style={[
            styles.toast,
            {
              opacity,
              transform: [{ translateY }],
              backgroundColor: getBgColor(notification.type),
            },
          ]}
        >
          <Ionicons
            name={getIcon(notification.type) as any}
            size={20}
            color={getIconColor(notification.type)}
          />
          <Text style={[styles.message, { color: getTextColor(notification.type) }]}>
            {notification.message}
          </Text>
        </Animated.View>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
}

function getBgColor(type: NotificationType) {
  switch (type) {
    case 'success': return '#E8F5E9';
    case 'error': return '#FFEBEE';
    case 'warning': return '#FFF3E0';
    default: return '#E3F2FD';
  }
}

function getIconColor(type: NotificationType) {
  switch (type) {
    case 'success': return '#2E7D32';
    case 'error': return '#C62828';
    case 'warning': return '#EF6C00';
    default: return '#1565C0';
  }
}

function getTextColor(type: NotificationType) {
  return '#1A1C1E';
}

function getIcon(type: NotificationType) {
  switch (type) {
    case 'success': return 'checkmark-circle';
    case 'error': return 'alert-circle';
    case 'warning': return 'warning';
    default: return 'information-circle';
  }
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 20,
    right: 20,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
      },
      android: {
        elevation: 6,
      },
      web: {
        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
      },
    }),
    zIndex: 9999,
  },
  message: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'SourceSans3_600SemiBold',
  },
});
